
const fs = require("fs");
const candidates = JSON.parse(fs.readFileSync("/workspace/global-tv-network/scripts/candidates.json", "utf8"));

async function checkUrl(url) {
  if (!url) return { ok: false, status: 0 };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GlobalTVNetwork/1.0)" },
      redirect: "follow",
    });
    const text = await res.text();
    clearTimeout(timer);
    const isM3u = res.ok && text.includes("#EXTM3U");
    return { ok: isM3u, status: res.status };
  } catch (e) {
    clearTimeout(timer);
    return { ok: false, status: 0, err: e.name };
  }
}

(async () => {
  const results = await Promise.all(candidates.map(async (c) => {
    const main = await checkUrl(c.url);
    let workingUrl = main.ok ? c.url : null;
    let backupRes = null;
    if (!main.ok && c.backup) {
      backupRes = await checkUrl(c.backup);
      if (backupRes.ok) workingUrl = c.backup;
    }
    return {
      slug: c.slug,
      name: c.name,
      country: c.country,
      cat: c.cat,
      ok: !!workingUrl,
      status: main.status,
      workingUrl,
    };
  }));
  const online = results.filter(r => r.ok);
  const offline = results.filter(r => !r.ok);
  console.log("ONLINE:", online.length, "/", results.length);
  for (const r of online) console.log("  OK ", r.country, r.cat.padEnd(13), r.slug.padEnd(20), r.workingUrl);
  console.log("\nOFFLINE:", offline.length);
  for (const r of offline) console.log("  NO ", r.country, r.slug.padEnd(20), r.status);
  fs.writeFileSync("/workspace/global-tv-network/scripts/verified.json", JSON.stringify(results, null, 2));
})();
