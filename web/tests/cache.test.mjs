import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const script = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const origin = 'https://candidate.test';
// 版本号从 service worker 本身取，避免每次 bump 都要改测试。
const current = script.match(/const CACHE = "([^"]+)";/)[1];
const publicResponse = (body, type = 'text/html') => {
  const response = new Response(body, { headers: { 'Content-Type': type } });
  Object.defineProperty(response, 'type', { value: 'basic' });
  return response;
};
function worker(fetch, seed = [], failedRead = false) {
  const listeners = new Map(), values = new Map(seed), removed = [], tasks = [], timers = [];
  const cache = {
    match: async (req) => {
      if (failedRead) throw Error('cache storage unavailable');
      return values.get(req.url)?.clone();
    },
    put: async (req, res) => { values.set(req.url, res.clone()); },
    keys: async () => [...values.keys()].map((url) => new Request(url)),
    delete: async (req) => values.delete(req.url),
  };
  vm.runInNewContext(script, {
    URL, fetch, console,
    setTimeout: (callback) => { timers.push(callback); return timers.length; }, clearTimeout: () => {},
    caches: {
      open: async () => cache,
      keys: async () => ['zyyc-static-v18', 'zyyc-web-public-1', current, 'other-app'],
      delete: async (name) => { removed.push(name); return true; },
    },
    self: { addEventListener: (type, fn) => listeners.set(type, fn), location: { origin }, clients: { claim: async () => {} } },
  });
  return {
    listeners, values, removed, timers,
    fetch(path, options) {
      let response;
      listeners.get('fetch')({ request: new Request(new URL(path, origin), options), respondWith: (p) => { response = p; }, waitUntil: (p) => tasks.push(p) });
      return response;
    },
    async settle() { for (let i = 0; i < tasks.length; i++) await tasks[i]; },
    async activate() { let task; listeners.get('activate')({ waitUntil: (p) => { task = p; } }); await task; },
  };
}
test('candidate cache has no install crawl and retires legacy root plus older web caches', async () => {
  const sw = worker(() => { throw Error('unexpected request'); });
  assert.equal(sw.listeners.has('install'), false);
  await sw.activate();
  assert.deepEqual(sw.removed, ['zyyc-static-v18', 'zyyc-web-public-1']);
});
test('cache ignores AI, authenticated, range, POST and unknown-query requests', () => {
  const sw = worker(() => { throw Error('unexpected request'); });
  for (const [path, options] of [
    ['https://provider.test/api.json'], ['/api/chat'], ['/data.json?token=secret'],
    ['/data.json', { method: 'POST' }], ['/data.json', { headers: { Authorization: 'Bearer test' } }],
    ['/data.json', { headers: { Range: 'bytes=0-10' } }],
  ]) assert.equal(sw.fetch(path, options), undefined);
});
test('a failed cache read still allows the network response', async () => {
  const sw = worker(async () => publicResponse('network page'), [], true);
  assert.equal(await (await sw.fetch('/knowledge.html')).text(), 'network page');
});
test('immutable assets use cache and cached resources return immediately while the network stalls', async () => {
  let fetches = 0;
  const sw = worker(() => { fetches++; return new Promise(() => {}); }, [
    [origin + '/_astro/page.hash.js', publicResponse('asset', 'text/javascript')],
    [origin + '/assets/records/study-store.js', publicResponse('runtime', 'text/javascript')],
    [origin + '/knowledge.html', publicResponse('saved page')],
  ]);
  assert.equal(await (await sw.fetch('/_astro/page.hash.js')).text(), 'asset');
  assert.equal(fetches, 0);
  // 关键：命中缓存的普通脚本/页面不能等 3 秒，必须立刻返回，后台刷新另算。
  assert.equal(await (await sw.fetch('/assets/records/study-store.js')).text(), 'runtime');
  assert.equal(await (await sw.fetch('/knowledge.html')).text(), 'saved page');
  assert.equal(sw.timers.length, 0);
});
test('invalid JSON never poisons a verified cache and public storage is bounded', async () => {
  for (const invalid of [publicResponse('<html>error</html>'), publicResponse('{', 'application/json')]) {
    const sw = worker(async () => invalid, [[origin + '/data.json', publicResponse('{"ok":true}', 'application/json')]]);
    assert.deepEqual(await (await sw.fetch('/data.json')).json(), { ok: true });
    await sw.settle();
    assert.deepEqual(await sw.values.get(origin + '/data.json').json(), { ok: true });
  }
  const seed = Array.from({ length: 160 }, (_, i) => [origin + `/old-${i}.html`, publicResponse('cached')]);
  const sw = worker(async () => publicResponse('new page'), seed);
  await sw.fetch('/new.html');
  await sw.settle();
  assert.equal(sw.values.size, 160);
  assert.equal(sw.values.has(origin + '/old-0.html'), false);
});
