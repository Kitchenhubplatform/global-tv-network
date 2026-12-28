import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const deviceId = new URL(req.url).searchParams.get("device_id")?.trim();
  if (!deviceId) return NextResponse.json({ history: [] });

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("gtv_watch_history")
    .select("channel_id, watched_at, gtv_channels(*, gtv_countries(name, flag))")
    .eq("device_id", deviceId)
    .order("watched_at", { ascending: false })
    .limit(30);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const seen = new Set<string>();
  const history = [];
  for (const row of (data || []) as Record<string, unknown>[]) {
    const ch = row.gtv_channels as Record<string, unknown> | null;
    if (!ch || seen.has(String(ch.id))) continue;
    seen.add(String(ch.id));
    const c = ch.gtv_countries as { name?: string; flag?: string } | null;
    const { gtv_countries: _drop, ...rest } = ch;
    history.push({ ...rest, watched_at: row.watched_at, country_name: c?.name || ch.country_code, country_flag: c?.flag || "🌐" });
  }

  return NextResponse.json({ history });
}

export async function POST(req: NextRequest) {
  const { device_id, channel_id } = await req.json();
  if (!device_id || !channel_id) {
    return NextResponse.json({ error: "device_id and channel_id required" }, { status: 400 });
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("gtv_watch_history")
    .insert({ device_id, channel_id });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
