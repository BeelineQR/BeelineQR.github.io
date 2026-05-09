// LinkSnap Service Worker
const CACHE = "linksnap-v1";
const ASSETS = ["/", "/index.html", "/manifest.json", "/zbar.js",
  "/icons/icon-192x192.png", "/icons/icon-512x512.png"];

// Install: cache all assets
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

// Fetch: serve from cache, fall back to network
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);

  // Handle share target POST — redirect to main page with image data
  if (url.pathname === "/share-target" && e.request.method === "POST") {
    e.respondWith((async () => {
      const formData = await e.request.formData();
      const file = formData.get("image");
      const text = formData.get("text") || "";
      const sharedUrl = formData.get("url") || "";

      if (file) {
        // Store the shared image in cache so the page can pick it up
        const buffer = await file.arrayBuffer();
        const cache = await caches.open(CACHE);
        await cache.put("/__shared_image__", new Response(buffer, {
          headers: { "Content-Type": file.type || "image/png" }
        }));
      }

      if (sharedUrl) {
        const cache = await caches.open(CACHE);
        await cache.put("/__shared_url__", new Response(JSON.stringify({ url: sharedUrl, text }), {
          headers: { "Content-Type": "application/json" }
        }));
      }

      // Redirect to main app with a flag
      return Response.redirect("/?shared=1", 303);
    })());
    return;
  }

  // Standard cache-first strategy
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
