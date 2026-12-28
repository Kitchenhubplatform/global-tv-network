import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { progressPercent } from "@/lib/xmltv";

export const dynamic = "force-dynamic";

interface ProgramRow {
  id: string;
  channel_id: string;
  channel_slug: string;
  title: string;
  description: string;
  category: string;
  start_time: string;
  end_time: string;
  source: string;
}

function shape(row: ProgramRow, now: Date) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    start_time: row.start_time,
    end_time: row.end_time,
    source: row.source,
    progress: progressPercent(row.start_time, row.end_time, now),
  };
}

const GUIDE_TZ = "Europe/Istanbul";

function dateKey(iso: string, timeZone = GUIDE_TZ): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function groupByDate(rows: ProgramRow[], now: Date) {
  const days: Record<string, ReturnType<typeof shape>[]> = {};
  const sorted = [...rows].sort((a, b) => +new Date(a.start_time) - +new Date(b.start_time));
  for (const row of sorted) {
    const key = dateKey(row.start_time);
    if (!days[key]) days[key] = [];
    days[key].push(shape(row, now));
  }
  return days;
}

function splitSchedule(rows: ProgramRow[], now: Date) {
  const sorted = [...rows].sort((a, b) => +new Date(a.start_time) - +new Date(b.start_time));
  const nowMs = now.getTime();
  const current = sorted.find((p) => +new Date(p.start_time) <= nowMs && +new Date(p.end_time) > nowMs) || null;
  const next = sorted.find((p) => +new Date(p.start_time) > nowMs) || null;
  const schedule = sorted.filter((p) => +new Date(p.end_time) > nowMs).slice(0, 24);
  return {
    now: current ? shape(current, now) : null,
    next: next ? shape(next, now) : null,
    schedule: schedule.map((p) => shape(p, now)),
  };
}

export async function GET(req: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(req.url);
    const now = new Date();
    const fromIso = new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString();
    const toIso = new Date(now.getTime() + 36 * 60 * 60 * 1000).toISOString();

    const channelIdsParam = searchParams.get("channel_ids")?.trim() || "";
    if (channelIdsParam) {
      const ids = channelIdsParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 80);
      if (ids.length === 0) return NextResponse.json({ byChannel: {} });
      const { data, error } = await supabase
        .from("gtv_epg_programs")
        .select("id, channel_id, channel_slug, title, description, category, start_time, end_time, source")
        .in("channel_id", ids)
        .gte("end_time", fromIso)
        .lte("start_time", toIso)
        .order("start_time", { ascending: true })
        .limit(2000);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      const grouped = new Map<string, ProgramRow[]>();
      for (const row of (data || []) as ProgramRow[]) {
        const list = grouped.get(row.channel_id) || [];
        list.push(row);
        grouped.set(row.channel_id, list);
      }
      const byChannel: Record<string, { now: unknown; next: unknown }> = {};
      for (const id of ids) {
        const split = splitSchedule(grouped.get(id) || [], now);
        byChannel[id] = { now: split.now, next: split.next };
      }
      return NextResponse.json({ byChannel });
    }

    if (searchParams.get("guide") === "1") {
      const limit = Math.min(80, Math.max(1, Number(searchParams.get("limit") || 40) || 40));
      const nowIso = now.toISOString();
      const { data: liveRows, error } = await supabase
        .from("gtv_epg_programs")
        .select("id, channel_id, channel_slug, title, description, category, start_time, end_time, source")
        .lte("start_time", nowIso)
        .gt("end_time", nowIso)
        .order("channel_slug", { ascending: true })
        .limit(400);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      const live = (liveRows || []) as ProgramRow[];
      const uniqueIds: string[] = [];
      const seen = new Set<string>();
      for (const row of live) {
        if (seen.has(row.channel_id)) continue;
        seen.add(row.channel_id);
        uniqueIds.push(row.channel_id);
        if (uniqueIds.length >= limit) break;
      }

      if (uniqueIds.length === 0) {
        return NextResponse.json({ guide: [], total: 0 });
      }

      const [{ data: upcoming }, { data: channelRows }] = await Promise.all([
        supabase
          .from("gtv_epg_programs")
          .select("id, channel_id, channel_slug, title, description, category, start_time, end_time, source")
          .in("channel_id", uniqueIds)
          .gte("end_time", nowIso)
          .lte("start_time", toIso)
          .order("start_time", { ascending: true })
          .limit(2000),
        supabase
          .from("gtv_channels")
          .select("id, slug, name, country_code, category, status, gtv_countries(name, flag)")
          .in("id", uniqueIds),
      ]);

      const grouped = new Map<string, ProgramRow[]>();
      for (const row of (upcoming || []) as ProgramRow[]) {
        const list = grouped.get(row.channel_id) || [];
        list.push(row);
        grouped.set(row.channel_id, list);
      }
      const channelMap = new Map<string, Record<string, unknown>>();
      for (const row of (channelRows || []) as Record<string, unknown>[]) {
        channelMap.set(String(row.id), row);
      }

      const guide = uniqueIds.map((id) => {
        const ch = channelMap.get(id) || {};
        const country = ch.gtv_countries as { name?: string; flag?: string } | null;
        const split = splitSchedule(grouped.get(id) || [], now);
        return {
          channel: {
            id,
            slug: ch.slug,
            name: ch.name,
            country_code: ch.country_code,
            category: ch.category,
            status: ch.status,
            country_name: country?.name || ch.country_code,
            country_flag: country?.flag || "🌐",
          },
          now: split.now,
          next: split.next,
          schedule: split.schedule.slice(0, 8),
        };
      });

      return NextResponse.json({ guide, total: guide.length });
    }

    const channelId = searchParams.get("channel_id")?.trim() || "";
    const slug = searchParams.get("slug")?.trim() || "";
    if (!channelId && !slug) {
      return NextResponse.json({ error: "channel_id, slug, channel_ids or guide=1 is required" }, { status: 400 });
    }

    const range = (searchParams.get("range") || "").trim().toLowerCase();
    const horizonMs = range === "week" ? 7 * 24 * 60 * 60 * 1000 : 36 * 60 * 60 * 1000;
    const rangeEnd = new Date(now.getTime() + horizonMs).toISOString();

    let query = supabase
      .from("gtv_epg_programs")
      .select("id, channel_id, channel_slug, title, description, category, start_time, end_time, source")
      .gte("end_time", fromIso)
      .lte("start_time", rangeEnd)
      .order("start_time", { ascending: true })
      .limit(range === "week" ? 800 : 200);
    query = channelId ? query.eq("channel_id", channelId) : query.eq("channel_slug", slug);
    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const rows = (data || []) as ProgramRow[];
    const split = splitSchedule(rows, now);
    const days = groupByDate(rows, now);
    const today = dateKey(now.toISOString());

    if (range === "day") {
      const todayRows = rows.filter((r) => dateKey(r.start_time) === today || (+new Date(r.start_time) <= now.getTime() && +new Date(r.end_time) > now.getTime()));
      return NextResponse.json({
        ...split,
        range: "day",
        date: today,
        schedule: todayRows.map((r) => shape(r, now)),
        days: { [today]: days[today] || [] },
        available: rows.length > 0,
      });
    }

    if (range === "week") {
      return NextResponse.json({
        ...split,
        range: "week",
        schedule: rows.filter((r) => +new Date(r.end_time) > now.getTime()).map((r) => shape(r, now)),
        days,
        available: rows.length > 0,
      });
    }

    return NextResponse.json({
      ...split,
      days,
      available: rows.length > 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "EPG lookup failed" },
      { status: 500 }
    );
  }
}
