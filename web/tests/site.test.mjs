import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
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
    assert.deepEqual($("header.topbar nav a").map((_, a) => $(a).attr("href")).get(), [
      "/", "/contests.html", "/knowledge.html", "/tools/mistakes/index.html", "/ai.html", "/tools/settings/index.html",
    ], path);
    assert.doesNotMatch(
      read(path),
      /assets\/notices\/data\.js|registry\.npmmirror\.com/,
    );
  }
});
test('standalone pages keep the shared header, footer, section and public links', () => {
  const home = load(read('index.html'));
  const routes = home('.topbar nav a').map((_, a) => home(a).attr('href')).get();
  for (const file of readdirSync(base, { recursive: true })) {
    const path = file.replaceAll('\\', '/');
    if (!path.endsWith('.html') || ['settings.html', 'tools/mistakes.html'].includes(path)) continue;
    const $ = load(read(path));
    assert.equal($('astro-island header.topbar').length, 1, path);
    assert.equal($('.topbar button.theme-toggle').length, 1, path);
    assert.match($('head script:not([src])').text(), /zyyc\.theme/, path);
    assert.deepEqual($('.topbar nav a').map((_, a) => $(a).attr('href')).get(), routes, path);
    assert.equal($('body > footer.portal-footer').length, 1, path);
    assert.equal($('#main').length, 1, path);
    if ($('.course-reader').length) {
      assert.equal($('.course-reader script[src$="/js/site.js"]').length, 1, path);
      assert.equal($('body > .unit, body > .content').length, 0, path);
    }
    // 蓝桥课程做题台（PracticeDesk）是工具页而非课程正文，不挂 article AI 助手；
    // 其 header/footer/nav/active 等通用布局仍由上方断言统一校验。
    const isCoursePracticeTool = path === 'articles/bluebridge-course/practice.html';
    if (path.startsWith('articles/') && !path.endsWith('/index.html') && !isCoursePracticeTool) {
      const assistant = $('[data-learning-ai="article"]');
      assert.equal(assistant.length, 1, path);
      const content = assistant.attr('data-ai-content');
      assert.ok(content && $(content).length, path + ' must point to the lesson text');
    }
    $('.course-outline a').each((_, link) => {
      const target = $(link).attr('href').slice(1);
      assert.ok($('[id]').toArray().some(el => el.attribs.id === target), path + ' → ' + target);
    });
    const active = $('.topbar [aria-current="page"]').attr('href');
    if (/^(articles|problems\/algorithm)\//.test(path)) assert.equal(active, '/knowledge.html', path);
    if (/^(problems\/(contest|lanqiao)|assets\/notices)\//.test(path)) assert.equal(active, '/contests.html', path);
    $('.book-link, .course-turn a, .secondary-mast a').each((_, link) => {
      const url = new URL($(link).attr('href'), 'https://example.org/' + path);
      assert.ok(existsSync(resolve(base, '.' + decodeURIComponent(url.pathname))), path + ' → ' + url.pathname);
    });
  }
  for (const id of ['algorithm-competition', 'data-structures', 'frontend', 'fullstack']) {
    const path = 'articles/' + id + '/index.html';
    const original = load(readFileSync(resolve('..', path), 'utf8'));
    const expected = original('a.idx-row, a.file-card, a.card').map((_, a) => '/articles/' + id + '/' + original(a).attr('href')).get();
    const $ = load(read(path));
    assert.deepEqual($('.book-link').map((_, a) => $(a).attr('href')).get(), expected, path);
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
  assert.ok($("[data-course] .book-link").length > 0);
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

test('lanqiao problem page is generated without the legacy static layer', () => {
  const html = read('problems/lanqiao/problem.html');
  const $ = load(html);
  assert.equal($('#practice-host astro-island').length, 1);
  assert.equal($('.problem-wrap, #editorMount, .io-grid').length, 0);
  assert.doesNotMatch(html, /exam\.js|practice-ready|practiceQuestion|assets\/content\/markdown\.js/);
  assert.equal($('script[src="/assets/records/study-store.js"]').length, 1);
});

test('contest and algorithm question pages are generated without legacy wrappers', () => {
  for (const path of [
    'problems/contest/q.html',
    'problems/contest/cpp/q.html',
    'problems/contest/java/q.html',
    'problems/contest/python/q.html',
    'problems/algorithm/q.html',
  ]) {
    const html = read(path);
    const $ = load(html);
    assert.equal($('#practice-host astro-island').length, 1, path);
    assert.equal($('.qwrap, #stem, #editorMount, #edText, .qnav').length, 0, path);
    assert.doesNotMatch(html, /practice-ready|practiceQuestion/, path);
    assert.match(html, /hint-ladder\.js\?v=4/, path);
    assert.equal($('script[src="/assets/records/study-store.js"]').length, 1, path);
  }
});
