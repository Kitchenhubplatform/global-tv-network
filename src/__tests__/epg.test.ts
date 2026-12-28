import { describe, expect, it } from "vitest";
import { normalizeChannelName, parseXmltv, parseXmltvTime, progressPercent } from "@/lib/xmltv";
import { getSupabaseClient } from "@/lib/supabase";

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<tv>
  <channel id="TRT.1.HD.tr">
    <display-name>TRT 1 HD</display-name>
  </channel>
  <programme start="20261228141500 +0300" stop="20261228173000 +0300" channel="TRT.1.HD.tr">
    <title lang="tr">Masumlar Apartmanı</title>
    <desc lang="tr">Gerçek yayın akışı örneği</desc>
    <category lang="tr">Dizi</category>
  </programme>
  <programme start="20261228173000 +0300" stop="20261228180000 +0300" channel="TRT.1.HD.tr">
    <title>Ana Haber</title>
  </programme>
</tv>`;

describe("XMLTV parser", () => {
  it("parses timezone-aware XMLTV timestamps", () => {
    const d = parseXmltvTime("20261228141500 +0300");
    expect(d?.toISOString()).toBe("2026-12-28T11:15:00.000Z");
  });

  it("extracts real programme titles, descriptions and channels", () => {
    const parsed = parseXmltv(SAMPLE);
    expect(parsed.channels[0]?.id).toBe("TRT.1.HD.tr");
    expect(parsed.channels[0]?.names).toContain("TRT 1 HD");
    expect(parsed.programmes).toHaveLength(2);
    expect(parsed.programmes[0]?.title).toBe("Masumlar Apartmanı");
    expect(parsed.programmes[0]?.description).toBe("Gerçek yayın akışı örneği");
    expect(parsed.programmes[1]?.title).toBe("Ana Haber");
  });

  it("normalizes HD suffixes so TRT 1 matches TRT 1 HD", () => {
    expect(normalizeChannelName("TRT 1")).toBe(normalizeChannelName("TRT 1 HD"));
  });

  it("computes live progress within 0..100", () => {
    const pct = progressPercent("2026-12-28T11:00:00.000Z", "2026-12-28T12:00:00.000Z", new Date("2026-12-28T11:30:00.000Z"));
    expect(pct).toBe(50);
  });
});

describe("EPG database integrity", () => {
  it("exposes gtv_epg_programs for public reads", async () => {
    const supabase = getSupabaseClient();
    const { error, count } = await supabase.from("gtv_epg_programs").select("id", { count: "exact", head: true });
    expect(error).toBeNull();
    expect(count ?? 0).toBeGreaterThanOrEqual(0);
  });
});
