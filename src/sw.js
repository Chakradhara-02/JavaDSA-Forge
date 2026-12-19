const root = new URL(self.registration.scope);
const prefix = "forge-" + root.pathname + "-";
const activeCache = prefix + cacheName;
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(activeCache);
      await cache.addAll(
        files.map(
          (path) =>
            new Request(new URL(path.slice(1), root), { cache: "reload" }),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== activeCache)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== root.origin ||
    !url.pathname.startsWith(root.pathname)
  )
    return;
  const path =
    req.mode === "navigate"
      ? "/index.html"
      : "/" + url.pathname.slice(root.pathname.length);
  if (!files.includes(path)) return;
  event.respondWith(
    caches
      .open(activeCache)
      .then(
        async (cache) =>
          (await cache.match(new URL(path.slice(1), root))) || fetch(req),
      ),
  );
});
