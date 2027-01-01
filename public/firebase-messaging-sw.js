/* Disabled in NovaBook 3D Keynote Promo Studio (Local Mock Mode Only).
 * Clears any stale service-worker caches and unregisters itself cleanly.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.registration.unregister())
  );
});
