// BardFinder's service worker. It does one thing: when a page can't load because there's no
// connection, it shows /offline.html instead of the browser's error. Nothing else is cached, so
// what you see online is always fresh. Registered from src/client/pwa.ts.

// Bump the version whenever offline.html changes: installed apps then fetch the new page.
const CACHE = "bardfinder-offline-v2";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" }))),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Drop offline pages saved by older versions of this file.
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("bardfinder-offline-") && name !== CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  // Only page loads; data requests, images and scripts go straight to the network as usual.
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()),
  );
});
