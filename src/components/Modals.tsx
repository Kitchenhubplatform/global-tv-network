"use client";

import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import Hls from "hls.js";
import {
  Activity,
  Bot,
  Cast,
  Check,
  Copy,
  Download,
  Globe,
  Laptop,
  Monitor,
  Pause,
  Play,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tv,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { AiAgent, AgentTask, Channel, DashboardSummary } from "@/lib/types";

/* ================= CAST TO TV MODAL ================= */
export function CastModal({
  open,
  onClose,
  channel,
}: {
  open: boolean;
  onClose: () => void;
  channel: Channel | null;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== "undefined"
      ? window.location.origin + (channel ? "/?channel=" + encodeURIComponent(channel.slug) : "")
      : "";

  useEffect(() => {
    if (!open || !shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      width: 200,
      margin: 1,
      color: { dark: "#040b18", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [open, shareUrl]);

  if (!open) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="glass-panel rounded-2xl max-w-lg w-full p-5 sm:p-6 relative border-sky-400/35">
        <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
            <Cast className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">TV&apos;ye Yansıt (Cast to TV)</h3>
            <p className="text-xs text-slate-400">
              {channel ? channel.name + " yayınını televizyonda izle" : "Global TV Network'ü televizyona yansıt"}
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 items-center">
          <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-white/5 border border-white/10">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrDataUrl} alt="Smart TV QR Code" className="w-40 h-40 rounded-lg bg-white p-1.5" />
            ) : (
              <div className="w-40 h-40 rounded-lg bg-slate-800 animate-pulse" />
            )}
            <span className="text-[11px] text-sky-300 font-medium mt-2 text-center">
              Smart TV veya telefondan QR okut
            </span>
          </div>

          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div className="font-semibold text-white mb-0.5">Apple AirPlay (iPhone / iPad / Mac)</div>
              Safari veya oynatıcıdaki AirPlay simgesine dokunup Apple TV veya AirPlay 2 destekli TV&apos;yi seçin.
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div className="font-semibold text-white mb-0.5">Chromecast / Google TV</div>
              Chrome menüsünden <span className="text-sky-300">Yayınla (Cast)</span> veya Android Ekran Yansıtma ile TV&apos;ye aktarın.
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div className="font-semibold text-white mb-0.5">Samsung / LG Smart TV Tarayıcı</div>
              Aşağıdaki bağlantıyı TV tarayıcısında açıp tam ekran izleyin.
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <input
            readOnly
            value={shareUrl}
            className="flex-1 bg-slate-900/90 border border-white/10 rounded-xl px-3 py-2 text-xs text-sky-200 outline-none"
          />
          <button
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Kopyalandı" : "Kopyala"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= SHARE MODAL ================= */
export function ShareModal({
  open,
  onClose,
  channel,
}: {
  open: boolean;
  onClose: () => void;
  channel: Channel | null;
}) {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const url = channel ? baseUrl + "/?channel=" + encodeURIComponent(channel.slug) : baseUrl;
  const text = channel
    ? channel.name + " canlı yayınını GLOBAL TV NETWORK üzerinden izle!"
    : "GLOBAL TV NETWORK — 180 ülkeden 8.000+ canlı TV kanalı tek ekranda!";

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "GLOBAL TV NETWORK", text, url });
      } catch {
        // cancelled
      }
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(text);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="glass-panel rounded-2xl max-w-md w-full p-5 sm:p-6 relative border-sky-400/35">
        <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Paylaş</h3>
            <p className="text-xs text-slate-400">{channel ? channel.name + " kanalını paylaş" : "Uygulamayı arkadaşlarınla paylaş"}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
          <a
            href={"https://wa.me/?text=" + encodedText + "%20" + encodedUrl}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col items-center gap-1 p-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-xs font-semibold transition"
          >
            <span>WhatsApp</span>
          </a>
          <a
            href={"https://twitter.com/intent/tweet?text=" + encodedText + "&url=" + encodedUrl}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col items-center gap-1 p-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold transition"
          >
            <span>X / Twitter</span>
          </a>
          <a
            href={"https://t.me/share/url?url=" + encodedUrl + "&text=" + encodedText}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col items-center gap-1 p-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-semibold transition"
          >
            <span>Telegram</span>
          </a>
          <a
            href={"mailto:?subject=" + encodeURIComponent("GLOBAL TV NETWORK") + "&body=" + encodedText + "%0A" + encodedUrl}
            className="flex flex-col items-center gap-1 p-3 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-indigo-300 text-xs font-semibold transition"
          >
            <span>E-Posta</span>
          </a>
        </div>

        <div className="flex items-center gap-2 mb-3">
          <input readOnly value={url} className="flex-1 bg-slate-900/90 border border-white/10 rounded-xl px-3 py-2 text-xs text-sky-200 outline-none" />
          <button onClick={handleCopy} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition">
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Kopyalandı" : "Kopyala"}
          </button>
        </div>

        {typeof navigator !== "undefined" && "share" in navigator && (
          <button
            onClick={handleNativeShare}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition"
          >
            Cihaz Paylaşım Menüsünü Aç
          </button>
        )}
      </div>
    </div>
  );
}

/* ================= DOWNLOAD / INSTALL ALL PLATFORMS MODAL ================= */
export function DownloadModal({
  open,
  onClose,
  initialPlatform,
  canInstallPwa,
  onTriggerPwaInstall,
}: {
  open: boolean;
  onClose: () => void;
  initialPlatform: string;
  canInstallPwa: boolean;
  onTriggerPwaInstall: () => void;
}) {
  const [selected, setSelected] = useState(initialPlatform || "PWA");
  useEffect(() => {
    if (initialPlatform) setSelected(initialPlatform);
  }, [initialPlatform]);

  if (!open) return null;

  const platforms = [
    { id: "iOS", label: "iOS (iPhone / iPad)", icon: Smartphone, steps: "Safari'de Paylaş (↑) simgesine dokunun → 'Ana Ekrana Ekle' seçeneğini seçin. Tam ekran uygulama olarak kurulur." },
    { id: "Android", label: "Android", icon: Smartphone, steps: "Chrome sağ üst menüden (⋮) 'Uygulamayı Yükle' veya 'Ana ekrana ekle' butonuna dokunun." },
    { id: "PWA", label: "Web / PWA", icon: Globe, steps: "Tarayıcı adres çubuğundaki Yükle simgesine veya aşağıdaki tek tık kurulum butonuna tıklayın." },
    { id: "macOS", label: "macOS", icon: Laptop, steps: "Safari'de Dosya → 'Dock'a Ekle' veya Chrome/Edge'de 'Global TV Network Uygulamasını Yükle' seçeneğini kullanın." },
    { id: "Windows", label: "Windows", icon: Monitor, steps: "Edge veya Chrome adres çubuğundaki uygulama yükle simgesine tıklayarak Masaüstü / Başlat menüsüne sabitleyin." },
    { id: "Smart TV", label: "Smart TV", icon: Tv, steps: "TV tarayıcısında bu adresi açıp Yer İmleri'ne ekleyin veya telefondan AirPlay / Chromecast ile yansıtın." },
  ];

  const active = platforms.find((p) => p.id === selected) || platforms[2];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="glass-panel rounded-2xl max-w-lg w-full p-5 sm:p-6 relative border-sky-400/35">
        <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Tüm Platformlara İndir &amp; Kur</h3>
            <p className="text-xs text-slate-400">iOS, Android, macOS, Windows, Web PWA ve Smart TV desteği</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          {platforms.map((p) => {
            const Icon = p.icon;
            const isAct = p.id === active.id;
            return (
              <button
                key={p.id}
                onClick={() => setSelected(p.id)}
                className={"flex flex-col items-center gap-1.5 p-3 rounded-xl border text-xs font-semibold transition " + (isAct ? "glass-card-active text-white" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10")}
              >
                <Icon className="w-4 h-4 text-sky-300" />
                <span>{p.id}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4 rounded-xl bg-slate-900/80 border border-sky-400/25 mb-4">
          <div className="text-sm font-bold text-white mb-1">{active.label} Kurulumu</div>
          <p className="text-xs text-slate-300 leading-relaxed">{active.steps}</p>
        </div>

        {canInstallPwa && (
          <button
            onClick={onTriggerPwaInstall}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-bold text-xs shadow-[0_0_18px_rgba(56,189,248,0.4)] transition"
          >
            Tek Tıkla Uygulamayı Kur (PWA)
          </button>
        )}
      </div>
    </div>
  );
}

/* ================= AI CONTROL CENTER MODAL ================= */
export function AiControlModal({
  open,
  onClose,
  summary,
  onDataMutated,
}: {
  open: boolean;
  onClose: () => void;
  summary: DashboardSummary | null;
  onDataMutated: () => void;
}) {
  const [agents, setAgents] = useState<AiAgent[]>([]);
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [runningCode, setRunningCode] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<AiAgent | null>(null);
  const [customTask, setCustomTask] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadAgents = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/agents");
      const json = await res.json();
      setAgents(json.agents || []);
      setTasks(json.tasks || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadAgents();
  }, [open]);

  if (!open) return null;

  const toggleAgentStatus = async (ag: AiAgent) => {
    const next = ag.status === "paused" ? "active" : "paused";
    await fetch("/api/agents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: ag.code, status: next }),
    });
    await loadAgents();
  };

  const runAgent = async (code: string, title?: string) => {
    setRunningCode(code);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/agents/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent_code: code, title, batch_size: 12 }),
      });
      const json = await res.json();
      if (json.result?.summary) {
        setStatusMsg(String(json.result.summary));
      }
      await loadAgents();
      onDataMutated();
    } finally {
      setRunningCode(null);
    }
  };

  const runSelfHealCron = async () => {
    setRunningCode("cron-heal");
    setStatusMsg(null);
    try {
      const res = await fetch("/api/cron/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batch: 15 }),
      });
      const json = await res.json();
      if (json.report?.summary) setStatusMsg(String(json.report.summary));
      await loadAgents();
      onDataMutated();
    } finally {
      setRunningCode(null);
    }
  };

  const activeCount = agents.filter((a) => a.status === "active").length;
  const completedTotal = agents.reduce((s, a) => s + (a.tasks_completed || 0), 0);
  const failedTotal = agents.reduce((s, a) => s + (a.tasks_failed || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="glass-panel rounded-2xl max-w-6xl w-full max-h-[92vh] flex flex-col border-sky-400/35 overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/10 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">AI Control Center — 22 Otonom Agent</h2>
              <p className="text-xs text-slate-400">Gerçek zamanlı Supabase telemetrisi, 6 canlı çekirdek ajan ve 7/24 kendi kendini onaran yayın denetimi</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={runSelfHealCron}
              disabled={runningCode !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs transition disabled:opacity-50"
            >
              <RefreshCw className={"w-3.5 h-3.5 " + (runningCode === "cron-heal" ? "animate-spin" : "")} />
              7/24 Self-Heal Taramasını Çalıştır
            </button>
            <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-slate-400">Aktif Agent</div>
              <div className="text-xl font-bold text-emerald-300">{activeCount} / {agents.length || 22}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-slate-400">Tamamlanan Görev</div>
              <div className="text-xl font-bold text-sky-300">{completedTotal}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-slate-400">Başarısız Görev</div>
              <div className="text-xl font-bold text-rose-300">{failedTotal}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-slate-400">Keşfedilen Kanal</div>
              <div className="text-xl font-bold text-white">{(summary?.total_channels || 0).toLocaleString("tr-TR")}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-slate-400">Doğrulanmış Canlı</div>
              <div className="text-xl font-bold text-emerald-400">{(summary?.online_channels || 0).toLocaleString("tr-TR")}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] text-slate-400">Ülke Kapsamı</div>
              <div className="text-xl font-bold text-cyan-300">{summary?.total_countries || 180}</div>
            </div>
          </div>

          {/* 22 Agents Grid */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-white">Organizasyon Matrisi (6 Canlı Çekirdek + 16 Uzman Agent)</h3>
              {loading && <span className="text-xs text-sky-300">Yükleniyor...</span>}
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {agents.map((ag) => (
                <div
                  key={ag.code}
                  className={"p-3.5 rounded-xl border transition " + (ag.is_core_live ? "bg-sky-500/10 border-sky-400/35" : "bg-white/5 border-white/10")}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className={"w-2 h-2 rounded-full " + (ag.status === "active" ? "bg-emerald-400" : "bg-amber-400")} />
                        <span className="text-xs font-bold text-white">{ag.name}</span>
                      </div>
                      <div className="text-[10px] text-sky-300 mt-0.5">{ag.department}</div>
                    </div>
                    {ag.is_core_live && (
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                        CORE LIVE
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 line-clamp-2 mb-3">{ag.role}</p>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-2.5">
                    <span>Tamamlanan: <strong className="text-white">{ag.tasks_completed}</strong></span>
                    <span>Durum: <strong className={ag.status === "active" ? "text-emerald-300" : "text-amber-300"}>{ag.status}</strong></span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleAgentStatus(ag)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white transition"
                    >
                      {ag.status === "paused" ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      {ag.status === "paused" ? "Başlat" : "Durdur"}
                    </button>
                    <button
                      onClick={() => runAgent(ag.code)}
                      disabled={runningCode !== null}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/30 text-[11px] font-semibold text-sky-200 transition disabled:opacity-50"
                    >
                      <Activity className={"w-3 h-3 " + (runningCode === ag.code ? "animate-spin" : "")} />
                      {runningCode === ag.code ? "Çalışıyor..." : "Çalıştır"}
                    </button>
                    <button
                      onClick={() => setSelectedReport(ag)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 transition"
                    >
                      Rapor
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Agent Report & Custom Task Assignment */}
          {selectedReport && (
            <div className="p-4 rounded-xl bg-slate-900/90 border border-sky-400/35 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-white">{selectedReport.name} — Son Rapor &amp; Görev Ata</div>
                <button onClick={() => setSelectedReport(null)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
              </div>
              <pre className="text-[11px] text-sky-200 bg-slate-950/90 p-3 rounded-lg overflow-x-auto max-h-40">
                {JSON.stringify(selectedReport.last_report || {}, null, 2)}
              </pre>
              <div className="flex gap-2">
                <input
                  value={customTask}
                  onChange={(e) => setCustomTask(e.target.value)}
                  placeholder="Bu ajana özel görev başlığı yaz..."
                  className="flex-1 bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                />
                <button
                  onClick={async () => {
                    if (!customTask.trim()) return;
                    await runAgent(selectedReport.code, customTask.trim());
                    setCustomTask("");
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition"
                >
                  Görev Ata
                </button>
              </div>
            </div>
          )}

          {/* Recent Agent Tasks */}
          <div>
            <h3 className="text-sm font-bold text-white mb-2.5">Son Agent Görev Kayıtları (Supabase)</h3>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {tasks.map((t) => (
                <div key={t.id} className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-sky-300 mr-2">[{t.agent_code}]</span>
                    <span className="text-white font-medium">{t.title}</span>
                    {typeof t.result?.summary === "string" && (
                      <div className="text-[11px] text-slate-400 mt-0.5">{t.result.summary}</div>
                    )}
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= GLOBAL MEDIA INTELLIGENCE MODAL ================= */
function MiniHlsCard({
  channel,
  isAudioActive,
  onSelectAudio,
}: {
  channel: Channel;
  isAudioActive: boolean;
  onSelectAudio: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(channel.stream_url);
      hls.attachMedia(v);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        v.muted = !isAudioActive;
        v.play().catch(() => {});
      });
    } else if (v.canPlayType("application/vnd.apple.mpegurl")) {
      v.src = channel.stream_url;
      v.muted = !isAudioActive;
      v.play().catch(() => {});
    }
    return () => {
      if (hls) hls.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel.stream_url]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = !isAudioActive;
  }, [isAudioActive]);

  return (
    <div className={"rounded-xl overflow-hidden border transition " + (isAudioActive ? "border-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.28)]" : "border-white/10")}>
      <div className="relative aspect-video bg-black">
        <video ref={videoRef} playsInline muted={!isAudioActive} className="w-full h-full object-contain" />
        <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-slate-950/80 px-2.5 py-1 rounded-lg text-xs font-bold text-white">
          <span>{channel.country_flag}</span>
          <span>{channel.name}</span>
        </div>
        <button
          onClick={onSelectAudio}
          className={"absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition " + (isAudioActive ? "bg-sky-500 text-slate-950" : "bg-slate-950/80 text-white hover:bg-sky-500/30")}
        >
          {isAudioActive ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          {isAudioActive ? "Ses Açık" : "Sesi Dinle"}
        </button>
      </div>
      <div className="p-2.5 bg-slate-950/80 flex items-center justify-between text-[11px] text-slate-300">
        <span>{channel.country_name} · {channel.language}</span>
        <span className="text-emerald-400 font-semibold">● LIVE</span>
      </div>
    </div>
  );
}

export function MediaIntelligenceModal({
  open,
  onClose,
  channels,
}: {
  open: boolean;
  onClose: () => void;
  channels: Channel[];
}) {
  const [audioSlug, setAudioSlug] = useState<string>("");
  const picks = channels.slice(0, 4);

  useEffect(() => {
    if (picks[0] && !audioSlug) setAudioSlug(picks[0].slug);
  }, [picks, audioSlug]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="glass-panel rounded-2xl max-w-6xl w-full max-h-[92vh] flex flex-col border-sky-400/35 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-sky-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Global Media Intelligence — Çoklu Haber Karşılaştırma</h2>
              <p className="text-xs text-slate-400">Farklı ülkelerin uluslararası haber kanallarını aynı anda yan yana izle ve perspektifleri karşılaştır</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="grid md:grid-cols-2 gap-4">
            {picks.map((ch) => (
              <MiniHlsCard
                key={ch.id}
                channel={ch}
                isAudioActive={audioSlug === ch.slug}
                onSelectAudio={() => setAudioSlug(ch.slug)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
