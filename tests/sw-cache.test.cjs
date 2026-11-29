'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const precacheMatch = sw.match(/const PRECACHE = \[([\s\S]*?)\];/);
const precache = precacheMatch
  ? Array.from(precacheMatch[1].matchAll(/'([^']+)'/g), (match) => match[1])
  : [];
const scope = 'https://example.test/site/';
const indexUrl = scope + 'assets/notices/index.json';

function jsonResponse(value, status) {
  return new Response(JSON.stringify(value), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

function loadServiceWorker(fetchImpl, entries) {
  const listeners = new Map();
  const puts = [];
  const adds = [];
  const values = new Map();
  for (const [url, response] of entries || []) values.set(url, response);

  const cache = {
    add(request) {
      adds.push(request.url);
      return Promise.resolve();
    },
    put(request, response) {
      puts.push(request.url);
      values.set(request.url, response.clone());
      return Promise.resolve();
    },
    match(request) {
      const key = typeof request === 'string' ? request : request.url;
      const response = values.get(key);
      return Promise.resolve(response ? response.clone() : undefined);
    },
    delete(request) {
      const key = typeof request === 'string' ? request : request.url;
      return Promise.resolve(values.delete(key));
    }
  };

  const context = {
    AbortController,
    Request,
    Response,
    URL,
    caches: {
      open: () => Promise.resolve(cache),
      keys: () => Promise.resolve([]),
      delete: () => Promise.resolve(true)
    },
    clearTimeout,
    console,
    fetch: fetchImpl,
    self: {
      addEventListener(type, listener) {
        listeners.set(type, listener);
      },
      clients: { claim: () => Promise.resolve() },
      location: { origin: new URL(scope).origin },
      registration: { scope },
      skipWaiting: () => Promise.resolve()
    },
    setTimeout
  };
  vm.createContext(context);
  vm.runInContext(sw, context, { filename: 'sw.js' });
  return { adds, listeners, puts };
}

function emitWaitUntil(listener) {
  let pending;
  listener({ waitUntil(value) { pending = value; } });
  return pending;
}

function emitFetch(listener, request) {
  let response;
  listener({ request, respondWith(value) { response = value; } });
  return response;
}

test('service worker cache version and integration assets stay in sync', () => {
  const cacheVersion = sw.match(/const CACHE = 'zyyc-static-v(\d+)';/);
  assert.ok(cacheVersion, 'service worker cache version');
  assert.ok(Number(cacheVersion[1]) >= 18, 'cache must validate notices before replacement');
  assert.ok(precache.includes('assets/notices/index.json'));
  assert.ok(precache.includes('assets/notices/detail.html'));
  assert.ok(precache.includes('assets/notices/data.js'));
  assert.ok(precache.includes('assets/notices/contest-schedule.js'));
  assert.ok(precache.includes('assets/notices/portal.js'));
  assert.ok(precache.includes('assets/hints/hint-ladder.js?v=4'));
  assert.ok(precache.includes('assets/ai/quiz-ai.js'));
  assert.ok(precache.includes('assets/content/markdown.js'));
  assert.ok(precache.includes('assets/records/local-records.js'));
  assert.ok(precache.includes('assets/js/progressive-analysis.js?v=4'));
  assert.ok(precache.includes('articles/assets/reader.css'));
  assert.ok(precache.includes('articles/assets/reader.js'));
  assert.ok(precache.includes('tools/mistakes/mistakes.js'));
  assert.ok(precache.includes('tools/settings/settings.js'));
  assert.equal(precache.includes('assets/js/hint-ladder.js?v=4'), false);
  assert.equal(precache.some((entry) => entry.includes('contest-updates')), false);
  assert.equal(precache.some((entry) => entry.includes('contest-catalog')), false);
  assert.equal(precache.some((entry) => entry.includes('.cache')), false);
  assert.equal(precache.some((entry) => entry.includes('/_build/')), false);
  assert.match(sw, /assets\/notices\/index\.json/);
});

test('install precache does not store a 200 HTML notice index', async () => {
  const worker = loadServiceWorker(() => Promise.resolve(new Response(
    '<!doctype html><title>hosted error</title>',
    { status: 200, headers: { 'Content-Type': 'text/html' } }
  )));
  const install = worker.listeners.get('install');
  await emitWaitUntil(install);

  assert.equal(worker.adds.includes(indexUrl), false);
  assert.equal(worker.puts.includes(indexUrl), false);
});

test('network-first notice index rejects HTML and corrupt JSON, then returns verified cache', async () => {
  const valid = jsonResponse({ contests: [{ id: 'lanqiao' }], notices: [{ id: 'n-1' }] });
  const badPayloads = [
    new Response('<!doctype html><title>hosted error</title>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' }
    }),
    new Response('{"contests":[}', {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  ];

  for (const bad of badPayloads) {
    const worker = loadServiceWorker(() => Promise.resolve(bad), [[indexUrl, valid]]);
    const fetchEvent = worker.listeners.get('fetch');
    const response = await emitFetch(fetchEvent, new Request(indexUrl));
    assert.deepEqual(await response.json(), {
      contests: [{ id: 'lanqiao' }],
      notices: [{ id: 'n-1' }]
    });
    assert.equal(worker.puts.includes(indexUrl), false);
  }
});

test('network-first replaces the notice cache only with a valid public index', async () => {
  const worker = loadServiceWorker(
    () => Promise.resolve(jsonResponse({
      contests: [{ id: 'updated' }],
      notices: []
    })),
    [[indexUrl, jsonResponse({ contests: [], notices: [] })]]
  );
  const response = await emitFetch(worker.listeners.get('fetch'), new Request(indexUrl));

  assert.deepEqual(await response.json(), {
    contests: [{ id: 'updated' }],
    notices: []
  });
  assert.equal(worker.puts.includes(indexUrl), true);
});

test('question pages reference the versioned hint ladder included in precache', () => {
  const pages = [
    'problems/contest/q.html',
    'problems/contest/cpp/q.html',
    'problems/contest/java/q.html',
    'problems/contest/python/q.html',
    'problems/algorithm/q.html'
  ];

  for (const page of pages) {
    const source = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(source, /assets\/hints\/hint-ladder\.js\?v=4/, page);
    assert.doesNotMatch(source, /assets\/js\/hint-ladder\.js/, page);
  }
});
