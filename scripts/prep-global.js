
const fs = require("fs");
const path = require("path");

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
  return String(str).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72);
}

function esc(v) {
  if (v === null || v === undefined) return "NULL";
  return "'" + String(v).replace(/'/g, "''") + "'";
}

async function checkStream(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 3500);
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

(async () => {
  const [iptvCountries, iptvChannels, iptvStreams, iptvLogos, geoCountries] = await Promise.all([
    fetchJson("https://iptv-org.github.io/api/countries.json"),
    fetchJson("https://iptv-org.github.io/api/channels.json"),
    fetchJson("https://iptv-org.github.io/api/streams.json"),
    fetchJson("https://iptv-org.github.io/api/logos.json").catch(() => []),
    fetchJson("https://raw.githubusercontent.com/mledoze/countries/master/countries.json").catch(() => []),
  ]);

  const geoMap = new Map();
  for (const g of geoCountries) {
    if (g.cca2 && Array.isArray(g.latlng) && g.latlng.length === 2) {
      geoMap.set(g.cca2.toUpperCase(), { lat: Number(g.latlng[0]), lng: Number(g.latlng[1]), region: g.region || "Global" });
    }
  }

  const logoMap = new Map();
  for (const l of iptvLogos) {
    if (l.channel && l.url && l.url.startsWith("https://") && !logoMap.has(l.channel)) {
      logoMap.set(l.channel, l.url);
    }
  }

  const streamsByChannel = new Map();
  for (const s of iptvStreams) {
    if (!s.channel || !s.url) continue;
    const u = String(s.url).trim();
    if (!u.startsWith("https://") || !u.toLowerCase().includes(".m3u8")) continue;
    if (s.http_referrer || s.user_agent) continue;
    const arr = streamsByChannel.get(s.channel) || [];
    if (!arr.includes(u)) arr.push(u);
    streamsByChannel.set(s.channel, arr);
  }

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

  const channels = [];
  const usedCountries = new Set();
  const usedSlugs = new Set();
  const usedUrls = new Set();

  for (const ch of iptvChannels) {
    if (ch.is_nsfw || ch.closed) continue;
    const cats = Array.isArray(ch.categories) ? ch.categories.map(x => String(x).toLowerCase()) : [];
    if (cats.includes("xxx") || cats.includes("adult")) continue;
    const cc = String(ch.country || "").toUpperCase();
    if (!countryMap.has(cc)) continue;
    const streams = streamsByChannel.get(ch.id);
    if (!streams || streams.length === 0) continue;
    const primaryUrl = streams[0];
    if (usedUrls.has(primaryUrl)) continue;

    let slug = slugify(`${cc}-${ch.name}`);
    if (!slug) slug = slugify(ch.id);
    if (usedSlugs.has(slug)) slug = slugify(`${slug}-${ch.id.split(".")[0]}`);
    if (!slug || usedSlugs.has(slug)) continue;

    usedSlugs.add(slug);
    usedUrls.add(primaryUrl);
    usedCountries.add(cc);

    const category = mapCategory(ch.categories);
    const lang = Array.isArray(ch.languages) && ch.languages.length > 0 ? ch.languages[0] : "International";
    const tags = Array.from(new Set([category, ...cats.slice(0, 2).map(x => x.charAt(0).toUpperCase() + x.slice(1))])).slice(0, 3);

    channels.push({
      slug,
      name: String(ch.name).trim().slice(0, 120),
      country_code: cc,
      language: String(lang).slice(0, 40),
      category,
      logo_url: logoMap.get(ch.id) || null,
      stream_url: primaryUrl,
      backup_stream_url: streams[1] || null,
      official_website: ch.website && String(ch.website).startsWith("http") ? ch.website : null,
      description: `${String(ch.name).trim()} — ${countryMap.get(cc).name} (${category})${ch.network ? " · " + ch.network : ""}. Public open-source live television stream.`,
      tags,
      status: "checking",
    });
  }

  // Verify a broad global sample (up to 2 channels per country, max 160 channels) so diverse countries have verified online channels
  const sample = [];
  const perCountry = new Map();
  for (const ch of channels) {
    const cnt = perCountry.get(ch.country_code) || 0;
    if (cnt < 2 && sample.length < 160) {
      perCountry.set(ch.country_code, cnt + 1);
      sample.push(ch);
    }
  }
  let sampleOnline = 0, sampleOffline = 0;
  const CONCURRENCY = 25;
  for (let i = 0; i < sample.length; i += CONCURRENCY) {
    const slice = sample.slice(i, i + CONCURRENCY);
    await Promise.all(slice.map(async ch => {
      const ok = await checkStream(ch.stream_url);
      ch.status = ok ? "online" : "offline";
      ch.checked = true;
      if (ok) sampleOnline++; else sampleOffline++;
    }));
  }

  const outDir = "/workspace/global-tv-network/scripts/batches";
  fs.mkdirSync(outDir, { recursive: true });

  // Batch 0: Countries
  const cList = Array.from(usedCountries).map(cc => countryMap.get(cc));
  const countrySql = "INSERT INTO public.gtv_countries (code, name, flag, lat, lng, region) VALUES\n" +
    cList.map(c => `(${esc(c.code)},${esc(c.name)},${esc(c.flag)},${c.lat},${c.lng},${esc(c.region)})`).join(",\n") +
    "\nON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, flag=EXCLUDED.flag, lat=EXCLUDED.lat, lng=EXCLUDED.lng, region=EXCLUDED.region;";
  fs.writeFileSync(path.join(outDir, "countries.sql"), countrySql);

  // Channel batches of 400 rows each
  const BATCH_SIZE = 400;
  let batchCount = 0;
  for (let i = 0; i < channels.length; i += BATCH_SIZE) {
    const slice = channels.slice(i, i + BATCH_SIZE);
    const sql = "INSERT INTO public.gtv_channels (slug, name, country_code, language, category, logo_url, stream_url, backup_stream_url, official_website, description, tags, status, is_trending, trending_rank, last_checked_at) VALUES\n" +
      slice.map(ch => `(${esc(ch.slug)},${esc(ch.name)},${esc(ch.country_code)},${esc(ch.language)},${esc(ch.category)},${esc(ch.logo_url)},${esc(ch.stream_url)},${esc(ch.backup_stream_url)},${esc(ch.official_website)},${esc(ch.description)},ARRAY[${ch.tags.map(esc).join(",")}]::text[],${esc(ch.status)},false,NULL,${ch.checked ? "now()" : "NULL"})`).join(",\n") +
      "\nON CONFLICT (slug) DO NOTHING;";
    fs.writeFileSync(path.join(outDir, `channels_${String(batchCount).padStart(2, "0")}.sql`), sql);
    batchCount++;
  }

  console.log(JSON.stringify({
    countries: cList.length,
    channels: channels.length,
    batches: batchCount,
    sampleChecked: sample.length,
    sampleOnline,
    sampleOffline,
  }));
})();
