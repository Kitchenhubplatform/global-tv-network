import { NextRequest, NextResponse } from "next/server";
import {
  GEMINI_MODELS,
  buildBroadcastContextPrompt,
  getSubtitleLanguage,
  normalizeSubtitleLang,
  type BroadcastSubtitleContext,
} from "@/lib/subtitles";

export const runtime = "nodejs";
export const maxDuration = 25;

export async function POST(req: NextRequest) {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Sunucu tarafı AI ses dinleme için Vercel ortam değişkenine GOOGLE_GENERATIVE_AI_API_KEY eklenmelidir.",
        needsApiKey: true,
      },
      { status: 503 }
    );
  }

  try {
    let audioBase64 = "";
    let mimeType = "audio/webm";
    let sourceLang = "auto";
    let targetLang = "tr";
    let context: BroadcastSubtitleContext = {};

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("audio");
      if (file && typeof file !== "string") {
        const buf = Buffer.from(await file.arrayBuffer());
        audioBase64 = buf.toString("base64");
        mimeType = file.type || "audio/webm";
      }
      sourceLang = String(form.get("sourceLang") || "auto");
      targetLang = String(form.get("targetLang") || "tr");
      context = {
        country: String(form.get("country") || ""),
        channelName: String(form.get("channelName") || ""),
        programTitle: String(form.get("programTitle") || ""),
        programCategory: String(form.get("programCategory") || ""),
        programDescription: String(form.get("programDescription") || ""),
      };
    } else {
      const body = await req.json();
      audioBase64 = String(body.audioBase64 || "");
      mimeType = String(body.mimeType || "audio/webm");
      sourceLang = String(body.sourceLang || "auto");
      targetLang = String(body.targetLang || "tr");
      context = {
        country: body.country || body.context?.country || "",
        channelName: body.channelName || body.context?.channelName || "",
        programTitle: body.programTitle || body.context?.programTitle || "",
        programCategory: body.programCategory || body.context?.programCategory || "",
        programDescription: body.programDescription || body.context?.programDescription || "",
      };
    }

    if (!audioBase64 || audioBase64.length < 100) {
      return NextResponse.json({ error: "Geçerli ses parçası alınamadı." }, { status: 400 });
    }

    // Normalize codec suffix like "audio/webm;codecs=opus" -> "audio/webm"
    targetLang = normalizeSubtitleLang(targetLang) || "tr";
    if (sourceLang.toLowerCase() !== "auto") sourceLang = normalizeSubtitleLang(sourceLang) || "auto";

    const cleanMime = mimeType.split(";")[0].trim() || "audio/webm";
    const targetMeta = getSubtitleLanguage(targetLang);
    const ctxLine = buildBroadcastContextPrompt(
      context,
      sourceLang,
      `${targetMeta.nativeLabel} (${targetMeta.code})`
    );

    const prompt = [
      "You are a live television broadcast speech-to-subtitle engine.",
      ctxLine ? `Broadcast context: ${ctxLine}` : "",
      `Listen carefully to this short live TV audio clip. Transcribe any clear speech in its original language AND translate it naturally into ${targetMeta.nativeLabel} (${targetMeta.code}).`,
      "If there is only silence, music, or unintelligible noise, return empty strings with confidence 0.",
      "Never invent dialogue. Return ONLY strict JSON with keys: original, translated, detectedLang, confidence (0 to 1).",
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
              contents: [
                {
                  parts: [
                    { inlineData: { mimeType: cleanMime, data: audioBase64 } },
                    { text: prompt },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 320,
                responseMimeType: "application/json",
              },
            }),
            signal: AbortSignal.timeout(14000),
          }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (!jsonMatch) continue;
        const parsed = JSON.parse(jsonMatch[0]);
        return NextResponse.json({
          original: String(parsed.original || "").trim(),
          translated: String(parsed.translated || "").trim(),
          detectedLang: String(parsed.detectedLang || sourceLang || "auto"),
          confidence: Number(parsed.confidence ?? 0.8),
          model,
        });
      } catch {
        continue;
      }
    }

    return NextResponse.json(
      { error: "AI ses transkripsiyonu şu an yanıt vermedi." },
      { status: 502 }
    );
  } catch {
    return NextResponse.json({ error: "Ses verisi işlenemedi." }, { status: 400 });
  }
}
