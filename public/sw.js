const CACHE_NAME = "readykit-offline-v3";
const BASE_PATH = self.location.pathname.replace(/\/sw\.js$/, "");
const APP_ROOT = `${BASE_PATH}/`;

const PRECACHE_URLS = [
  APP_ROOT,
  `${BASE_PATH}/manifest.webmanifest`,
  `${BASE_PATH}/pwa-192.png`,
  `${BASE_PATH}/pwa-512.png`,
  `${BASE_PATH}/readykit-logo.png`,
  `${BASE_PATH}/icon.png`,
  `${BASE_PATH}/apple-icon.png`,
  `${BASE_PATH}/models/ai-calculator-robot.glb`,
  `${BASE_PATH}/models/ai-companion-robot.glb`,
  `${BASE_PATH}/models/first-aid-kit.glb`,
  `${BASE_PATH}/models/sos-beacon.glb`,
  `${BASE_PATH}/models/storm-cloud.glb`,
  `${BASE_PATH}/models/water-purifier.glb`,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((assetUrl) => cache.add(assetUrl))
        )
      )
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: try fresh network, fall back to cached app shell offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(APP_ROOT, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached =
            (await caches.match(APP_ROOT, { ignoreSearch: true })) ||
            (await caches.match(request, { ignoreSearch: true }));
          return cached || Response.error();
        })
    );
    return;
  }

  // Static Next.js bundles, 3D GLB models, icons & fonts: cache-first for instant offline startup
  if (
    url.pathname.includes("/_next/static/") ||
    url.pathname.includes("/models/") ||
    url.pathname.endsWith(".glb") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".ico") ||
    url.pathname.endsWith(".woff2") ||
    url.pathname.endsWith("/manifest.webmanifest")
  ) {
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  // Other same-origin GETs: network with cache fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        return cached || Response.error();
      })
  );
});
