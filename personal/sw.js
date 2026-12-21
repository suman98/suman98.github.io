/**
 * The service worker of /personal, which lets the dashboard open without a
 * connection. scripts/build-personal-sw.mjs writes it to out/personal/sw.js
 * after `next build`, filling in VERSION and FILES: every page under /personal,
 * and the scripts, styles and fonts those pages load.
 *
 * Installing saves FILES. Pages then come from the network when it answers
 * within NETWORK_TIMEOUT_MS, and are saved copies otherwise. Everything else is
 * named after its contents, so a saved copy is always right and is used first.
 *
 * Requests to the backend pass through untouched. Its data is private, so the
 * pages keep their own encrypted copies (src/lib/personal/offline.ts).
 */

const VERSION = "38133e48346df924";
/** @type {string[]} */
const FILES = [
  "/_next/static/chunks/1535-85aadf54f951a7d4.js",
  "/_next/static/chunks/2995-77ef95490ab4a77b.js",
  "/_next/static/chunks/3288-11c5bde27491fa81.js",
  "/_next/static/chunks/3366-d3f81a2cd3297447.js",
  "/_next/static/chunks/4424-1979f7b44c378bf8.js",
  "/_next/static/chunks/4542-adc41e08538f25b4.js",
  "/_next/static/chunks/4558-5fe38a4c9400671e.js",
  "/_next/static/chunks/4603-092dc33ca6d1b330.js",
  "/_next/static/chunks/4692-275cc40df5c13267.js",
  "/_next/static/chunks/4bd1b696-cc729d47eba2cee4.js",
  "/_next/static/chunks/5964-4aa5f75ecaa627af.js",
  "/_next/static/chunks/59650de3-ec0c4a9c80d4f678.js",
  "/_next/static/chunks/6116-cd2b81fe4b1e5521.js",
  "/_next/static/chunks/703-e4ff6b6aa5927679.js",
  "/_next/static/chunks/7611-f3eea1d033dbd139.js",
  "/_next/static/chunks/8399-7dea27a6fa85e604.js",
  "/_next/static/chunks/8882-a9b7d88d2f24535c.js",
  "/_next/static/chunks/9301-a51e08cea8c7ce6b.js",
  "/_next/static/chunks/app/layout-752f9f3cc3018d8c.js",
  "/_next/static/chunks/app/personal/(dashboard)/advice/page-a7d24ca3f38f4db3.js",
  "/_next/static/chunks/app/personal/(dashboard)/blog/page-a5b890144a998965.js",
  "/_next/static/chunks/app/personal/(dashboard)/details/page-ea69e9f1e6cf2b2a.js",
  "/_next/static/chunks/app/personal/(dashboard)/documents/page-902dd90da04086f6.js",
  "/_next/static/chunks/app/personal/(dashboard)/goals/page-f695122dff499064.js",
  "/_next/static/chunks/app/personal/(dashboard)/layout-3a1836c9bb55baba.js",
  "/_next/static/chunks/app/personal/(dashboard)/messages/page-21d3409dea0ff1a5.js",
  "/_next/static/chunks/app/personal/(dashboard)/page-5fbdabc8c3125f8a.js",
  "/_next/static/chunks/app/personal/(dashboard)/profile/page-5054729f1555b3e1.js",
  "/_next/static/chunks/app/personal/(dashboard)/vault/page-259e30bb76a3bbc4.js",
  "/_next/static/chunks/app/personal/layout-c0c2f4e8ab56e0c3.js",
  "/_next/static/chunks/app/personal/login/page-e041639cd92edc63.js",
  "/_next/static/chunks/app/personal/phone-upload/page-fbf5aac63fb61208.js",
  "/_next/static/chunks/ee560e2c-cac7e62480dc7f26.js",
  "/_next/static/chunks/main-app-96b8db2fed25f00d.js",
  "/_next/static/chunks/polyfills-42372ed130431b0a.js",
  "/_next/static/chunks/webpack-e1e571f8860e9126.js",
  "/_next/static/css/05be5560a0b606f9.css",
  "/_next/static/css/0cb400f4883da56f.css",
  "/_next/static/css/104ff157ad7140bf.css",
  "/_next/static/css/88543f41f0beda52.css",
  "/_next/static/css/ad763117bbf9e389.css",
  "/_next/static/css/c10fa4d8e9c28408.css",
  "/_next/static/css/f3813cd8583d9963.css",
  "/_next/static/media/22a5144ee8d83bca-s.p.woff2",
  "/_next/static/media/36966cca54120369-s.p.woff2",
  "/_next/static/media/7d4881bb7e1bf84d-s.p.woff2",
  "/personal/",
  "/personal/advice/",
  "/personal/advice/index.txt",
  "/personal/blog/",
  "/personal/blog/index.txt",
  "/personal/details/",
  "/personal/details/index.txt",
  "/personal/documents/",
  "/personal/documents/index.txt",
  "/personal/goals/",
  "/personal/goals/index.txt",
  "/personal/icons/apple-touch-icon.png",
  "/personal/icons/icon-192.png",
  "/personal/icons/icon-32.png",
  "/personal/icons/icon-512.png",
  "/personal/icons/icon-maskable-512.png",
  "/personal/index.txt",
  "/personal/login/",
  "/personal/login/index.txt",
  "/personal/manifest.webmanifest",
  "/personal/messages/",
  "/personal/messages/index.txt",
  "/personal/phone-upload/",
  "/personal/phone-upload/index.txt",
  "/personal/profile/",
  "/personal/profile/index.txt",
  "/personal/vault/",
  "/personal/vault/index.txt"
];

const CACHE = `personal-${VERSION}`;
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(saveFiles().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("personal-") && name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(page(request, url));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(asset(event));
  } else if (url.pathname.startsWith("/personal/")) {
    // What Next.js loads to follow a link (index.txt), the manifest and the icons.
    event.respondWith(saved(url.pathname).then((response) => response ?? fetch(request)));
  }
});

async function saveFiles() {
  const cache = await caches.open(CACHE);
  await Promise.all(
    FILES.map(async (path) => {
      // Files under /_next/static never change, so one saved by an earlier version still serves.
      const kept = path.startsWith("/_next/static/") ? await caches.match(path) : undefined;
      // `reload` skips the browser's HTTP cache, which may still hold an earlier build's pages.
      const response = kept ?? (await fetch(path, { cache: "reload" }));
      if (!response.ok) throw new Error(`Could not save ${path}: ${response.status}`);
      await cache.put(path, response);
    }),
  );
}

function saved(path) {
  return caches.open(CACHE).then((cache) => cache.match(path, { ignoreVary: true }));
}

/** From the network, unless it fails, or is slow and the page is saved. */
async function page(request, url) {
  const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  const fromCache = saved(path);
  const fromNetwork = fetch(request);
  const slow = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    const response = await Promise.race([
      fromNetwork,
      slow.then(() => fromCache).then((cached) => cached ?? fromNetwork),
    ]);
    // GitHub Pages is having trouble.
    if (response.status >= 500) return (await fromCache) ?? response;
    return response;
  } catch {
    return (await fromCache) ?? Response.error();
  }
}

async function asset(event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(event.request);
  // Scripts loaded only when needed, such as the one for "Upload from phone".
  if (response.status === 200) event.waitUntil(cache.put(event.request, response.clone()));
  return response;
}
