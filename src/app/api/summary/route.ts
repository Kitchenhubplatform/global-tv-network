import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseClient();

    const [summaryRes, trendingRes, globalNewsRes] = await Promise.all([
      supabase.rpc("gtv_dashboard_summary"),
      supabase
        .from("gtv_channels")
        .select("*, gtv_countries(name, flag)")
        .eq("is_trending", true)
        .order("trending_rank", { ascending: true })
        .limit(8),
      supabase
        .from("gtv_channels")
        .select("*, gtv_countries(name, flag)")
        .in("slug", ["trt-world", "bbc-news", "cbs-news", "al-jazeera-en", "france-24-en", "dw-english", "nhk-world-japan", "cna-sg"])
        .eq("status", "online")
        .limit(8),
    ]);

    if (summaryRes.error) {
      return NextResponse.json({ error: summaryRes.error.message }, { status: 500 });
    }

    const flatten = (rows: Record<string, unknown>[] | null) =>
      (rows || []).map((row) => {
        const country = row.gtv_countries as { name?: string; flag?: string } | null;
        const { gtv_countries: _drop, ...rest } = row;
        return {
          ...rest,
          country_name: country?.name || row.country_code,
          country_flag: country?.flag || "🌐",
        };
      });

    return NextResponse.json({
      ...summaryRes.data,
      trending: flatten(trendingRes.data as Record<string, unknown>[] | null),
      global_news: flatten(globalNewsRes.data as Record<string, unknown>[] | null),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dashboard summary" },
      { status: 500 }
    );
  }
}
