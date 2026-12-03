import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromiumLaunchOptions } from './browser-launch.mjs';

const profiles = resolve('../.cache/playwright');
mkdirSync(profiles, { recursive: true });
process.env.TMPDIR = process.env.TMP = process.env.TEMP = profiles;
const context = await chromium.launchPersistentContext(mkdtempSync(join(profiles, 'records-')), {
  executablePath: process.env.BROWSER_PATH, headless: true,
  baseURL: process.env.PREVIEW_URL ?? 'http://127.0.0.1:4423',
  downloadsPath: profiles, serviceWorkers: 'block',
  ...chromiumLaunchOptions,
});
const errors = [];
context.on('page', (page) => page.on('pageerror', (error) => errors.push(String(error))));
const snapshot = (page) => page.evaluate(() => window.StudyRecords.snapshot());
const flush = (page) => page.evaluate(() => window.StudyRecords.flush());
try {
  const page = await context.newPage();
  await page.addInitScript(() => { window.legacySetItem = Storage.prototype.setItem; });
  // Seed the original format before the candidate's bootstrap runs.
  await page.route('**/assets/records/study-store.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('/problems/contest/q.html');
  await page.evaluate(() => {
    localStorage.setItem('cquiz.code.demo', 'original draft');
    localStorage.setItem('cquiz.ans.v1', JSON.stringify({ initial: { k: 'A', ok: false, at: 1 } }));
    localStorage.setItem('contest.ai.config.v1', JSON.stringify({ apiKey: 'secret-excluded' }));
  });
  await page.unroute('**/assets/records/study-store.js');
  await page.reload();
  assert.equal((await snapshot(page))['cquiz.code.demo'], 'original draft');
  await page.reload();
  assert.equal((await snapshot(page))['cquiz.code.demo'], 'original draft');
  assert.equal((await snapshot(page))['contest.ai.config.v1'], undefined);

  // A synchronous legacy write is visible in the repository after its commit.
  await page.evaluate(() => localStorage.setItem('cquiz.code.demo', 'edited on old question page'));
  await flush(page);
  assert.equal((await snapshot(page))['cquiz.code.demo'], 'edited on old question page');
  const other = await context.newPage();
  await other.goto('/tools/mistakes/classic.html');
  await flush(other);
  await page.evaluate(() => { window.staleAnswers = JSON.parse(localStorage.getItem('cquiz.ans.v1')); });
  await other.evaluate(() => { window.staleAnswers = JSON.parse(localStorage.getItem('cquiz.ans.v1')); });
  await page.evaluate(() => { window.staleAnswers.first = { k: 'B', ok: false, at: 2 }; localStorage.setItem('cquiz.ans.v1', JSON.stringify(window.staleAnswers)); });
  await flush(page);
  await other.evaluate(() => { window.staleAnswers.second = { k: 'C', ok: false, at: 3 }; localStorage.setItem('cquiz.ans.v1', JSON.stringify(window.staleAnswers)); });
  await flush(other);
  const answers = JSON.parse((await snapshot(page))['cquiz.ans.v1']);
  assert.deepEqual(Object.keys(answers).sort(), ['first', 'initial', 'second']);

  // Both tabs can observe an absent collection before their first independent save.
  await page.evaluate(() => { window.freshAnswers = JSON.parse(localStorage.getItem('contest.ans.java.v1') || '{}'); });
  await other.evaluate(() => { window.freshAnswers = JSON.parse(localStorage.getItem('contest.ans.java.v1') || '{}'); });
  await page.evaluate(() => { window.freshAnswers.first = { k: 'A', ok: true, at: 4 }; localStorage.setItem('contest.ans.java.v1', JSON.stringify(window.freshAnswers)); });
  await flush(page);
  await other.evaluate(() => { window.freshAnswers.second = { k: 'B', ok: true, at: 5 }; localStorage.setItem('contest.ans.java.v1', JSON.stringify(window.freshAnswers)); });
  await flush(other);
  assert.deepEqual(Object.keys(JSON.parse((await snapshot(page))['contest.ans.java.v1'])).sort(), ['first', 'second']);

  // Removing a record wins over a later edit based on its stale pre-delete value.
  await page.evaluate(() => { window.beforeDelete = JSON.parse(localStorage.getItem('cquiz.ans.v1')); });
  await other.evaluate(() => { const data = JSON.parse(localStorage.getItem('cquiz.ans.v1')); delete data.initial; localStorage.setItem('cquiz.ans.v1', JSON.stringify(data)); });
  await flush(other);
  await page.evaluate(() => { window.beforeDelete.initial.ok = true; localStorage.setItem('cquiz.ans.v1', JSON.stringify(window.beforeDelete)); });
  await flush(page);
  assert.equal(JSON.parse((await snapshot(page))['cquiz.ans.v1']).initial, undefined);
  await page.evaluate(() => localStorage.removeItem('cquiz.code.demo'));
  await flush(page);
  await page.reload();
  assert.equal((await snapshot(page))['cquiz.code.demo'], undefined);

  // Both versions of a conflicting draft remain exportable.
  await page.evaluate(() => localStorage.setItem('cquiz.code.conflict', 'base'));
  await flush(page);
  await other.evaluate(() => localStorage.getItem('cquiz.code.conflict'));
  await page.evaluate(() => localStorage.setItem('cquiz.code.conflict', 'version one'));
  await flush(page);
  await other.evaluate(() => localStorage.setItem('cquiz.code.conflict', 'version two'));
  await flush(other);
  const conflicts = await page.evaluate(() => window.StudyRecords.conflicts());
  assert.ok(conflicts.some((c) => c.key === 'cquiz.code.conflict' && c.value === 'version one'));
  assert.equal((await snapshot(page))['cquiz.code.conflict'], 'version two');
  await other.close();

  // A rejected transaction cannot leave a partial import.
  const before = await snapshot(page);
  const rejected = await page.evaluate(async () => {
    try { await window.StudyRecords.merge((entries) => ({ entries: { ...entries, 'cquiz.code.partial': 'must rollback', 'contest.ai.config.v1': 'forbidden' }, result: true })); return false; }
    catch { return true; }
  });
  assert.equal(rejected, true);
  assert.deepEqual(await snapshot(page), before);

  // Recover a durable outbox left by a closed page; replay is idempotent.
  await page.evaluate(() => localStorage.setItem('zyyc.study.pending.recovery', JSON.stringify({ id: 'recovery', changes: [{ key: 'lq.code.recovered.cpp', before: null, after: 'recovered draft' }] })));
  await page.reload();
  assert.equal((await snapshot(page))['lq.code.recovered.cpp'], 'recovered draft');

  // Detect uninstrumented legacy edits made between candidate sessions.
  await page.evaluate(() => window.legacySetItem.call(localStorage, 'lq.code.native.cpp', 'saved by previous site'));
  assert.equal((await snapshot(page))['lq.code.native.cpp'], 'saved by previous site');

  // A database quota failure leaves its durable outbox available for retry.
  const retry = await page.evaluate(async () => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(value, ...args) {
      if (this.name === 'records' && value?.key === 'lq.code.retry.cpp') throw new DOMException('test quota', 'QuotaExceededError');
      return put.call(this, value, ...args);
    };
    localStorage.setItem('lq.code.retry.cpp', 'retry draft');
    let failed = false;
    try { await window.StudyRecords.flush(); } catch { failed = true; }
    const retained = Object.keys(localStorage).some((k) => k.startsWith('zyyc.study.pending.'));
    IDBObjectStore.prototype.put = put;
    await window.StudyRecords.flush();
    return { failed, retained, value: (await window.StudyRecords.snapshot())['lq.code.retry.cpp'] };
  });
  assert.deepEqual(retry, { failed: true, retained: true, value: 'retry draft' });

  // Real localStorage exhaustion cannot silently replace an existing draft.
  const fullStorage = await page.evaluate(() => {
    const original = localStorage.getItem('cquiz.code.conflict');
    let index = 0;
    try { for (;;) localStorage.setItem('quota-test.' + index++, 'x'.repeat(512 * 1024)); } catch {}
    try { for (;;) localStorage.setItem('quota-test.' + index++, 'x'.repeat(1024)); } catch {}
    let rejected = false;
    try { localStorage.setItem('cquiz.code.conflict', 'replacement'.repeat(1024)); } catch { rejected = true; }
    const preserved = localStorage.getItem('cquiz.code.conflict') === original;
    for (const key of Object.keys(localStorage)) if (key.startsWith('quota-test.')) localStorage.removeItem(key);
    return { rejected, preserved };
  });
  assert.deepEqual(fullStorage, { rejected: true, preserved: true });
  await page.reload();
  assert.equal((await snapshot(page))['lq.code.recovered.cpp'], 'recovered draft');

  await page.goto('/tools/mistakes/index.html');
  const first = page.locator('[data-review-key="contest:c:first"]');
  await first.getByRole('button', { name: '记住了：C · first', exact: true }).click();
  await first.getByText('复习 1/3', { exact: false }).waitFor();
  let progress = JSON.parse((await snapshot(page))['mistakes.review.v1']);
  assert.equal(progress['contest:c:first'].stage, 1);
  await page.getByLabel('复习状态').selectOption('later');
  assert.equal(await page.locator('[data-review-key]').count(), 1);
  await first.getByRole('button', { name: '再练一次：C · first', exact: true }).click();
  await first.waitFor({ state: 'detached' });
  await page.getByLabel('复习状态').selectOption('due');
  await first.waitFor();
  progress = JSON.parse((await snapshot(page))['mistakes.review.v1']);
  assert.equal(progress['contest:c:first'].stage, 0);
  assert.equal(progress['contest:c:first'].mastered, false);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  const screenshots = resolve('../.cache/screenshots');
  mkdirSync(screenshots, { recursive: true });
  await page.screenshot({ path: join(screenshots, 'candidate-review-mobile.png'), fullPage: true });
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.screenshot({ path: join(screenshots, 'candidate-review-desktop.png'), fullPage: true });

  await page.goto('/tools/settings/index.html');
  await page.evaluate(() => localStorage.setItem('zyyc.rotate.events', 'false'));
  await flush(page);
  const importing = {
    format: 'zyyc-local-records', version: 2, exportedAt: new Date().toISOString(),
    groups: { drafts: { 'cquiz.code.conflict': 'imported alternative' }, settings: { 'zyyc.rotate.courses': 'false' } },
  };
  await page.locator('input[type=file]').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...importing, version: 99 })) });
  await page.getByText('备份格式或版本不受支持', { exact: false }).waitFor();
  assert.equal(await page.getByRole('button', { name: '确认合并' }).count(), 0);
  await page.locator('input[type=file]').setInputFiles({ name: 'v2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(importing)) });
  await page.getByRole('button', { name: '确认合并' }).waitFor();
  assert.equal((await snapshot(page))['zyyc.rotate.courses'], undefined);
  await page.getByRole('button', { name: '确认合并' }).click();
  await page.getByText('导入完成：', { exact: false }).waitFor();
  assert.equal((await snapshot(page))['zyyc.rotate.courses'], 'false');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出学习记录' }).click();
  const exported = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(exported.groups.settings['zyyc.rotate.events'], 'false');
  assert.ok(exported.draftConflicts.some((c) => c.value === 'imported alternative'));
  assert.ok(!JSON.stringify(exported).includes('secret-excluded'));

  // IndexedDB unavailable: original records and durable pending changes survive.
  const unavailable = await context.newPage();
  await unavailable.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('test denied', 'SecurityError'); } }); });
  await unavailable.goto('/tools/settings/index.html');
  await unavailable.getByText('本机数据库同步未完成', { exact: false }).waitFor();
  await unavailable.evaluate(() => localStorage.setItem('lq.code.denied.cpp', 'preserve on denial'));
  assert.equal(await unavailable.evaluate(() => localStorage.getItem('lq.code.denied.cpp')), 'preserve on denial');
  const fallbackDownload = unavailable.waitForEvent('download');
  await unavailable.getByRole('button', { name: '导出学习记录' }).click();
  const fallback = JSON.parse(readFileSync(await (await fallbackDownload).path(), 'utf8'));
  assert.equal(fallback.groups.drafts['lq.code.denied.cpp'], 'preserve on denial');
  await unavailable.getByText('数据库中的冲突副本暂不可读', { exact: false }).waitFor();
  await unavailable.close();
  await page.reload();
  assert.equal((await snapshot(page))['lq.code.denied.cpp'], 'preserve on denial');
  assert.deepEqual(errors, []);
  console.log('Passed: legacy migration/write/delete, cross-tab merge, deletion tombstones, draft conflicts, import rollback, journal recovery, rotation backup and storage denial.');
} finally {
  await context.close();
}
