import {
  SUBTITLE_LANGUAGES,
  POPULAR_SUBTITLE_CODES,
  type SubtitleLanguage,
  type LanguageRegion,
} from "./subtitle-languages";

export { SUBTITLE_LANGUAGES, POPULAR_SUBTITLE_CODES };
export type { SubtitleLanguage, LanguageRegion };

export const GEMINI_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
];

export interface BroadcastSubtitleContext {
  country?: string | null;
  channelName?: string | null;
  programTitle?: string | null;
  programCategory?: string | null;
  programDescription?: string | null;
}

export function isYouTubeEmbedUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return (
      (u.hostname === "www.youtube.com" ||
        u.hostname === "youtube.com" ||
        u.hostname === "www.youtube-nocookie.com") &&
      u.pathname.startsWith("/embed/")
    );
  } catch {
    return false;
  }
}

export function buildYouTubeEmbedUrl(
  baseUrl: string,
  opts: {
    autoplay?: boolean;
    muted?: boolean;
    ccEnabled?: boolean;
    targetLang?: string;
  } = {}
): string {
  try {
    const u = new URL(baseUrl);
    u.searchParams.set("autoplay", opts.autoplay === false ? "0" : "1");
    u.searchParams.set("mute", opts.muted ? "1" : "0");
    u.searchParams.set("playsinline", "1");
    u.searchParams.set("rel", "0");
    u.searchParams.set("modestbranding", "1");
    if (opts.ccEnabled) {
      const lang = (opts.targetLang || "tr").toLowerCase().slice(0, 5);
      u.searchParams.set("cc_load_policy", "1");
      u.searchParams.set("cc_lang_pref", lang);
      u.searchParams.set("hl", lang);
    } else {
      u.searchParams.delete("cc_load_policy");
      u.searchParams.delete("cc_lang_pref");
    }
    return u.toString();
  } catch {
    return baseUrl;
  }
}

const LANG_NAME_MAP: Record<string, string> = {
  turkish: "tr",
  türkçe: "tr",
  english: "en",
  german: "de",
  deutsch: "de",
  french: "fr",
  français: "fr",
  spanish: "es",
  español: "es",
  arabic: "ar",
  russian: "ru",
  italian: "it",
  portuguese: "pt",
  japanese: "ja",
  korean: "ko",
  dutch: "nl",
};

const COUNTRY_LANG_MAP: Record<string, string> = {
  TR: "tr",
  AZ: "az",
  US: "en",
  GB: "en",
  CA: "en",
  AU: "en",
  NZ: "en",
  IE: "en",
  SG: "en",
  IN: "en",
  DE: "de",
  AT: "de",
  CH: "de",
  FR: "fr",
  BE: "fr",
  ES: "es",
  AR: "es",
  MX: "es",
  CO: "es",
  CL: "es",
  QA: "ar",
  AE: "ar",
  SA: "ar",
  EG: "ar",
  RU: "ru",
  IT: "it",
  BR: "pt",
  PT: "pt",
  JP: "ja",
  KR: "ko",
  NL: "nl",
};

export function detectBroadcastLanguage(
  countryCode?: string | null,
  channelLanguage?: string | null
): SubtitleLanguage {
  const normLang = (channelLanguage || "").trim().toLowerCase();
  let code = "";
  if (normLang) {
    if (LANG_NAME_MAP[normLang]) {
      code = LANG_NAME_MAP[normLang];
    } else {
      for (const [k, v] of Object.entries(LANG_NAME_MAP)) {
        if (normLang.includes(k)) {
          code = v;
          break;
        }
      }
    }
  }
  if (!code && countryCode) {
    code = COUNTRY_LANG_MAP[countryCode.toUpperCase()] || "en";
  }
  return (
    SUBTITLE_LANGUAGES.find((l) => l.code === code) ||
    SUBTITLE_LANGUAGES.find((l) => l.code === "en")!
  );
}

export function getSubtitleLanguage(code: string): SubtitleLanguage {
  const normalized = normalizeSubtitleLang(code);
  const found = SUBTITLE_LANGUAGES.find((l) => l.code.toLowerCase() === normalized.toLowerCase());
  if (found) return found;
  return {
    code: normalized || "en",
    label: normalized || "en",
    nativeLabel: normalized || "en",
    englishLabel: normalized || "en",
    flag: "🌐",
    bcp47: normalized || "en",
    region: "Küresel",
  };
}

export function buildBroadcastContextPrompt(
  ctx: BroadcastSubtitleContext | undefined,
  sourceLang?: string,
  targetLang?: string
): string {
  const parts: string[] = [];
  if (ctx?.channelName) parts.push(`Channel: ${ctx.channelName}`);
  if (ctx?.country) parts.push(`Country: ${ctx.country}`);
  if (ctx?.programTitle) parts.push(`Current Show: ${ctx.programTitle}`);
  if (ctx?.programCategory) parts.push(`Genre: ${ctx.programCategory}`);
  if (ctx?.programDescription) {
    parts.push(`Show Synopsis: ${ctx.programDescription.slice(0, 220)}`);
  }
  if (sourceLang) parts.push(`Expected Broadcast Language: ${sourceLang}`);
  if (targetLang) parts.push(`Target Subtitle Language: ${targetLang}`);
  return parts.join(" | ");
}

const LANG_ALIASES: Record<string, string> = {
  "zh": "zh-CN",
  "zh-cn": "zh-CN",
  "zh-hans": "zh-CN",
  "zh-sg": "zh-CN",
  "zh-tw": "zh-TW",
  "zh-hk": "zh-TW",
  "zh-hant": "zh-TW",
  "zh-mo": "zh-TW",
  "nb": "no",
  "nn": "no",
  "iw": "he",
  "in": "id",
  "tl": "fil",
  "ji": "yi",
  "pt-br": "pt",
  "pt-pt": "pt",
};

export function normalizeSubtitleLang(code: string | null | undefined): string {
  const raw = (code || "").trim().replace(/_/g, "-");
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (LANG_ALIASES[lower]) return LANG_ALIASES[lower];
  const exact = SUBTITLE_LANGUAGES.find((l) => l.code.toLowerCase() === lower);
  if (exact) return exact.code;
  const base = lower.split("-")[0];
  if (LANG_ALIASES[base]) return LANG_ALIASES[base];
  const baseMatch = SUBTITLE_LANGUAGES.find((l) => l.code.toLowerCase() === base);
  if (baseMatch) return baseMatch.code;
  return "";
}

export function isSupportedSubtitleLang(code: string | null | undefined): boolean {
  return Boolean(normalizeSubtitleLang(code));
}

/** Translation API language tag. Keeps zh-CN / zh-TW distinct. */
export function toTranslateApiLang(code: string | null | undefined): string {
  const normalized = normalizeSubtitleLang(code);
  if (!normalized) return "auto";
  if (normalized === "zh-CN") return "zh-CN";
  if (normalized === "zh-TW") return "zh-TW";
  if (normalized === "ckb") return "ckb";
  if (normalized === "fil") return "tl";
  return normalized;
}

/** Primary language of the viewer's country (ISO 3166-1 alpha-2 -> subtitle code). */
export const VIEWER_COUNTRY_LANG: Record<string, string> = {
  TR: "tr", CY: "el", AZ: "az",
  US: "en", GB: "en", AU: "en", NZ: "en", IE: "en", CA: "en", SG: "en", ZA: "en",
  NG: "en", KE: "sw", GH: "en", JM: "en", PH: "fil",
  DE: "de", AT: "de", CH: "de", LI: "de",
  FR: "fr", BE: "nl", LU: "fr", MC: "fr",
  ES: "es", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es", VE: "es", EC: "es",
  UY: "es", PY: "es", BO: "es", CR: "es", PA: "es", GT: "es", HN: "es", SV: "es",
  NI: "es", CU: "es", DO: "es", PR: "es",
  IT: "it", SM: "it", VA: "it",
  PT: "pt", BR: "pt", AO: "pt", MZ: "pt",
  NL: "nl",
  RU: "ru", BY: "be", UA: "uk",
  PL: "pl", CZ: "cs", SK: "sk", HU: "hu", RO: "ro", MD: "ro", BG: "bg",
  GR: "el", RS: "sr", HR: "hr", BA: "bs", SI: "sl", MK: "mk", AL: "sq", XK: "sq",
  SE: "sv", NO: "no", DK: "da", FI: "fi", IS: "is", EE: "et", LV: "lv", LT: "lt",
  MT: "mt",
  JP: "ja", KR: "ko", KP: "ko", CN: "zh-CN", TW: "zh-TW", HK: "zh-TW", MO: "zh-TW",
  IN: "hi", PK: "ur", BD: "bn", LK: "si", NP: "ne", BT: "dz", MV: "dv",
  TH: "th", VN: "vi", ID: "id", MY: "ms", BN: "ms", KH: "km", LA: "lo", MM: "my",
  MN: "mn", KZ: "kk", UZ: "uz", TM: "tk", KG: "ky", TJ: "tg", GE: "ka", AM: "hy",
  AF: "ps", IR: "fa", IQ: "ar", SA: "ar", AE: "ar", QA: "ar", KW: "ar", BH: "ar",
  OM: "ar", YE: "ar", JO: "ar", LB: "ar", SY: "ar", PS: "ar", EG: "ar", LY: "ar",
  TN: "ar", DZ: "ar", MA: "ar", SD: "ar", MR: "ar",
  IL: "he",
  ET: "am", SO: "so", ER: "ti", TZ: "sw", UG: "en", RW: "rw", BI: "fr",
  CD: "fr", CG: "fr", CM: "fr", CI: "fr", SN: "fr", ML: "fr", BF: "fr", NE: "fr",
  TD: "fr", GA: "fr", GN: "fr", BJ: "fr", TG: "fr", MG: "mg", MU: "en",
  ZW: "en", ZM: "en", BW: "en", NA: "en", MW: "ny", LS: "st", SZ: "en",
  HT: "ht",
  FJ: "fj", WS: "sm", TO: "to",
};

export function countryToViewerLanguage(countryCode: string | null | undefined): string {
  const cc = (countryCode || "").trim().toUpperCase();
  if (!cc || cc === "XX" || cc === "T1") return "";
  return VIEWER_COUNTRY_LANG[cc] || "";
}

export function languageFromAcceptLanguage(header: string | null | undefined): string {
  if (!header) return "";
  const parts = header.split(",").map((p) => p.split(";")[0].trim()).filter(Boolean);
  for (const part of parts) {
    const normalized = normalizeSubtitleLang(part);
    if (normalized) return normalized;
  }
  return "";
}

export interface GeoLanguageResult {
  countryCode: string | null;
  defaultLang: string;
  source: "geo" | "header";
}

export function resolveViewerLanguage(input: {
  vercelCountry?: string | null;
  cfCountry?: string | null;
  acceptLanguage?: string | null;
}): GeoLanguageResult {
  const geoCountry = (input.vercelCountry || input.cfCountry || "").trim().toUpperCase();
  const fromGeo = countryToViewerLanguage(geoCountry);
  if (fromGeo) {
    return { countryCode: geoCountry, defaultLang: fromGeo, source: "geo" };
  }
  const fromHeader = languageFromAcceptLanguage(input.acceptLanguage);
  if (fromHeader) {
    return {
      countryCode: geoCountry && geoCountry !== "XX" ? geoCountry : null,
      defaultLang: fromHeader,
      source: "header",
    };
  }
  return {
    countryCode: geoCountry && geoCountry !== "XX" ? geoCountry : null,
    defaultLang: "tr",
    source: "header",
  };
}

export const SUBTITLE_PREFS_KEY = "gtv_subtitle_prefs_v1";

export type SubtitleFontSizePref = "sm" | "md" | "lg";

export interface SubtitlePrefs {
  enabled: boolean;
  targetLang: string;
  dualLine: boolean;
  fontSize: SubtitleFontSizePref;
  userPickedLang: boolean;
}

export const DEFAULT_SUBTITLE_PREFS: SubtitlePrefs = {
  enabled: false,
  targetLang: "tr",
  dualLine: true,
  fontSize: "md",
  userPickedLang: false,
};

export function parseSubtitlePrefs(raw: string | null | undefined): SubtitlePrefs | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<SubtitlePrefs>;
    const lang = normalizeSubtitleLang(data.targetLang) || DEFAULT_SUBTITLE_PREFS.targetLang;
    const fontSize: SubtitleFontSizePref =
      data.fontSize === "sm" || data.fontSize === "lg" || data.fontSize === "md"
        ? data.fontSize
        : "md";
    return {
      enabled: Boolean(data.enabled),
      targetLang: lang,
      dualLine: data.dualLine !== false,
      fontSize,
      userPickedLang: Boolean(data.userPickedLang),
    };
  } catch {
    return null;
  }
}

export function serializeSubtitlePrefs(prefs: SubtitlePrefs): string {
  return JSON.stringify({
    enabled: Boolean(prefs.enabled),
    targetLang: normalizeSubtitleLang(prefs.targetLang) || prefs.targetLang,
    dualLine: Boolean(prefs.dualLine),
    fontSize: prefs.fontSize,
    userPickedLang: Boolean(prefs.userPickedLang),
  });
}

export function searchSubtitleLanguages(query: string): SubtitleLanguage[] {
  const q = query.trim().toLocaleLowerCase("tr");
  const sorted = [...SUBTITLE_LANGUAGES].sort((a, b) =>
    a.nativeLabel.localeCompare(b.nativeLabel, "tr")
  );
  if (!q) return sorted;
  return sorted.filter((l) => {
    const hay = [l.code, l.label, l.nativeLabel, l.englishLabel, l.region]
      .join(" ")
      .toLocaleLowerCase("tr");
    return hay.includes(q);
  });
}
