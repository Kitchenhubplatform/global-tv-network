/* Global TV Network app-shell service worker.
   Caches only same-origin shell assets. Never caches HLS, API, or YouTube. */
const CACHE = "gtv-shell-v1";
const SHELL = [
  "/",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-512-maskable.png",
  "/apple-touch-icon.png",
  "/favicon.ico",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isBypassed(url) {
  const path = url.pathname.toLowerCase();
  if (url.origin !== self.location.origin) return true;
  if (path.startsWith("/api/")) return true;
  if (path.endsWith(".m3u8") || path.endsWith(".ts") || path.endsWith(".m4s") || path.includes(".m3u8")) return true;
  if (path.startsWith("/downloads/")) return true;
  if (path.startsWith("/.well-known/")) return true;
  return false;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (isBypassed(url)) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put("/", copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("/").then((cached) => cached || Response.error()))
    );
    return;
  }

  const dest = req.destination;
  const shellAsset =
    dest === "style" ||
    dest === "script" ||
    dest === "image" ||
    dest === "font" ||
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/manifest.json";
  if (!shellAsset) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});
