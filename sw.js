const SW_VERSION = "20261226-100136";
const CORE_CACHE = `mfbc-quiz-bee-core-${SW_VERSION}`;
const RUNTIME_CACHE = "mfbc-quiz-bee-runtime-v1";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  `./styles.css?v=${SW_VERSION}`,
  `./js/app.js?v=${SW_VERSION}`,
  `./js/config.js?v=${SW_VERSION}`,
  `./js/markdown.js?v=${SW_VERSION}`,
  `./js/quiz-data.js?v=${SW_VERSION}`,
  `./js/sync.js?v=${SW_VERSION}`,
  `./js/tasks-data.js?v=${SW_VERSION}`,
  `./data/scripture.json?v=${SW_VERSION}`,
  `./guides/Chak_Study_Guide_Philippians_Main.md?v=${SW_VERSION}`,
  `./guides/KL_Study_Guide_Ephesians_Main.md?v=${SW_VERSION}`,
  `./guides/Lanze_Study_Guide_Cross_Book_Checker.md?v=${SW_VERSION}`,
  `./guides/Nikki_Study_Guide_Colossians_Main.md?v=${SW_VERSION}`,
  `./guides/Shunjee_Study_Guide_Galatians_Main.md?v=${SW_VERSION}`,
  "./guides/pdf/Chak_Study_Guide_Philippians_Main.pdf",
  "./guides/pdf/KL_Study_Guide_Ephesians_Main.pdf",
  "./guides/pdf/Lanze_Study_Guide_Cross_Book_Checker.pdf",
  "./guides/pdf/Nikki_Study_Guide_Colossians_Main.pdf",
  "./guides/pdf/Shunjee_Study_Guide_Galatians_Main.pdf",
  "./icons/icon.svg",
  "./icons/favicon-32.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

function isFontRequest(url) {
  return (
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com"
  );
}

function isBypassRequest(url) {
  if (url.hostname.endsWith("supabase.co")) return true;
  if (url.pathname.endsWith("/version.json") || url.pathname === "/version.json") return true;
  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CORE_CACHE)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map(async (assetUrl) => {
            const req = new Request(assetUrl, { cache: "reload" });
            const res = await fetch(req);
            if (!res.ok) {
              throw new Error(`Precache failed (${res.status}) for ${assetUrl}`);
            }
            await cache.put(assetUrl, res);
          })
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("mfbc-quiz-bee-core-") && key !== CORE_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
      .then(async () => {
        const allClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of allClients) {
          client.postMessage({
            type: "OFFLINE_READY",
            version: SW_VERSION,
            totalAssets: PRECACHE_URLS.length
          });
        }
      })
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "GET_OFFLINE_STATUS") {
    event.waitUntil(
      (async () => {
        let ready = false;
        let cachedCount = 0;
        try {
          const cache = await caches.open(CORE_CACHE);
          const keys = await cache.keys();
          cachedCount = keys.length;
          ready = cachedCount >= PRECACHE_URLS.length;
        } catch {
          ready = false;
        }
        const payload = {
          type: "OFFLINE_STATUS",
          ready,
          version: SW_VERSION,
          cachedCount,
          totalAssets: PRECACHE_URLS.length
        };
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage(payload);
        } else if (event.source && typeof event.source.postMessage === "function") {
          event.source.postMessage(payload);
        }
      })()
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (isBypassRequest(url)) return;

  // 1. Navigation requests: network-first (keeps HTML fresh when online), offline fallback to cached index.html
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CORE_CACHE).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const core = await caches.open(CORE_CACHE);
          return (
            (await core.match("./index.html")) ||
            (await core.match("./")) ||
            (await caches.match(request, { ignoreSearch: true }))
          );
        })
    );
    return;
  }

  // 2. Google Fonts: cache-first with background refresh so EB Garamond & Source Sans 3 stay crisp offline
  if (isFontRequest(url)) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && (res.ok || res.type === "opaque")) {
              cache.put(request, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);
        return cached || (await networkPromise) || new Response("", { status: 504 });
      })
    );
    return;
  }

  // 3. Same-origin assets (CSS, JS, JSON, Markdown guides, PDFs, icons, manifest): cache-first
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const core = await caches.open(CORE_CACHE);
        const exact = await core.match(request);
        if (exact) return exact;

        // Fall back to ignoring ?v= query string so precached guides/assets still serve cleanly offline
        const loose = await core.match(request, { ignoreSearch: true });
        if (loose) return loose;

        try {
          const res = await fetch(request);
          if (res && res.ok) {
            core.put(request, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          return new Response("Offline", { status: 503, statusText: "Offline" });
        }
      })()
    );
  }
});
