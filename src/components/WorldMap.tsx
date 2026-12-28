"use client";

import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { ChevronRight, Clock, Globe2, Radio, Tv } from "lucide-react";
import type { CountrySummary } from "@/lib/types";

interface WorldMapProps {
  countries: CountrySummary[];
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
  totalChannels: number;
  totalCountries: number;
  onlineChannels: number;
}

export default function WorldMap({
  countries,
  selectedCountry,
  onSelectCountry,
  totalChannels,
  totalCountries,
  onlineChannels,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  const activeCountry = countries.find((c) => c.code === selectedCountry) || countries[0];

  useEffect(() => {
    if (!containerRef.current || mapRef.current || countries.length === 0) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
      center: [22, 28],
      zoom: 1.55,
      minZoom: 1,
      maxZoom: 6,
      attributionControl: { compact: true },
    });

    mapRef.current = map;

    map.on("load", () => {
      const features = countries.map((c) => ({
        type: "Feature" as const,
        properties: {
          code: c.code,
          name: c.name,
          flag: c.flag,
          channel_count: c.channel_count,
          online_count: c.online_count,
          radius: Math.max(5, Math.min(15, 4 + Math.log2(c.channel_count + 1) * 1.4)),
        },
        geometry: {
          type: "Point" as const,
          coordinates: [c.lng, c.lat],
        },
      }));

      map.addSource("gtv-countries", {
        type: "geojson",
        data: { type: "FeatureCollection", features },
      });

      map.addLayer({
        id: "gtv-country-glow",
        type: "circle",
        source: "gtv-countries",
        paint: {
          "circle-radius": ["*", ["get", "radius"], 2.1],
          "circle-color": "#38bdf8",
          "circle-opacity": 0.16,
          "circle-blur": 0.8,
        },
      });

      map.addLayer({
        id: "gtv-country-dots",
        type: "circle",
        source: "gtv-countries",
        paint: {
          "circle-radius": ["get", "radius"],
          "circle-color": [
            "case",
            ["==", ["get", "code"], selectedCountry],
            "#34d399",
            [">", ["get", "online_count"], 0],
            "#38bdf8",
            "#60a5fa",
          ],
          "circle-opacity": 0.9,
          "circle-stroke-width": 1.5,
          "circle-stroke-color": "#e0f2fe",
        },
      });

      map.on("click", "gtv-country-dots", (e) => {
        const feat = e.features?.[0];
        const code = feat?.properties?.code;
        if (code) onSelectCountry(String(code));
      });

      map.on("mouseenter", "gtv-country-dots", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "gtv-country-dots", () => {
        map.getCanvas().style.cursor = "";
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countries.length]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    if (map.getLayer("gtv-country-dots")) {
      map.setPaintProperty("gtv-country-dots", "circle-color", [
        "case",
        ["==", ["get", "code"], selectedCountry],
        "#34d399",
        [">", ["get", "online_count"], 0],
        "#38bdf8",
        "#60a5fa",
      ]);
    }

    if (activeCountry && selectedCountry !== "ALL") {
      map.flyTo({
        center: [activeCountry.lng, activeCountry.lat],
        zoom: 2.8,
        speed: 0.9,
        essential: true,
      });
    } else if (selectedCountry === "ALL") {
      map.flyTo({ center: [22, 26], zoom: 1.55, speed: 0.9, essential: true });
    }
  }, [selectedCountry, activeCountry]);

  const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="relative w-full h-[250px] sm:h-[310px] lg:h-[340px] rounded-2xl overflow-hidden border border-sky-400/20 bg-[#051026] shadow-[0_0_40px_rgba(14,165,233,0.12)]">
      <div ref={containerRef} className="w-full h-full" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(4,11,24,0.85)_100%)]" />

      {/* Floating Top-Left Stats */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5 sm:gap-2">
        <div className="glass-panel rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300">
            <Tv className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="text-sm sm:text-base font-bold text-white leading-tight">
              {totalChannels.toLocaleString("tr-TR")}
            </div>
            <div className="text-[10px] text-slate-400 leading-tight">Total Channels</div>
          </div>
        </div>

        <div className="glass-panel rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
            <Globe2 className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="text-sm sm:text-base font-bold text-white leading-tight">{totalCountries}</div>
            <div className="text-[10px] text-slate-400 leading-tight">Countries</div>
          </div>
        </div>

        <div className="glass-panel rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
          </div>
          <div>
            <div className="text-sm sm:text-base font-bold text-emerald-300 leading-tight">
              {onlineChannels.toLocaleString("tr-TR")}+
            </div>
            <div className="text-[10px] text-slate-400 leading-tight">Verified Live</div>
          </div>
        </div>
      </div>

      {/* Floating Top-Right Clock Pill */}
      <div className="absolute top-3 right-3 z-10 glass-panel rounded-xl px-3 py-1.5 flex items-center gap-2">
        <Clock className="w-4 h-4 text-sky-400 hidden sm:block" />
        <div className="text-right">
          <div className="text-sm sm:text-base font-bold text-white leading-tight tabular-nums">{timeStr}</div>
          <div className="text-[10px] text-slate-400 leading-tight hidden sm:block">{dateStr}</div>
        </div>
      </div>

      {/* Floating Selected Country Callout */}
      {activeCountry && selectedCountry !== "ALL" && (
        <button
          onClick={() => onSelectCountry(activeCountry.code)}
          className="absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 z-10 glass-panel hover:border-sky-400/60 transition rounded-xl px-3.5 py-2 flex items-center gap-2.5 shadow-[0_0_25px_rgba(56,189,248,0.3)]"
        >
          <span className="text-xl leading-none">{activeCountry.flag}</span>
          <div className="text-left">
            <div className="text-xs sm:text-sm font-semibold text-white leading-tight">{activeCountry.name}</div>
            <div className="text-[10px] sm:text-xs text-sky-300 leading-tight">
              {activeCountry.channel_count} TV Channels
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-sky-300" />
        </button>
      )}

      {/* Bottom-Left Live Global Animated Equalizer */}
      <div className="absolute bottom-3 left-3 z-10 glass-panel rounded-full px-3 py-1.5 flex items-center gap-2.5">
        <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
        <span className="text-xs font-semibold text-white tracking-wide">Live Global</span>
        <div className="flex items-end gap-[2px] h-3.5">
          {[0, 150, 300, 100, 250, 50, 200, 350].map((delay, idx) => (
            <span
              key={idx}
              className="eq-bar w-[2.5px] rounded-full bg-gradient-to-t from-sky-500 to-cyan-300"
              style={{ height: (55 + ((idx * 17) % 45)) + "%", animationDelay: delay + "ms" }}
            />
          ))}
        </div>
      </div>

      {selectedCountry !== "ALL" && (
        <button
          onClick={() => onSelectCountry("ALL")}
          className="absolute bottom-3 right-3 z-10 glass-panel hover:bg-sky-500/20 text-[11px] font-medium text-sky-200 px-3 py-1.5 rounded-full transition"
        >
          Tüm Dünya
        </button>
      )}
    </div>
  );
}
