// Only public, same-origin GET resources enter this cache. No install-time crawl.
const CACHE = "zyyc-web-public-7";
const MAX_ENTRIES = 160;
const SLOW_NETWORK_MS = 3000;
self.addEventListener("activate", (event) =>
  event.waitUntil((async () => {
    // 统一为新站唯一 SW：回收旧根静态站缓存 zyyc-static-* 与旧版新站缓存。
    for (const name of await caches.keys()) {
      const legacyRoot = name.startsWith("zyyc-static-");
      const oldWeb = name.startsWith("zyyc-web-public-") && name !== CACHE;
      if (legacyRoot || oldWeb) await caches.delete(name);
    }
    await self.clients.claim();
  })()),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    req.headers.has("authorization") ||
    req.headers.has("range")
  )
    return;
  if (!(
    url.pathname === "/" ||
    /\.(html|css|js|mjs|json|webp|svg|woff2|png|jpg|md|wasm|zip)$/.test(url.pathname)
  ))
    return;
  if (
    [...url.searchParams.keys()].some(
      (k) => !["id", "v", "review", "return", "list", "lang", "track", "group", "stage", "progress", "diff", "y", "p"].includes(k),
    )
  )
    return;
  event.respondWith(
    (async () => {
      let cache, saved;
      try {
        cache = await caches.open(CACHE);
        saved = await cache.match(req);
      } catch {
        return fetch(req);
      }
      if (saved && url.pathname.startsWith("/_astro/")) return saved;
      const network = (async () => { try {
        const response = await fetch(req);
        if (response.status >= 500 && saved) return saved;
        if (
          response.ok &&
          response.type === "basic" &&
          !response.redirected &&
          !/private|no-store/i.test(response.headers.get("Cache-Control") || "")
        ) {
          if (url.pathname.endsWith('.json')) {
            try {
              if (!/application\/(?:[\w.+-]*\+)?json/i.test(response.headers.get('Content-Type') || '')) throw Error('unexpected content type');
              await response.clone().json();
            } catch { return saved || response; }
          }
          const copy = response.clone();
          event.waitUntil(
            (async () => {
              await cache.put(req, copy);
              const keys = await cache.keys();
              await Promise.all(
                keys
                  .slice(0, Math.max(0, keys.length - MAX_ENTRIES))
                  .map((k) => cache.delete(k)),
              );
            })().catch(() => {}),
          );
        }
        return response;
      } catch (error) {
        if (saved) return saved;
        throw error;
      } })();
      if (!saved) return network;
      // 页面导航：有缓存就直接渲染，网络结果在后台静默刷新缓存，
      // 这样重复打开不再被一次跨洋往返挡住。
      if (req.mode === "navigate") {
        event.waitUntil(network.then(() => {}).catch(() => {}));
        return saved;
      }
      // 其他资源：网络慢于 SLOW_NETWORK_MS 时才先用缓存。
      event.waitUntil(network.then(() => {}).catch(() => {}));
      let timeout;
      try {
        return await Promise.race([network, new Promise((resolve) => {
          timeout = setTimeout(() => resolve(saved), SLOW_NETWORK_MS);
        })]);
      } finally { clearTimeout(timeout); }
    })(),
  );
});
