import { gunzipSync } from "node:zlib";
import { getSupabaseClient } from "@/lib/supabase";
import { normalizeChannelName, parseXmltv } from "@/lib/xmltv";

export interface EpgFeed {
  id: string;
  url: string;
  countries: string[];
}

export const EPG_FEEDS: EpgFeed[] = [
  { id: "TR1", url: "https://epgshare01.online/epgshare01/epg_ripper_TR1.xml.gz", countries: ["TR"] },
  { id: "TR3", url: "https://epgshare01.online/epgshare01/epg_ripper_TR3.xml.gz", countries: ["TR"] },
  { id: "UK1", url: "https://epgshare01.online/epgshare01/epg_ripper_UK1.xml.gz", countries: ["GB"] },
  { id: "US2", url: "https://epgshare01.online/epgshare01/epg_ripper_US2.xml.gz", countries: ["US"] },
  { id: "DE1", url: "https://epgshare01.online/epgshare01/epg_ripper_DE1.xml.gz", countries: ["DE"] },
  { id: "FR1", url: "https://epgshare01.online/epgshare01/epg_ripper_FR1.xml.gz", countries: ["FR"] },
  { id: "IT1", url: "https://epgshare01.online/epgshare01/epg_ripper_IT1.xml.gz", countries: ["IT"] },
  { id: "ES1", url: "https://epgshare01.online/epgshare01/epg_ripper_ES1.xml.gz", countries: ["ES"] },
  { id: "JP1", url: "https://epgshare01.online/epgshare01/epg_ripper_JP1.xml.gz", countries: ["JP"] },
  { id: "CA2", url: "https://epgshare01.online/epgshare01/epg_ripper_CA2.xml.gz", countries: ["CA"] },
  { id: "AU1", url: "https://epgshare01.online/epgshare01/epg_ripper_AU1.xml.gz", countries: ["AU"] },
  { id: "NL1", url: "https://epgshare01.online/epgshare01/epg_ripper_NL1.xml.gz", countries: ["NL"] },
  { id: "BR1", url: "https://epgshare01.online/epgshare01/epg_ripper_BR1.xml.gz", countries: ["BR"] },
  { id: "IN1", url: "https://epgshare01.online/epgshare01/epg_ripper_IN1.xml.gz", countries: ["IN"] },
  { id: "KR1", url: "https://epgshare01.online/epgshare01/epg_ripper_KR1.xml.gz", countries: ["KR"] },
  { id: "SG1", url: "https://epgshare01.online/epgshare01/epg_ripper_SG1.xml.gz", countries: ["SG"] },
  { id: "ALJAZEERA1", url: "https://epgshare01.online/epgshare01/epg_ripper_ALJAZEERA1.xml.gz", countries: ["QA"] },
];

/** Explicit aliases only where the public EPG display name differs from our channel name. */
const SLUG_ALIASES: Record<string, { feed: string; epgId: string }> = {
  "cbs-news": { feed: "US2", epgId: "CBS.News.National.Stream.us2" },
  "bloomberg-tv": { feed: "US2", epgId: "Bloomberg.HD.us2" },
  "dw-english": { feed: "TR1", epgId: "DEUTSCHE.WELLE.(EN).tr" },
  "dw-deutsch": { feed: "TR1", epgId: "DEUTSCHE.WELLE.(DE).tr" },
  "france-24-en": { feed: "TR3", epgId: "FRANCE.24.ENGLISH.tr" },
  "france-24-fr": { feed: "FR1", epgId: "France.24.fr" },
  "al-jazeera-en": { feed: "ALJAZEERA1", epgId: "AlJazeera.English.net" },
  "al-jazeera-ar": { feed: "ALJAZEERA1", epgId: "AlJazeera.Arabic.net" },
  "nhk-world-japan": { feed: "FR1", epgId: "NHK.WORLD-JAPAN.fr" },
  "rtve-24h": { feed: "ES1", epgId: "Canal.24.horas.es" },
};

interface DbChannel {
  id: string;
  slug: string;
  name: string;
  country_code: string;
}

async function fetchFeedXml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; GlobalTVNetwork-EPG/1.0)" },
    redirect: "follow",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`EPG feed HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
    return gunzipSync(buf).toString("utf8");
  }
  return buf.toString("utf8");
}

async function loadAllChannels(): Promise<DbChannel[]> {
  const supabase = getSupabaseClient();
  const all: DbChannel[] = [];
  const pageSize = 1000;
  for (let from = 0; from < 20000; from += pageSize) {
    const { data, error } = await supabase
      .from("gtv_channels")
      .select("id, slug, name, country_code")
      .order("slug", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = (data || []) as DbChannel[];
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

export async function syncEpg(options?: { feeds?: string[] }) {
  const supabase = getSupabaseClient();
  const now = new Date();
  const windowStart = new Date(now.getTime() - 6 * 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const wanted = options?.feeds?.length ? new Set(options.feeds) : null;
  const feeds = EPG_FEEDS.filter((f) => !wanted || wanted.has(f.id));

  const channels = await loadAllChannels();
  const channelsByCountry = new Map<string, DbChannel[]>();
  for (const ch of channels) {
    const list = channelsByCountry.get(ch.country_code) || [];
    list.push(ch);
    channelsByCountry.set(ch.country_code, list);
  }
  const bySlug = new Map(channels.map((c) => [c.slug, c]));

  type Row = {
    channel_id: string;
    channel_slug: string;
    title: string;
    description: string;
    category: string;
    start_time: string;
    end_time: string;
    source: string;
    updated_at: string;
  };

  const rowsByKey = new Map<string, Row>();
  const matched = new Map<string, { slug: string; feed: string; epgId: string }>();
  const feedReports: Array<Record<string, unknown>> = [];
  const nowIso = now.toISOString();

  for (const feed of feeds) {
    try {
      const xml = await fetchFeedXml(feed.url);
      const parsed = parseXmltv(xml);
      const epgIndex = new Map<string, { id: string; hd: boolean }>();
      for (const epg of parsed.channels) {
        const hd = /hd/i.test(epg.id) || epg.names.some((n) => /\bhd\b/i.test(n));
        for (const name of epg.names) {
          const key = normalizeChannelName(name);
          if (!key) continue;
          const prev = epgIndex.get(key);
          if (!prev || (hd && !prev.hd)) epgIndex.set(key, { id: epg.id, hd });
        }
      }

      const assigned = new Map<string, DbChannel[]>(); // epg channel id -> matching db channels (duplicates included)
      const attach = (epgId: string, ch: DbChannel) => {
        const list = assigned.get(epgId) || [];
        if (!list.some((x) => x.id === ch.id)) list.push(ch);
        assigned.set(epgId, list);
        matched.set(ch.id, { slug: ch.slug, feed: feed.id, epgId });
      };

      for (const cc of feed.countries) {
        for (const ch of channelsByCountry.get(cc) || []) {
          if (SLUG_ALIASES[ch.slug]) continue;
          const hit = epgIndex.get(normalizeChannelName(ch.name));
          if (!hit) continue;
          attach(hit.id, ch);
        }
      }

      for (const [slug, alias] of Object.entries(SLUG_ALIASES)) {
        if (alias.feed !== feed.id) continue;
        const ch = bySlug.get(slug);
        if (!ch) continue;
        attach(alias.epgId, ch);
      }

      let kept = 0;
      for (const prog of parsed.programmes) {
        const targets = assigned.get(prog.channel);
        if (!targets || targets.length === 0) continue;
        if (prog.stop <= windowStart || prog.start >= windowEnd) continue;
        for (const ch of targets) {
          const key = ch.id + "|" + prog.start.toISOString();
          if (rowsByKey.has(key)) continue;
          rowsByKey.set(key, {
            channel_id: ch.id,
            channel_slug: ch.slug,
            title: prog.title.slice(0, 300),
            description: (prog.description || "").slice(0, 1200),
            category: (prog.category || "").slice(0, 120),
            start_time: prog.start.toISOString(),
            end_time: prog.stop.toISOString(),
            source: "epgshare01:" + feed.id,
            updated_at: nowIso,
          });
          kept++;
        }
      }

      feedReports.push({
        feed: feed.id,
        ok: true,
        epg_channels: parsed.channels.length,
        programmes: parsed.programmes.length,
        kept,
      });
    } catch (err) {
      feedReports.push({
        feed: feed.id,
        ok: false,
        error: err instanceof Error ? err.message : "feed failed",
      });
    }
  }

  const rows = [...rowsByKey.values()];
  let upserted = 0;
  for (let i = 0; i < rows.length; i += 250) {
    const batch = rows.slice(i, i + 250);
    const { error } = await supabase.from("gtv_epg_programs").upsert(batch, { onConflict: "channel_id,start_time" });
    if (error) throw new Error("EPG upsert failed: " + error.message);
    upserted += batch.length;
  }

  const { error: pruneErr, count: pruned } = await supabase
    .from("gtv_epg_programs")
    .delete({ count: "exact" })
    .lt("end_time", windowStart.toISOString());
  if (pruneErr) throw new Error("EPG prune failed: " + pruneErr.message);

  const matchedChannels = matched.size;
  const report = {
    summary: `EPG sync: ${matchedChannels} matched channels, ${upserted} real programmes upserted, ${pruned || 0} expired pruned.`,
    matched_channels: matchedChannels,
    upserted,
    pruned: pruned || 0,
    feeds: feedReports,
    sources: feeds.map((f) => f.url),
    window: { from: windowStart.toISOString(), to: windowEnd.toISOString() },
  };

  await supabase.from("gtv_agent_tasks").insert({
    agent_code: "media-monitor",
    title: "XMLTV EPG Sync",
    status: "completed",
    payload: { feeds: feeds.map((f) => f.id) },
    result: report,
    completed_at: nowIso,
  });

  const { data: agents } = await supabase
    .from("gtv_ai_agents")
    .select("code, tasks_completed")
    .in("code", ["media-monitor", "data-collector"]);
  for (const ag of agents || []) {
    await supabase
      .from("gtv_ai_agents")
      .update({
        tasks_completed: (ag.tasks_completed || 0) + 1,
        last_run_at: nowIso,
        last_report: report,
      })
      .eq("code", ag.code);
  }

  return report;
}

export async function epgNeedsRefresh(): Promise<boolean> {
  const supabase = getSupabaseClient();
  const nowIso = new Date().toISOString();
  const { count } = await supabase
    .from("gtv_epg_programs")
    .select("id", { count: "exact", head: true })
    .lte("start_time", nowIso)
    .gt("end_time", nowIso);
  if (!count || count < 20) return true;

  const { data } = await supabase
    .from("gtv_epg_programs")
    .select("updated_at")
    .order("updated_at", { ascending: false })
    .limit(1);
  const updated = data?.[0]?.updated_at ? new Date(data[0].updated_at).getTime() : 0;
  return Date.now() - updated > 12 * 60 * 60 * 1000;
}
