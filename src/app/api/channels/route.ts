import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(req.url);

    const country = searchParams.get("country")?.trim().toUpperCase() || "";
    const category = searchParams.get("category")?.trim() || "";
    const language = searchParams.get("language")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const slug = searchParams.get("slug")?.trim() || "";
    const q = searchParams.get("q")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(60, Math.max(1, parseInt(searchParams.get("limit") || "24", 10) || 24));
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from("gtv_channels")
      .select("*, gtv_countries(name, flag)", { count: "exact" });

    if (slug) {
      query = query.eq("slug", slug);
    }
    if (country && country !== "ALL") {
      query = query.eq("country_code", country);
    }
    if (category && category !== "All Countries" && category !== "All") {
      query = query.eq("category", category);
    }
    if (language && language !== "All") {
      query = query.ilike("language", `%${language}%`);
    }
    if (status && ["online", "offline", "checking"].includes(status)) {
      query = query.eq("status", status);
    }
    if (q) {
      const safe = q.replace(/[%_,()]/g, "");
      if (safe) {
        query = query.or(`name.ilike.%${safe}%,description.ilike.%${safe}%,country_code.ilike.%${safe}%`);
      }
    }

    // Prioritize verified online streams first, then trending, then name
    // Note: alphabetically 'online' > 'offline' > 'checking', so descending puts 'online' first!
    query = query
      .order("is_trending", { ascending: false })
      .order("status", { ascending: false })
      .order("name", { ascending: true })
      .range(from, to);

    const { data, error, count } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const channels = (data || []).map((row: Record<string, unknown>) => {
      const c = row.gtv_countries as { name?: string; flag?: string } | null;
      const { gtv_countries: _drop, ...rest } = row;
      return {
        ...rest,
        country_name: c?.name || row.country_code,
        country_flag: c?.flag || "🌐",
      };
    });

    return NextResponse.json({
      channels,
      total: count || 0,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil((count || 0) / limit)),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch channels" },
      { status: 500 }
    );
  }
}
