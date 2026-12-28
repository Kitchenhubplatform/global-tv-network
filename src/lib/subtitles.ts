export interface SubtitleLanguage {
  code: string;
  label: string;
  nativeLabel: string;
  flag: string;
  bcp47: string;
}

export const SUBTITLE_LANGUAGES: SubtitleLanguage[] = [
  { code: "tr", label: "Türkçe", nativeLabel: "Türkçe", flag: "🇹🇷", bcp47: "tr-TR" },
  { code: "en", label: "İngilizce", nativeLabel: "English", flag: "🇬🇧", bcp47: "en-US" },
  { code: "de", label: "Almanca", nativeLabel: "Deutsch", flag: "🇩🇪", bcp47: "de-DE" },
  { code: "fr", label: "Fransızca", nativeLabel: "Français", flag: "🇫🇷", bcp47: "fr-FR" },
  { code: "es", label: "İspanyolca", nativeLabel: "Español", flag: "🇪🇸", bcp47: "es-ES" },
  { code: "ar", label: "Arapça", nativeLabel: "العربية", flag: "🇸🇦", bcp47: "ar-SA" },
  { code: "ru", label: "Rusça", nativeLabel: "Русский", flag: "🇷🇺", bcp47: "ru-RU" },
  { code: "it", label: "İtalyanca", nativeLabel: "Italiano", flag: "🇮🇹", bcp47: "it-IT" },
  { code: "pt", label: "Portekizce", nativeLabel: "Português", flag: "🇧🇷", bcp47: "pt-BR" },
  { code: "ja", label: "Japonca", nativeLabel: "日本語", flag: "🇯🇵", bcp47: "ja-JP" },
  { code: "ko", label: "Korece", nativeLabel: "한국어", flag: "🇰🇷", bcp47: "ko-KR" },
  { code: "nl", label: "Felemenkçe", nativeLabel: "Nederlands", flag: "🇳🇱", bcp47: "nl-NL" },
];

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
  AZ: "tr",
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
  return (
    SUBTITLE_LANGUAGES.find((l) => l.code === code.toLowerCase()) ||
    SUBTITLE_LANGUAGES[0]
  );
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
