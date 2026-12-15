import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { browserProfileRoot, chromiumLaunchOptions } from './browser-launch.mjs';

const profiles = browserProfileRoot();
process.env.TMPDIR = process.env.TMP = process.env.TEMP = profiles;
const context = await chromium.launchPersistentContext(mkdtempSync(join(profiles, 'learning-ai-')), {
  executablePath: process.env.BROWSER_PATH,
  baseURL: process.env.PREVIEW_URL ?? 'http://127.0.0.1:4423',
  headless: true,
  serviceWorkers: 'block',
  reducedMotion: 'reduce',
  viewport: { width: 1440, height: 900 },
  ...chromiumLaunchOptions,
});

try {
  const page = await context.newPage();
  const completions = [];
  const syntheticAnswer = '回归验证：这是测试接口返回的回答。';
  await context.route('https://ask.test/v1/chat/completions', async (route) => {
    completions.push(route.request().postDataJSON());
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { choices: [{ message: { content: syntheticAnswer } }] },
    });
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('.atlas-cover #homeTitle').waitFor();
  await page.locator('#ai .home-ai-showcase').waitFor();
  const entry = page.locator('.cover-ask textarea');
  const dialog = page.locator('#askDesk');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const box = await entry.boundingBox();
    assert.ok(box.y + box.height < 844 && box.x >= 0 && box.x + box.width < width);
    await page.screenshot({ path: resolve('../.cache/screenshots/cover-ask-' + width + '.png') });
  }
  const draft = '为什么二分查找要更新左边界？\nleft = mid + 1';
  await entry.fill(draft);
  await entry.press('Enter');
  await dialog.waitFor({ timeout: 4000 });
  assert.equal(await dialog.locator('textarea').inputValue(), draft);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await entry.inputValue(), draft);
  await page.locator('.cover-ask button').click();
  await dialog.locator('[data-lai-setup-link]').click();
  await page.locator('astro-island:not([ssr]) #setBase').waitFor({ timeout: 5000 });
  const providerSelect = page.locator('#setProvider');
  const modelPreset = page.locator('#setModelPreset');
  const modelInput = page.locator('#setModel');
  await providerSelect.selectOption('siliconflow');
  assert.equal(await page.locator('#setBase').inputValue(), 'https://api.siliconflow.cn/v1');
  assert.equal(await modelPreset.isDisabled(), false);
  assert.equal(await modelPreset.locator('option').count(), 7);
  assert.equal(await modelInput.inputValue(), 'deepseek-ai/DeepSeek-V4.1-Flash');
  await modelPreset.selectOption('zai-org/GLM-5.3');
  assert.equal(await modelInput.inputValue(), 'zai-org/GLM-5.3');
  await providerSelect.selectOption('moonshot');
  assert.equal(await modelInput.inputValue(), 'kimi-k3.1-pro');
  assert.equal(await modelPreset.locator('option').count(), 4);
  assert.equal(await modelPreset.locator('option[value="moonshot-v1-8k"]').count(), 0);
  await providerSelect.selectOption('openrouter');
  assert.equal(await modelInput.inputValue(), 'deepseek/deepseek-v4.1-flash-1214');
  assert.equal(await modelPreset.locator('option').count(), 7);
  assert.equal(await modelInput.isEditable(), true);
  await page.locator('#setBase').fill('https://ask.test/v1');
  await modelInput.fill('test-model');
  await page.locator('#setKey').fill('test-only');
  await page.getByRole('button', { name: '保存设置' }).click();
  await page.getByText('已保存到当前浏览器。').waitFor({ timeout: 3000 });
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem('contest.ai.config.v1') || '{}')),
    { baseUrl: 'https://ask.test/v1', model: 'test-model', apiKey: 'test-only' },
  );
  await page.locator('#backLink').click();
  await entry.waitFor();
  assert.equal(await entry.inputValue(), draft);
  await page.locator('.cover-ask button').click();
  assert.equal(completions.length, 0);
  await dialog.locator('[data-lai-send]').click();
  await page.screenshot({path: resolve('../.cache/screenshots/cover-dialog.png')});
  await dialog.getByText(syntheticAnswer).waitFor({ timeout: 4000 });
  assert.ok(completions[0].messages.some(({ content }) => content.includes(draft)));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => localStorage.setItem('zyyc.theme', 'dark'));

  for (const id of ['frontend', 'fullstack']) {
    await page.goto(`/articles/${id}/index.html`);
    await page.locator('.book-link').first().click();
    const article = page.locator('[data-learning-ai="article"]');
    const selected = id === 'frontend' && await page.locator('#lessonBody p:visible').first().evaluate(p => {
      window.getSelection().selectAllChildren(p);
      return p.textContent.trim().slice(0, 10);
    });
    if (selected) await page.waitForFunction(() => document.querySelector('[data-learning-ai]').textContent.includes('已选文字'));
    await article.locator('[data-lai-open]:visible').first().click();
    const panel = page.getByRole('dialog');
    await panel.waitFor();
    await page.screenshot({ path: resolve('../.cache/screenshots/learning-ai-' + id + '.png') });
    const textarea = panel.locator('textarea');
    await textarea.fill('请概括这节课的重点。');
    const box = await panel.boundingBox();
    assert.ok(box.x >= -1 && box.x + box.width <= 391);
    await panel.locator('button[type="submit"]').click();
    await panel.getByText(syntheticAnswer).waitFor();
    const title = await page.locator('.reader-heading h1').innerText();
    assert.ok(completions.at(-1).messages.some(({ content }) => content.includes(title)));
    if (selected) {
      assert.ok(completions.at(-1).messages.some(({ content }) => content.includes('用户选中的文字】') && content.includes(selected)));
    }
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'hidden' });
  }
  assert.deepEqual(errors, []);
  console.log('Passed: competition homepage, AI demo and both mobile tutorial assistants.');
} finally {
  await context.close();
}
