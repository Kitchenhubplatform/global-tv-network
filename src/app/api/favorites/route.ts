import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const deviceId = new URL(req.url).searchParams.get("device_id")?.trim();
  if (!deviceId) return NextResponse.json({ favorites: [] });

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("gtv_user_favorites")
    .select("channel_id, created_at, gtv_channels(*, gtv_countries(name, flag))")
    .eq("device_id", deviceId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const favorites = (data || [])
    .map((row: Record<string, unknown>) => {
      const ch = row.gtv_channels as Record<string, unknown> | null;
      if (!ch) return null;
      const c = ch.gtv_countries as { name?: string; flag?: string } | null;
      const { gtv_countries: _drop, ...rest } = ch;
      return { ...rest, country_name: c?.name || ch.country_code, country_flag: c?.flag || "🌐" };
    })
    .filter(Boolean);

  return NextResponse.json({ favorites });
}

export async function POST(req: NextRequest) {
  const { device_id, channel_id } = await req.json();
  if (!device_id || !channel_id) {
    return NextResponse.json({ error: "device_id and channel_id required" }, { status: 400 });
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("gtv_user_favorites")
    .upsert({ device_id, channel_id }, { onConflict: "device_id,channel_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const deviceId = searchParams.get("device_id");
  const channelId = searchParams.get("channel_id");
  if (!deviceId || !channelId) {
    return NextResponse.json({ error: "device_id and channel_id required" }, { status: 400 });
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("gtv_user_favorites")
    .delete()
    .eq("device_id", deviceId)
    .eq("channel_id", channelId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
