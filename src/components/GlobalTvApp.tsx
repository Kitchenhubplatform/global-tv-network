"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Bot,
  Cast,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  Film,
  Flame,
  Globe2,
  History,
  Home,
  Laptop,
  Menu,
  Monitor,
  Music,
  Newspaper,
  Play,
  Radio,
  Search,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  Trophy,
  Tv,
  User,
  X,
} from "lucide-react";
import WorldMap from "./WorldMap";
import LivePlayer from "./LivePlayer";
import { PlatformIcon } from "./PlatformIcons";
import { PLATFORM_ORDER, type PlatformId } from "@/lib/platform";
import {
  AiControlModal,
  CastModal,
  DownloadModal,
  MediaIntelligenceModal,
  ShareModal,
} from "./Modals";
import type { Channel, DashboardSummary, EpgBundle, EpgGuideItem, EpgProgram } from "@/lib/types";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const FEATURED_COUNTRY_CODES = ["TR", "US", "GB", "DE", "FR", "IT", "ES", "QA", "JP", "KR", "IN", "BR", "CA", "AU", "NL", "SG"];

const CATEGORY_ORDER = [
  "All Countries",
  "News",
  "Sports",
  "Entertainment",
  "Movies",
  "Music",
  "Documentary",
  "Kids",
  "Lifestyle",
  "Other",
];

const LANGUAGES = ["All", "Turkish", "English", "German", "French", "Spanish", "Arabic", "Italian", "Portuguese", "Korean", "Japanese", "Dutch"];

export default function GlobalTvApp({ initialSummary }: { initialSummary: DashboardSummary | null }) {
  const [summary, setSummary] = useState<DashboardSummary | null>(initialSummary);
  const [selectedCountry, setSelectedCountry] = useState<string>("TR");
  const [selectedCategory, setSelectedCategory] = useState<string>("All Countries");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedQuery, setDebouncedQuery] = useState<string>("");
  const [onlyVerified, setOnlyVerified] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);

  const [channels, setChannels] = useState<Channel[]>([]);
  const [totalMatches, setTotalMatches] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loadingChannels, setLoadingChannels] = useState<boolean>(false);

  const [activeChannel, setActiveChannel] = useState<Channel | null>(
    initialSummary?.trending?.[0] || initialSummary?.global_news?.[0] || null
  );

  // Device ID for Supabase favorites & watch history
  const [deviceId, setDeviceId] = useState<string>("");
  const [favorites, setFavorites] = useState<Channel[]>([]);
  const [history, setHistory] = useState<Channel[]>([]);
  const [activeQuickTab, setActiveQuickTab] = useState<"browse" | "favorites" | "history" | "guide">("browse");
  const [activeEpg, setActiveEpg] = useState<EpgBundle | null>(null);
  const [epgLoaded, setEpgLoaded] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [epgRange, setEpgRange] = useState<"day" | "week">("day");
  const [selectedEpgDay, setSelectedEpgDay] = useState<string>("");
  const [epgByChannel, setEpgByChannel] = useState<Record<string, { now: EpgProgram | null; next: EpgProgram | null }>>({});
  const [guideItems, setGuideItems] = useState<EpgGuideItem[]>([]);
  const [guideLoading, setGuideLoading] = useState(false);

  // Modals & mobile drawers
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [castModalOpen, setCastModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareTargetChannel, setShareTargetChannel] = useState<Channel | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadPlatform, setDownloadPlatform] = useState("PWA");
  const [aiControlOpen, setAiControlOpen] = useState(false);
  const [mediaIntelOpen, setMediaIntelOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pwaInstalled, setPwaInstalled] = useState(false);
  const [apkAvailable, setApkAvailable] = useState(false);

  const playerSectionRef = useRef<HTMLDivElement | null>(null);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const directorySectionRef = useRef<HTMLDivElement | null>(null);

  // Initialize device_id + deep link ?channel=<slug> + PWA beforeinstallprompt
  useEffect(() => {
    let id = localStorage.getItem("gtv_device_id");
    if (!id) {
      id = "dev-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem("gtv_device_id", id);
    }
    setDeviceId(id);

    const params = new URLSearchParams(window.location.search);
    const slug = params.get("channel");
    if (slug) {
      fetch("/api/channels?slug=" + encodeURIComponent(slug))
        .then((r) => r.json())
        .then((d) => {
          if (d.channels?.[0]) {
            setActiveChannel(d.channels[0]);
            setSelectedCountry(d.channels[0].country_code);
          }
        })
        .catch(() => {});
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setPwaInstalled(standalone);
    const onInstalled = () => setPwaInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    fetch("https://github.com/Kitchenhubplatform/global-tv-network/raw/main/public/downloads/global-tv-network.apk", { method: "HEAD" })
      .then((r) => setApkAvailable(r.ok && !(r.headers.get("content-type") || "").includes("text/html")))
      .catch(() => setApkAvailable(false));
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const refreshSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/summary");
      if (res.ok) {
        const data = await res.json();
        setSummary(data);
        setActiveChannel((prev) => prev || data.trending?.[0] || data.global_news?.[0] || null);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!initialSummary) refreshSummary();
  }, [initialSummary, refreshSummary]);

  // Fetch favorites & history from Supabase
  const refreshUserLists = useCallback(async (devId: string) => {
    if (!devId) return;
    try {
      const [favRes, histRes] = await Promise.all([
        fetch("/api/favorites?device_id=" + encodeURIComponent(devId)),
        fetch("/api/history?device_id=" + encodeURIComponent(devId)),
      ]);
      const favJson = await favRes.json();
      const histJson = await histRes.json();
      setFavorites(favJson.favorites || []);
      setHistory(histJson.history || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (deviceId) refreshUserLists(deviceId);
  }, [deviceId, refreshUserLists]);

  // Fetch paginated channels from Supabase API
  useEffect(() => {
    let cancelled = false;
    setLoadingChannels(true);
    const params = new URLSearchParams();
    if (selectedCountry && selectedCountry !== "ALL") params.set("country", selectedCountry);
    if (selectedCategory && selectedCategory !== "All Countries") params.set("category", selectedCategory);
    if (selectedLanguage && selectedLanguage !== "All") params.set("language", selectedLanguage);
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (onlyVerified) params.set("status", "online");
    params.set("page", String(page));
    params.set("limit", "24");

    fetch("/api/channels?" + params.toString())
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setChannels(data.channels || []);
        setTotalMatches(data.total || 0);
        setTotalPages(data.totalPages || 1);
      })
      .finally(() => {
        if (!cancelled) setLoadingChannels(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCountry, selectedCategory, selectedLanguage, debouncedQuery, onlyVerified, page]);

  const handlePlayChannel = useCallback(
    (ch: Channel) => {
      setActiveChannel(ch);
      if (deviceId) {
        fetch("/api/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ device_id: deviceId, channel_id: ch.id }),
        })
          .then(() => refreshUserLists(deviceId))
          .catch(() => {});
      }
      if (window.innerWidth < 1024) {
        playerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [deviceId, refreshUserLists]
  );

  const isFavorite = useMemo(
    () => Boolean(activeChannel && favorites.some((f) => f.id === activeChannel.id)),
    [activeChannel, favorites]
  );

  const toggleFavorite = async (ch: Channel) => {
    if (!deviceId) return;
    const exists = favorites.some((f) => f.id === ch.id);
    if (exists) {
      await fetch("/api/favorites?device_id=" + encodeURIComponent(deviceId) + "&channel_id=" + encodeURIComponent(ch.id), {
        method: "DELETE",
      });
    } else {
      await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId, channel_id: ch.id }),
      });
    }
    await refreshUserLists(deviceId);
  };

  const handleTriggerPwaInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    setDeferredPrompt(null);
  };

  const handleNextVerified = () => {
    const pool = [...(summary?.trending || []), ...(summary?.global_news || []), ...channels.filter((c) => c.status === "online")];
    const next = pool.find((c) => c.id !== activeChannel?.id);
    if (next) handlePlayChannel(next);
  };

  // Ordered countries: featured first, then rest by channel count
  const orderedCountries = useMemo(() => {
    const all = summary?.countries || [];
    const byCode = new Map(all.map((c) => [c.code, c]));
    const featured = FEATURED_COUNTRY_CODES.map((code) => byCode.get(code)).filter(Boolean) as typeof all;
    const rest = all.filter((c) => !FEATURED_COUNTRY_CODES.includes(c.code));
    return [...featured, ...rest];
  }, [summary?.countries]);

  const categoryCountMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of summary?.categories || []) m.set(c.category, c.count);
    return m;
  }, [summary?.categories]);

  const displayedChannels =
    activeQuickTab === "favorites" ? favorites : activeQuickTab === "history" ? history : channels;

  useEffect(() => {
    if (!activeChannel?.id) {
      setActiveEpg(null);
      setEpgLoaded(false);
      return;
    }
    let cancelled = false;
    setEpgLoaded(false);
    fetch("/api/epg?channel_id=" + encodeURIComponent(activeChannel.id) + "&range=week")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setActiveEpg({
          now: data.now || null,
          next: data.next || null,
          schedule: data.schedule || [],
          days: data.days || {},
          available: Boolean(data.available),
        });
        const dayKeys = Object.keys(data.days || {}).sort();
        setSelectedEpgDay(dayKeys[0] || "");
        setEpgLoaded(true);
      })
      .catch(() => {
        if (!cancelled) {
          setActiveEpg(null);
          setEpgLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeChannel?.id]);

  useEffect(() => {
    const ids = Array.from(
      new Set([
        ...displayedChannels.map((c) => c.id),
        ...(summary?.trending || []).slice(0, 5).map((c) => c.id),
      ])
    ).slice(0, 60);
    if (ids.length === 0) return;
    let cancelled = false;
    fetch("/api/epg?channel_ids=" + encodeURIComponent(ids.join(",")))
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.byChannel) setEpgByChannel((prev) => ({ ...prev, ...data.byChannel }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [displayedChannels, summary?.trending]);

  useEffect(() => {
    if (activeQuickTab !== "guide") return;
    let cancelled = false;
    setGuideLoading(true);
    fetch("/api/epg?guide=1&limit=40")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setGuideItems(data.guide || []);
      })
      .finally(() => {
        if (!cancelled) setGuideLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeQuickTab]);

  const formatEpgTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

  // Scroll the Channel Directory into view (after the mobile drawer has closed)
  const scrollToDirectory = useCallback(() => {
    window.setTimeout(() => {
      directorySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, []);

  // Category clicks always show the GLOBAL list matching the badge count (e.g. all 408 Documentary channels)
  const handleSelectCategory = useCallback(
    (cat: string) => {
      setSelectedCategory(cat);
      setSelectedCountry("ALL");
      setActiveQuickTab("browse");
      setPage(1);
      setMobileDrawerOpen(false);
      scrollToDirectory();
    },
    [scrollToDirectory]
  );

  const handleSelectLanguage = useCallback(
    (lang: string) => {
      setSelectedLanguage(lang);
      if (lang !== "All") setSelectedCountry("ALL");
      setActiveQuickTab("browse");
      setPage(1);
      setMobileDrawerOpen(false);
      scrollToDirectory();
    },
    [scrollToDirectory]
  );

  const handleSelectCountry = useCallback(
    (code: string) => {
      setSelectedCountry(code);
      setActiveQuickTab("browse");
      setPage(1);
      scrollToDirectory();
    },
    [scrollToDirectory]
  );

  const handleQuickTab = useCallback(
    (tab: "browse" | "favorites" | "history" | "guide") => {
      setActiveQuickTab(tab);
      if (tab === "guide") {
        setSelectedCountry("ALL");
        setPage(1);
      }
      scrollToDirectory();
    },
    [scrollToDirectory]
  );

  const clearAllFilters = useCallback(() => {
    setSelectedCategory("All Countries");
    setSelectedCountry("ALL");
    setSelectedLanguage("All");
    setSearchQuery("");
    setDebouncedQuery("");
    setOnlyVerified(false);
    setActiveQuickTab("browse");
    setPage(1);
  }, []);

  const selectedCountryInfo = orderedCountries.find((c) => c.code === selectedCountry);
  const hasActiveFilters =
    activeQuickTab !== "browse" ||
    selectedCategory !== "All Countries" ||
    selectedCountry !== "ALL" ||
    selectedLanguage !== "All" ||
    debouncedQuery.length > 0 ||
    onlyVerified;

  const navItems = [
    { label: "Home", icon: Home, onClick: () => { clearAllFilters(); window.scrollTo({ top: 0, behavior: "smooth" }); } },
    { label: "Live TV", icon: Tv, onClick: () => { setOnlyVerified(true); setActiveQuickTab("browse"); playerSectionRef.current?.scrollIntoView({ behavior: "smooth" }); } },
    { label: "Explore", icon: Compass, onClick: () => { setSelectedCountry("ALL"); setOnlyVerified(false); setActiveQuickTab("browse"); setPage(1); scrollToDirectory(); } },
    { label: "News", icon: Newspaper, onClick: () => handleSelectCategory("News") },
    { label: "Sports", icon: Trophy, onClick: () => handleSelectCategory("Sports") },
    { label: "Movies", icon: Film, onClick: () => handleSelectCategory("Movies") },
    { label: "Music", icon: Music, onClick: () => handleSelectCategory("Music") },
    { label: "AI Control", icon: Bot, onClick: () => setAiControlOpen(true) },
  ];

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#0a1d42_0%,#040b18_55%,#020611_100%)] text-slate-100 pb-20 lg:pb-6">
      {/* ================= TOP NAVBAR ================= */}
      <header className="sticky top-0 z-40 border-b border-sky-400/15 bg-[#040b18]/90 backdrop-blur-xl">
        <div className="max-w-[1680px] mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-3">
          {/* Brand + Mobile Menu */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Kategoriler"
              className="lg:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 text-sky-300"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => { setSelectedCountry("TR"); setSelectedCategory("All Countries"); setActiveQuickTab("browse"); }}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-900 p-[2px] shadow-[0_0_20px_rgba(56,189,248,0.55)]">
                <div className="w-full h-full rounded-full bg-[#041026] flex items-center justify-center">
                  <Globe2 className="w-5 h-5 text-sky-300" />
                </div>
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold tracking-tight text-white leading-none">
                  GLOBAL TV NETWORK
                </div>
                <div className="text-[9px] sm:text-[10px] font-semibold tracking-[0.2em] text-sky-300/90 mt-0.5">
                  THE WORLD, ONE SCREEN.
                </div>
              </div>
            </button>
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                (item.label === "Home" && selectedCategory === "All Countries" && activeQuickTab === "browse") ||
                selectedCategory === item.label;
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={"flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition " + (active ? "glass-card-active text-white" : "text-slate-300 hover:text-white hover:bg-white/5")}
                >
                  <Icon className="w-3.5 h-3.5 text-sky-300" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Search + Actions */}
          <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
            <div className="relative flex-1 max-w-[220px] sm:max-w-[260px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setActiveQuickTab("browse"); }}
                placeholder="Search any channel..."
                className="w-full bg-slate-900/80 border border-sky-400/20 focus:border-sky-400/60 rounded-full pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none transition"
              />
            </div>

            <button
              onClick={() => { setShareTargetChannel(null); setShareModalOpen(true); }}
              title="Uygulamayı Paylaş"
              className="p-2 rounded-xl bg-white/5 hover:bg-sky-500/20 border border-white/10 text-sky-200 transition"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              onClick={() => { setDownloadPlatform("PWA"); setDownloadModalOpen(true); }}
              title="Uygulamayı İndir / Kur"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200 text-xs font-semibold transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">İndir</span>
            </button>

            <button
              onClick={() => setAiControlOpen(true)}
              title="AI Control Center Bildirimleri"
              className="hidden sm:flex p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 relative"
            >
              <Bell className="w-4 h-4" />
              <span className="w-2 h-2 rounded-full bg-emerald-400 absolute top-1.5 right-1.5" />
            </button>

            <div className="hidden md:flex w-8 h-8 rounded-full bg-gradient-to-br from-sky-400 to-blue-700 items-center justify-center text-white border border-sky-300/40" title="Chef Selçuk Parlak">
              <User className="w-4 h-4" />
            </div>
          </div>
        </div>
      </header>

      {/* ================= MAIN 3-COLUMN GRID ================= */}
      <main className="max-w-[1680px] mx-auto px-3 sm:px-5 pt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT SIDEBAR: Explore the World + Global Media Intelligence */}
        <aside className="hidden lg:flex lg:col-span-2 flex-col gap-4">
          <div className="glass-panel rounded-2xl p-3.5">
            <h2 className="text-sm font-bold text-white">Explore the World</h2>
            <p className="text-[11px] text-slate-400 mt-0.5 mb-3">Click on a country or browse by category</p>

            <div className="space-y-1">
              {CATEGORY_ORDER.map((cat) => {
                const count =
                  cat === "All Countries"
                    ? summary?.total_countries || 180
                    : categoryCountMap.get(cat) || 0;
                const active = selectedCategory === cat && activeQuickTab === "browse";
                return (
                  <button
                    key={cat}
                    onClick={() => handleSelectCategory(cat)}
                    className={"w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition " + (active ? "glass-card-active text-white font-semibold" : "text-slate-300 hover:bg-white/5 hover:text-white")}
                  >
                    <span className="truncate">{cat}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Language Filter */}
            <div className="mt-3 pt-3 border-t border-white/10">
              <label className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1.5">
                Dil Filtresi
              </label>
              <select
                value={selectedLanguage}
                onChange={(e) => handleSelectLanguage(e.target.value)}
                className="w-full bg-slate-900/90 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-400"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l === "All" ? "Tüm Diller" : l}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Global Media Intelligence Card */}
          <div className="glass-panel rounded-2xl p-4 relative overflow-hidden border-sky-400/30 bg-[radial-gradient(circle_at_bottom_right,rgba(56,189,248,0.22),transparent_65%)]">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              AI Intelligence
            </div>
            <h3 className="text-sm font-bold text-white leading-snug">Global Media Intelligence</h3>
            <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
              Compare news. Discover perspectives. Understand the world.
            </p>
            <button
              onClick={() => setMediaIntelOpen(true)}
              className="mt-3 w-full py-2 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-xs font-semibold text-sky-200 transition"
            >
              Explore AI Insights →
            </button>
          </div>
        </aside>

        {/* CENTER COLUMN: World Map + Country Strip + Live Player + Channel Directory */}
        <section className="lg:col-span-7 flex flex-col gap-4 min-w-0">
          {/* Interactive Dark World Map */}
          <div ref={mapSectionRef}>
            <WorldMap
              countries={summary?.countries || []}
              selectedCountry={selectedCountry}
              onSelectCountry={(code) => handleSelectCountry(code)}
              totalChannels={summary?.total_channels || 0}
              totalCountries={summary?.total_countries || 0}
              onlineChannels={summary?.online_channels || 0}
            />
          </div>

          {/* Horizontally Scrollable Country Cards Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => handleSelectCountry("ALL")}
              className={"shrink-0 min-w-[116px] p-2.5 rounded-xl border text-left transition " + (selectedCountry === "ALL" ? "glass-card-active" : "glass-panel hover:border-sky-400/40")}
            >
              <div className="text-lg leading-none mb-1">🌐</div>
              <div className="text-xs font-bold text-white">All World</div>
              <div className="text-[10px] text-sky-300">{(summary?.total_channels || 0).toLocaleString("tr-TR")} Channels</div>
            </button>

            {orderedCountries.slice(0, 40).map((c) => {
              const active = selectedCountry === c.code;
              return (
                <button
                  key={c.code}
                  onClick={() => handleSelectCountry(c.code)}
                  className={"shrink-0 min-w-[122px] p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 " + (active ? "glass-card-active" : "glass-panel hover:border-sky-400/40")}
                >
                  <div className="min-w-0">
                    <div className="text-lg leading-none mb-1">{c.flag}</div>
                    <div className="text-xs font-bold text-white truncate">{c.name}</div>
                    <div className="text-[10px] text-sky-300">{c.channel_count} Channels</div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>

          {/* Live Video Player + Channel Details Split */}
          <div ref={playerSectionRef} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            <div className="md:col-span-7">
              <LivePlayer
                channel={activeChannel}
                onOpenCast={() => setCastModalOpen(true)}
                onNextVerified={handleNextVerified}
                nowTitle={activeEpg?.now?.title || null}
                currentProgram={activeEpg?.now || null}
              />
            </div>

            <div className="md:col-span-5 glass-panel rounded-2xl p-4 flex flex-col justify-between">
              {activeChannel ? (
                <>
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl leading-none">{activeChannel.country_flag || "🌐"}</span>
                        <div className="min-w-0">
                          <h2 className="text-base font-extrabold text-white truncate">{activeChannel.name}</h2>
                          <div className="text-xs text-slate-400 truncate">
                            {activeChannel.country_name || activeChannel.country_code} · {activeChannel.category} · {activeChannel.language}
                          </div>
                        </div>
                      </div>
                      <span
                        className={
                          "shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border " +
                          (activeChannel.status === "online"
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                            : activeChannel.status === "checking"
                            ? "bg-sky-500/20 text-sky-300 border-sky-400/30"
                            : "bg-rose-500/20 text-rose-300 border-rose-400/30")
                        }
                      >
                        {activeChannel.status === "online" ? "● VERIFIED" : activeChannel.status === "checking" ? "OPEN HLS" : "OFFLINE"}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 mt-3 leading-relaxed line-clamp-3">
                      {activeChannel.description}
                    </p>


                    <div className="mt-3 rounded-xl border border-sky-400/25 bg-sky-500/10 p-3">
                      {!epgLoaded ? (
                        <div className="text-[11px] text-slate-400">Yayın akışı yükleniyor...</div>
                      ) : activeEpg?.available || activeEpg?.now || (activeEpg?.schedule || []).length > 0 ? (
                        <>
                          {activeEpg?.now ? (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">📺 Şu An Yayında</div>
                                <div className="text-[10px] text-slate-300 tabular-nums">
                                  {formatEpgTime(activeEpg.now.start_time)} – {formatEpgTime(activeEpg.now.end_time)}
                                </div>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <div className="text-sm font-bold text-white leading-snug">{activeEpg.now.title}</div>
                                {activeEpg.now.category && (
                                  <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-100">
                                    {activeEpg.now.category}
                                  </span>
                                )}
                              </div>
                              {activeEpg.now.description && (
                                <p className="mt-1 text-[11px] text-slate-300 line-clamp-3">{activeEpg.now.description}</p>
                              )}
                              <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400"
                                  style={{ width: Math.max(2, activeEpg.now.progress || 0) + "%" }}
                                />
                              </div>
                              {activeEpg.next && (
                                <div className="mt-2 text-[11px] text-slate-300">
                                  <span className="font-semibold text-sky-200">Sonraki:</span> {activeEpg.next.title}
                                  {activeEpg.next.category ? <span className="text-cyan-200"> · {activeEpg.next.category}</span> : null}
                                  <span className="text-slate-400"> · {formatEpgTime(activeEpg.next.start_time)}</span>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="text-[11px] text-slate-300">Şu an için canlı program kaydı yok; günlük ve haftalık akış aşağıda.</div>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <button
                              onClick={() => { setScheduleOpen(true); setEpgRange("day"); }}
                              className={"rounded-lg px-2 py-1 text-[11px] font-semibold border " + (scheduleOpen && epgRange === "day" ? "bg-sky-500/30 border-sky-400/50 text-white" : "bg-white/5 border-white/10 text-sky-200")}
                            >
                              Günlük Akış
                            </button>
                            <button
                              onClick={() => { setScheduleOpen(true); setEpgRange("week"); }}
                              className={"rounded-lg px-2 py-1 text-[11px] font-semibold border " + (scheduleOpen && epgRange === "week" ? "bg-sky-500/30 border-sky-400/50 text-white" : "bg-white/5 border-white/10 text-sky-200")}
                            >
                              Haftalık Akış (7 Gün)
                            </button>
                            {scheduleOpen && (
                              <button onClick={() => setScheduleOpen(false)} className="text-[11px] text-slate-400 hover:text-white">Gizle</button>
                            )}
                          </div>

                          {scheduleOpen && (
                            <div className="mt-2">
                              <div className="flex gap-1 overflow-x-auto pb-1">
                                {Object.keys(activeEpg?.days || {}).sort().map((day, idx) => {
                                  const labelDate = new Date(day + "T12:00:00");
                                  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
                                  const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
                                  const label = day === todayKey ? "Bugün" : day === tomorrow ? "Yarın" : labelDate.toLocaleDateString("tr-TR", { weekday: "short" });
                                  const visible = epgRange === "week" || idx === 0 || day === selectedEpgDay;
                                  if (!visible && epgRange === "day") return null;
                                  return (
                                    <button
                                      key={day}
                                      onClick={() => setSelectedEpgDay(day)}
                                      className={"shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold border " + (selectedEpgDay === day ? "bg-sky-500 text-slate-950 border-sky-300" : "bg-white/5 border-white/10 text-slate-200")}
                                    >
                                      {label}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="mt-2 max-h-52 overflow-y-auto space-y-1">
                                {((activeEpg?.days || {})[selectedEpgDay] || []).length === 0 ? (
                                  <div className="text-[11px] text-slate-400">Bu gün için yayın akışı kaydı yok.</div>
                                ) : (
                                  ((activeEpg?.days || {})[selectedEpgDay] || []).map((p) => (
                                    <div key={p.id} className="rounded-lg bg-slate-950/40 px-2 py-1.5">
                                      <div className="flex items-start justify-between gap-2 text-[11px]">
                                        <span className="text-slate-400 tabular-nums shrink-0">
                                          {formatEpgTime(p.start_time)} – {formatEpgTime(p.end_time)}
                                        </span>
                                        <span className="text-slate-100 flex-1 font-semibold">{p.title}</span>
                                        {p.category && (
                                          <span className="shrink-0 rounded-full border border-cyan-400/30 px-1.5 py-0.5 text-[9px] text-cyan-100">{p.category}</span>
                                        )}
                                      </div>
                                      {p.description && <p className="mt-0.5 text-[10px] text-slate-400 line-clamp-2">{p.description}</p>}
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-[11px] text-slate-400">Bu kanal için canlı EPG verisi henüz paylaşılmıyor</div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {(activeChannel.tags || [activeChannel.category]).slice(0, 4).map((tag) => (
                        <span key={tag} className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-300">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleFavorite(activeChannel)}
                        className={"flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold transition " + (isFavorite ? "bg-amber-500/20 border-amber-400/50 text-amber-300" : "bg-white/5 hover:bg-white/10 border-white/15 text-slate-200")}
                      >
                        <Star className={"w-3.5 h-3.5 " + (isFavorite ? "fill-amber-300" : "")} />
                        {isFavorite ? "Favorilerde" : "Add to Favorites"}
                      </button>

                      <button
                        onClick={() => { setShareTargetChannel(activeChannel); setShareModalOpen(true); }}
                        className="p-2 rounded-xl bg-white/5 hover:bg-sky-500/20 border border-white/15 text-sky-200 transition"
                        title="Kanalı Paylaş"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => setCastModalOpen(true)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-sky-500/20 border border-white/15 text-sky-200 transition"
                        title="TV'ye Yansıt"
                      >
                        <Cast className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => playerSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-extrabold text-xs shadow-[0_0_20px_rgba(56,189,248,0.35)] transition"
                      >
                        <Play className="w-3.5 h-3.5 fill-slate-950" />
                        Watch Live
                      </button>
                      {activeChannel.official_website && (
                        <a
                          href={activeChannel.official_website}
                          target="_blank"
                          rel="noreferrer"
                          title="Resmî Kanal Web Sitesi"
                          className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-300 transition"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-400">İzlemek için bir kanal seçin...</div>
              )}
            </div>
          </div>

          {/* Paginated Channel Directory for Selected Country / Category / Search / Favorites / History */}
          <div ref={directorySectionRef} className="glass-panel rounded-2xl p-4 scroll-mt-20">
            {hasActiveFilters && (
              <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300 mr-1">Aktif Filtre</span>
                {activeQuickTab === "favorites" && (
                  <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">⭐ Favoriler ({favorites.length})</span>
                )}
                {activeQuickTab === "history" && (
                  <span className="rounded-full bg-indigo-500/20 border border-indigo-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200">🕘 Geçmiş ({history.length})</span>
                )}
                {activeQuickTab === "guide" && (
                  <span className="rounded-full bg-cyan-500/20 border border-cyan-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">📺 TV Guide</span>
                )}
                {(activeQuickTab === "browse" || activeQuickTab === "guide") && selectedCategory !== "All Countries" && (
                  <span className="rounded-full bg-sky-500/20 border border-sky-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-sky-100">Kategori: {selectedCategory}</span>
                )}
                {(activeQuickTab === "browse" || activeQuickTab === "guide") && (
                  <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-slate-100">
                    {selectedCountry === "ALL"
                      ? "Tüm Dünya"
                      : (selectedCountryInfo?.flag || "") + " " + (selectedCountryInfo?.name || selectedCountry)}
                  </span>
                )}
                {(activeQuickTab === "browse" || activeQuickTab === "guide") && selectedLanguage !== "All" && (
                  <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-slate-100">Dil: {selectedLanguage}</span>
                )}
                {(activeQuickTab === "browse" || activeQuickTab === "guide") && debouncedQuery && (
                  <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-slate-100">Arama: {debouncedQuery}</span>
                )}
                {(activeQuickTab === "browse" || activeQuickTab === "guide") && onlyVerified && (
                  <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">Sadece Doğrulanmış</span>
                )}
                {(activeQuickTab === "browse" || activeQuickTab === "guide") && (
                  <span className="text-[11px] font-bold text-white">({totalMatches.toLocaleString("tr-TR")} kanal)</span>
                )}
                <button
                  onClick={clearAllFilters}
                  className="ml-auto rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-100 hover:bg-white/20 transition"
                >
                  Filtreyi Temizle
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  {activeQuickTab === "favorites"
                    ? "⭐ Favori Kanallarım"
                    : activeQuickTab === "history"
                    ? "🕘 Son İzlenen Kanallar"
                    : activeQuickTab === "guide"
                    ? "📺 Global TV Guide — Canlı Yayın Dizini"
                    : selectedCountry === "ALL"
                    ? "🌐 Global Kanal Kataloğu"
                    : (orderedCountries.find((c) => c.code === selectedCountry)?.flag || "") +
                      " " +
                      (orderedCountries.find((c) => c.code === selectedCountry)?.name || selectedCountry) +
                      " TV Kanalları"}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {activeQuickTab === "browse" || activeQuickTab === "guide"
                    ? totalMatches.toLocaleString("tr-TR") + " kanal bulundu · Doğrulanmış canlı yayınlar en üstte listelenir"
                    : displayedChannels.length + " kayıt"}
                </p>
              </div>

              {(activeQuickTab === "browse" || activeQuickTab === "guide") && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setOnlyVerified((v) => !v); setPage(1); }}
                    className={"inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition " + (onlyVerified ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10")}
                  >
                    <Radio className="w-3 h-3" />
                    Sadece Doğrulanmış
                  </button>
                  <button
                    onClick={() => setMobileDrawerOpen(true)}
                    className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px] text-slate-200"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    Filtre
                  </button>
                </div>
              )}
            </div>

            {loadingChannels && activeQuickTab === "browse" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-20 rounded-xl bg-white/5 animate-pulse" />
                ))}
              </div>
            ) : activeQuickTab === "guide" ? (
              <div className="space-y-2">
                <div className="text-xs font-bold text-white mb-1">📺 Canlı Yayın Akışı (TV Guide)</div>
                {guideLoading ? (
                  <div className="py-8 text-center text-xs text-slate-400">Yayın akışı yükleniyor...</div>
                ) : guideItems.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">Şu anda gerçek EPG verisi olan kanal bulunamadı.</div>
                ) : (
                  guideItems.map((item) => (
                    <div key={item.channel.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span>{item.channel.country_flag || "🌐"}</span>
                          <span className="text-sm font-bold text-white truncate">{item.channel.name}</span>
                        </div>
                        {item.now ? (
                          <>
                            <div className="mt-1 text-xs text-sky-100">
                              Şu an: <span className="font-semibold text-white">{item.now.title}</span>
                              {item.now.category ? <span className="ml-1 rounded-full border border-cyan-400/30 px-1.5 py-0.5 text-[9px] text-cyan-100">{item.now.category}</span> : null}
                              <span className="text-slate-400"> · {formatEpgTime(item.now.start_time)} – {formatEpgTime(item.now.end_time)}</span>
                            </div>
                            {item.now.description && (
                              <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">{item.now.description}</p>
                            )}
                            <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400" style={{ width: Math.max(2, item.now.progress || 0) + "%" }} />
                            </div>
                          </>
                        ) : (
                          <div className="mt-1 text-[11px] text-slate-400">Bu kanal için canlı EPG verisi henüz paylaşılmıyor</div>
                        )}
                        {item.next && (
                          <div className="mt-1 text-[11px] text-slate-300">Sonraki: {item.next.title} · {formatEpgTime(item.next.start_time)}</div>
                        )}
                      </div>
                      <div className="shrink-0 flex sm:flex-col gap-1.5">
                        <button
                        onClick={() => handlePlayChannel(item.channel)}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 text-slate-950 text-xs font-extrabold"
                      >
                        <Play className="w-3.5 h-3.5 fill-slate-950" />
                        İzle
                      </button>
                      <button
                        onClick={() => {
                          handlePlayChannel(item.channel);
                          setScheduleOpen(true);
                          setEpgRange("week");
                          playerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="inline-flex items-center justify-center px-3 py-2 rounded-xl border border-sky-400/30 bg-sky-500/10 text-sky-100 text-[11px] font-semibold"
                      >
                        Haftalık Akış
                      </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : displayedChannels.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Bu filtre için kanal bulunamadı. Filtreyi temizleyip tüm dünyayı keşfedebilirsin.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {displayedChannels.map((ch) => {
                  const isAct = activeChannel?.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => handlePlayChannel(ch)}
                      className={"p-2.5 rounded-xl border text-left transition flex flex-col justify-between gap-2 " + (isAct ? "glass-card-active" : "bg-white/[0.03] hover:bg-white/[0.07] border-white/10")}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="text-base leading-none">{ch.country_flag || "🌐"}</span>
                        <span
                          className={
                            "text-[9px] font-bold px-1.5 py-0.5 rounded " +
                            (ch.status === "online"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : ch.status === "checking"
                              ? "bg-sky-500/15 text-sky-300"
                              : "bg-rose-500/20 text-rose-300")
                          }
                        >
                          {ch.status === "online" ? "LIVE" : ch.status === "checking" ? "HLS" : "OFF"}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{ch.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {ch.category} · {ch.language}
                        </div>
                        {epgByChannel[ch.id]?.now?.title && (
                          <div className="text-[10px] text-sky-300 truncate mt-0.5">
                            Şu an: {epgByChannel[ch.id].now?.title}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Server-side Pagination */}
            {(activeQuickTab === "browse" || activeQuickTab === "guide") && totalPages > 1 && (
              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Sayfa <strong className="text-white">{page}</strong> / {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 text-slate-200 transition"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Önceki
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 text-slate-200 transition"
                  >
                    Sonraki <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT SIDEBAR: Global News + Trending Channels + Quick Access + Platform Downloads + Status Bar */}
        <aside className="lg:col-span-3 flex flex-col gap-4">
          {/* Global News Card */}
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-white">Global News</h3>
              <button
                onClick={() => setMediaIntelOpen(true)}
                className="text-[11px] font-semibold text-sky-300 hover:text-sky-200"
              >
                Compare →
              </button>
            </div>
            <div className="rounded-xl p-3.5 bg-[linear-gradient(135deg,rgba(14,165,233,0.22),rgba(15,23,42,0.9))] border border-sky-400/25 mb-3">
              <span className="inline-block text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-600 text-white mb-1.5">
                LIVE
              </span>
              <div className="text-sm font-bold text-white leading-snug">World News Latest Updates</div>
              <p className="text-[11px] text-slate-300 mt-1">
                Uluslararası haber kanallarına tek tıkla geçin veya çoklu ekranda karşılaştırın.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(summary?.global_news || []).slice(0, 6).map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => handlePlayChannel(ch)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-sky-500/20 border border-white/10 text-[11px] font-medium text-slate-200 transition"
                >
                  <span>{ch.country_flag}</span>
                  <span>{ch.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Trending Channels Ranked List */}
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-orange-400" />
                Trending Channels
              </h3>
              <button
                onClick={() => { setOnlyVerified(true); setSelectedCountry("ALL"); setActiveQuickTab("browse"); }}
                className="text-[11px] font-semibold text-sky-300 hover:text-sky-200"
              >
                See All →
              </button>
            </div>

            <div className="space-y-1.5">
              {(summary?.trending || []).slice(0, 5).map((ch, idx) => (
                <button
                  key={ch.id}
                  onClick={() => handlePlayChannel(ch)}
                  className={"w-full flex items-center justify-between gap-2 p-2 rounded-xl transition " + (activeChannel?.id === ch.id ? "glass-card-active" : "hover:bg-white/5")}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-bold text-slate-400 w-4">{idx + 1}</span>
                    <span className="text-base leading-none">{ch.country_flag}</span>
                    <div className="text-left min-w-0">
                      <div className="text-xs font-bold text-white truncate">{ch.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{ch.country_name}</div>
                      {epgByChannel[ch.id]?.now?.title && (
                        <div className="text-[10px] text-sky-300 truncate">Şu an: {epgByChannel[ch.id].now?.title}</div>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold text-rose-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                    LIVE
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Access 2x2 Grid */}
          <div className="glass-panel rounded-2xl p-4">
            <h3 className="text-sm font-bold text-white mb-3">⚡ Quick Access</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => { setSelectedCountry("ALL"); setActiveQuickTab("browse"); mapSectionRef.current?.scrollIntoView({ behavior: "smooth" }); }}
                className="p-3 rounded-xl bg-white/5 hover:bg-sky-500/15 border border-white/10 flex flex-col items-center gap-1.5 transition"
              >
                <Globe2 className="w-5 h-5 text-sky-400" />
                <span className="text-xs font-semibold text-white">World Map</span>
              </button>
              <button
                onClick={() => handleQuickTab("guide")}
                className="p-3 rounded-xl bg-white/5 hover:bg-sky-500/15 border border-white/10 flex flex-col items-center gap-1.5 transition"
              >
                <Tv className="w-5 h-5 text-cyan-400" />
                <span className="text-xs font-semibold text-white">TV Guide</span>
              </button>
              <button
                onClick={() => handleQuickTab("favorites")}
                className="p-3 rounded-xl bg-white/5 hover:bg-amber-500/15 border border-white/10 flex flex-col items-center gap-1.5 transition"
              >
                <Star className="w-5 h-5 text-amber-400" />
                <span className="text-xs font-semibold text-white">Favorites ({favorites.length})</span>
              </button>
              <button
                onClick={() => handleQuickTab("history")}
                className="p-3 rounded-xl bg-white/5 hover:bg-indigo-500/15 border border-white/10 flex flex-col items-center gap-1.5 transition"
              >
                <History className="w-5 h-5 text-indigo-400" />
                <span className="text-xs font-semibold text-white">History ({history.length})</span>
              </button>
            </div>
          </div>

          {/* All-Platform Download Icons Bar */}
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Tüm Platformlara İndir</h3>
              <span className="text-[10px] text-sky-300">PWA Ready</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ["ios", "iOS"],
                ["android", "Android"],
                ["web", "Web"],
                ["windows", "Windows"],
                ["macos", "macOS"],
                ["linux", "Linux"],
                ["chromeos", "ChromeOS"],
                ["androidtv", "Android TV"],
                ["tizen", "Tizen"],
                ["webos", "webOS"],
                ["firetv", "Fire TV"],
              ] as [PlatformId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => { setDownloadPlatform(id); setDownloadModalOpen(true); }}
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-white/5 hover:bg-sky-500/20 border border-white/10 hover:border-sky-400/40 text-[10px] font-semibold text-slate-200 transition"
                >
                  <PlatformIcon id={id} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Bottom AI Status Bar */}
          <button
            onClick={() => setAiControlOpen(true)}
            className="glass-panel hover:border-sky-400/50 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] transition"
          >
            <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              All Systems Online
            </span>
            <span className="text-sky-300 font-semibold">
              {summary?.active_agents || 22} AI Agents Active
            </span>
            <span className="text-slate-400">7/24 Self-Heal</span>
          </button>
        </aside>
      </main>

      {/* ================= MOBILE CATEGORY DRAWER ================= */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm" onClick={() => setMobileDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full bg-[#061229] border-r border-sky-400/25 p-4 overflow-y-auto z-10 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Explore the World</span>
              <button onClick={() => setMobileDrawerOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              {CATEGORY_ORDER.map((cat) => (
                <button
                  key={cat}
                  onClick={() => handleSelectCategory(cat)}
                  className={"w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium " + (selectedCategory === cat ? "glass-card-active text-white" : "text-slate-300 hover:bg-white/5")}
                >
                  <span>{cat}</span>
                  <span className="text-[11px] text-slate-400">
                    {cat === "All Countries" ? summary?.total_countries || 180 : categoryCountMap.get(cat) || 0}
                  </span>
                </button>
              ))}
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1.5">Dil Filtresi</label>
              <select
                value={selectedLanguage}
                onChange={(e) => handleSelectLanguage(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-200"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l === "All" ? "Tüm Diller" : l}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => { setMobileDrawerOpen(false); setMediaIntelOpen(true); }}
              className="w-full py-2.5 rounded-xl bg-sky-500/20 border border-sky-400/35 text-xs font-semibold text-sky-200"
            >
              ✨ Global Media Intelligence
            </button>
          </div>
        </div>
      )}

      {/* ================= MOBILE BOTTOM NAVIGATION BAR ================= */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-sky-400/20 bg-[#040b18]/95 backdrop-blur-xl px-2 py-1.5">
        <div className="grid grid-cols-5 gap-1">
          <button
            onClick={() => { setActiveQuickTab("browse"); setSelectedCategory("All Countries"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            className="flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold text-sky-300"
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </button>
          <button
            onClick={() => mapSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold text-slate-300"
          >
            <Globe2 className="w-4 h-4" />
            <span>Map</span>
          </button>
          <button
            onClick={() => playerSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold text-slate-300"
          >
            <Tv className="w-4 h-4" />
            <span>Live TV</span>
          </button>
          <button
            onClick={() => handleQuickTab("favorites")}
            className="flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold text-slate-300"
          >
            <Star className="w-4 h-4" />
            <span>Favori</span>
          </button>
          <button
            onClick={() => setAiControlOpen(true)}
            className="flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold text-slate-300"
          >
            <Bot className="w-4 h-4" />
            <span>AI Agents</span>
          </button>
        </div>
      </nav>

      {/* ================= MODALS ================= */}
      <CastModal open={castModalOpen} onClose={() => setCastModalOpen(false)} channel={activeChannel} />
      <ShareModal open={shareModalOpen} onClose={() => setShareModalOpen(false)} channel={shareTargetChannel} />
      <DownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        initialPlatform={downloadPlatform}
        canInstallPwa={Boolean(deferredPrompt)}
        onTriggerPwaInstall={handleTriggerPwaInstall}
        installed={pwaInstalled}
        apkAvailable={apkAvailable}
      />
      <AiControlModal
        open={aiControlOpen}
        onClose={() => setAiControlOpen(false)}
        summary={summary}
        onDataMutated={refreshSummary}
      />
      <MediaIntelligenceModal
        open={mediaIntelOpen}
        onClose={() => setMediaIntelOpen(false)}
        channels={summary?.global_news || summary?.trending || []}
      />
    </div>
  );
}
