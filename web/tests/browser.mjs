import assert from "node:assert/strict";
import { mkdirSync, readFileSync, mkdtempSync } from "node:fs";
import { resolve, join } from "node:path";
import { chromium } from "playwright-core";
import { browserProfileRoot, chromiumLaunchOptions } from "./browser-launch.mjs";
const baseURL = process.env.PREVIEW_URL ?? "http://127.0.0.1:4423";
const cache = resolve("../.cache");
const screenshot = join(cache, "screenshots");
mkdirSync(screenshot, { recursive: true });
const profiles = browserProfileRoot();
process.env.TMPDIR = process.env.TMP = process.env.TEMP = profiles;
const ctx = await chromium.launchPersistentContext(
  mkdtempSync(join(profiles, "candidate-")),
  {
    executablePath: process.env.BROWSER_PATH,
    baseURL,
    headless: true,
    viewport: { width: 1366, height: 850 },
    downloadsPath: profiles,
    ...chromiumLaunchOptions,
  },
);
try {
  const page = await ctx.newPage();
  const requests = [],
    errors = [];
  page.on("request", (r) => requests.push(r.url()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.install();
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.screenshot({
    path: join(screenshot, "candidate-home-desktop.png"),
  });
  assert.equal(
    requests.filter((u) => u.includes("/assets/notices/index")).length,
    0,
  );
  console.log("Home requests:", requests.length, "; notice manifest/shards: 0");
  const frames = JSON.parse(
    readFileSync(resolve("../.cache/web-site/data/timeline.json"), "utf8"),
  );
  if (frames[0].items.length > 2 && frames[1]) {
    await page.clock.setSystemTime(new Date(frames[1].from + 1000));
    await page.clock.runFor(2000);
    await page.waitForFunction(
      (title) =>
        document.querySelector("#recent .reminder-title")?.textContent === title,
      `${frames[1].items[0]?.name} · ${frames[1].items[0]?.title}`,
    );
    assert.deepEqual(
      await page.locator("#recent .reminder-title").allTextContents(),
      frames[1].items.slice(0, 2).map((i) => `${i.name} · ${i.title}`),
    );
  }
  const stars = page.locator('.portal-footer-stars svg');
  assert.ok((await stars.boundingBox()).width <= 18);
  const pick = page.getByRole('group', { name: '课程选读' });
  await pick.scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  const picking = pick.locator('a:not([inert])');
  await pick.getByRole('button', { name: '暂停轮换' }).waitFor();
  const original = await picking.textContent();
  await picking.hover();
  await page.clock.runFor(11000);
  assert.equal(await picking.textContent(), original);
  await page.mouse.move(2, 2);
  await page.clock.runFor(11000);
  assert.notEqual(await picking.textContent(), original);
  await pick.getByRole('button', { name: '暂停轮换' }).click();
  const paused = await picking.textContent();
  await page.clock.runFor(11000);
  assert.equal(await picking.textContent(), paused);
  await pick.getByRole('button', { name: '下一项' }).click();
  assert.notEqual(await picking.textContent(), paused);
  await pick.getByRole('button', { name: '继续轮换' }).click();
  await page.keyboard.press("Control+k");
  const finder = page.getByRole("dialog", { name: "查找网站功能" });
  const field = finder.getByRole("searchbox");
  await field.fill("蓝桥 真题");
  assert.equal(await finder.getByRole("link").count(), 1);
  await field.press("Enter");
  await page.waitForURL("**/problems/lanqiao/index.html");
  await page.goto("/contests.html");
  await page.getByRole("button", { name: "找功能" }).click();
  await field.fill("不存在的功能");
  await finder.getByText("清空搜索，查看全部功能").click();
  await field.press("Escape");
  await finder.waitFor({ state: "hidden" });
  const expand = page.locator(".reminder-controls [aria-expanded]");
  if (await expand.count()) {
    await expand.click();
    assert.ok((await page.locator(".reminder-item").count()) > 2);
    await expand.click();
    assert.equal(await page.locator(".reminder-item").count(), 2);
  }
  const directory = JSON.parse(readFileSync(resolve('../.cache/web-site/data/contests.json'), 'utf8'));
  assert.equal(await page.locator('.contest-directory-categories b').textContent(), String(directory.length));
  const deadlineFilter = page.getByRole("button", { name: /报名截止/ });
  await deadlineFilter.click();
  assert.equal(await deadlineFilter.getAttribute("aria-pressed"), "true");
  const deadlines = directory.filter((row) => Number.isFinite(row.deadlineTime));
  await page.waitForFunction((count) =>
    document.querySelectorAll('#practice [data-contest-row]').length === count &&
    !document.querySelector('.contest-directory-summary')?.textContent.includes('正在读取'), deadlines.length);
  assert.deepEqual(
    await page.locator('#practice [data-contest-row]').evaluateAll((rows) => rows.map((row) => row.dataset.contestRow)),
    deadlines.map((row) => row.id),
  );
  await page.getByRole("button", { name: "全部", exact: true }).click();
  const search = page.getByRole("searchbox");
  await search.fill("蓝桥");
  await page.waitForFunction(
    () => document.querySelectorAll("#practice [data-contest-row]").length === 1,
  );
  assert.equal(
    await page.locator("#practice [data-contest-row]").first().getAttribute("data-contest-row"),
    "lanqiao",
  );
  await search.fill("不存在的赛事");
  await page.getByText(/没有匹配的赛事/).waitFor();
  await page.getByRole("button", { name: "清空筛选" }).click();
  assert.equal(await search.inputValue(), "");
  await page.goto('/knowledge.html');
  const chapter = page.locator('#notes li a').first();
  const title = await chapter.textContent();
  await page.getByRole('searchbox', { name: '搜索教程或章节' }).fill(title);
  const match = page.locator('.chapter-matches a').first();
  await match.waitFor();
  assert.equal(await match.getAttribute('href'), await chapter.getAttribute('href'));
  await page.getByRole('link', {name:'章节索引', exact:true}).click();
  await page.locator('#notes[open]').waitFor();
  await page.goto('/contests/archive.html');
  const archiveSearch = page.getByRole('searchbox', { name: '搜索公告标题' });
  const notices = page.locator('.archive-list a:visible');
  const total = await notices.count();
  assert.ok(total > 0);
  await archiveSearch.fill('不存在的测试公告');
  assert.equal(await notices.count(), 0);
  await page.getByText(/没有匹配的公告/).waitFor();
  await archiveSearch.clear();
  assert.equal(await notices.count(), total);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: '切换到暗色模式' }).click();
  const theme = () => page.locator('html').getAttribute('data-theme');
  assert.equal(await theme(), 'dark');
  const menu = page.locator('.nav-toggle');
  const nav = page.locator('#site-primary-nav');
  await menu.click();
  await nav.waitFor();
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  assert.equal(await nav.getByRole('link').count(), 6);
  assert.ok(await nav.locator('a').evaluateAll(links => links.every(a => a.offsetHeight >= 44)));
  await page.screenshot({path: join(screenshot, 'candidate-menu-dark.png')});
  await page.mouse.click(10, 450);
  await nav.waitFor({state: 'hidden'});
  await menu.click();
  await page.keyboard.press('Escape');
  assert.ok(await menu.evaluate(button => button === document.activeElement));
  await menu.click();
  await page.setViewportSize({width: 1024, height: 768});
  await page.locator('.topbar[data-nav-open=false]').waitFor();
  await page.setViewportSize({width: 320, height: 568});
  await nav.waitFor({state: 'hidden'});
  assert.equal(await page.locator('.topbar').evaluate(el => el.scrollWidth <= el.clientWidth), true);
  await menu.click();
  await nav.getByRole('link', {name:'设置'}).click();
  await page.waitForURL('**/tools/settings/index.html');
  await page.getByRole('button', {name:'切换到浅色模式'}).waitFor();
  assert.equal(await theme(), 'dark');
  const palette = () => page.locator('html').getAttribute('data-palette');
  const options = page.getByRole('group', {name: '暗色配色'}).getByRole('radio');
  assert.equal(await palette(), 'graphite');
  assert.equal(await options.count(), 4);
  const grounds = new Set();
  for (const option of await options.all()) {
    await option.check();
    assert.equal(await palette(), await option.getAttribute('value'));
    const [ground, sample] = await option.evaluate(el => [
      getComputedStyle(document.body).backgroundColor,
      getComputedStyle(el.nextElementSibling).backgroundColor,
    ]);
    assert.equal(ground, sample);
    grounds.add(ground);
  }
  assert.equal(grounds.size, 4);
  const tone = page.getByRole('combobox', { name: '暗色文字亮度' });
  const sampleColor = () => page.locator('.preview').first().evaluate(el => getComputedStyle(el).color);
  assert.equal(await tone.inputValue(), 'soft');
  const soft = await sampleColor();
  await tone.selectOption('dim');
  assert.notEqual(await sampleColor(), soft);
  await page.reload();
  await page.getByRole('button', {name:'切换到浅色模式'}).waitFor();
  assert.equal(await palette(), 'amber');
  assert.equal(await tone.inputValue(), 'dim');
  await tone.selectOption('soft');
  assert.equal(await sampleColor(), soft);
  await page.locator('#siteTheme').selectOption('system');
  await page.locator('html[data-theme=light]').waitFor();
  await page.getByRole('radio', {name:'松林绿'}).check();
  assert.equal(await theme(), 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.locator('html[data-theme=dark]').waitFor();
  assert.equal(await palette(), 'pine');
  await page.getByRole('button', {name:'切换到浅色模式'}).click();
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/articles/algorithm-competition/index.html');
  assert.equal(await theme(), 'light');
  assert.equal(await palette(), 'pine');
  await page.locator('.book-link').first().click();
  await page.waitForURL('**/articles/algorithm-competition/ch01.html');
  await page.locator('.finder-trigger').waitFor();
  const readingFont = () => page.locator('.doc-lead, .pts li').evaluateAll(
    elements => elements.map(el => getComputedStyle(el).fontFamily),
  );
  const lightFonts = await readingFont();
  assert.ok(lightFonts.length > 0);
  await page.getByRole('button', { name: '切换到暗色模式' }).click();
  assert.deepEqual(await readingFont(), lightFonts);
  await page.getByRole('button', { name: '切换到浅色模式' }).click();
  await page.locator('.nav-toggle').click();
  await page.locator('.topbar a[aria-current="page"]').waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await field.fill('通用算法题库');
  await field.press('Enter');
  await page.waitForURL('**/problems/algorithm/index.html');
  await page.locator('.secondary-mast a[href="bank.html"]').click();
  await page.locator('#list a.arow').first().click();
  await page.locator('.qtitle').waitFor();
  await page.locator('.finder-trigger').click();
  await field.waitFor();
  await page.keyboard.press('Escape');
  for (const path of [
    "/",
    "/contests.html",
    "/knowledge.html",
    "/ai.html",
    "/tools/mistakes/index.html",
    "/articles/data-structures/ch02.html",
    "/articles/algorithm-competition/ch01.html",
    "/articles/fullstack/2-git-Git入门与协作.html",
    "/articles/fullstack/4-nextjs-18样式与资源处理.html",
    "/problems/contest/languages.html",
    "/problems/lanqiao/index.html",
    "/problems/algorithm/index.html",
    "/tutorials/c/language-array.html",
    "/tutorials/javascript/guide-introduction.html",
    "/tools/settings/index.html",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      path,
    );
    if (path === "/ai.html") {
      const demo = page.locator("#demo");
      assert.match(await demo.locator(".result").innerText(), /输出不一致/);
      await demo.getByRole("button", { name: /查看参考修改/ }).click();
      assert.match(await demo.locator(".result").innerText(), /样例通过\s*HelloWorld/);
      await demo.getByRole("tab", { name: "定位错误" }).press("Home");
      await demo.getByRole("button", { name: "再提示一步" }).click();
      await demo.locator(".demo-more-panel").waitFor();
      await demo.getByRole("tab", { name: "一点思路" }).press("End");
      await demo.getByRole("tabpanel", { name: "复盘突破" }).waitFor();
    }
    if (path === "/")
      await page.screenshot({
        path: join(screenshot, "candidate-home-mobile.png"),
      });
  }
  await page.evaluate(() => {
    localStorage.setItem(
      "contest.ai.config.v1",
      '{"apiKey":"excluded-test-key"}',
    );
  });
  const v1 = {
    format: "zyyc-local-records",
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: { "cquiz.code.demo": "draft" },
  };
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "old.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(v1)),
  });
  await page.getByRole("button", { name: "确认合并" }).waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("cquiz.code.demo")),
    null,
  );
  await page.getByRole("button", { name: "确认合并" }).click();
  await page.getByText("导入完成：", { exact: false }).waitFor();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出学习记录" }).click();
  const saved = JSON.parse(readFileSync(await (await download).path(), "utf8"));
  assert.equal(saved.groups.drafts["cquiz.code.demo"], "draft");
  assert.ok(!JSON.stringify(saved).includes("excluded-test-key"));
  await page.getByRole("button", { name: "清除网页缓存" }).click();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("cquiz.code.demo")),
    "draft",
  );
  await page.goto("/knowledge.html");
  await page.waitForLoadState("networkidle");
  await ctx.setOffline(true);
  await page.reload();
  assert.equal(await page.locator("h1").textContent(), "研习录");
  await ctx.setOffline(false);
  assert.deepEqual(errors, []);
  console.log(
    "Passed: timeline, search, mobile portal, reader and practice routes, v1 import, v2 export, cache isolation, offline revisit.",
  );
} finally {
  await ctx.close();
}
