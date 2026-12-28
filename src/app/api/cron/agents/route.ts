import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { validateHlsStream } from "@/lib/stream-validator";
import { epgNeedsRefresh, syncEpg } from "@/lib/epg-sync";

export const dynamic = "force-dynamic";

async function runAutonomousCycle(batchSize = 15) {
  const supabase = getSupabaseClient();
  const nowIso = new Date().toISOString();

  const { data: candidates, error: fetchErr } = await supabase
    .from("gtv_channels")
    .select("id, slug, name, country_code, stream_url, backup_stream_url, status")
    .order("last_checked_at", { ascending: true, nullsFirst: true })
    .limit(batchSize);

  if (fetchErr) {
    throw new Error(fetchErr.message);
  }

  const list = candidates || [];
  let online = 0;
  let offline = 0;
  let healed = 0;
  const details: Array<Record<string, unknown>> = [];

  await Promise.all(
    list.map(async (ch) => {
      const mainRes = await validateHlsStream(ch.stream_url, 4000);
      if (mainRes.ok) {
        online++;
        await supabase
          .from("gtv_channels")
          .update({ status: "online", last_checked_at: nowIso })
          .eq("id", ch.id);
        details.push({ slug: ch.slug, status: "online", ms: mainRes.latencyMs });
        return;
      }

      if (ch.backup_stream_url) {
        const backupRes = await validateHlsStream(ch.backup_stream_url, 4000);
        if (backupRes.ok) {
          online++;
          healed++;
          await supabase
            .from("gtv_channels")
            .update({
              stream_url: ch.backup_stream_url,
              backup_stream_url: ch.stream_url,
              status: "online",
              last_checked_at: nowIso,
            })
            .eq("id", ch.id);
          details.push({ slug: ch.slug, status: "healed_online", ms: backupRes.latencyMs });
          return;
        }
      }

      offline++;
      await supabase
        .from("gtv_channels")
        .update({ status: "offline", last_checked_at: nowIso })
        .eq("id", ch.id);
      details.push({ slug: ch.slug, status: "offline", reason: mainRes.reason });
    })
  );

  const summary = `Autonomous 24/7 sweep: checked ${list.length} channels — ${online} online, ${healed} auto-healed, ${offline} offline.`;
  const report = {
    summary,
    checked: list.length,
    online,
    healed,
    offline,
    ran_at: nowIso,
    samples: details.slice(0, 8),
  };

  await supabase.from("gtv_agent_tasks").insert({
    agent_code: "stream-validator",
    title: "24/7 Autonomous Stream Validation & Self-Healing Cycle",
    status: "completed",
    payload: { batch_size: batchSize, autonomous: true },
    result: report,
    completed_at: nowIso,
  });

  const { data: agents } = await supabase
    .from("gtv_ai_agents")
    .select("code, tasks_completed")
    .in("code", ["stream-validator", "media-monitor", "chief-orchestrator"]);

  for (const ag of agents || []) {
    await supabase
      .from("gtv_ai_agents")
      .update({
        tasks_completed: (ag.tasks_completed || 0) + 1,
        last_run_at: nowIso,
        last_report: report,
        status: "active",
      })
      .eq("code", ag.code);
  }

  let epg: Record<string, unknown> | null = null;
  try {
    if (await epgNeedsRefresh()) {
      // Lightweight refresh: Türkiye + major international feeds only, so playback is not disrupted.
      epg = await syncEpg({ feeds: ["TR1", "TR3", "UK1", "US2", "ALJAZEERA1"] });
    } else {
      epg = { skipped: true, reason: "EPG data is fresh" };
    }
  } catch (err) {
    epg = { ok: false, error: err instanceof Error ? err.message : "EPG refresh failed" };
  }

  return { ...report, epg };
}

export async function GET(req: NextRequest) {
  try {
    const batch = Math.min(25, Math.max(5, Number(new URL(req.url).searchParams.get("batch")) || 15));
    const report = await runAutonomousCycle(batch);
    return NextResponse.json({ ok: true, report });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Cron execution failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const batch = Math.min(25, Math.max(5, Number(body.batch) || 15));
    const report = await runAutonomousCycle(batch);
    return NextResponse.json({ ok: true, report });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Cron execution failed" },
      { status: 500 }
    );
  }
}
