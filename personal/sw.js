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

const VERSION = "58b27fa77811d075";
/** @type {string[]} */
const FILES = [
  "/_next/static/chunks/1535-85aadf54f951a7d4.js",
  "/_next/static/chunks/2995-d5769f14a51c24b7.js",
  "/_next/static/chunks/3288-11c5bde27491fa81.js",
  "/_next/static/chunks/3366-d3f81a2cd3297447.js",
  "/_next/static/chunks/4542-adc41e08538f25b4.js",
  "/_next/static/chunks/4558-5fe38a4c9400671e.js",
  "/_next/static/chunks/4603-36f6b14de4f6dc10.js",
  "/_next/static/chunks/4692-275cc40df5c13267.js",
  "/_next/static/chunks/4935-7b6654eb09c0dcb9.js",
  "/_next/static/chunks/4bd1b696-cc729d47eba2cee4.js",
  "/_next/static/chunks/5964-4aa5f75ecaa627af.js",
  "/_next/static/chunks/59650de3-785993a03d07de84.js",
  "/_next/static/chunks/6116-196a85f230fa98a8.js",
  "/_next/static/chunks/6712-4e36a6c88d74e59b.js",
  "/_next/static/chunks/6846-7e7872ac489ae936.js",
  "/_next/static/chunks/7611-f3eea1d033dbd139.js",
  "/_next/static/chunks/9301-9199ecefe329d807.js",
  "/_next/static/chunks/app/layout-752f9f3cc3018d8c.js",
  "/_next/static/chunks/app/personal/(dashboard)/advice/page-6508a4989da3d39f.js",
  "/_next/static/chunks/app/personal/(dashboard)/blog/page-de20ca27c03ebaf7.js",
  "/_next/static/chunks/app/personal/(dashboard)/details/page-16987d48ba4be4ed.js",
  "/_next/static/chunks/app/personal/(dashboard)/documents/page-8015fc45e08d5ab6.js",
  "/_next/static/chunks/app/personal/(dashboard)/goals/page-5d2c4da40f70abb0.js",
  "/_next/static/chunks/app/personal/(dashboard)/layout-796547b81c1f0e0a.js",
  "/_next/static/chunks/app/personal/(dashboard)/messages/page-af6ceaa042ca19ca.js",
  "/_next/static/chunks/app/personal/(dashboard)/page-457fc11f899cf6ba.js",
  "/_next/static/chunks/app/personal/(dashboard)/profile/page-5942981d396a9bd7.js",
  "/_next/static/chunks/app/personal/(dashboard)/vault/page-5b823af0a1d85818.js",
  "/_next/static/chunks/app/personal/layout-c0c2f4e8ab56e0c3.js",
  "/_next/static/chunks/app/personal/login/page-61779f0f5c636849.js",
  "/_next/static/chunks/app/personal/phone-upload/page-6a1c44ac8fe743e8.js",
  "/_next/static/chunks/ee560e2c-cac7e62480dc7f26.js",
  "/_next/static/chunks/main-app-96b8db2fed25f00d.js",
  "/_next/static/chunks/polyfills-42372ed130431b0a.js",
  "/_next/static/chunks/webpack-0c27a34c79b1fc54.js",
  "/_next/static/css/05be5560a0b606f9.css",
  "/_next/static/css/0cb400f4883da56f.css",
  "/_next/static/css/3af9cd9847eaa3e8.css",
  "/_next/static/css/a39bc05fe2213123.css",
  "/_next/static/css/ad763117bbf9e389.css",
  "/_next/static/css/c10fa4d8e9c28408.css",
  "/_next/static/css/de3b1ad641572a86.css",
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
