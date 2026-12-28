import { describe, expect, it } from "vitest";
import { isSafePublicHttpsStream, validateHlsStream } from "@/lib/stream-validator";
import { getSupabaseClient } from "@/lib/supabase";

describe("Stream Validator Security & Protocol Checks", () => {
  it("accepts public HTTPS HLS URLs", () => {
    expect(isSafePublicHttpsStream("https://tv-trt1.medya.trt.com.tr/master.m3u8")).toBe(true);
    expect(isSafePublicHttpsStream("https://live.france24.com/hls/live/2037218-b/F24_EN_HI_HLS/master_5000.m3u8")).toBe(true);
  });

  it("blocks non-HTTPS and private/local SSRF targets", () => {
    expect(isSafePublicHttpsStream("http://example.com/live.m3u8")).toBe(false);
    expect(isSafePublicHttpsStream("https://localhost/live.m3u8")).toBe(false);
    expect(isSafePublicHttpsStream("https://127.0.0.1/live.m3u8")).toBe(false);
    expect(isSafePublicHttpsStream("https://192.168.1.1/live.m3u8")).toBe(false);
    expect(isSafePublicHttpsStream("https://10.0.0.5/live.m3u8")).toBe(false);
    expect(isSafePublicHttpsStream("not-a-url")).toBe(false);
  });

  it("verifies a real live TRT 1 #EXTM3U stream over HTTPS", async () => {
    const res = await validateHlsStream("https://tv-trt1.medya.trt.com.tr/master.m3u8", 6000);
    expect(res.ok).toBe(true);
    expect(res.status).toBe(200);
  });
});

describe("Supabase Global TV Database Integrity", () => {
  it("returns full global dashboard summary via gtv_dashboard_summary RPC", async () => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("gtv_dashboard_summary");
    expect(error).toBeNull();
    expect(data.total_countries).toBeGreaterThanOrEqual(150);
    expect(data.total_channels).toBeGreaterThanOrEqual(5000);
    expect(data.online_channels).toBeGreaterThanOrEqual(100);
    expect(data.total_agents).toBe(22);
  });

  it("fetches seeded 22 AI agents including 6 core live agents", async () => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("gtv_ai_agents").select("code, is_core_live");
    expect(error).toBeNull();
    expect(data?.length).toBe(22);
    expect(data?.filter((a) => a.is_core_live).length).toBe(6);
  });
});
