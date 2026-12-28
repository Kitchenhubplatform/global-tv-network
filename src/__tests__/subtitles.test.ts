import { describe, it, expect } from "vitest";
import {
  SUBTITLE_LANGUAGES,
  isYouTubeEmbedUrl,
  buildYouTubeEmbedUrl,
  detectBroadcastLanguage,
  buildBroadcastContextPrompt,
  countryToViewerLanguage,
  resolveViewerLanguage,
  normalizeSubtitleLang,
  parseSubtitlePrefs,
  serializeSubtitlePrefs,
  searchSubtitleLanguages,
  getSubtitleLanguage,
  toTranslateApiLang,
} from "@/lib/subtitles";

describe("YouTube Live & Multi-Language Subtitle Helpers", () => {
  it("detects valid YouTube embed URLs and rejects HLS streams", () => {
    expect(isYouTubeEmbedUrl("https://www.youtube.com/embed/live_stream?channel=UCV6zcRug6Hqp1UX_FdyUeBg")).toBe(true);
    expect(isYouTubeEmbedUrl("https://www.youtube-nocookie.com/embed/abc123")).toBe(true);
    expect(isYouTubeEmbedUrl("https://tv-trt1.medya.trt.com.tr/master.m3u8")).toBe(false);
    expect(isYouTubeEmbedUrl(null)).toBe(false);
  });

  it("builds YouTube Live embed URL with native auto-caption params when CC is enabled", () => {
    const base = "https://www.youtube.com/embed/live_stream?channel=UCJg9wBPyKMNA5sRDnvzmkdg";
    const withCc = buildYouTubeEmbedUrl(base, { autoplay: true, muted: true, ccEnabled: true, targetLang: "tr" });
    expect(withCc).toContain("autoplay=1");
    expect(withCc).toContain("mute=1");
    expect(withCc).toContain("cc_load_policy=1");
    expect(withCc).toContain("cc_lang_pref=tr");
    expect(withCc).toContain("hl=tr");

    const withoutCc = buildYouTubeEmbedUrl(base, { autoplay: true, muted: false, ccEnabled: false });
    expect(withoutCc).toContain("mute=0");
    expect(withoutCc).not.toContain("cc_load_policy");
  });

  it("auto-detects broadcast language from country code and channel language", () => {
    expect(detectBroadcastLanguage("JP", "Japanese").code).toBe("ja");
    expect(detectBroadcastLanguage("TR", "Turkish").code).toBe("tr");
    expect(detectBroadcastLanguage("QA", "Arabic").code).toBe("ar");
    expect(detectBroadcastLanguage("DE", "").code).toBe("de");
    expect(detectBroadcastLanguage("ZZ", "").code).toBe("en");
  });

  it("builds EPG broadcast-aware prompt context", () => {
    const prompt = buildBroadcastContextPrompt(
      {
        country: "Japan",
        channelName: "NHK World-Japan",
        programTitle: "NHK Newsline",
        programCategory: "News",
        programDescription: "Live international news from Tokyo.",
      },
      "ja",
      "Türkçe (tr)"
    );
    expect(prompt).toContain("Channel: NHK World-Japan");
    expect(prompt).toContain("Country: Japan");
    expect(prompt).toContain("Current Show: NHK Newsline");
    expect(prompt).toContain("Genre: News");
    expect(prompt).toContain("Target Subtitle Language: Türkçe (tr)");
  });

  it("exposes 100+ global subtitle languages including the original 12", () => {
    expect(SUBTITLE_LANGUAGES.length).toBeGreaterThanOrEqual(100);
    const codes = SUBTITLE_LANGUAGES.map((l) => l.code);
    for (const c of ["tr", "en", "de", "fr", "es", "ar", "ru", "it", "pt", "ja", "ko", "nl", "az", "sw", "uk", "zh-CN", "zh-TW", "hi"]) {
      expect(codes).toContain(c);
    }
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("maps viewer country codes to primary languages", () => {
    expect(countryToViewerLanguage("TR")).toBe("tr");
    expect(countryToViewerLanguage("DE")).toBe("de");
    expect(countryToViewerLanguage("FR")).toBe("fr");
    expect(countryToViewerLanguage("JP")).toBe("ja");
    expect(countryToViewerLanguage("US")).toBe("en");
    expect(countryToViewerLanguage("GB")).toBe("en");
    expect(countryToViewerLanguage("AU")).toBe("en");
    expect(countryToViewerLanguage("SA")).toBe("ar");
    expect(countryToViewerLanguage("AE")).toBe("ar");
    expect(countryToViewerLanguage("EG")).toBe("ar");
    expect(countryToViewerLanguage("BR")).toBe("pt");
    expect(countryToViewerLanguage("PT")).toBe("pt");
    expect(countryToViewerLanguage("ES")).toBe("es");
    expect(countryToViewerLanguage("MX")).toBe("es");
    expect(countryToViewerLanguage("AR")).toBe("es");
    expect(countryToViewerLanguage("KR")).toBe("ko");
    expect(countryToViewerLanguage("CN")).toBe("zh-CN");
    expect(countryToViewerLanguage("RU")).toBe("ru");
    expect(countryToViewerLanguage("IN")).toBe("hi");
    expect(countryToViewerLanguage("AZ")).toBe("az");
  });

  it("prefers geo country over Accept-Language and falls back to the header", () => {
    expect(resolveViewerLanguage({ vercelCountry: "AZ", acceptLanguage: "en-US" })).toEqual({
      countryCode: "AZ",
      defaultLang: "az",
      source: "geo",
    });
    expect(resolveViewerLanguage({ acceptLanguage: "uk-UA,uk;q=0.9,en;q=0.8" })).toMatchObject({
      defaultLang: "uk",
      source: "header",
    });
  });

  it("normalizes language aliases and keeps Chinese variants distinct", () => {
    expect(normalizeSubtitleLang("zh-Hans")).toBe("zh-CN");
    expect(normalizeSubtitleLang("zh-TW")).toBe("zh-TW");
    expect(normalizeSubtitleLang("nb")).toBe("no");
    expect(toTranslateApiLang("zh-TW")).toBe("zh-TW");
    expect(getSubtitleLanguage("az").nativeLabel).toBe("Azərbaycanca");
    expect(getSubtitleLanguage("sw").englishLabel).toBe("Swahili");
  });

  it("persists subtitle preferences without resetting a manual language choice", () => {
    const raw = serializeSubtitlePrefs({
      enabled: true,
      targetLang: "az",
      dualLine: false,
      fontSize: "lg",
      userPickedLang: true,
    });
    const parsed = parseSubtitlePrefs(raw);
    expect(parsed).toEqual({
      enabled: true,
      targetLang: "az",
      dualLine: false,
      fontSize: "lg",
      userPickedLang: true,
    });
    expect(parseSubtitlePrefs("not-json")).toBeNull();
  });

  it("searches languages by native, Turkish, English name or ISO code", () => {
    expect(searchSubtitleLanguages("az").some((l) => l.code === "az")).toBe(true);
    expect(searchSubtitleLanguages("Kiswahili").some((l) => l.code === "sw")).toBe(true);
    expect(searchSubtitleLanguages("Ukraynaca").some((l) => l.code === "uk")).toBe(true);
    expect(searchSubtitleLanguages("").length).toBe(SUBTITLE_LANGUAGES.length);
  });
});
