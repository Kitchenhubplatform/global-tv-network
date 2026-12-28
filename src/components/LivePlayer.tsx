"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Hls from "hls.js";
import {
  Captions,
  Cast,
  Maximize,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  Settings2,
  Volume2,
  VolumeX,
  X,
  Radio,
  ArrowRightLeft,
  Youtube,
} from "lucide-react";
import type { Channel, EpgProgram } from "@/lib/types";
import {
  isYouTubeEmbedUrl,
  buildYouTubeEmbedUrl,
  parseSubtitlePrefs,
  serializeSubtitlePrefs,
  normalizeSubtitleLang,
  SUBTITLE_PREFS_KEY,
  DEFAULT_SUBTITLE_PREFS,
} from "@/lib/subtitles";
import LiveSubtitles, {
  type ActiveCaption,
  type SubtitleFontSize,
  type TranslatedEpgInfo,
} from "./LiveSubtitles";

interface LivePlayerProps {
  channel: Channel | null;
  onOpenCast: () => void;
  onNextVerified?: () => void;
  nowTitle?: string | null;
  currentProgram?: EpgProgram | null;
}

interface QualityLevel {
  index: number;
  label: string;
}

function GlobyMascotSvg() {
  return (
    <svg viewBox="0 0 110 110" className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 mascot-float drop-shadow-[0_0_16px_rgba(56,189,248,0.55)]">
      <defs>
        <radialGradient id="globyBody" cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="60%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0b2854" />
        </radialGradient>
      </defs>
      <line x1="55" y1="22" x2="55" y2="10" stroke="#7dd3fc" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="55" cy="8" r="5" fill="#34d399" className="animate-pulse" />
      <ellipse cx="55" cy="60" rx="46" ry="14" fill="none" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="2.5" transform="rotate(-12 55 60)" />
      <rect x="20" y="24" width="70" height="62" rx="26" fill="url(#globyBody)" stroke="#7dd3fc" strokeWidth="3" />
      <rect x="30" y="36" width="50" height="36" rx="14" fill="#041026" stroke="#38bdf8" strokeWidth="2" />
      <g className="mascot-eye">
        <circle cx="44" cy="52" r="4.5" fill="#38bdf8" />
        <circle cx="45.5" cy="50.5" r="1.4" fill="#ffffff" />
        <circle cx="66" cy="52" r="4.5" fill="#38bdf8" />
        <circle cx="67.5" cy="50.5" r="1.4" fill="#ffffff" />
      </g>
      <path d="M 48 62 Q 55 68 62 62" fill="none" stroke="#34d399" strokeWidth="2.8" strokeLinecap="round" />
      <rect x="13" y="46" width="7" height="18" rx="3.5" fill="#38bdf8" />
      <rect x="90" y="46" width="7" height="18" rx="3.5" fill="#38bdf8" />
    </svg>
  );
}

export default function LivePlayer({
  channel,
  onOpenCast,
  onNextVerified,
  nowTitle,
  currentProgram = null,
}: LivePlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [volume, setVolume] = useState(0.85);
  const [useBackup, setUseBackup] = useState(false);
  const [levels, setLevels] = useState<QualityLevel[]>([]);
  const [currentLevel, setCurrentLevel] = useState(-1);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [hlsReadyNonce, setHlsReadyNonce] = useState(0);

  const [issueReason, setIssueReason] = useState<string | null>(null);
  const [mascotDismissed, setMascotDismissed] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);

  // Live Subtitles state
  const [ccEnabled, setCcEnabled] = useState(false);
  const [targetLang, setTargetLang] = useState("tr");
  const [dualLine, setDualLine] = useState(true);
  const [fontSize, setFontSize] = useState<SubtitleFontSize>("md");
  const [userPickedLang, setUserPickedLang] = useState(false);
  const userPickedLangRef = useRef(false);
  const [geoCountry, setGeoCountry] = useState<string | null>(null);
  const [geoLang, setGeoLang] = useState<string | null>(null);
  const [prefsReady, setPrefsReady] = useState(false);
  const [activeCaption, setActiveCaption] = useState<ActiveCaption | null>(null);
  const [translatedEpg, setTranslatedEpg] = useState<TranslatedEpgInfo | null>(null);

  const activeUrl = channel
    ? useBackup && channel.backup_stream_url
      ? channel.backup_stream_url
      : channel.stream_url
    : "";

  const isYouTube = isYouTubeEmbedUrl(activeUrl);
  const ytIframeSrc = isYouTube
    ? buildYouTubeEmbedUrl(activeUrl, {
        autoplay: true,
        muted: isMuted,
        ccEnabled,
        targetLang,
      })
    : "";


  // Restore subtitle preferences. Orientation, resize and fullscreen must not reset them.
  useEffect(() => {
    let cancelled = false;
    let stored = DEFAULT_SUBTITLE_PREFS;
    try {
      stored = parseSubtitlePrefs(window.localStorage.getItem(SUBTITLE_PREFS_KEY)) || DEFAULT_SUBTITLE_PREFS;
    } catch {
      stored = DEFAULT_SUBTITLE_PREFS;
    }
    setCcEnabled(stored.enabled);
    setDualLine(stored.dualLine);
    setFontSize(stored.fontSize);
    setUserPickedLang(stored.userPickedLang);
    userPickedLangRef.current = stored.userPickedLang;
    if (stored.userPickedLang) {
      setTargetLang(stored.targetLang);
      setPrefsReady(true);
    } else {
      setTargetLang(stored.targetLang || "tr");
    }

    const applyGeo = (lang: string, country: string | null) => {
      if (cancelled) return;
      const normalized = normalizeSubtitleLang(lang);
      if (country) setGeoCountry(country);
      if (normalized) {
        setGeoLang(normalized);
        setTargetLang((current) => (userPickedLangRef.current ? current : normalized));
      }
      setPrefsReady(true);
    };

    if (!stored.userPickedLang) {
      fetch("/api/geo")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.defaultLang) {
            applyGeo(String(data.defaultLang), data.countryCode ? String(data.countryCode) : null);
            return;
          }
          const nav = typeof navigator !== "undefined" ? navigator.languages?.[0] || navigator.language : "";
          applyGeo(nav || "tr", null);
        })
        .catch(() => {
          const nav = typeof navigator !== "undefined" ? navigator.languages?.[0] || navigator.language : "";
          applyGeo(nav || "tr", null);
        });
    } else {
      fetch("/api/geo")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data) return;
          if (data.countryCode) setGeoCountry(String(data.countryCode));
          if (data.defaultLang) setGeoLang(normalizeSubtitleLang(String(data.defaultLang)) || null);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!prefsReady) return;
    try {
      window.localStorage.setItem(
        SUBTITLE_PREFS_KEY,
        serializeSubtitlePrefs({
          enabled: ccEnabled,
          targetLang,
          dualLine,
          fontSize,
          userPickedLang,
        })
      );
    } catch {
      // private mode
    }
  }, [prefsReady, ccEnabled, targetLang, dualLine, fontSize, userPickedLang]);

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    setUseBackup(false);
    setIssueReason(null);
    setMascotDismissed(false);
    setLevels([]);
    setCurrentLevel(-1);
    setActiveCaption(null);
    setTranslatedEpg(null);
  }, [channel?.id]);

  // HLS playback effect (skipped when playing YouTube Live iframe)
  useEffect(() => {
    if (isYouTube) {
      clearStallTimer();
      setIsBuffering(false);
      setIssueReason(null);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      return;
    }

    const video = videoRef.current;
    if (!video || !activeUrl) return;

    clearStallTimer();
    setIssueReason(null);
    setMascotDismissed(false);
    setIsBuffering(true);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const startStallWatchdog = () => {
      clearStallTimer();
      stallTimerRef.current = setTimeout(() => {
        setIssueReason("Yayın 8 saniyeden uzun süredir tamponlanıyor.");
        setMascotDismissed(false);
      }, 8500);
    };

    const handlePlaying = () => {
      clearStallTimer();
      setIsPlaying(true);
      setIsBuffering(false);
      setIssueReason(null);
    };
    const handlePause = () => setIsPlaying(false);
    const handleWaiting = () => {
      setIsBuffering(true);
      startStallWatchdog();
    };
    const handleError = () => {
      clearStallTimer();
      setIsBuffering(false);
      setIssueReason("Yayın akışına bağlanılamadı veya geçici olarak kesildi.");
      setMascotDismissed(false);
    };

    video.addEventListener("playing", handlePlaying);
    video.addEventListener("pause", handlePause);
    video.addEventListener("waiting", handleWaiting);
    video.addEventListener("stalled", handleWaiting);
    video.addEventListener("error", handleError);

    video.muted = isMuted;
    video.volume = volume;
    startStallWatchdog();

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
        maxLoadingDelay: 6,
      });
      hlsRef.current = hls;
      hls.loadSource(activeUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        const parsedLevels = hls.levels.map((l, idx) => ({
          index: idx,
          label: l.height ? `${l.height}p` : `${Math.round(l.bitrate / 1000)}k`,
        }));
        setLevels(parsedLevels);
        setHlsReadyNonce((n) => n + 1);
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
        setHlsReadyNonce((n) => n + 1);
      });

      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            if (!useBackup && channel?.backup_stream_url) {
              setUseBackup(true);
            } else {
              clearStallTimer();
              setIsBuffering(false);
              setIssueReason("Yayın sunucusu yanıt vermiyor.");
              setMascotDismissed(false);
            }
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            clearStallTimer();
            setIsBuffering(false);
            setIssueReason("Yayın çözümlenirken hata oluştu.");
            setMascotDismissed(false);
          }
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = activeUrl;
      video.play().catch(() => {});
      setHlsReadyNonce((n) => n + 1);
    } else {
      setIssueReason("Tarayıcınız HLS canlı yayın formatını desteklemiyor.");
      setIsBuffering(false);
    }

    return () => {
      clearStallTimer();
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("waiting", handleWaiting);
      video.removeEventListener("stalled", handleWaiting);
      video.removeEventListener("error", handleError);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeUrl, isYouTube, reloadNonce, useBackup, channel?.backup_stream_url, clearStallTimer]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || isYouTube) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      if (val > 0 && isMuted) {
        videoRef.current.muted = false;
        setIsMuted(false);
      }
    }
  };

  const handleQuality = (levelIndex: number) => {
    setCurrentLevel(levelIndex);
    setShowQualityMenu(false);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const handlePiP = async () => {
    const v = videoRef.current;
    if (!v || isYouTube) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await v.requestPictureInPicture();
      }
    } catch {
      // ignore
    }
  };

  const handleFullscreen = () => {
    // Fullscreen the player shell so the caption overlay stays visible.
    const target = containerRef.current;
    if (!target) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else target.requestFullscreen?.().catch(() => {});
  };

  const handleCastClick = () => {
    const v = videoRef.current as
      | (HTMLVideoElement & { webkitShowPlaybackTargetPicker?: () => void })
      | null;
    if (!isYouTube && v?.webkitShowPlaybackTargetPicker) {
      try {
        v.webkitShowPlaybackTargetPicker();
        return;
      } catch {
        // fallback to Cast modal
      }
    }
    onOpenCast();
  };

  const handleRefreshStream = () => {
    setIssueReason(null);
    setMascotDismissed(false);
    setReloadNonce((n) => n + 1);
  };

  const backupIsYouTube = isYouTubeEmbedUrl(channel?.backup_stream_url);
  const primaryIsYouTube = isYouTubeEmbedUrl(channel?.stream_url);

  return (
    <div className="w-full">
      <div
        ref={containerRef}
        className="gtv-player-shell relative w-full aspect-video rounded-2xl overflow-hidden bg-[#020814] border border-sky-400/25 shadow-[0_12px_40px_rgba(0,0,0,0.6)] group"
      >
        {isYouTube ? (
          <iframe
            key={`${ytIframeSrc}-${reloadNonce}`}
            src={ytIframeSrc}
            title={channel ? `${channel.name} Canlı Yayın` : "YouTube Live"}
            className="w-full h-full border-0 bg-black"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
          />
        ) : (
          <video
            ref={videoRef}
            playsInline
            controls={false}
            crossOrigin="anonymous"
            className="w-full h-full object-contain bg-black"
            onClick={togglePlay}
          />
        )}

        {/* Top Broadcast Bar */}
        {channel && (
          <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
            <div className="flex items-center gap-2 bg-slate-950/80 backdrop-blur-md border border-white/10 px-3 py-1 rounded-lg">
              <span className="text-base leading-none">{channel.country_flag || "🌐"}</span>
              <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[150px] sm:max-w-[240px]">
                {channel.name}
              </span>
              {isYouTube && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-300 bg-rose-500/20 border border-rose-400/30 px-1.5 py-0.5 rounded">
                  <Youtube className="w-3 h-3" />
                  YT Live
                </span>
              )}
              {nowTitle && (
                <span className="hidden sm:inline text-[11px] text-sky-200 truncate max-w-[210px] border-l border-white/15 pl-2">
                  Şu an: {nowTitle}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 bg-rose-600/90 backdrop-blur-md px-2.5 py-1 rounded-md shadow-[0_0_12px_rgba(225,29,72,0.5)]">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              <span className="text-[10px] font-extrabold tracking-wider text-white">LIVE</span>
            </div>
          </div>
        )}

        {/* Translated EPG Broadcast Context Strip (when CC is active) */}
        {ccEnabled && translatedEpg && (
          <div className="pointer-events-none absolute top-12 left-3 right-3 z-10 flex justify-start">
            <div className="max-w-[92%] bg-slate-950/80 backdrop-blur-md border border-cyan-400/30 rounded-lg px-2.5 py-1 text-[11px] text-cyan-100 shadow-lg">
              <span className="font-bold text-cyan-300">📺 {translatedEpg.title}</span>
              {currentProgram?.category && (
                <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200">
                  {currentProgram.category}
                </span>
              )}
              {translatedEpg.description && (
                <span className="hidden sm:inline text-slate-300 ml-1.5">
                  — {translatedEpg.description}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Live Subtitle Overlay (for HLS & AI Audio Captions) */}
        {ccEnabled && !isYouTube && activeCaption && (activeCaption.translated || activeCaption.original) && (
          <div className="gtv-caption-overlay pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center text-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="max-w-[92%] bg-slate-950/85 backdrop-blur-md border border-white/15 rounded-xl px-3.5 py-2 shadow-2xl space-y-0.5">
              {dualLine && activeCaption.original && activeCaption.original !== activeCaption.translated && (
                <div className="text-slate-300/90 leading-snug" style={{ fontSize: "clamp(0.68rem, 1.6vw, 0.85rem)" }}>
                  {activeCaption.original}
                </div>
              )}
              <div
                className="font-bold text-white leading-snug"
                style={{
                  fontSize:
                    fontSize === "sm"
                      ? "clamp(0.72rem, 1.8vw, 0.9rem)"
                      : fontSize === "lg"
                      ? "clamp(1rem, 2.8vw, 1.45rem)"
                      : "clamp(0.85rem, 2.2vw, 1.15rem)",
                }}
              >
                {activeCaption.translated || activeCaption.original}
              </div>
            </div>
          </div>
        )}

        {!isYouTube && isBuffering && !issueReason && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/35 z-10">
            <div className="flex items-center gap-2.5 glass-panel px-4 py-2 rounded-full">
              <Radio className="w-4 h-4 text-sky-400 animate-spin" />
              <span className="text-xs font-medium text-sky-100">Canlı yayın bağlanıyor...</span>
            </div>
          </div>
        )}

        {/* Interactive Animated Mascot ("Globy") on Stream Issues */}
        {!isYouTube && issueReason && !mascotDismissed && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm">
            <div className="relative max-w-md w-full glass-panel border-sky-400/45 rounded-2xl p-4 sm:p-5 shadow-[0_0_35px_rgba(56,189,248,0.28)]">
              <button
                onClick={() => setMascotDismissed(true)}
                aria-label="Kapat"
                className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5 sm:gap-4">
                <GlobyMascotSvg />
                <div className="flex-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300 mb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Globy · Global TV Asistanı
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
                    Yayın akışında kısa bir sorun oluştu! Ajanlarımız kontrol ediyor — yayını yenilemek ister misin?
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">{issueReason}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  onClick={handleRefreshStream}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 font-bold text-xs shadow-[0_0_16px_rgba(56,189,248,0.4)] transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Yayını Yenile
                </button>

                {channel?.backup_stream_url && (
                  <button
                    onClick={() => {
                      setUseBackup((b) => !b);
                      setIssueReason(null);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-semibold text-xs transition"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    {useBackup
                      ? primaryIsYouTube
                        ? "YouTube Live'a Dön"
                        : "HLS Ana Kaynağa Dön"
                      : backupIsYouTube
                      ? "YouTube Live Yedeğe Geç"
                      : "Yedek Kaynağa Geç"}
                  </button>
                )}

                {onNextVerified && (
                  <button
                    onClick={onNextVerified}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-medium text-xs transition"
                  >
                    Başka Canlı Kanal
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Controls Bar (compact & unobtrusive for YouTube too) */}
        <div
          className={
            "absolute bottom-0 inset-x-0 z-10 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent px-3 pt-5 pb-2 flex items-center justify-between gap-2 " +
            (isYouTube ? "opacity-90 hover:opacity-100 transition-opacity" : "")
          }
        >
          <div className="flex items-center gap-2 sm:gap-3">
            {!isYouTube && (
              <button
                onClick={togglePlay}
                aria-label={isPlaying ? "Duraklat" : "Oynat"}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-sky-500/30 text-white transition"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            )}

            <button
              onClick={toggleMute}
              aria-label={isMuted ? "Sesi Aç" : "Sessize Al"}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white transition"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {!isYouTube && (
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Ses Seviyesi"
                className="hidden sm:block w-16 accent-sky-400 cursor-pointer"
              />
            )}

            <div className="hidden md:flex items-center gap-1.5 text-[11px] font-semibold text-rose-400 ml-1">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              CANLI
            </div>

            {channel?.backup_stream_url && (
              <button
                onClick={() => setUseBackup((b) => !b)}
                className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-md bg-white/10 hover:bg-sky-500/25 text-sky-200 transition"
                title="Ana HLS ve Resmi YouTube Live kaynağı arasında geçiş yap"
              >
                <ArrowRightLeft className="w-3 h-3" />
                {useBackup
                  ? backupIsYouTube
                    ? "YT Live"
                    : "Kaynak 2"
                  : primaryIsYouTube
                  ? "YT Live"
                  : "HLS"}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setCcEnabled((v) => !v)}
              title="Canlı Çok Dilli Altyazı (CC)"
              className={
                "flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold border transition " +
                (ccEnabled
                  ? "bg-cyan-500/30 border-cyan-400/60 text-cyan-100"
                  : "bg-white/5 border-white/10 text-slate-200 hover:bg-white/15")
              }
            >
              <Captions className="w-4 h-4" />
              <span className="hidden sm:inline">CC</span>
            </button>

            <button
              onClick={handleRefreshStream}
              title="Yayını Yenile"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 hover:text-sky-300 transition"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {!isYouTube && levels.length > 0 && (
              <div className="relative">
                <button
                  onClick={() => setShowQualityMenu((s) => !s)}
                  title="Yayın Kalitesi"
                  className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 text-xs font-semibold text-slate-200 transition"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {currentLevel === -1 ? "Auto" : levels[currentLevel]?.label || "Auto"}
                  </span>
                </button>
                {showQualityMenu && (
                  <div className="absolute bottom-9 right-0 glass-panel rounded-xl p-1.5 min-w-[96px] z-30">
                    <button
                      onClick={() => handleQuality(-1)}
                      className={
                        "w-full text-left px-2.5 py-1.5 rounded-lg text-xs " +
                        (currentLevel === -1
                          ? "bg-sky-500/30 text-sky-200 font-bold"
                          : "text-slate-300 hover:bg-white/10")
                      }
                    >
                      Auto (ABR)
                    </button>
                    {levels.map((l) => (
                      <button
                        key={l.index}
                        onClick={() => handleQuality(l.index)}
                        className={
                          "w-full text-left px-2.5 py-1.5 rounded-lg text-xs " +
                          (currentLevel === l.index
                            ? "bg-sky-500/30 text-sky-200 font-bold"
                            : "text-slate-300 hover:bg-white/10")
                        }
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={handleCastClick}
              title="TV'ye Yansıt (AirPlay / Chromecast / Smart TV)"
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 text-sky-200 text-xs font-semibold transition"
            >
              <Cast className="w-4 h-4" />
              <span className="hidden sm:inline">TV&apos;ye Yansıt</span>
            </button>

            {!isYouTube && (
              <button
                onClick={handlePiP}
                title="Picture-in-Picture"
                className="hidden sm:flex p-1.5 rounded-lg hover:bg-white/10 text-slate-200 transition"
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={handleFullscreen}
              title="Tam Ekran"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 transition"
            >
              <Maximize className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Real-Time Multi-Language Live Subtitles Controller */}
      <LiveSubtitles
        channel={channel}
        currentProgram={currentProgram}
        isYouTube={isYouTube}
        videoRef={videoRef}
        hlsRef={hlsRef}
        hlsReadyNonce={hlsReadyNonce}
        ccEnabled={ccEnabled}
        onToggleCc={setCcEnabled}
        targetLang={targetLang}
        onChangeTargetLang={(lang) => {
          const normalized = normalizeSubtitleLang(lang) || lang;
          setTargetLang(normalized);
          userPickedLangRef.current = true;
          setUserPickedLang(true);
        }}
        userPickedLang={userPickedLang}
        geoCountry={geoCountry}
        geoLang={geoLang}
        onUseGeoLanguage={() => {
          userPickedLangRef.current = false;
          setUserPickedLang(false);
          if (geoLang) setTargetLang(geoLang);
        }}
        dualLine={dualLine}
        onToggleDualLine={() => setDualLine((d) => !d)}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        onCaptionChange={setActiveCaption}
        onTranslatedEpgChange={setTranslatedEpg}
      />
    </div>
  );
}
