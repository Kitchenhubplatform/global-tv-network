export interface XmltvChannel {
  id: string;
  names: string[];
}

export interface XmltvProgramme {
  channel: string;
  start: Date;
  stop: Date;
  title: string;
  description: string;
  category: string;
}

export function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .trim();
}

/** Parse XMLTV timestamps such as "20261228141500 +0300". */
export function parseXmltvTime(value: string): Date | null {
  const m = value.trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-]\d{4}|Z))?/);
  if (!m) return null;
  const tz = !m[7] || m[7] === "Z" ? "+0000" : m[7];
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${tz.slice(0, 3)}:${tz.slice(3)}`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function innerText(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i");
  const m = block.match(re);
  return m ? decodeXml(m[1]) : "";
}

export function parseXmltv(xml: string): { channels: XmltvChannel[]; programmes: XmltvProgramme[] } {
  const channels: XmltvChannel[] = [];
  const programmes: XmltvProgramme[] = [];

  const channelRe = /<channel\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/channel>/g;
  let cm: RegExpExecArray | null;
  while ((cm = channelRe.exec(xml))) {
    const names = [...cm[2].matchAll(/<display-name(?:\s[^>]*)?>([\s\S]*?)<\/display-name>/g)].map((x) => decodeXml(x[1]));
    channels.push({ id: decodeXml(cm[1]), names: names.filter(Boolean) });
  }

  const progRe = /<programme\s+([^>]*?)>([\s\S]*?)<\/programme>/g;
  let pm: RegExpExecArray | null;
  while ((pm = progRe.exec(xml))) {
    const attrs = pm[1];
    const startRaw = attrs.match(/\bstart="([^"]+)"/)?.[1] || "";
    const stopRaw = attrs.match(/\bstop="([^"]+)"/)?.[1] || "";
    const channel = attrs.match(/\bchannel="([^"]+)"/)?.[1] || "";
    const start = parseXmltvTime(startRaw);
    const stop = parseXmltvTime(stopRaw);
    const title = innerText(pm[2], "title");
    if (!channel || !start || !stop || !title || stop <= start) continue;
    programmes.push({
      channel: decodeXml(channel),
      start,
      stop,
      title,
      description: innerText(pm[2], "desc"),
      category: innerText(pm[2], "category"),
    });
  }

  return { channels, programmes };
}

export function normalizeChannelName(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/\b(hd|sd|fhd|uhd|4k|hevc)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function progressPercent(startIso: string, endIso: string, now = new Date()): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  const pct = ((now.getTime() - start) / (end - start)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}
