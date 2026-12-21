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

const VERSION = "80b77ea3ba27d3be";
/** @type {string[]} */
const FILES = [
  "/_next/static/chunks/1197-53bc476aa5849b72.js",
  "/_next/static/chunks/280-c17a80ac088001e0.js",
  "/_next/static/chunks/2995-d5769f14a51c24b7.js",
  "/_next/static/chunks/3288-11c5bde27491fa81.js",
  "/_next/static/chunks/3366-d3f81a2cd3297447.js",
  "/_next/static/chunks/4542-4dbe6cbd207d92a3.js",
  "/_next/static/chunks/4558-5fe38a4c9400671e.js",
  "/_next/static/chunks/4603-a8352da88b9f5e51.js",
  "/_next/static/chunks/4692-275cc40df5c13267.js",
  "/_next/static/chunks/4935-a518415757772c2d.js",
  "/_next/static/chunks/4bd1b696-cc729d47eba2cee4.js",
  "/_next/static/chunks/5964-4aa5f75ecaa627af.js",
  "/_next/static/chunks/59650de3-56eac9f5babdd0b0.js",
  "/_next/static/chunks/6116-196a85f230fa98a8.js",
  "/_next/static/chunks/6846-7e7872ac489ae936.js",
  "/_next/static/chunks/7316-a518415757772c2d.js",
  "/_next/static/chunks/7611-e75eaff75e5fe74c.js",
  "/_next/static/chunks/8339-9ec7fc70526f7d9f.js",
  "/_next/static/chunks/9301-9199ecefe329d807.js",
  "/_next/static/chunks/app/layout-752f9f3cc3018d8c.js",
  "/_next/static/chunks/app/personal/(dashboard)/advice/page-7278a32dc035e51a.js",
  "/_next/static/chunks/app/personal/(dashboard)/blog/page-4fc4967a3b78adca.js",
  "/_next/static/chunks/app/personal/(dashboard)/details/page-6e62a5f73dfee6f2.js",
  "/_next/static/chunks/app/personal/(dashboard)/documents/page-60bd1a3762eea28d.js",
  "/_next/static/chunks/app/personal/(dashboard)/goals/page-bc4f6a3aac4b3649.js",
  "/_next/static/chunks/app/personal/(dashboard)/layout-c3468dbd96e77681.js",
  "/_next/static/chunks/app/personal/(dashboard)/messages/page-8b5ff2db7ab1321f.js",
  "/_next/static/chunks/app/personal/(dashboard)/notes/page-ab55609d0e3ffa09.js",
  "/_next/static/chunks/app/personal/(dashboard)/page-12f9bc2a6bcc4cc2.js",
  "/_next/static/chunks/app/personal/(dashboard)/profile/page-3e03183663d85c35.js",
  "/_next/static/chunks/app/personal/(dashboard)/vault/page-3a42854add8b6aeb.js",
  "/_next/static/chunks/app/personal/layout-c0c2f4e8ab56e0c3.js",
  "/_next/static/chunks/app/personal/login/page-02bd7287058f2689.js",
  "/_next/static/chunks/app/personal/phone-upload/page-6a8ad54a3e6ea237.js",
  "/_next/static/chunks/ee560e2c-2acd05ebb9910aad.js",
  "/_next/static/chunks/main-app-96b8db2fed25f00d.js",
  "/_next/static/chunks/polyfills-42372ed130431b0a.js",
  "/_next/static/chunks/webpack-17939b1bf515bddd.js",
  "/_next/static/css/05be5560a0b606f9.css",
  "/_next/static/css/0cb400f4883da56f.css",
  "/_next/static/css/52e8f9b8205bee52.css",
  "/_next/static/css/6ce570422f08f847.css",
  "/_next/static/css/73ac3c856d4700bc.css",
  "/_next/static/css/a39bc05fe2213123.css",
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
  "/personal/notes/",
  "/personal/notes/index.txt",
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
