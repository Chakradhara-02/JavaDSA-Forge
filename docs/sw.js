const cacheName="forge-6afd52f8dd36c7", files=["/forge.svg","/icon-192.png","/icon-512.png","/index.html","/manifest.webmanifest","/assets/curriculum-CuqP2iMb.js","/assets/index-CIfpR1QX.js","/assets/index-CT4DZJyp.css","/assets/inter-cyrillic-ext-wght-normal-msQlbvh4.woff2","/assets/inter-cyrillic-wght-normal-2agz58b6.woff2","/assets/inter-greek-ext-wght-normal-B3KD7d9_.woff2","/assets/inter-greek-wght-normal-Cya7PFu9.woff2","/assets/inter-latin-ext-wght-normal-D1UEuuI2.woff2","/assets/inter-latin-wght-normal-B-_oQOMI.woff2","/assets/inter-vietnamese-wght-normal-DhWuCktV.woff2","/assets/jetbrains-mono-cyrillic-wght-normal-D73BlboJ.woff2","/assets/jetbrains-mono-greek-wght-normal-Bw9x6K1M.woff2","/assets/jetbrains-mono-latin-ext-wght-normal-DBQx-q_a.woff2","/assets/jetbrains-mono-latin-wght-normal-B9CIFXIH.woff2","/assets/jetbrains-mono-vietnamese-wght-normal-Bt-aOZkq.woff2","/assets/Lesson-s9cUBSjd.js","/assets/rolldown-runtime-Dl_DZoUm.js","/assets/storage-BvqllxMH.js","/assets/time-FuGfmYCx.js"];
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

