const cacheName = "elan-assets-v2";
self.addEventListener("activate", (event) =>
  event.waitUntil(
    Promise.all([caches.delete("elan-assets-v1"), self.clients.claim()]),
  ),
);
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.pathname.startsWith("/assets/")
  )
    return;
  event.respondWith(
    caches.open(cacheName).then(async (cache) => {
      const hit = await cache.match(request);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok && response.type === "basic")
        await cache.put(request, response.clone());
      return response;
    }),
  );
});
