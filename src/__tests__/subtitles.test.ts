import { describe, it, expect } from "vitest";
import {
  SUBTITLE_LANGUAGES,
  isYouTubeEmbedUrl,
  buildYouTubeEmbedUrl,
  detectBroadcastLanguage,
  buildBroadcastContextPrompt,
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

  it("exposes all 12 required subtitle target languages", () => {
    const codes = SUBTITLE_LANGUAGES.map((l) => l.code);
    for (const c of ["tr", "en", "de", "fr", "es", "ar", "ru", "it", "pt", "ja", "ko", "nl"]) {
      expect(codes).toContain(c);
    }
  });
});
