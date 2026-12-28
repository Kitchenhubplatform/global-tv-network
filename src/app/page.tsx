import React from "react";
import GlobalTvApp from "@/components/GlobalTvApp";
import { getSupabaseClient } from "@/lib/supabase";
import type { DashboardSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadInitialSummary(): Promise<DashboardSummary | null> {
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

    if (summaryRes.error || !summaryRes.data) return null;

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

    return {
      ...summaryRes.data,
      trending: flatten(trendingRes.data as Record<string, unknown>[] | null),
      global_news: flatten(globalNewsRes.data as Record<string, unknown>[] | null),
    } as DashboardSummary;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const initialSummary = await loadInitialSummary();
  return <GlobalTvApp initialSummary={initialSummary} />;
}
