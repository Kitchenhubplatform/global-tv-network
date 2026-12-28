import { NextRequest, NextResponse } from "next/server";
import { resolveViewerLanguage } from "@/lib/subtitles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const result = resolveViewerLanguage({
    vercelCountry: req.headers.get("x-vercel-ip-country"),
    cfCountry: req.headers.get("cf-ipcountry"),
    acceptLanguage: req.headers.get("accept-language"),
  });
  return NextResponse.json(result, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
