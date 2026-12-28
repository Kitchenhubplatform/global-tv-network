
const fs = require("fs");

async function fetchCountryM3u(code) {
  try {
    const res = await fetch(`https://iptv-org.github.io/iptv/countries/${code.toLowerCase()}.m3u`);
    if (!res.ok) return [];
    const text = await res.text();
    const lines = text.split("\n");
    const items = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith("#EXTINF")) {
        const nameMatch = lines[i].match(/,(.+)$/);
        const groupMatch = lines[i].match(/group-title="([^"]+)"/);
        const logoMatch = lines[i].match(/tvg-logo="([^"]+)"/);
        const url = (lines[i + 1] || "").trim();
        if (url.startsWith("https://") && url.includes(".m3u8") && nameMatch) {
          const name = nameMatch[1].replace(/\s*\([^)]*\)\s*/g, "").replace(/\s*\[[^\]]*\]\s*/g, "").trim();
          items.push({
            country: code.toUpperCase(),
            name,
            group: groupMatch ? groupMatch[1].split(";")[0] : "General",
            logo: logoMatch ? logoMatch[1] : "",
            url,
          });
        }
      }
    }
    return items;
  } catch {
    return [];
  }
}

async function checkUrl(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GlobalTVNetwork/1.0)" },
      redirect: "follow",
    });
    const text = await res.text();
    clearTimeout(timer);
    return res.ok && text.includes("#EXTM3U");
  } catch {
    clearTimeout(timer);
    return false;
  }
}

(async () => {
  const targets = ["IT", "JP", "CA", "AU", "BR", "NL", "PT", "GR", "QA", "AZ", "CH", "AT", "AE", "SE", "MX"];
  const picked = [];
  for (const code of targets) {
    const items = await fetchCountryM3u(code);
    // Test up to 12 channels per country until we find 2-3 working ones
    const found = [];
    for (const item of items.slice(0, 18)) {
      if (found.length >= 2) break;
      const ok = await checkUrl(item.url);
      if (ok) {
        found.push(item);
      }
    }
    picked.push(...found);
    console.log(code, "found:", found.map(f => f.name + " [" + f.group + "]").join(" | "));
  }
  fs.writeFileSync("/workspace/global-tv-network/scripts/extra-verified.json", JSON.stringify(picked, null, 2));
  console.log("TOTAL EXTRA VERIFIED:", picked.length);
})();
