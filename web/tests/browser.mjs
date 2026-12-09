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
  await page.goto("/contests.html");
  const deadlineFilter = page.getByRole("button", { name: /报名截止/ });
  await deadlineFilter.click();
  assert.equal(await deadlineFilter.getAttribute("aria-pressed"), "true");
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
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    "/",
    "/contests.html",
    "/knowledge.html",
    "/ai.html",
    "/tools/mistakes/index.html",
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
    "Passed: timeline, search, six mobile routes, v1 import, v2 export, cache isolation, offline revisit.",
  );
} finally {
  await ctx.close();
}
