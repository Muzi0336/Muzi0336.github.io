import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { load } from "cheerio";
import rules from "../../assets/notices/contest-schedule.js";
const base = resolve("../.cache/web-site");
const read = (p) => readFileSync(resolve(base, p), "utf8");
const json = (p) => JSON.parse(read(p));
test("all six public entry points use the generated layout", () => {
  for (const path of [
    "index.html",
    "contests.html",
    "knowledge.html",
    "ai.html",
    "tools/mistakes/index.html",
    "tools/settings/index.html",
  ]) {
    const $ = load(read(path));
    assert.equal($("main#main h1").length, 1, path);
    assert.equal($("header nav a").length, 6, path);
    assert.doesNotMatch(
      read(path),
      /assets\/notices\/data\.js|registry\.npmmirror\.com/,
    );
  }
});
test("HTML alone contains reminders, all directory pages and reachable course chapters", () => {
  const home = load(read("index.html"));
  const frames = json("data/timeline.json");
  assert.equal(
    home("#recent .reminder-item").length,
    Math.min(2, frames[0].items.length),
  );
  const rows = json("data/contests.json");
  const seen = [];
  for (let i = 0; i < Math.ceil(rows.length / 20); i++) {
    const $ = load(read(i ? `contests/page/${i + 1}.html` : "contests.html"));
    $("#practice [data-contest-row]").each((_, row) => {
      seen.push(`/contests/${$(row).attr("data-contest-row")}.html`);
    });
  }
  assert.deepEqual(
    seen,
    rows.map((r) => `/contests/${r.id}.html`),
  );
  for (const path of seen) assert.ok(existsSync(resolve(base, "." + path)), path);
  const $ = load(read("knowledge.html"));
  assert.ok($("[data-course] li a").length > 30);
  $("[data-course] a").each((_, e) =>
    assert.ok(
      existsSync(resolve(base, "." + decodeURIComponent($(e).attr("href")))),
    ),
  );
});
test("compiled reminders agree with the archive scheduler at transitions", () => {
  const contests = json("assets/notices/index.json").contests.map((c) =>
    json("assets/notices/" + c.path),
  );
  const frames = json("data/timeline.json");
  for (const f of frames) {
    assert.deepEqual(
      f.items.map((r) => r.title),
      rules
        .noticeReminderFeed(contests, new Date(f.from), 8)
        .all.map((r) => r.title),
    );
    assert.ok(f.items.every((r) => r.until > f.from));
  }
});
test("artifact preserves legacy content and excludes engineering files", () => {
  for (const p of [
    "404.html",
    "settings.html",
    "CNAME",
    ".nojekyll",
    "tools/mistakes/classic.html",
    "problems/algorithm/q.html",
    "assets/notices/detail.html",
  ])
    assert.ok(existsSync(resolve(base, p)), p);
  for (const p of ["web", ".github", "node_modules", "assets/notices/_build"])
    assert.ok(!existsSync(resolve(base, p)), p);
  assert.match(read("sw.js"), /zyyc-web-public/);
  assert.doesNotMatch(read("sw.js"), /addAll|skipWaiting/);
});
test("contest lead inbox exposes structured email submission fields", () => {
  const $ = load(read("contests.html"));
  const form = $("[data-contest-lead-form]");
  assert.equal(form.length, 1);
  assert.equal(form.find('input[name="url"]').attr("type"), "url");
  assert.equal(form.find("textarea[name='notes']").length, 1);
  assert.match($("#contest-lead").text(), /zyyc0336@163\.com/);
  assert.match(read("contests.html"), /mailto:zyyc0336@163\.com/);
});
test('candidate storage bootstrap runs before generated and legacy scripts', () => {
  for (const path of ['index.html', 'tools/settings/index.html', 'tools/mistakes/classic.html', 'problems/contest/q.html', 'problems/contest/java/q.html', 'problems/lanqiao/problem.html', 'problems/algorithm/q.html']) {
    const $ = load(read(path));
    assert.equal($('script').first().attr('src'), '/assets/records/study-store.js', path);
    assert.equal($('script[src="/assets/records/study-store.js"]').length, 1, path);
  }
  assert.ok(existsSync(resolve(base, 'assets/records/study-store.js')));
});
