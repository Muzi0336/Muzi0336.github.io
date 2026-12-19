import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { readFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join, sep, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { browserProfileRoot, chromiumLaunchOptions } from './browser-launch.mjs';

const profiles = browserProfileRoot();
process.env.TMPDIR = process.env.TMP = process.env.TEMP = profiles;
const legacyRoot = resolve('../.cache/web-compat');
const legacyWorker = readFileSync(resolve('../sw.js'));
const candidateWorker = readFileSync(resolve('../.cache/web-site/sw.js'));
const fixture = '<!doctype html><html lang="en"><head><title>Cache migration test</title></head><body>Cache migration test</body></html>';
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let mode = 'legacy', stall = false;
const held = [], requests = [];
async function bounded(promise) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, fail) => { timer = setTimeout(() => fail(Error('Service Worker transition timed out')), 30000); })]);
  } finally { clearTimeout(timer); }
}

// Serve the real old/candidate workers under an isolated origin. This never
// changes the user's preview, live files, or deployment configuration.
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  requests.push(url.pathname);
  if (url.pathname === '/sw.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
    res.end(mode === 'legacy' ? legacyWorker : candidateWorker);
    return;
  }
  if (url.pathname === '/__cache_probe.html') {
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    res.end(fixture);
    return;
  }
  if (mode === 'legacy') {
    const path = resolve(legacyRoot, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!path.startsWith(legacyRoot + sep)) { res.writeHead(403); res.end(); return; }
    try { const content = readFileSync(path); res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' }); res.end(content); }
    catch { res.writeHead(404); res.end('Not found'); }
    return;
  }
  const forward = () => {
    const upstream = request(new URL(req.url, process.env.PREVIEW_URL ?? 'http://127.0.0.1:4423'), { method: req.method }, (response) => {
      res.writeHead(response.statusCode, response.headers);
      response.pipe(res);
    });
    upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    upstream.end();
  };
  if (stall && url.pathname === '/knowledge.html') held.push(forward);
  else forward();
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
let context;
try {
  context = await chromium.launchPersistentContext(mkdtempSync(join(profiles, 'cache-migration-')), {
    executablePath: process.env.BROWSER_PATH, headless: true,
    baseURL: `http://127.0.0.1:${server.address().port}`, downloadsPath: profiles,
    ...chromiumLaunchOptions,
  });
  let page = await context.newPage();
  await page.goto('/__cache_probe.html');
  await page.evaluate(async () => {
    localStorage.setItem('cquiz.code.upgrade', 'draft before upgrade');
    localStorage.setItem('zyyc.rotate.events', 'false');
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const legacyCaches = await page.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith('zyyc-static-')));
  assert.ok(legacyCaches.length > 0);
  await page.evaluate(async () => {
    await caches.open('zyyc-web-public-1');
    await caches.open('unrelated-app');
  });
  mode = 'candidate';
  requests.length = 0;
  const installing = context.waitForEvent('serviceworker');
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration('/')).update(); });
  const candidate = await installing;
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration('/'))?.waiting?.state === 'installed');
  // 期望值直接来自 service worker 源码，避免版本 bump 后测试失配。
  const expectedCache = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8').match(/const CACHE = "([^"]+)";/)[1];
  assert.equal(await candidate.evaluate(() => CACHE), expectedCache);
  assert.deepEqual(requests, ['/sw.js'], 'install must not download the archive or replace an open old page');
  const activated = candidate.evaluate(() => new Promise((done) => self.addEventListener('activate', () => done(true), { once: true })));
  await page.close();
  await bounded(activated);
  page = await context.newPage();
  await page.goto('/tools/settings/index.html');
  const entries = await page.evaluate(() => window.StudyRecords.snapshot());
  assert.equal(entries['cquiz.code.upgrade'], 'draft before upgrade');
  assert.equal(entries['zyyc.rotate.events'], 'false');
  const names = await page.evaluate(() => caches.keys());
  assert.ok(legacyCaches.every((name) => names.includes(name)), 'candidate keeps old cache available for rollback');
  assert.ok(names.includes('unrelated-app'));
  assert.ok(!names.includes('zyyc-web-public-1'));

  await page.goto('/knowledge.html');
  await page.waitForLoadState('networkidle');
  stall = true;
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
  assert.equal(await page.locator('h1').textContent(), '研习录');
  assert.ok(held.length > 0, 'visited page was returned while the network was still stalled');
  stall = false;
  for (const release of held.splice(0)) release();
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.locator('h1').textContent(), '研习录');
  await context.setOffline(false);

  mode = 'legacy';
  await bounded(page.evaluate(async () => {
    const changed = new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
    await (await navigator.serviceWorker.getRegistration('/')).update();
    await changed;
  }));
  await page.goto('/tools/settings/index.html');
  assert.equal(await page.evaluate(() => localStorage.getItem('cquiz.code.upgrade')), 'draft before upgrade');
  assert.equal(await page.evaluate(() => localStorage.getItem('zyyc.rotate.events')), 'false');
  const durable = await page.evaluate(() => new Promise((done, fail) => {
    const open = indexedDB.open('zyyc-study', 1);
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, read = db.transaction('records').objectStore('records').get('cquiz.code.upgrade');
      read.onsuccess = () => { done(read.result?.value); db.close(); };
      read.onerror = () => { fail(read.error); db.close(); };
    };
  }));
  assert.equal(durable, 'draft before upgrade');
  await page.evaluate(() => localStorage.setItem('cquiz.code.upgrade', 'edited after rollback'));
  mode = 'candidate';
  const reinstalling = context.waitForEvent('serviceworker');
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration('/')).update(); });
  const returning = await reinstalling;
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration('/'))?.waiting?.state === 'installed');
  const reactivated = returning.evaluate(() => new Promise((done) => self.addEventListener('activate', () => done(true), { once: true })));
  await page.close();
  await bounded(reactivated);
  page = await context.newPage();
  await page.goto('/tools/settings/index.html');
  assert.equal((await page.evaluate(() => window.StudyRecords.snapshot()))['cquiz.code.upgrade'], 'edited after rollback');
  console.log('Passed: real legacy worker upgrade/waiting/rollback/return, isolated cache cleanup, stalled-network fallback, offline revisit and retained learning records.');
} finally {
  stall = false;
  for (const release of held.splice(0)) release();
  await context?.close();
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
}
