import { describe, it, expect } from "vitest";
import { detectPlatform, orderPlatforms } from "@/lib/platform";

describe("platform detection", () => {
  it("detects phones and tablets", () => {
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" })).toBe("ios");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", maxTouchPoints: 5 })).toBe("ios");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120.0 Mobile" })).toBe("android");
  });

  it("detects desktop systems", () => {
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0" })).toBe("windows");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", maxTouchPoints: 0 })).toBe("macos");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0" })).toBe("linux");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) Chrome/120.0" })).toBe("chromeos");
  });

  it("detects TV platforms before generic Android or Linux", () => {
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36" })).toBe("firetv");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (Linux; Android 11; SHIELD Android TV) Chrome/120.0" })).toBe("androidtv");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (SMART-TV; Linux; Tizen 6.5) AppleWebKit/537.36" })).toBe("tizen");
    expect(detectPlatform({ userAgent: "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36" })).toBe("webos");
  });

  it("puts the detected platform first", () => {
    const ordered = orderPlatforms("windows");
    expect(ordered[0]).toBe("windows");
    expect(new Set(ordered).size).toBe(ordered.length);
    expect(ordered).toContain("firetv");
  });
});
