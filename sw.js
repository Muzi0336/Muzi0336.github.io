/* 站点静态资源缓存：页面与通知索引网络优先，普通静态资源缓存后后台更新。 */
const CACHE = 'zyyc-static-v31';
const NETWORK_TIMEOUT = 2500;
const PRECACHE = [
  './',
  'index.html',
  'contests.html',
  'knowledge.html',
  'ai.html',
  'problems/contest/languages.html',
  'tools/mistakes.html',
  'tools/mistakes/index.html',
  'settings.html',
  'tools/settings/index.html',
  'assets/css/site.css',
  'assets/css/portal.css',
  'assets/css/warm-theme.css',
  'assets/images/print/home-folio.webp',
  'assets/css/detail.css',
  'assets/css/fonts.css?v=3',
  'assets/js/site.js',
  'assets/js/portal.js',
  'assets/js/progressive-analysis.js?v=4',
  'articles/assets/reader.css',
  'articles/assets/reader.js',
  'articles/assets/study-directory.css',
  'articles/assets/study-directory.js',
  'assets/notices/index.json',
  'assets/notices/data.js',
  'assets/notices/contest-schedule.js',
  'assets/notices/portal.js',
  'assets/notices/detail.html',
  'assets/notices/detail.js',
  'assets/notices/notice.css',
  'assets/hints/hints.css?v=2',
  'assets/hints/hint-ladder.js?v=4',
  'assets/content/markdown.js',
  'assets/js/doc-viewer.js',
  'assets/css/doc-viewer.css',
  'assets/ai/quiz-ai.js',
  'assets/ai/learning-ai.js',
  'assets/ai/learning-ai.css',
  'assets/records/local-records.js',
  'problems/contest/assets/directory.css',
  'problems/contest/assets/directory.js',
  'tools/mistakes/mistakes.css',
  'tools/mistakes/mistakes.js',
  'tools/settings/settings.css',
  'tools/settings/settings.js',
  'tools/settings/profile-settings.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const base = self.registration.scope;
    await Promise.all(PRECACHE.map((path) => {
      const request = new Request(new URL(path, base).href, { cache: 'reload' });
      if (isNoticeIndexUrl(new URL(request.url))) {
        return fetchAndCache(request, cache, 10000, isNoticeIndexResponse);
      }
      return cache.add(request).catch(() => null);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('zyyc-') && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isStatic(url) {
  return /\.(css|js|mjs|png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|otf)$/i.test(url.pathname);
}

function isHtml(request, url) {
  return request.mode === 'navigate' ||
    request.destination === 'document' ||
    /\.html$/i.test(url.pathname) ||
    (request.headers.get('accept') || '').indexOf('text/html') !== -1;
}

function isNetworkFirstAsset(url) {
  return isNoticeIndexUrl(url) ||
    url.pathname.includes('/assets/notices/index/') ||
    url.pathname.endsWith('/assets/notices/data.js') ||
    url.pathname.endsWith('/assets/notices/contest-schedule.js') ||
    url.pathname.endsWith('/assets/css/fonts.css') ||
    url.pathname.includes('/problems/lanqiao/data/');
}

function isNoticeIndexUrl(url) {
  return url.pathname.endsWith('/assets/notices/index.json');
}

function validNoticeIndexPayload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      !Array.isArray(value.contests) || !Array.isArray(value.notices)) return false;
  if (value.schemaVersion === undefined) return Object.keys(value).length === 2;
  if (value.schemaVersion !== 2 || Object.keys(value).length !== 3) return false;
  return ['contests', 'notices'].every((kind) => value[kind].every((ref) => {
    if (!ref || typeof ref !== 'object' || typeof ref.id !== 'string' ||
        !/^[a-z0-9][a-z0-9._-]*$/.test(ref.id)) return false;
    return ref.path === 'index/' + kind + '/' + ref.id + '.json' &&
      /^[a-f0-9]{64}$/.test(ref.sha256);
  }));
}

async function isNoticeIndexResponse(response) {
  if (!response || !response.ok) return false;
  try {
    return validNoticeIndexPayload(await response.clone().json());
  } catch (error) {
    return false;
  }
}

function offlineResponse(request) {
  if (request.mode === 'navigate') {
    return new Response(
      '<!doctype html><html lang="zh-CN"><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>暂时离线</title><body style="font:16px/1.7 sans-serif;padding:2rem">' +
      '<h1>暂时无法连接</h1><p>当前网络不可用，本地也还没有缓存这个页面。</p></body></html>',
      {
        status: 503,
        statusText: 'Offline',
        headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' }
      }
    );
  }
  return new Response('Offline', {
    status: 503,
    statusText: 'Offline',
    headers: { 'Content-Type': 'text/plain; charset=UTF-8', 'Cache-Control': 'no-store' }
  });
}

async function fetchAndCache(request, cache, timeout, validate) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => {
    if (controller) controller.abort();
  }, timeout);

  try {
    const response = await fetch(request, controller ? { signal: controller.signal } : undefined);
    if (response && response.ok) {
      if (validate && !(await validate(response))) return null;
      cache.put(request, response.clone()).catch(() => null);
    }
    return response;
  } catch (error) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const validate = isNoticeIndexUrl(new URL(request.url)) ? isNoticeIndexResponse : null;
  let cached = await cache.match(request);
  if (cached && validate && !(await validate(cached))) {
    cached = null;
    if (typeof cache.delete === 'function') {
      cache.delete(request).catch(() => null);
    }
  }
  const response = await fetchAndCache(request, cache, NETWORK_TIMEOUT, validate);

  if (response && response.ok) return response;
  if (cached) return cached;
  return response || offlineResponse(request);
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const network = fetchAndCache(request, cache, NETWORK_TIMEOUT);

  if (cached) {
    network.catch(() => null);
    return cached;
  }
  const response = await network;
  return response || offlineResponse(request);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isHtml(request, url) || isNetworkFirstAsset(url)) {
    event.respondWith(networkFirst(request));
    return;
  }
  if (isStatic(url)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
