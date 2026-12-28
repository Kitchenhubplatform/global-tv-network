"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import type Hls from "hls.js";
import {
  Captions,
  Languages,
  Mic,
  MonitorSpeaker,
  Square,
  Sparkles,
  Search,
  X,
} from "lucide-react";
import type { Channel, EpgProgram } from "@/lib/types";
import {
  POPULAR_SUBTITLE_CODES,
  SUBTITLE_LANGUAGES,
  detectBroadcastLanguage,
  getSubtitleLanguage,
  searchSubtitleLanguages,
} from "@/lib/subtitles";

export type SubtitleFontSize = "sm" | "md" | "lg";
export type SubtitleEngineState =
  | "off"
  | "youtube"
  | "hls"
  | "ai-capture"
  | "ai-tab"
  | "speech-mic"
  | "waiting";

export interface ActiveCaption {
  original: string;
  translated: string;
}

export interface TranslatedEpgInfo {
  title: string;
  description: string;
}

interface LiveSubtitlesProps {
  channel: Channel | null;
  currentProgram: EpgProgram | null;
  isYouTube: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  hlsRef: React.RefObject<Hls | null>;
  hlsReadyNonce: number;
  ccEnabled: boolean;
  onToggleCc: (enabled: boolean) => void;
  targetLang: string;
  onChangeTargetLang: (lang: string) => void;
  dualLine: boolean;
  onToggleDualLine: () => void;
  fontSize: SubtitleFontSize;
  onChangeFontSize: (s: SubtitleFontSize) => void;
  onCaptionChange: (cap: ActiveCaption | null) => void;
  onTranslatedEpgChange: (info: TranslatedEpgInfo | null) => void;
  userPickedLang?: boolean;
  geoCountry?: string | null;
  geoLang?: string | null;
  onUseGeoLanguage?: () => void;
}

// Browser Web Speech API minimal typing
interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const epgTranslationCache = new Map<string, TranslatedEpgInfo>();

export default function LiveSubtitles({
  channel,
  currentProgram,
  isYouTube,
  videoRef,
  hlsRef,
  hlsReadyNonce,
  ccEnabled,
  onToggleCc,
  targetLang,
  onChangeTargetLang,
  dualLine,
  onToggleDualLine,
  fontSize,
  onChangeFontSize,
  onCaptionChange,
  onTranslatedEpgChange,
  userPickedLang = false,
  geoCountry = null,
  geoLang = null,
  onUseGeoLanguage,
}: LiveSubtitlesProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [langQuery, setLangQuery] = useState("");
  const [engine, setEngine] = useState<SubtitleEngineState>("off");
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [corsBlocked, setCorsBlocked] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunkTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const lastCueRef = useRef<string>("");

  const detectedLang = detectBroadcastLanguage(
    channel?.country_code,
    channel?.language
  );
  const targetMeta = getSubtitleLanguage(targetLang);

  const broadcastContext = useCallback(
    () => ({
      country: channel?.country_name || channel?.country_code || "",
      channelName: channel?.name || "",
      programTitle: currentProgram?.title || "",
      programCategory: currentProgram?.category || "",
      programDescription: currentProgram?.description || "",
    }),
    [channel, currentProgram]
  );

  const translateText = useCallback(
    async (text: string, srcCode: string): Promise<string | null> => {
      const clean = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (!clean) return null;
      if (srcCode === targetLang) return clean;
      try {
        const res = await fetch("/api/subtitles/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: clean,
            sourceLang: srcCode,
            targetLang,
            context: broadcastContext(),
          }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data.translated || null;
      } catch {
        return null;
      }
    },
    [targetLang, broadcastContext]
  );

  const stopAllCapture = useCallback(() => {
    if (chunkTimerRef.current) {
      clearInterval(chunkTimerRef.current);
      chunkTimerRef.current = null;
    }
    if (recorderRef.current) {
      try {
        if (recorderRef.current.state !== "inactive") recorderRef.current.stop();
      } catch {
        // ignore
      }
      recorderRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
  }, []);

  // 1) Translated EPG Broadcast Context Strip (cached per program + targetLang)
  useEffect(() => {
    if (!ccEnabled || !currentProgram?.title) {
      onTranslatedEpgChange(null);
      return;
    }
    const cacheKey = `${currentProgram.id}:${targetLang}`;
    const cached = epgTranslationCache.get(cacheKey);
    if (cached) {
      onTranslatedEpgChange(cached);
      return;
    }

    let cancelled = false;
    (async () => {
      const shortDesc = (currentProgram.description || "").trim().slice(0, 140);
      const [tTitle, tDesc] = await Promise.all([
        translateText(currentProgram.title, detectedLang.code),
        shortDesc ? translateText(shortDesc, detectedLang.code) : Promise.resolve(""),
      ]);
      if (cancelled) return;
      const info: TranslatedEpgInfo = {
        title: tTitle || currentProgram.title,
        description: tDesc || shortDesc,
      };
      epgTranslationCache.set(cacheKey, info);
      onTranslatedEpgChange(info);
    })();

    return () => {
      cancelled = true;
    };
  }, [ccEnabled, currentProgram, targetLang, detectedLang.code, translateText, onTranslatedEpgChange]);

  // Helper to send a recorded audio blob to /api/subtitles/transcribe
  const sendAudioChunk = useCallback(
    async (blob: Blob) => {
      if (blob.size < 1200) return;
      try {
        const fd = new FormData();
        fd.append("audio", blob, "chunk.webm");
        fd.append("sourceLang", detectedLang.code);
        fd.append("targetLang", targetLang);
        const ctx = broadcastContext();
        fd.append("country", ctx.country);
        fd.append("channelName", ctx.channelName);
        fd.append("programTitle", ctx.programTitle);
        fd.append("programCategory", ctx.programCategory);
        fd.append("programDescription", ctx.programDescription);

        const res = await fetch("/api/subtitles/transcribe", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) {
          if (data?.needsApiKey) {
            setStatusNote(
              "Sunucu AI ses anahtarı tanımlı değil; tarayıcı mikrofon modunu veya YouTube/HLS altyazısını kullanabilirsiniz."
            );
            stopAllCapture();
            setEngine("waiting");
          }
          return;
        }
        if (data.translated || data.original) {
          onCaptionChange({
            original: data.original || "",
            translated: data.translated || data.original || "",
          });
        }
      } catch {
        // transient network error
      }
    },
    [detectedLang.code, targetLang, broadcastContext, onCaptionChange, stopAllCapture]
  );

  // Start rolling 5-second MediaRecorder on a MediaStream
  const startRollingRecorder = useCallback(
    (stream: MediaStream, mode: "ai-capture" | "ai-tab") => {
      stopAllCapture();
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        setStatusNote("Ses kanalı yakalanamadı. Lütfen 'Sekme sesini paylaş' seçeneğini işaretleyin.");
        setEngine("waiting");
        return;
      }
      const audioOnly = new MediaStream(audioTracks);
      mediaStreamRef.current = audioOnly;
      setEngine(mode);
      setStatusNote(
        mode === "ai-tab"
          ? "Sekme sesi 5 sn'lik bloklarla AI tarafından canlı çevriliyor..."
          : "Yayın sesi AI ile canlı altyazıya dönüştürülüyor..."
      );

      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";

      const recordCycle = () => {
        if (!mediaStreamRef.current || mediaStreamRef.current.getAudioTracks().every((t) => t.readyState === "ended")) {
          stopAllCapture();
          setEngine("waiting");
          return;
        }
        try {
          const rec = new MediaRecorder(mediaStreamRef.current, { mimeType: mime });
          const chunks: BlobPart[] = [];
          rec.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
          };
          rec.onstop = () => {
            if (chunks.length > 0) {
              const blob = new Blob(chunks, { type: mime });
              sendAudioChunk(blob);
            }
          };
          recorderRef.current = rec;
          rec.start();
          setTimeout(() => {
            try {
              if (rec.state === "recording") rec.stop();
            } catch {
              // ignore
            }
          }, 4800);
        } catch {
          setStatusNote("Tarayıcı ses kaydı başlatılamadı.");
          stopAllCapture();
          setEngine("waiting");
        }
      };

      recordCycle();
      chunkTimerRef.current = setInterval(recordCycle, 5100);
    },
    [stopAllCapture, sendAudioChunk]
  );

  // 2) Main caption engine effect (YouTube native CC, HLS native WebVTT/CEA-608, or video.captureStream)
  useEffect(() => {
    stopAllCapture();
    onCaptionChange(null);
    setStatusNote(null);
    setCorsBlocked(false);

    if (!ccEnabled || !channel) {
      setEngine("off");
      return;
    }

    if (isYouTube) {
      setEngine("youtube");
      setStatusNote(
        `YouTube Canlı otomatik altyazısı ${targetMeta.label} (${targetMeta.code}) için etkinleştirildi.`
      );
      return;
    }

    const video = videoRef.current;
    if (!video) {
      setEngine("waiting");
      return;
    }

    // Check HLS embedded subtitle tracks (WebVTT / CEA-608)
    const hls = hlsRef.current;
    if (hls && hls.subtitleTracks && hls.subtitleTracks.length > 0) {
      hls.subtitleTrack = 0;
    }

    const textTracks = video.textTracks;
    let attachedTrack: TextTrack | null = null;
    const handleCueChange = async () => {
      if (!attachedTrack?.activeCues || attachedTrack.activeCues.length === 0) return;
      const cue = attachedTrack.activeCues[0] as VTTCue;
      const rawText = (cue.text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (!rawText || rawText === lastCueRef.current) return;
      lastCueRef.current = rawText;
      const translated = await translateText(rawText, detectedLang.code);
      onCaptionChange({
        original: rawText,
        translated: translated || rawText,
      });
    };

    if (textTracks && textTracks.length > 0) {
      for (let i = 0; i < textTracks.length; i++) {
        const t = textTracks[i];
        if (t.kind === "subtitles" || t.kind === "captions") {
          attachedTrack = t;
          t.mode = "hidden";
          t.addEventListener("cuechange", handleCueChange);
          break;
        }
      }
    }

    if (attachedTrack) {
      setEngine("hls");
      setStatusNote("HLS gömülü altyazı akışı canlı çevriliyor.");
      return () => {
        attachedTrack?.removeEventListener("cuechange", handleCueChange);
      };
    }

    // No embedded HLS captions -> attempt video.captureStream() (may be blocked by CORS)
    try {
      const capFn =
        (video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream })
          .captureStream ||
        (video as HTMLVideoElement & { mozCaptureStream?: () => MediaStream }).mozCaptureStream;
      if (capFn) {
        const stream = capFn.call(video);
        if (stream && stream.getAudioTracks().length > 0) {
          startRollingRecorder(stream, "ai-capture");
          return () => stopAllCapture();
        }
      }
      setCorsBlocked(true);
      setEngine("waiting");
      setStatusNote(
        "Bu yayında gömülü altyazı yok ve tarayıcı CORS koruması otomatik ses yakalamayı engelliyor. Aşağıdan tek tıkla sekme sesini veya mikrofonu dinleyebilirsiniz."
      );
    } catch {
      setCorsBlocked(true);
      setEngine("waiting");
      setStatusNote(
        "Yayıncı CORS politikası nedeniyle otomatik ses yakalama engellendi. Tek tıkla 'Sekme Sesini Dinle' veya 'Mikrofonla Dinle' kullanın."
      );
    }

    return () => {
      stopAllCapture();
    };
  }, [
    ccEnabled,
    channel,
    isYouTube,
    hlsReadyNonce,
    targetLang,
    targetMeta.code,
    targetMeta.label,
    detectedLang.code,
    videoRef,
    hlsRef,
    translateText,
    onCaptionChange,
    startRollingRecorder,
    stopAllCapture,
  ]);

  // 1-click Tab Audio Capture (getDisplayMedia)
  const handleStartTabAudio = async () => {
    try {
      setStatusNote(null);
      const stream = await navigator.mediaDevices.getDisplayMedia({
        audio: true,
        video: true,
      });
      // Immediately stop video tracks; we only need live tab audio
      stream.getVideoTracks().forEach((t) => t.stop());
      startRollingRecorder(stream, "ai-tab");
    } catch {
      setStatusNote("Sekme ses paylaşımı iptal edildi veya tarayıcı desteklemiyor.");
    }
  };

  // 1-click Microphone Live Speech Recognition -> /api/subtitles/translate
  const handleStartMic = async () => {
    stopAllCapture();
    setStatusNote(null);

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SR) {
      try {
        const rec = new SR();
        rec.lang = detectedLang.bcp47;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = async (ev) => {
          const lastIdx = ev.results.length - 1;
          if (lastIdx < 0) return;
          const res = ev.results[lastIdx];
          const transcript = (res[0]?.transcript || "").trim();
          if (!transcript) return;
          if (res.isFinal) {
            const translated = await translateText(transcript, detectedLang.code);
            onCaptionChange({
              original: transcript,
              translated: translated || transcript,
            });
          } else {
            onCaptionChange({
              original: transcript,
              translated: detectedLang.code === targetLang ? transcript : "...",
            });
          }
        };
        rec.onerror = () => {
          setStatusNote("Mikrofon dinleme izni verilmedi veya kesildi.");
          setEngine("waiting");
        };
        rec.onend = () => {
          if (recognitionRef.current === rec) {
            setEngine("waiting");
          }
        };
        recognitionRef.current = rec;
        rec.start();
        setEngine("speech-mic");
        setStatusNote(`Mikrofon dinleniyor (${detectedLang.label} → ${targetMeta.label})...`);
        return;
      } catch {
        // fall through to getUserMedia
      }
    }

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      startRollingRecorder(micStream, "ai-tab");
    } catch {
      setStatusNote("Mikrofon erişimi alınamadı.");
    }
  };

  if (!channel) return null;

  const badgeMap: Record<SubtitleEngineState, { label: string; cls: string }> = {
    off: { label: "Altyazı Kapalı", cls: "bg-white/5 text-slate-400 border-white/10" },
    youtube: { label: "YouTube Canlı CC", cls: "bg-rose-500/20 text-rose-200 border-rose-400/35" },
    hls: { label: "HLS Altyazı", cls: "bg-emerald-500/20 text-emerald-200 border-emerald-400/35" },
    "ai-capture": { label: "AI Canlı Çeviri", cls: "bg-cyan-500/20 text-cyan-200 border-cyan-400/40" },
    "ai-tab": { label: "AI Canlı Çeviri", cls: "bg-cyan-500/20 text-cyan-200 border-cyan-400/40" },
    "speech-mic": { label: "AI Canlı Çeviri", cls: "bg-emerald-500/20 text-emerald-200 border-emerald-400/35" },
    waiting: { label: "Ses Dinleme Bekleniyor", cls: "bg-amber-500/15 text-amber-200 border-amber-400/35" },
  };
  const badge = badgeMap[engine];

  return (
    <div className="gtv-subtitle-controls mt-2.5 glass-panel rounded-xl px-3 py-2.5 border border-sky-400/20 space-y-2">
      {/* Row 1: Auto-Detection Pill + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Auto-Detection Pill */}
        <div className="flex items-center gap-1.5 min-w-0 text-[11px] bg-slate-950/60 border border-white/10 rounded-lg px-2.5 py-1">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="text-slate-400 shrink-0">Algılanan:</span>
          <span className="text-white font-semibold truncate max-w-[180px] sm:max-w-[260px]">
            {channel.country_flag || "🌐"} {detectedLang.label}
            {currentProgram?.title ? ` · ${currentProgram.title}` : ""}
          </span>
          <span className="text-sky-400 font-bold shrink-0">→</span>
          <span className="text-cyan-200 font-semibold shrink-0">
            Altyazı: {targetMeta.flag} {targetMeta.label}
          </span>
        </div>

        {/* Status Badge + Mode Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={"text-[10px] font-semibold px-2 py-0.5 rounded-full border " + badge.cls}>
            {badge.label}
          </span>
          {geoCountry && !userPickedLang && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-sky-400/30 bg-sky-500/10 text-sky-100">
              Konum: {geoCountry} → {getSubtitleLanguage(geoLang || targetLang).label}
            </span>
          )}
          {userPickedLang && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-white/10 bg-white/5 text-slate-300">
              Seçilen dil
            </span>
          )}

          <button
            onClick={() => onToggleCc(!ccEnabled)}
            className={
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition " +
              (ccEnabled
                ? "bg-cyan-500/25 border-cyan-400/60 text-cyan-100 shadow-[0_0_12px_rgba(56,189,248,0.25)]"
                : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10")
            }
          >
            <Captions className="w-3.5 h-3.5" />
            {ccEnabled ? "CC Açık" : "CC Aç"}
          </button>

          <button
            type="button"
            onClick={() => {
              setLangQuery("");
              setPickerOpen(true);
            }}
            aria-label="Altyazı Dili"
            className="inline-flex items-center gap-1 bg-slate-950/70 border border-white/10 rounded-lg px-2 py-1 text-[11px] font-semibold text-white hover:border-sky-400/40"
          >
            <Languages className="w-3 h-3 text-sky-400" />
            <span className="max-w-[140px] truncate">{targetMeta.flag} {targetMeta.nativeLabel}</span>
          </button>

          {!isYouTube && (
            <>
              <button
                onClick={onToggleDualLine}
                title="Orijinal + Çeviri / Sadece Çeviri"
                className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 transition"
              >
                {dualLine ? "Çift Satır" : "Tek Satır"}
              </button>

              <div className="inline-flex rounded-lg overflow-hidden border border-white/10">
                {(["sm", "md", "lg"] as SubtitleFontSize[]).map((sz) => (
                  <button
                    key={sz}
                    onClick={() => onChangeFontSize(sz)}
                    className={
                      "px-1.5 py-1 text-[10px] font-bold uppercase transition " +
                      (fontSize === sz
                        ? "bg-sky-500/35 text-white"
                        : "bg-white/5 text-slate-400 hover:text-white")
                    }
                  >
                    {sz === "sm" ? "S" : sz === "md" ? "M" : "L"}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Honest Capture Actions & Status Note when CC is active */}
      {ccEnabled && (
        <div className="gtv-subtitle-status-row flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
          <div className="text-[11px] text-slate-300 leading-snug flex-1 min-w-[200px]">
            {statusNote ||
              (corsBlocked
                ? "Ses dinleme başlatarak anlık altyazı oluşturabilirsiniz."
                : "Canlı altyazı hazır.")}
          </div>

          {!isYouTube && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(engine === "waiting" || engine === "off") && (
                <>
                  <button
                    onClick={handleStartTabAudio}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-100 text-[11px] font-semibold transition"
                  >
                    <MonitorSpeaker className="w-3.5 h-3.5" />
                    Sekme Sesini Dinle (AI Altyazı)
                  </button>
                  <button
                    onClick={handleStartMic}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-slate-200 text-[11px] font-semibold transition"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    Mikrofonla Dinle
                  </button>
                </>
              )}

              {(engine === "ai-tab" || engine === "ai-capture" || engine === "speech-mic") && (
                <button
                  onClick={() => {
                    stopAllCapture();
                    setEngine("waiting");
                    setStatusNote("Ses dinleme durduruldu.");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-[11px] font-semibold transition"
                >
                  <Square className="w-3 h-3" />
                  Dinlemeyi Durdur
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {pickerOpen && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-slate-950/70 p-2 sm:p-4" onClick={() => setPickerOpen(false)}>
          <div
            role="dialog"
            aria-label="Altyazı dili seç"
            className="gtv-lang-picker w-full max-w-lg max-h-[min(78vh,640px)] overflow-hidden rounded-2xl border border-sky-400/30 bg-[#071428] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-white/10">
              <div className="text-sm font-bold text-white">Altyazı dili · {SUBTITLE_LANGUAGES.length} dil</div>
              <button type="button" onClick={() => setPickerOpen(false)} aria-label="Kapat" className="p-1 rounded-lg text-slate-300 hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-3 py-2 space-y-2 border-b border-white/10">
              <button
                type="button"
                onClick={() => {
                  onUseGeoLanguage?.();
                  setPickerOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-100 text-xs font-semibold"
              >
                Konumuma göre otomatik
                {geoCountry ? ` · Konum: ${geoCountry} → ${getSubtitleLanguage(geoLang || targetLang).label}` : ""}
              </button>
              <label className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-950/70 border border-white/10">
                <Search className="w-4 h-4 text-sky-300" />
                <input
                  autoFocus
                  value={langQuery}
                  onChange={(e) => setLangQuery(e.target.value)}
                  placeholder="Dil ara: Türkçe, English, az, Kiswahili..."
                  className="w-full bg-transparent outline-none text-sm text-white placeholder:text-slate-500"
                />
              </label>
            </div>
            <div className="overflow-y-auto px-2 py-2">
              {!langQuery && (
                <div className="mb-2">
                  <div className="px-2 pb-1 text-[10px] uppercase tracking-wider text-slate-400">Popüler</div>
                  <div className="flex flex-wrap gap-1.5 px-1">
                    {POPULAR_SUBTITLE_CODES.map((code) => {
                      const lang = getSubtitleLanguage(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            onChangeTargetLang(code);
                            setPickerOpen(false);
                          }}
                          className={"px-2 py-1 rounded-lg text-[11px] border " + (targetLang === code ? "bg-cyan-500/25 border-cyan-400/50 text-white" : "bg-white/5 border-white/10 text-slate-200")}
                        >
                          {lang.flag} {lang.nativeLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="px-2 pb-1 text-[10px] uppercase tracking-wider text-slate-400">Tüm diller</div>
              {searchSubtitleLanguages(langQuery).map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    onChangeTargetLang(lang.code);
                    setPickerOpen(false);
                  }}
                  className={"w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-sm " + (targetLang === lang.code ? "bg-sky-500/20 text-white" : "text-slate-200 hover:bg-white/5")}
                >
                  <span className="truncate">{lang.flag} {lang.nativeLabel}</span>
                  <span className="text-[11px] text-slate-400 shrink-0">{lang.label} · {lang.code}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
