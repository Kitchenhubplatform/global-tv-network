import { NextRequest, NextResponse } from "next/server";
import {
  GEMINI_MODELS,
  buildBroadcastContextPrompt,
  getSubtitleLanguage,
  normalizeSubtitleLang,
  toTranslateApiLang,
  type BroadcastSubtitleContext,
} from "@/lib/subtitles";

export const runtime = "nodejs";
export const maxDuration = 20;

interface TranslateBody {
  text?: string;
  sourceLang?: string;
  targetLang?: string;
  context?: BroadcastSubtitleContext;
}

async function translateWithGemini(
  text: string,
  sourceLang: string,
  targetLang: string,
  context?: BroadcastSubtitleContext
): Promise<{ translated: string; model: string } | null> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) return null;

  const targetMeta = getSubtitleLanguage(targetLang);
  const ctxLine = buildBroadcastContextPrompt(context, sourceLang, `${targetMeta.nativeLabel} (${targetMeta.code})`);
  const prompt = [
    "You are a real-time live TV broadcast subtitle translator.",
    ctxLine ? `Broadcast context: ${ctxLine}` : "",
    `Translate the following live broadcast text naturally and concisely into ${targetMeta.nativeLabel} (${targetMeta.code}).`,
    "Keep proper names, news terms, and show titles accurate. Return ONLY the translated subtitle text, with no quotes, markdown, or explanation.",
    "",
    text,
  ]
    .filter(Boolean)
    .join("\n");

  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 256 },
          }),
          signal: AbortSignal.timeout(8000),
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (out) return { translated: out.replace(/^["']|["']$/g, ""), model };
    } catch {
      continue;
    }
  }
  return null;
}

async function translateWithFallback(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string | null> {
  const sl = sourceLang && sourceLang !== "auto" ? toTranslateApiLang(sourceLang) : "auto";
  const tl = toTranslateApiLang(targetLang);

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.[0])) {
        const joined = data[0].map((seg: unknown[]) => (typeof seg?.[0] === "string" ? seg[0] : "")).join("").trim();
        if (joined) return joined;
      }
    }
  } catch {
    // try next fallback
  }

  try {
    const pair = `${sl === "auto" ? "en" : sl}|${tl}`;
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (res.ok) {
      const data = await res.json();
      const out = data?.responseData?.translatedText?.trim();
      if (out) return out;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as TranslateBody;
    const text = (body.text || "").trim().slice(0, 1200);
    const rawTarget = (body.targetLang || "tr").trim();
    const targetLang = normalizeSubtitleLang(rawTarget) || "tr";
    const rawSource = (body.sourceLang || "auto").trim();
    const sourceLang = rawSource.toLowerCase() === "auto" ? "auto" : normalizeSubtitleLang(rawSource) || "auto";

    if (!text) {
      return NextResponse.json({ error: "Çevrilecek metin boş olamaz." }, { status: 400 });
    }

    if (sourceLang !== "auto" && sourceLang === targetLang) {
      return NextResponse.json({
        original: text,
        translated: text,
        sourceLang,
        targetLang,
        provider: "passthrough",
      });
    }

    const gemini = await translateWithGemini(text, sourceLang, targetLang, body.context);
    if (gemini) {
      return NextResponse.json({
        original: text,
        translated: gemini.translated,
        sourceLang,
        targetLang,
        provider: "gemini",
        model: gemini.model,
      });
    }

    const fallback = await translateWithFallback(text, sourceLang, targetLang);
    if (fallback) {
      return NextResponse.json({
        original: text,
        translated: fallback,
        sourceLang,
        targetLang,
        provider: "fallback",
      });
    }

    return NextResponse.json(
      { error: "Altyazı çeviri servisi şu an yanıt vermiyor." },
      { status: 502 }
    );
  } catch {
    return NextResponse.json({ error: "Geçersiz çeviri isteği." }, { status: 400 });
  }
}
