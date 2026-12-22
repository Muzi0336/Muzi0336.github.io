import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { readFileSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright-core';
import { browserProfileRoot, chromiumLaunchOptions } from './browser-launch.mjs';

const profiles = browserProfileRoot();
process.env.TMPDIR = process.env.TMP = process.env.TEMP = profiles;
// 统一为新站唯一 Service Worker：构建产物 web/public/sw.js 输出到 /sw.js。
const candidateWorker = readFileSync(resolve('../.cache/web-site/sw.js'));
const fixture = '<!doctype html><html lang="en"><head><title>Cache unified test</title></head><body>Cache unified test</body></html>';
let stall = false;
const held = [], requests = [];
async function bounded(promise) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, fail) => { timer = setTimeout(() => fail(Error('Service Worker transition timed out')), 30000); })]);
  } finally { clearTimeout(timer); }
}

// 在隔离 origin 下直接提供唯一候选 SW，其余路径转发到 astro preview。
// 不改动用户预览、线上文件或部署配置。
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  requests.push(url.pathname);
  if (url.pathname === '/sw.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
    res.end(candidateWorker);
    return;
  }
  if (url.pathname === '/__cache_probe.html') {
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    res.end(fixture);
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
  context = await chromium.launchPersistentContext(mkdtempSync(join(profiles, 'cache-unified-')), {
    executablePath: process.env.BROWSER_PATH, headless: true,
    baseURL: `http://127.0.0.1:${server.address().port}`, downloadsPath: profiles,
    ...chromiumLaunchOptions,
  });
  let page = await context.newPage();
  await page.goto('/__cache_probe.html');
  // 预置旧根 SW、旧版新 SW 与无关第三方缓存：唯一新 SW activate 应回收前两者、保留第三方。
  await page.evaluate(async () => {
    localStorage.setItem('cquiz.code.upgrade', 'draft before upgrade');
    localStorage.setItem('zyyc.rotate.events', 'false');
    await caches.open('zyyc-static-v31').then((c) => c.put('/legacy-probe', new Response('legacy')));
    await caches.open('zyyc-web-public-1').then((c) => c.put('/old-web-probe', new Response('old')));
    await caches.open('unrelated-app').then((c) => c.put('/unrelated-probe', new Response('keep')));
  });
  requests.length = 0;
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      const keys = await caches.keys();
      if (!keys.some((k) => k.startsWith('zyyc-static-') || k.startsWith('zyyc-web-public-1'))) break;
      await new Promise((r) => setTimeout(r, 50));
    }
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const registrationCount = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
  assert.equal(registrationCount, 1, 'only one service worker registration may exist');
  assert.ok((await page.evaluate(() => navigator.serviceWorker.controller.scriptURL)).endsWith('/sw.js'));
  assert.deepEqual(requests, ['/sw.js'], 'install must not download the archive or replace an open page');
  const names = await page.evaluate(() => caches.keys());
  assert.ok(!names.includes('zyyc-static-v31'), 'legacy root sw cache must be reclaimed');
  assert.ok(!names.includes('zyyc-web-public-1'), 'older web cache must be reclaimed');
  assert.ok(names.includes('unrelated-app'), 'unrelated cache must be preserved');

  // SW 升级/缓存清理不得影响本机学习记录。
  page = await context.newPage();
  await page.goto('/tools/settings/index.html');
  const entries = await page.evaluate(() => window.StudyRecords.snapshot());
  assert.equal(entries['cquiz.code.upgrade'], 'draft before upgrade');
  assert.equal(entries['zyyc.rotate.events'], 'false');

  // 导航缓存优先：弱网后台刷新被挂起时仍立即渲染缓存页；离线也可回访。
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
  console.log('Passed: single unified SW registration, legacy/old cache reclamation, unrelated cache kept, stalled-network fallback, offline revisit and retained learning records.');
} finally {
  stall = false;
  for (const release of held.splice(0)) release();
  await context?.close();
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
}
