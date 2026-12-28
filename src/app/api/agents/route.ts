import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseClient();
    const [agentsRes, tasksRes] = await Promise.all([
      supabase.from("gtv_ai_agents").select("*").order("id", { ascending: true }),
      supabase.from("gtv_agent_tasks").select("*").order("created_at", { ascending: false }).limit(30),
    ]);

    if (agentsRes.error) return NextResponse.json({ error: agentsRes.error.message }, { status: 500 });
    return NextResponse.json({
      agents: agentsRes.data || [],
      tasks: tasksRes.data || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch agents" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { code, status } = body as { code?: string; status?: string };
    if (!code || !status || !["active", "idle", "paused"].includes(status)) {
      return NextResponse.json({ error: "Invalid code or status" }, { status: 400 });
    }
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("gtv_ai_agents")
      .update({ status })
      .eq("code", code)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ agent: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update agent" },
      { status: 500 }
    );
  }
}
