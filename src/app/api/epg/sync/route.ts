import { NextRequest, NextResponse } from "next/server";
import { syncEpg } from "@/lib/epg-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(req: NextRequest) {
  try {
    const feedsParam = new URL(req.url).searchParams.get("feeds");
    const feeds = feedsParam ? feedsParam.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    const report = await syncEpg({ feeds });
    return NextResponse.json({ ok: true, report });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "EPG sync failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
