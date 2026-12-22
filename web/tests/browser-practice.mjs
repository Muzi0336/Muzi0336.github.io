import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { browserProfileRoot, chromiumLaunchOptions } from './browser-launch.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
process.env.TMPDIR = process.env.TMP = process.env.TEMP = browserProfileRoot();
mkdirSync('../.cache/screenshots', { recursive: true });
const browser = await chromium.launch({ ...chromiumLaunchOptions, executablePath: process.env.BROWSER_PATH });
try {
  const p = await browser.newPage({
    baseURL: process.env.PREVIEW_URL || 'http://127.0.0.1:4423',
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(15000);
  // 本脚本覆盖旧单样例运行链路与练习台通用交互（主题/记录/筛选/AI/移动端/导入导出/题解）；
  // 逐测试点分点评测由 browser-judge.mjs 独立覆盖。拦截蓝桥 judge 分片（返回空脚本），强制
  // verify() 回退到旧单运行路径，避免 3351 等已接入分点的题被 JudgePanel 接管而找不到旧结果文案。
  await p.route('**/problems/lanqiao/data/judge/*.js', (route) =>
    route.fulfill({ status: 204, contentType: 'text/javascript', body: '' }),
  );
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const shot = (name) => p.screenshot({ path: `../.cache/screenshots/practice-${name}.png` });
  const path = '/problems/lanqiao/problem.html?id=3351';
  const ed = p.locator('.cm-content');
  const run = async (text, result) => {
    await ed.fill(text);
    await btn('运行').click();
    await p.locator('.pd-result').getByText(result, { exact: true }).first().waitFor();
  };
  await p.goto(path);
  await ed.waitFor();
  assert.deepEqual(
    await p.evaluate(() => ({
      legacyWrap: !!document.querySelector('.problem-wrap'),
      legacyEditor: !!document.querySelector('#editorMount'),
      legacyGlobal: typeof window.LQ,
      handedOver: typeof window.practiceQuestion,
      host: !!document.querySelector('#practice-host .pd'),
    })),
    { legacyWrap: false, legacyEditor: false, legacyGlobal: 'undefined', handedOver: 'undefined', host: true },
  );
  await btn('阅读').click();
  assert.equal(await ed.isVisible(), false);
  await btn('编辑').click();
  assert.equal(await p.locator('.pd-left').isVisible(), false);
  await btn('分屏').click();
  await p.getByRole('button', { name: '切换到暗色模式' }).click();
  assert.equal(await ed.evaluate(el => getComputedStyle(el).colorScheme), 'dark');
  await ed.fill('print(42)');
  const code = await ed.innerText();
  await p.getByRole('button', { name: '切换到浅色模式' }).click();
  assert.equal(await ed.innerText(), code);
  await ed.fill('');
  assert.equal(await p.locator('.pd-paper sub').getByText('k−1', { exact: true }).count(), 1);
  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(300);
    for (const selector of ['.pd-paper .qtitle', '.cm-editor', '.pd-actions']) {
      const box = await p.locator(selector).first().boundingBox();
      assert.ok(
        box && box.y >= 0 && box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width,
      );
    }
    if (width === 1440) await shot('1440');
  }
  await btn('帮我理解题意').click();
  await p
    .locator('.pd-diagnose')
    .getByText(/请先在设置中配置/)
    .waitFor();
  await btn('测试用例').click();
  await p.getByLabel('编写语言').selectOption('python');
  await run('print(2,1,0,sep="\\n")', '样例通过');
  await run('print(', '运行错误');
  await p.locator('.cm-lintRange-error').first().waitFor();
  await run('print(0)', '输出不一致');
  const record = async (name) => {
    await p.locator('.pd-record summary').click();
    await btn(name).click();
  };
  await record('未解决');
  await p.getByLabel('边界条件').check();
  await p.getByLabel('复盘笔记').fill('漏了空区间');
  await btn('保存复盘').click();
  const source = 'for _ in range(int(input())):\n    n,x,y=map(int,input().split())\n    print(max(0,y-x+1))';
  await run(source, '样例通过');
  await record('自主确认已解决');
  await p.getByText(/上次卡在.*空区间/).waitFor();
  await btn('对比代码 →').click();
  await p.locator('.pd-diff').waitFor();
  await shot('history');
  await p.goto('/tools/mistakes/index.html');
  await btn('已攻克').click();
  await p.locator('[data-review-key="lq::3351"]').waitFor();
  await p.getByText('重新挑战', { exact: true }).click();
  await ed.waitFor();
  await ed.locator('.cm-placeholder').waitFor();
  await p.goto(path);
  await ed.waitFor();
  await p.locator('.cm-content').getByText(/max/).first().waitFor();
  await shot('desktop');
  // 重载后语言按赛道默认预选（3351 默认 C++），本段 Python 停止/超时/截断用例需显式切到 Python。
  await p.getByLabel('编写语言').selectOption('python');
  await ed.fill('while True: pass');
  await btn('运行').click();
  await btn('停止').click();
  await p.getByText('已中止', { exact: true }).waitFor();
  await run('while True: pass', '运行错误');
  await p
    .locator('.pd-result')
    .getByText(/超过 5 秒/)
    .waitFor();
  await run('print("a"*70000)', '运行错误');
  await p
    .locator('.pd-result')
    .getByText(/输出超过 64 KiB/)
    .waitFor();
  await p.goto('/problems/lanqiao/problem.html?id=P9420&lang=python');
  await ed.waitFor();
  await p.locator('.pd-paper .katex').first().waitFor();
  assert.ok((await p.locator('.pd-paper .katex').count()) > 0);
  assert.equal(await p.locator('.pd-samples').count(), 0);
  await p.locator('.pd-test textarea').first().fill('42');
  await run('print(int(input())+1)', '运行完成');
  await p.locator('.pd-result pre').getByText('43', { exact: true }).waitFor();
  await btn('测试用例').click();
  await p.locator('.pd-test textarea').nth(1).fill('43');
  await run('print(int(input())+1)', '自定义输出一致');
  await p.goto('/problems/lanqiao/problem.html?id=lq1630');
  await p.locator('.pd-meta').waitFor();
  assert.match(await p.locator('.pd-meta').innerText(), /代码补全填空/);
  await p.locator('.cm-content').getByText(/int f\(const char\* s1/).waitFor();
  assert.equal(await p.locator('.pd-samples').count(), 0);
  assert.equal(await p.getByLabel('无输入直接运行').isChecked(), true);
  await p.goto('/problems/lanqiao/problem.html?id=lq1018');
  await p.locator('.pd-meta').waitFor();
  assert.match(await p.locator('.pd-meta').innerText(), /结果填空/);
  assert.equal(await p.locator('.pd-test textarea').count(), 0);
  await p.getByLabel('我的答案').fill('624');
  await p.goto('/problems/lanqiao/problem.html?id=lq1018');
  await p.getByLabel('我的答案').waitFor();
  assert.equal(await p.getByLabel('我的答案').inputValue(), '624');
  await p.goto('/problems/lanqiao/bank.html?track=Java');
  await p.locator('.bank-row').first().waitFor();
  await p.getByLabel('组别', { exact: true }).selectOption('大学B组');
  const rows = p.locator('.bank-row');
  const second = await rows.nth(1).getAttribute('href');
  await rows.first().click();
  await ed.waitFor();
  assert.equal(await p.getByLabel('编写语言').inputValue(), 'java');
  assert.match(await p.locator('.pd-meta').innerText(), /Java 大学B组/);
  assert.equal(await p.locator('.pd-nav a').last().getAttribute('href'), second);
  await p.locator('.pd-nav a').first().click();
  await rows.first().waitFor();
  assert.equal(new URL(p.url()).searchParams.get('group'), '大学B组');
  await p.goto('/problems/contest/q.html?id=2025-1');
  await p.locator('.pd-choice').waitFor();
  assert.deepEqual(
    await p.evaluate(() => ({
      legacy: !!document.querySelector('.qwrap, #stem, .qnav, #editorMount'),
      handedOver: typeof window.practiceQuestion,
      ladder: typeof window.__contestLadder,
    })),
    { legacy: false, handedOver: 'undefined', ladder: 'object' },
  );
  await p.locator('.pd-choice button').first().click();
  await btn('提交答案').click();
  await p.getByText(/正确答案 C/).waitFor();
  await btn('题解').click();
  await p.locator('#hintLadder .hl-step').first().waitFor();
  assert.ok(await p.locator('#hintLadder.is-unlocked').count());
  await p.goto('/problems/algorithm/q.html?id=275');
  await ed.waitFor();
  assert.deepEqual(
    await p.evaluate(() => ({
      legacy: !!document.querySelector('.qwrap, #editorSec, #edText, aside.qside'),
      handedOver: typeof window.practiceQuestion,
    })),
    { legacy: false, handedOver: 'undefined' },
  );
  await btn('自测与演示').click();
  await p.locator('.pd #quiz').waitFor();
  await btn('题解').click();
  await p.locator('.pd #codeCard').waitFor();
  await p.goto(path);
  await ed.waitFor();
  const sent = [];
  await p.route('https://wandbox.org/api/list.json', (route) =>
    route.fulfill({
      json: [
        { name: 'gcc-head', version: '17.0.0 (experimental)', language: 'C++' },
        { name: 'gcc-13.2.0', version: '13.2.0', language: 'C++' },
        { name: 'gcc-13.2.0-c', version: '13.2.0', language: 'C' },
        { name: 'openjdk-jdk-22+36', version: 'jdk-22+36', language: 'Java' },
        { name: 'mono-6.12.0.199', version: '6.12.0.199', language: 'C#' },
        { name: 'dotnetcore-8.0.402', version: '8.0.402', language: 'C#' },
      ],
    }),
  );
  await p.route('https://wandbox.org/api/compile.json', (route) => {
    const body = route.request().postDataJSON();
    sent.push(body);
    if (body.code.includes('compile-failure'))
      return route.fulfill({
        json: {
          status: '1',
          compiler_error: "prog.cc:1:1: error: 'compile-failure' was not declared in this scope",
          compiler_output: '',
          program_output: '',
          program_error: '',
        },
      });
    if (body.code.includes('runtime-failure'))
      return route.fulfill({
        json: { status: '139', compiler_error: '', compiler_output: '', program_output: '', program_error: '' },
      });
    if (body.code.includes('wrong-output'))
      return route.fulfill({
        json: { status: '0', compiler_error: '', compiler_output: '', program_output: '0\n', program_error: '' },
      });
    return route.fulfill({
      json: {
        status: '0',
        compiler_error: '',
        compiler_output: '',
        program_output: '2\n1\n0\n',
        program_error: '',
      },
    });
  });
  await p.getByLabel('编写语言').selectOption('cpp');
  await ed.fill('#include <iostream>\nint main(){ std::cout << 3; }');
  await btn('运行').click();
  await p.locator('.pd-result').getByText('样例通过', { exact: true }).waitFor();
  assert.equal(sent.at(-1).compiler, 'gcc-13.2.0');
  assert.equal(sent.at(-1).code, '#include <iostream>\nint main(){ std::cout << 3; }');
  await ed.fill('#include <iostream>\nint main(){ /* wrong-output */ }');
  await btn('运行').click();
  await p.locator('.pd-result').getByText('输出不一致', { exact: true }).waitFor();
  await btn('测试用例').click();
  await ed.fill('compile-failure');
  await btn('运行').click();
  await p.locator('.pd-result').getByText('运行错误', { exact: true }).waitFor();
  await p.locator('.pd-result').getByText(/compile-failure.*not declared/).waitFor();
  await btn('测试用例').click();
  await ed.fill('runtime-failure');
  await btn('运行').click();
  await p.locator('.pd-result').getByText('运行错误', { exact: true }).waitFor();
  await p.locator('.pd-result').getByText(/状态码 139/).waitFor();
  await btn('测试用例').click();
  await p.getByLabel('编写语言').selectOption('java');
  await ed.fill('public class Main { public static void main(String[] args) {} }');
  await btn('运行').click();
  await p.locator('.pd-result').getByText('样例通过', { exact: true }).waitFor();
  assert.equal(sent.at(-1).compiler, 'openjdk-jdk-22+36');
  assert.doesNotMatch(sent.at(-1).code, /public\s+class\s+Main/);
  await btn('测试用例').click();
  await p.getByLabel('编写语言').selectOption('csharp');
  await ed.fill('using System; class P { static void Main(){ Console.WriteLine(3); } }');
  await btn('运行').click();
  await p.locator('.pd-result').getByText('样例通过', { exact: true }).waitFor();
  assert.equal(sent.at(-1).compiler, 'mono-6.12.0.199');
  await btn('测试用例').click();
  await p.getByLabel('编写语言').selectOption('cpp');
  await ed.fill('int n;');
  let calls = 0;
  const question = '我啥也不会，按照步骤一步一步讲解';
  const explanation = `## 先看相邻元素

取长度为 2 的连续子数组，循环右移后不变，所以相邻元素必须相等。

1. 相邻两数相等，整个数组只能是同一个数。
2. 可选整数数量是 \`Y - X + 1\`。
3. 当 \`X > Y\` 时答案为 0。

\`\`\`python
print(max(0, y - x + 1))
\`\`\`

<img src=x onerror="window.__aiInjected = 1"><script>window.__aiInjected = 2</script>`;
  await p.route('https://ai.invalid/**', async (route) => {
    calls++;
    const { messages, max_tokens } = route.request().postDataJSON();
    if (calls === 4 || calls === 5) {
      assert.equal(messages.at(-1).content, question);
      assert.match(JSON.parse(messages[1].content).statement, /循环右移/);
      assert.match(messages[0].content, /逐步讲解时.*逐个推导/);
      assert.match(messages[0].content, /600 个汉字以内/);
      assert.ok(max_tokens >= 2000 && max_tokens < 3000);
      return route.fulfill({ json: { choices: [{ message: { content: explanation } }] } });
    }
    if (calls === 6) {
      assert.match(messages[0].content, /一个能动手验证的下一步提示/);
      return route.fulfill({ json: { choices: [{ message: { content: '先举一个长度为 2 的例子。' } }] } });
    }
    assert.match(messages[0].content, /只返回 JSON/);
    if (calls === 2) return route.fulfill({ json: { choices: [] } });
    if (calls === 3) return route.abort();
    await route.fulfill({
      json: {
        choices: [
          {
            message: {
              content: JSON.stringify({
                summary: '**范围可疑**，先检查整数类型。',
                issues: [
                  {
                    line: 1,
                    snippet: 'int n;',
                    reason: '**范围不足**，`int` 可能溢出。',
                    test: '输入 `2147483648`。',
                    hint: '改用 `long long`。',
                    fix: '```cpp\nlong long n;\n```',
                  },
                ],
              }),
            },
          },
        ],
      },
    });
  });
  await p.evaluate(() =>
    localStorage.setItem(
      'contest.ai.config.v1',
      JSON.stringify({ apiKey: 'mock', baseUrl: 'https://ai.invalid/v1', model: 'mock' }),
    ),
  );
  await record('未解决');
  assert.equal(calls, 0);
  await btn('AI 诊断').click();
  p.once('dialog', (d) => d.accept());
  await p.getByLabel('AI 自动诊断').check();
  await record('未解决');
  await p.locator('.cm-lintRange-warning').first().waitFor();
  assert.equal(calls, 1);
  await p.locator('.pd-tabs button').filter({ hasText: 'AI 诊断' }).click();
  const finding = p.locator('.pd-diagnose article').first();
  await finding.locator('strong').getByText('范围不足', { exact: true }).waitFor();
  assert.equal(await finding.locator('code').count(), 3);
  assert.doesNotMatch(await finding.innerText(), /\*\*|`/);
  assert.equal(await finding.locator('details pre').textContent(), 'long long n;');
  await shot('diagnosis-markdown');
  await btn('做题记录').click();
  const latest = p.locator('.pd-version').first();
  await latest.locator('summary').click();
  await latest.locator('.pd-history-ai strong').getByText('范围可疑', { exact: true }).waitFor();
  await shot('history-markdown');
  await btn('测试用例').click();
  await record('未解决');
  await p.waitForTimeout(200);
  assert.equal(calls, 1);
  await ed.fill('long long n;');
  await p.locator('.cm-lintRange-warning').first().waitFor({ state: 'detached' });
  await btn('检查代码').click();
  await p
    .locator('.pd-diagnose')
    .getByText(/服务未返回有效内容/)
    .waitFor();
  await btn('检查代码').click();
  await p
    .locator('.pd-diagnose')
    .getByText(/无法连接 AI 服务/)
    .waitFor();
  assert.equal(await p.locator('.cm-lintRange-warning').count(), 0);
  const input = p.getByLabel('向 AI 提问');
  const advice = p.locator('.pd-advice');
  await input.fill(question);
  await btn('发送').click();
  await advice.getByRole('heading', { name: '先看相邻元素', exact: true }).waitFor();
  assert.equal(await advice.locator('ol > li').count(), 3);
  assert.equal((await advice.locator('pre code').innerText()).trim(), 'print(max(0, y - x + 1))');
  assert.equal(await advice.locator('img, script').count(), 0);
  assert.equal(await p.evaluate(() => window.__aiInjected), undefined);
  await shot('markdown-light');
  await p.getByRole('button', { name: '切换到暗色模式' }).click();
  assert.equal(await advice.evaluate((el) => getComputedStyle(el).colorScheme), 'dark');
  await shot('markdown-dark');
  await input.press('Enter');
  await advice.getByRole('heading', { name: '先看相邻元素', exact: true }).waitFor();
  await btn('一点思路').click();
  await advice.getByText('先举一个长度为 2 的例子。', { exact: true }).waitFor();
  assert.equal(calls, 6);
  const mobile = await browser.newPage({
    baseURL: new URL(p.url()).origin,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  mobile.on('pageerror', (e) => errors.push(e.message));
  await mobile.route('**/problems/lanqiao/data/judge/*.js', (route) =>
    route.fulfill({ status: 204, contentType: 'text/javascript', body: '' }),
  );
  await mobile.route('https://wandbox.org/api/list.json', (route) =>
    route.fulfill({ json: [{ name: 'gcc-13.2.0', version: '13.2.0', language: 'C++' }] }),
  );
  await mobile.route('https://wandbox.org/api/compile.json', (route) =>
    route.fulfill({
      json: {
        status: '0',
        compiler_error: '',
        compiler_output: '',
        program_output: '2\n1\n0\n',
        program_error: '',
      },
    }),
  );
  mobile.setDefaultTimeout(15000);
  const shortcuts = mobile.getByRole('navigation', { name: '本题快捷操作' });
  const tap = (name) => shortcuts.getByRole('button', { name, exact: true }).tap();
  const section = (name) => mobile.locator(name);
  const above = async (upper, lower) => {
    const first = await section(upper).boundingBox();
    const second = await section(lower).boundingBox();
    assert.ok(first && second && first.y + first.height <= second.y + 1, `${upper} should end before ${lower}`);
  };
  for (const width of [320, 390]) {
    await mobile.setViewportSize({ width, height: 800 });
    await mobile.goto(path + '&lang=cpp');
    await shortcuts.waitFor();
    await above('.pd-left', '.pd-answer-head');
    await above('.pd-code', '.pd-console');
    await above('.pd-nav', '.pd-mobile');
    assert.ok(await shortcuts.getByRole('button').evaluateAll((buttons) =>
      buttons.every((button) => button.clientWidth >= 44 && button.clientHeight >= 44),
    ));
    await tap('写代码');
    await section('.pd-toolbar').getByText('复制', { exact: true }).waitFor();
    await section('.cm-content').fill('int n;');
    await tap('回题目');
    assert.equal(await section('.pd-grid').evaluate((el) => el.scrollTop), 0);
    await tap('写代码');
    assert.equal(await section('.cm-content').innerText(), 'int n;');
    await mobile.screenshot({ path: `../.cache/screenshots/practice-${width}-mobile-editor.png` });
    await tap('看结果');
    await section('.pd-result').getByText(/还没有本次结果/).waitFor();
    const grid = await section('.pd-grid').boundingBox();
    const consoleBox = await section('.pd-console').boundingBox();
    assert.ok(grid && consoleBox && Math.abs(consoleBox.y - grid.y) <= 2);
    assert.ok(await section('.pd-grid').evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
  await section('.pd-console').getByRole('button', { name: '测试用例', exact: true }).tap();
  await section('.pd-test').getByRole('button', { name: '运行', exact: true }).tap();
  await section('.pd-result').getByText('样例通过', { exact: true }).waitFor();
  await mobile.screenshot({ path: '../.cache/screenshots/practice-mobile-run-result.png' });
  await mobile.setViewportSize({ width: 915, height: 412 });
  await mobile.goto(path + '&lang=python#sec-write');
  await shortcuts.waitFor();
  await section('.pd-actions').getByRole('button', { name: '运行', exact: true }).tap();
  await section('#pd-mobile-status').getByText('请先输入 Python 代码').waitFor();
  await above('.pd-grid', '#pd-mobile-status');
  await above('#pd-mobile-status', '.pd-mobile');

  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto('/problems/contest/q.html?id=2025-1');
  await shortcuts.waitFor();
  await above('.pd-left', '.pd-answer-head');
  await mobile.screenshot({ path: '../.cache/screenshots/practice-mobile-quiz.png' });
  await tap('去作答');
  const pick = section('.pd-choice').getByRole('button', { name: 'C _int' });
  await pick.tap();
  let mobileAiCalls = 0;
  await mobile.route('https://mobile-ai.invalid/v1/chat/completions', async (route) => {
    mobileAiCalls++;
    const { messages } = route.request().postDataJSON();
    assert.deepEqual(JSON.parse(messages[1].content).code, [[1, 'C']]);
    await route.fulfill({ json: { choices: [{ message: { content: '先检查标识符的开头。' } }] } });
  });
  await mobile.evaluate(() => localStorage.setItem(
    'contest.ai.config.v1',
    JSON.stringify({ apiKey: 'mock', baseUrl: 'https://mobile-ai.invalid/v1', model: 'mock' }),
  ));
  await tap('问 AI');
  await mobile.getByRole('textbox', { name: '向 AI 提问' }).waitFor();
  assert.equal(mobileAiCalls, 0);
  await tap('去作答');
  assert.equal(await pick.getAttribute('aria-pressed'), 'true');
  await section('.pd-answer-head').getByRole('button', { name: 'AI 帮我理解题意' }).tap();
  await section('.pd-advice').getByText('先检查标识符的开头。').waitFor();
  assert.equal(mobileAiCalls, 1);
  await tap('去作答');
  await mobile.getByRole('button', { name: '提交答案' }).tap();
  await section('.pd-result').getByText(/正确答案 C/).waitFor();
  await mobile.screenshot({ path: '../.cache/screenshots/practice-mobile-quiz-result.png' });
  await mobile.close();
  await p.goto('/tools/settings/index.html');
  const download = p.waitForEvent('download');
  await btn('导出学习记录').click();
  const file = readFileSync(await (await download).path());
  assert.equal(JSON.parse(file).version, 3);
  assert.ok(!file.toString().includes('ai.invalid'));
  const fresh = await browser.newPage({ baseURL: new URL(p.url()).origin });
  await fresh.goto('/tools/settings/index.html');
  await fresh
    .locator('input[type=file]')
    .setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: file });
  await fresh.getByRole('button', { name: '确认合并' }).click();
  await fresh.getByText(/导入完成：/).waitFor();
  await fresh.goto(path + '&lang=python#history');
  await fresh
    .locator('.pd-history')
    .getByText(/漏了空区间/)
    .first()
    .waitFor();
  await fresh
    .locator('.cm-content')
    .getByText(/70000/)
    .first()
    .waitFor();
  await fresh.close();
  // Native solution pane: lazy-load the year's cached solutions, expand one, and re-collapse it.
  const solutions = await browser.newPage({ baseURL: new URL(p.url()).origin });
  solutions.on('pageerror', (e) => errors.push(e.message));
  await solutions.goto('/problems/lanqiao/problem.html?id=3380');
  await solutions.locator('.pd-paper').first().waitFor();
  await solutions.locator('.pd-left .pd-tabs button').filter({ hasText: '题解' }).click();
  const solutionRoot = solutions.locator('.pd-solution');
  assert.equal(await solutionRoot.locator('.sec-title em').innerText(), '按需加载');
  await solutionRoot.locator('[data-load-sol]').click();
  await solutionRoot.locator('.sol-item').first().waitFor();
  assert.equal(await solutionRoot.locator('.sec-title em').innerText(), '2 篇 · 来自Dotcpp 博客');
  assert.equal(await solutionRoot.locator('.sol-body').first().evaluate((el) => el.hidden), true);
  await solutionRoot.locator('.sol-head').first().click();
  await solutions.waitForFunction(() => !document.querySelector('.pd-solution .sol-body')?.hidden);
  assert.equal(await solutionRoot.locator('.sol-arrow').first().innerText(), '收起 ↑');
  await solutionRoot.locator('.sol-head').first().click();
  await solutions.waitForFunction(() => document.querySelector('.pd-solution .sol-body')?.hidden);
  await solutions.close();
  // Native contest/algorithm pages: no legacy HTML/scripts, hint ladders, reference code, quiz and demo.
  const native = await browser.newPage({ baseURL: new URL(p.url()).origin });
  native.on('pageerror', (e) => errors.push(e.message));
  native.setDefaultTimeout(15000);
  await native.goto('/problems/contest/q.html?id=2025-P1');
  await native.locator('.pd-code').waitFor();
  assert.ok((await native.locator('[data-slot="io"] .subblock').count()) > 0);
  assert.ok((await native.locator('.pd-samples').count()) > 0);
  await native.locator('.pd-left .pd-tabs button').filter({ hasText: '题解' }).click();
  await native.locator('#hintLadder .hl-step').first().waitFor();
  assert.ok((await native.locator('#hintLadder .hl-step').count()) >= 2);
  await native.locator('.refbar').click();
  await native.waitForFunction(() => !document.querySelector('#codeview')?.hidden);
  assert.ok((await native.locator('#codeview .cv-line').count()) > 0);
  for (const [entry, label] of [
    ['cpp', 'C++17'],
    ['java', 'Java'],
    ['python', 'Python 3'],
  ]) {
    await native.goto(`/problems/contest/${entry}/q.html?id=2025-1`);
    await native.locator('.pd-choice').waitFor();
    assert.ok((await native.locator('.pd-nav').innerText()).includes(label), entry + ' language label');
    assert.equal((await native.locator('.pd-paper .qtitle').innerText()).trim(), '单选题 1', entry + ' h1');
    assert.ok((await native.locator('[data-slot="stem"]').innerText()).length > 0);
    assert.equal(await native.evaluate(() => typeof window.practiceQuestion), 'undefined');
  }
  await native.goto('/problems/algorithm/q.html?id=275');
  await native.locator('.pd-code').waitFor();
  await native.locator('.pd-left .pd-tabs button').filter({ hasText: '自测与演示' }).click();
  await native.locator('#quiz .qopt').first().waitFor();
  assert.ok((await native.locator('#quiz .quiz-item').count()) > 0);
  await native.locator('#quiz .qopt').first().click();
  assert.equal(await native.locator('#quiz .qopt.picked').count(), 1);
  await native.locator('.pd-left .pd-tabs button').filter({ hasText: '题解' }).click();
  await native.locator('#deriveLadder .hl-step').first().waitFor();
  assert.ok(await native.locator('#deriveLadder.is-unlocked').count());
  await native.locator('#foldBtn').click();
  await native.locator('#codeCard .code-tabs button[data-lang="python"]').click();
  assert.ok(await native.locator('#codeCard.open .code-view.on[data-lang="python"]').count());
  assert.ok((await native.locator('#codeCard .code-view.on .tok-k').count()) > 0);
  await native.reload();
  await native.locator('.pd-code').waitFor();
  await native.locator('.pd-left .pd-tabs button').filter({ hasText: '自测与演示' }).click();
  await native.locator('#quiz .qopt.picked').first().waitFor();
  assert.equal(await native.locator('#quiz .qopt.picked').count(), 1);
  await native.goto('/problems/algorithm/q.html?id=269');
  await native.locator('.pd-code').waitFor();
  await native.locator('.pd-left .pd-tabs button').filter({ hasText: '自测与演示' }).click();
  await native.locator('#demo .player-head').waitFor();
  assert.ok(await native.locator('#demo .player-head').isVisible());
  await native.close();
  assert.deepEqual(errors, []);
  console.log(
    'Passed: Python run, syntax, mismatch, cancellation, timeout; reflection, solved, retry, filter navigation, quiz, lessons, AI consent and mobile.',
  );
} finally {
  await browser.close();
}
