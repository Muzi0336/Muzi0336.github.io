// 阶段3 E2E：蓝桥真题 1882 分点评测 UI 链路。
// Mock Wandbox（不依赖外网），覆盖：配置懒加载与语言收敛、全 AC 满分、部分分按点计分、
// 编译错误 CE、做题记录逐点回放、刷新后历史仍在。TLE/RE 由 judge-engine 单测覆盖。
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { browserProfileRoot, chromiumLaunchOptions } from './browser-launch.mjs';
import { mkdirSync } from 'node:fs';
process.env.TMPDIR = process.env.TMP = process.env.TEMP = browserProfileRoot();
mkdirSync('../.cache/screenshots', { recursive: true });

const FULL_CODE = `#include <bits/stdc++.h>
using namespace std;
int main(){ // judge-full
  int n,k; cin>>n>>k;
  vector<long long> a(n); for(auto&x:a) cin>>x;
  long long ans=0,sum=0; unordered_map<int,long long> cnt; cnt[0]=1;
  for(long long x:a){ sum=(sum+x)%k; ans+=cnt[sum]; cnt[sum]++; }
  cout<<ans<<"\\n"; return 0;
}`;
const PARTIAL_CODE = `#include <bits/stdc++.h>
using namespace std;
int main(){ // judge-partial
  int n,k; cin>>n>>k;
  long long s=0; for(int i=0;i<n;i++){ long long x; cin>>x; s+=x; }
  cout<<s<<"\\n"; return 0;
}`;
const CE_CODE = `int main(){ // judge-ce
  judge_ce_not_declared();
  return 0;
}`;

// 1882 四个用例的期望输出（与 problems/lanqiao/data/judge/1882.js 一致）。
function expectedFor(stdin) {
  const s = String(stdin || '');
  if (s.includes('5 2')) return '6';
  if (s.includes('1 1')) return '1';
  if (s.includes('3 2')) return '6';
  if (s.includes('4 3')) return '4';
  return '0';
}
// 部分分：仅公开样例(20) + 边界(30) 通过，后两个自造点 WA → 50/100。
function partialFor(stdin) {
  const s = String(stdin || '');
  if (s.includes('5 2') || s.includes('1 1')) return expectedFor(s);
  return '0';
}

const browser = await chromium.launch({
  ...chromiumLaunchOptions,
  headless: true,
  executablePath: process.env.BROWSER_PATH || undefined,
});
try {
  const p = await browser.newPage({
    baseURL: process.env.PREVIEW_URL || 'http://127.0.0.1:4423',
    viewport: { width: 1366, height: 820 },
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(20000);

  await p.route('https://wandbox.org/api/list.json', (route) =>
    route.fulfill({
      json: [
        { name: 'gcc-13.2.0', version: '13.2.0', language: 'C++' },
        { name: 'gcc-13.2.0-c', version: '13.2.0', language: 'C' },
        { name: 'openjdk-jdk-22+36', version: 'jdk-22+36', language: 'Java' },
      ],
    }),
  );
  await p.route('https://wandbox.org/api/compile.json', async (route) => {
    const body = route.request().postDataJSON() || {};
    const code = String(body.code || '');
    const stdin = String(body.stdin || '');
    if (code.includes('// judge-ce')) {
      return route.fulfill({
        json: {
          status: '1',
          compiler_error: "prog.cpp:1:1: error: 'judge_ce_not_declared' was not declared in this scope",
          compiler_output: '',
          program_output: '',
          program_error: '',
        },
      });
    }
    const out = code.includes('// judge-partial') ? partialFor(stdin) : expectedFor(stdin);
    return route.fulfill({
      json: { status: '0', compiler_error: '', compiler_output: '', program_output: out + '\n', program_error: '' },
    });
  });

  const path = '/problems/lanqiao/problem.html?id=1882';
  const ed = p.locator('.cm-content');
  await p.goto(path);
  await ed.waitFor();

  // 语言下拉始终全部显示（含 C#）；1882 赛道为 C/C++ + Java，默认预选 C++。
  await p.waitForFunction(
    () => document.querySelectorAll('select[aria-label="编写语言"] option').length >= 5,
    null,
    { timeout: 10000 },
  );
  const langSelect = p.locator('select[aria-label="编写语言"]');
  const langValues = await langSelect.locator('option').evaluateAll((os) => os.map((o) => o.value));
  assert.deepEqual([...langValues].sort(), ['cpp', 'c', 'java', 'python', 'csharp'].sort());
  assert.equal(await langSelect.inputValue(), 'cpp');

  const run = async () => {
    await p.getByRole('button', { name: '运行', exact: true }).click();
  };
  const jpNum = () => p.locator('.jp-num').first();

  // 1) 全 AC：4 点全过，总分 100。
  await ed.fill(FULL_CODE);
  await run();
  await jpNum().getByText('100', { exact: true }).waitFor();
  assert.equal(await p.locator('.jp-table tbody tr').count(), 4);
  assert.deepEqual(
    await p.locator('.jp-score-cell').evaluateAll((tds) => tds.map((t) => t.textContent.trim())),
    ['20', '30', '30', '20'],
  );
  assert.equal(await p.locator('.jp-badge.ok').first().textContent(), '通过');
  await p.screenshot({ path: '../.cache/screenshots/judge-full.png' });

  // 2) 部分分：仅前两点通过，50/100，2 个 AC 行。
  await ed.fill(PARTIAL_CODE);
  await run();
  await jpNum().getByText('50', { exact: true }).waitFor();
  assert.equal(await p.locator('.jp-table tbody tr.ok').count(), 2);
  assert.equal(await p.locator('.jp-table tbody tr.bad').count(), 2);
  // 部分分（未满分）也应写入错题本 mistakes.review.v1。
  const entriesAfterPartial = await p.evaluate(async () => await window.StudyRecords.snapshot());
  const mistakesAfterPartial = JSON.parse(entriesAfterPartial['mistakes.review.v1'] || '{}');
  assert.ok(mistakesAfterPartial['lq::1882'], '部分分应写入错题本');
  assert.equal(mistakesAfterPartial['lq::1882'].mastered, false);
  await p.screenshot({ path: '../.cache/screenshots/judge-partial.png' });

  // 3) 做题记录：最新部分分记录可展开逐点回放。
  await p.getByRole('button', { name: '做题记录', exact: true }).click();
  const scoreBadge = p.locator('.pd-history-score').filter({ hasText: '50/100' }).first();
  await scoreBadge.waitFor();
  const version = p.locator('.pd-version').filter({ has: scoreBadge }).first();
  await version.locator('summary').click();
  await version.locator('.pd-history-cases table tbody tr').first().waitFor();
  assert.equal(await version.locator('.pd-history-cases table tbody tr').count(), 4);
  await p.screenshot({ path: '../.cache/screenshots/judge-history.png' });

  // 4) 刷新后历史仍在（localStorage 持久化 + StudyRecords 恢复）。
  await p.reload();
  await ed.waitFor();
  await p.getByRole('button', { name: '做题记录', exact: true }).click();
  await p.locator('.pd-history-score').filter({ hasText: '50/100' }).first().waitFor({ timeout: 10000 });

  // 5) CE：编译错误块原样展示，0 分，后续点补 CE。
  await p.getByRole('button', { name: '运行结果', exact: true }).click();
  await ed.fill(CE_CODE);
  await run();
  await p.locator('.jp-ce').waitFor();
  assert.match(await p.locator('.jp-ce pre').textContent(), /error:/);
  await jpNum().getByText('0', { exact: true }).waitFor();
  await p.screenshot({ path: '../.cache/screenshots/judge-ce.png' });

  // 6) 旧版草稿兼容：历史裸键 lq.code.<id>.java 在切到 Java 时由 readDraft() 恢复到编辑器。
  const legacyDraft = '// legacy-java-draft-1882\nclass Main { public static void main(String[] a){} }';
  await p.evaluate((draft) => localStorage.setItem('lq.code.1882.java', draft), legacyDraft);
  await langSelect.selectOption('java');
  await p.waitForFunction(
    (marker) => document.querySelector('.cm-content')?.textContent?.includes(marker),
    'legacy-java-draft-1882',
    { timeout: 10000 },
  );
  assert.ok((await p.locator('.cm-content').innerText()).includes('legacy-java-draft-1882'));
  await p.screenshot({ path: '../.cache/screenshots/judge-draft-compat.png' });

  assert.deepEqual(errors, []);
  console.log('Passed: 1882 judge config load, language filter, full AC 100, partial 50, history replay, reload persistence, CE block, legacy draft restore.');
} finally {
  await browser.close();
}
