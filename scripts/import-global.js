
const fs = require("fs");

const SUPABASE_REF = "xijlibdbpprgjchenuml";
const SUPABASE_URL = "https://xijlibdbpprgjchenuml.supabase.co";

async function getServiceKey() {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) throw new Error("Missing SUPABASE_ACCESS_TOKEN");
  const res = await fetch(`https://api.supabase.com/v1/projects/${SUPABASE_REF}/api-keys`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to fetch api-keys: " + res.status);
  const keys = await res.json();
  const sr = keys.find(k => k.name === "service_role" || k.type === "secret");
  if (!sr) throw new Error("No service_role key found");
  return sr.api_key;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "GlobalTVNetwork/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function mapCategory(cats) {
  if (!Array.isArray(cats) || cats.length === 0) return "Other";
  const set = new Set(cats.map(c => String(c).toLowerCase()));
  if (set.has("news") || set.has("business") || set.has("legislative") || set.has("weather")) return "News";
  if (set.has("sports")) return "Sports";
  if (set.has("movies") || set.has("series") || set.has("classic")) return "Movies";
  if (set.has("music")) return "Music";
  if (set.has("documentary") || set.has("science") || set.has("education") || set.has("culture")) return "Documentary";
  if (set.has("kids") || set.has("animation") || set.has("family")) return "Kids";
  if (set.has("lifestyle") || set.has("cooking") || set.has("travel") || set.has("outdoor") || set.has("relax")) return "Lifestyle";
  if (set.has("entertainment") || set.has("general") || set.has("comedy")) return "Entertainment";
  return "Other";
}

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72);
}

async function upsertBatch(serviceKey, table, rows, onConflict) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=${onConflict}`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Upsert ${table} failed (${res.status}): ${txt.slice(0, 300)}`);
  }
}

(async () => {
  console.log("Fetching iptv-org global catalog & country coordinates...");
  const [iptvCountries, iptvChannels, iptvStreams, iptvLogos, geoCountries] = await Promise.all([
    fetchJson("https://iptv-org.github.io/api/countries.json"),
    fetchJson("https://iptv-org.github.io/api/channels.json"),
    fetchJson("https://iptv-org.github.io/api/streams.json"),
    fetchJson("https://iptv-org.github.io/api/logos.json").catch(() => []),
    fetchJson("https://raw.githubusercontent.com/mledoze/countries/master/countries.json").catch(() => []),
  ]);

  console.log("Raw counts:", {
    iptvCountries: iptvCountries.length,
    iptvChannels: iptvChannels.length,
    iptvStreams: iptvStreams.length,
    iptvLogos: iptvLogos.length,
    geoCountries: geoCountries.length,
  });

  // Build geo lookup by ISO2
  const geoMap = new Map();
  for (const g of geoCountries) {
    if (g.cca2 && Array.isArray(g.latlng) && g.latlng.length === 2) {
      geoMap.set(g.cca2.toUpperCase(), {
        lat: Number(g.latlng[0]),
        lng: Number(g.latlng[1]),
        region: g.region || "Global",
      });
    }
  }

  // Build logo lookup by channel id
  const logoMap = new Map();
  for (const l of iptvLogos) {
    if (l.channel && l.url && l.url.startsWith("https://") && !logoMap.has(l.channel)) {
      logoMap.set(l.channel, l.url);
    }
  }

  // Build stream lookup by channel id (clean HTTPS .m3u8, no referrer/user_agent hacks)
  const streamsByChannel = new Map();
  for (const s of iptvStreams) {
    if (!s.channel || !s.url) continue;
    const u = String(s.url).trim();
    if (!u.startsWith("https://")) continue;
    if (!u.toLowerCase().includes(".m3u8")) continue;
    if (s.http_referrer || s.user_agent) continue; // skip streams requiring custom headers that fail in browsers
    const arr = streamsByChannel.get(s.channel) || [];
    if (!arr.includes(u)) arr.push(u);
    streamsByChannel.set(s.channel, arr);
  }

  // Build country lookup
  const countryMap = new Map();
  for (const c of iptvCountries) {
    const code = String(c.code || "").toUpperCase();
    if (!code || code.length !== 2) continue;
    const geo = geoMap.get(code);
    if (!geo) continue;
    countryMap.set(code, {
      code,
      name: code === "TR" ? "Türkiye" : code === "US" ? "USA" : code === "GB" ? "UK" : c.name,
      flag: c.flag || "🌐",
      lat: geo.lat,
      lng: geo.lng,
      region: geo.region || "Global",
    });
  }

  // Load existing verified slugs so we NEVER overwrite our 44 already-verified online channels
  const serviceKey = await getServiceKey();
  const existingRes = await fetch(`${SUPABASE_URL}/rest/v1/gtv_channels?select=slug,stream_url,status`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  const existing = existingRes.ok ? await existingRes.json() : [];
  const existingSlugs = new Set(existing.map(e => e.slug));
  const existingUrls = new Set(existing.map(e => e.stream_url));
  console.log("Existing verified channels preserved:", existingSlugs.size);

  // Build clean channel list
  const newChannels = [];
  const usedCountries = new Set();
  const usedSlugs = new Set(existingSlugs);
  const usedUrls = new Set(existingUrls);

  for (const ch of iptvChannels) {
    if (ch.is_nsfw) continue;
    if (ch.closed) continue;
    const cats = Array.isArray(ch.categories) ? ch.categories.map(x => String(x).toLowerCase()) : [];
    if (cats.includes("xxx") || cats.includes("adult")) continue;

    const countryCode = String(ch.country || "").toUpperCase();
    if (!countryMap.has(countryCode)) continue;

    const streams = streamsByChannel.get(ch.id);
    if (!streams || streams.length === 0) continue;

    const primaryUrl = streams[0];
    if (usedUrls.has(primaryUrl)) continue;

    let slug = slugify(`${countryCode}-${ch.name}`);
    if (!slug) slug = slugify(ch.id);
    if (usedSlugs.has(slug)) {
      slug = slugify(`${slug}-${ch.id.split(".")[0]}`);
    }
    if (!slug || usedSlugs.has(slug)) continue;

    usedSlugs.add(slug);
    usedUrls.add(primaryUrl);
    usedCountries.add(countryCode);

    const category = mapCategory(ch.categories);
    const lang = Array.isArray(ch.languages) && ch.languages.length > 0 ? ch.languages[0] : "International";
    const tags = Array.from(new Set([category, ...cats.slice(0, 2).map(x => x.charAt(0).toUpperCase() + x.slice(1))])).slice(0, 3);

    newChannels.push({
      slug,
      name: String(ch.name).trim().slice(0, 120),
      country_code: countryCode,
      language: String(lang).slice(0, 40),
      category,
      logo_url: logoMap.get(ch.id) || null,
      stream_url: primaryUrl,
      backup_stream_url: streams[1] || null,
      official_website: ch.website && String(ch.website).startsWith("http") ? ch.website : null,
      description: `${ch.name} — ${countryMap.get(countryCode).name} (${category})${ch.network ? " · " + ch.network : ""}. Public open-source live television stream.`,
      tags,
      status: "checking",
      is_trending: false,
      trending_rank: null,
      last_checked_at: null,
    });
  }

  console.log("Clean new global channels prepared:", newChannels.length, "across", usedCountries.size, "countries");

  // Upsert all countries that have channels
  const countriesToUpsert = Array.from(usedCountries).map(code => countryMap.get(code));
  for (let i = 0; i < countriesToUpsert.length; i += 100) {
    await upsertBatch(serviceKey, "gtv_countries", countriesToUpsert.slice(i, i + 100), "code");
  }
  console.log("Upserted countries:", countriesToUpsert.length);

  // Upsert all new channels in batches of 300
  for (let i = 0; i < newChannels.length; i += 300) {
    await upsertBatch(serviceKey, "gtv_channels", newChannels.slice(i, i + 300), "slug");
    if ((i / 300) % 5 === 0) console.log("  Upserted channels:", Math.min(i + 300, newChannels.length), "/", newChannels.length);
  }
  console.log("Finished upserting all channels!");

  // Now run fast parallel verification on a broad global sample (top 180 channels across diverse countries)
  // so major countries all have genuinely verified online streams!
  const sampleByCountry = new Map();
  const sample = [];
  for (const ch of newChannels) {
    const cnt = sampleByCountry.get(ch.country_code) || 0;
    if (cnt < 2 && sample.length < 180) {
      sampleByCountry.set(ch.country_code, cnt + 1);
      sample.push(ch);
    }
  }
  console.log("Running live #EXTM3U verification on", sample.length, "global sample channels...");

  async function checkStream(url) {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 4500);
    try {
      const r = await fetch(url, { signal: c.signal, headers: { "User-Agent": "Mozilla/5.0" }, redirect: "follow" });
      const tx = await r.text();
      clearTimeout(t);
      return r.ok && tx.includes("#EXTM3U");
    } catch {
      clearTimeout(t);
      return false;
    }
  }

  let sampleOnline = 0;
  let sampleOffline = 0;
  const nowIso = new Date().toISOString();
  const CONCURRENCY = 20;
  const updates = [];
  for (let i = 0; i < sample.length; i += CONCURRENCY) {
    const batch = sample.slice(i, i + CONCURRENCY);
    const res = await Promise.all(batch.map(async ch => {
      const ok = await checkStream(ch.stream_url);
      if (ok) sampleOnline++; else sampleOffline++;
      return { ...ch, status: ok ? "online" : "offline", last_checked_at: nowIso };
    }));
    updates.push(...res);
  }
  await upsertBatch(serviceKey, "gtv_channels", updates, "slug");
  console.log("Sample verification complete:", { sampleOnline, sampleOffline });

  // Log agent task for World Scout & Stream Validator
  await fetch(`${SUPABASE_URL}/rest/v1/gtv_agent_tasks`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify([
      {
        agent_code: "world-scout",
        title: "Global Open-Source Catalog Import (iptv-org)",
        status: "completed",
        payload: { source: "iptv-org", filter: "HTTPS + .m3u8 + SFW" },
        result: { countries_imported: countriesToUpsert.length, channels_imported: newChannels.length, sample_verified_online: sampleOnline, sample_offline: sampleOffline },
        completed_at: nowIso,
      },
    ]),
  });

  // Update world-scout & stream-validator last_report
  await fetch(`${SUPABASE_URL}/rest/v1/gtv_ai_agents?code=eq.world-scout`, {
    method: "PATCH",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({
      tasks_completed: 2,
      last_run_at: nowIso,
      last_report: { summary: `Imported ${newChannels.length} global open-source channels across ${countriesToUpsert.length} countries`, countries: countriesToUpsert.length, channels: newChannels.length },
    }),
  });

  // Final DB counts
  const countReq = async (filter) => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/gtv_channels?select=id&${filter}`, {
      method: "HEAD",
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, Prefer: "count=exact" },
    });
    return r.headers.get("content-range")?.split("/")[1] || "?";
  };
  const countryCountReq = await fetch(`${SUPABASE_URL}/rest/v1/gtv_countries?select=code`, {
    method: "HEAD",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, Prefer: "count=exact" },
  });
  const totalCountries = countryCountReq.headers.get("content-range")?.split("/")[1] || "?";
  const [totalCh, onlineCh, checkingCh, offlineCh] = await Promise.all([
    countReq(""),
    countReq("status=eq.online"),
    countReq("status=eq.checking"),
    countReq("status=eq.offline"),
  ]);
  console.log("=== FINAL GLOBAL DB STATS ===", { totalCountries, totalCh, onlineCh, checkingCh, offlineCh });
})();
