export type PlatformId =
  | "ios"
  | "android"
  | "web"
  | "windows"
  | "macos"
  | "linux"
  | "chromeos"
  | "androidtv"
  | "tizen"
  | "webos"
  | "firetv";

export interface PlatformHint {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
}

export function detectPlatform(hint: PlatformHint): PlatformId {
  const ua = hint.userAgent || "";
  const plat = hint.platform || "";
  const touch = hint.maxTouchPoints || 0;

  if (/AFT[A-Z0-9]*|Fire TV|AmazonWebAppPlatform/i.test(ua)) return "firetv";
  if (/Tizen/i.test(ua)) return "tizen";
  if (/Web0S|webOS/i.test(ua)) return "webos";
  if (/Android/i.test(ua) && /(Android TV|GoogleTV|SMART-TV|SmartTV|BRAVIA|AFT)/i.test(ua)) return "androidtv";
  if (/Android TV|Google TV/i.test(ua)) return "androidtv";

  const iPadOs = /Macintosh/i.test(ua) && touch > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || iPadOs) return "ios";

  if (/Android/i.test(ua)) return "android";
  if (/CrOS/i.test(ua)) return "chromeos";
  if (/Windows/i.test(ua) || /Win/i.test(plat)) return "windows";
  if (/Mac OS X|Macintosh/i.test(ua) || /Mac/i.test(plat)) return "macos";
  if (/Linux/i.test(ua) || /Linux/i.test(plat)) return "linux";
  return "web";
}

export const PLATFORM_ORDER: PlatformId[] = [
  "ios",
  "android",
  "web",
  "windows",
  "macos",
  "linux",
  "chromeos",
  "androidtv",
  "tizen",
  "webos",
  "firetv",
];

export function orderPlatforms(detected: PlatformId): PlatformId[] {
  return [detected, ...PLATFORM_ORDER.filter((id) => id !== detected)];
}
