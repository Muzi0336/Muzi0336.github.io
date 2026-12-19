import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'cheerio';

const source = resolve('../articles/upstream');
const base = resolve('../.cache/web-site');
const readBuilt = (path) => readFileSync(resolve(base, path), 'utf8');
const catalog = JSON.parse(readFileSync(resolve(source, 'catalog.json'), 'utf8'));
const fullText = catalog.courses.filter((course) => course.mode === 'full-text');
const external = catalog.courses.filter((course) => course.mode === 'external-link');
const hosts = {
  html: 'developer.mozilla.org',
  css: 'developer.mozilla.org',
  javascript: 'developer.mozilla.org',
  python: 'docs.python.org',
  c: 'en.cppreference.com',
  cpp: 'en.cppreference.com',
  csharp: 'learn.microsoft.com',
  java: 'dev.java',
};

const frontmatter = (raw) => {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(match, '文章必须有 frontmatter');
  return match[1];
};

test('catalog records the upstream, licence and attribution for every course', () => {
  assert.ok(catalog.courses.length >= 5);
  for (const course of catalog.courses) {
    assert.ok(course.id && course.name && course.topic, course.id);
    assert.ok(hosts[course.id], `${course.id} 未登记来源域名`);
    assert.ok(course.upstream.license, `${course.id} 缺少许可证`);
    assert.match(course.upstream.licenseUrl, /^https:\/\//, course.id);
    assert.ok(course.upstream.attribution.length > 6, `${course.id} 缺少署名文字`);
    assert.equal(course.chapterCount, course.chapters.length, course.id);
    assert.deepEqual(
      course.chapters.map((chapter) => chapter.order),
      course.chapters.map((_, index) => index + 1),
      `${course.id} 章节顺序必须从 1 递增`,
    );
  }
});

test('every imported chapter keeps source, revision, licence and attribution', () => {
  for (const course of fullText) {
    const directory = resolve(source, course.id);
    const files = readdirSync(directory).filter((name) => name.endsWith('.md'));
    assert.equal(files.length, course.chapterCount, `${course.id} 的 .md 数量与目录不一致`);
    const index = JSON.parse(readFileSync(resolve(directory, 'index.json'), 'utf8'));
    assert.equal(index.chapters.length, course.chapterCount, `${course.id}/index.json 章节数不一致`);
    for (const chapter of course.chapters) {
      assert.equal(chapter.file, `${String(chapter.order).padStart(2, '0')}-${chapter.slug}.md`, chapter.slug);
      const raw = readFileSync(resolve(directory, chapter.file), 'utf8');
      const meta = frontmatter(raw);
      assert.match(meta, new RegExp(`^title: "${chapter.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"$`, 'm'));
      assert.match(meta, new RegExp(`^track: "${course.id}"$`, 'm'));
      assert.match(meta, /^  name: "/m);
      assert.match(meta, /^  url: "https:\/\//m);
      assert.match(meta, /^  revision: "page@\d{4}-\d{2}-\d{2}"$/m);
      assert.match(meta, /^  modified: true$/m);
      assert.match(meta, /^  fetchedAt: "/m);
      assert.ok(meta.includes(`license: "${course.upstream.license}"`), `${chapter.file} 许可证与课程不一致`);
      assert.ok(meta.includes('attribution: "'), `${chapter.file} 缺少署名`);
      const url = new URL(chapter.source.url);
      assert.equal(url.hostname, hosts[course.id], `${chapter.file} 来源域名不符`);
      assert.equal(url.hostname.includes('w3ccoo'), false, `${chapter.file} 不得指回外链站点`);
      const body = raw.slice(raw.match(/^---\n[\s\S]*?\n---\n/)[0].length).trim();
      assert.ok(body.length > 500, `${chapter.file} 正文过短，可能只抓到空壳页面`);
    }
  }
});

test('lesson images live in the repo and are referenced by site paths', () => {
  const repo = resolve('..');
  const mediaRoot = resolve(source, '_media');
  const manifestPath = resolve(mediaRoot, 'manifest.json');
  assert.ok(existsSync(manifestPath), '缺少 _media/manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.ok(manifest.images.length > 0, '图片清单不应为空');

  const listed = new Set(manifest.images.map((image) => image.file));
  for (const image of manifest.images) {
    assert.match(image.file, /^\/articles\/upstream\/_media\//, image.file);
    assert.match(image.source, /^https:\/\//, `${image.file} 必须记录原始地址`);
    assert.ok(image.bytes > 0, `${image.file} 体积异常`);
    assert.match(image.contentType, /^image\//, image.file);
    assert.ok(image.license && image.attribution, `${image.file} 缺少许可证或署名`);
    assert.ok(existsSync(resolve(repo, `.${image.file}`)), `${image.file} 磁盘上不存在`);
    assert.ok(readFileSync(resolve(base, `.${image.file}`)).length > 0, `${image.file} 未进入站点产物`);
  }

  // 磁盘上不能有清单之外的孤儿图片
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) return walk(path);
    return entry.name === 'manifest.json' ? [] : [path];
  });
  if (existsSync(mediaRoot)) {
    for (const file of walk(mediaRoot)) {
      const url = '/' + file.slice(repo.length + 1).replaceAll('\\', '/');
      assert.ok(listed.has(url), `${url} 不在清单里`);
    }
  }

  // 正文里不应再出现外链图片，引用的站内路径必须存在
  for (const course of fullText) {
    for (const chapter of course.chapters) {
      let fenced = false;
      for (const line of readFileSync(resolve(source, course.id, chapter.file), 'utf8').split('\n')) {
        if (line.startsWith('```')) { fenced = !fenced; continue; }
        if (fenced) continue;
        for (const match of line.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) {
          const target = match[1];
          assert.equal(/^https?:/.test(target), false, `${chapter.file} 仍引用外链图片：${target}`);
          if (target.startsWith('/articles/upstream/_media/')) {
            assert.ok(existsSync(resolve(repo, `.${target}`)), `${chapter.file} 图片路径失效：${target}`);
          }
        }
      }
    }
  }
});

test('licence copies ship with the imported text', () => {
  const licences = resolve(source, '_licenses');
  const seen = new Set();
  for (const course of fullText) {
    const id = course.upstream.id;
    if (seen.has(id)) continue;
    seen.add(id);
    const file = resolve(licences, `${id}.txt`);
    assert.ok(existsSync(file), `${id} 缺少许可证副本`);
    const text = readFileSync(file, 'utf8');
    assert.ok(text.includes(course.upstream.license), `${id} 许可证名称不符`);
    assert.ok(text.includes(course.upstream.attribution.split('，')[0]), `${id} 缺少署名文字`);
    assert.match(text, /MIT License 不覆盖/, `${id} 必须说明 MIT 不覆盖`);
    assert.ok(text.length > 800, `${id} 许可证正文过短`);
  }
});

test('licence-less upstream stays a link-only entry', () => {
  assert.ok(external.length >= 1);
  for (const course of external) {
    assert.equal(course.chapterCount, 0, `${course.id} 不应有正文`);
    assert.equal(course.mode, 'external-link');
    assert.match(course.upstream.license, /未发现|仅外链|不使用/);
    assert.ok(!existsSync(resolve(source, course.id)), `${course.id} 不应有正文目录`);
    assert.ok(!existsSync(resolve(base, `tutorials/${course.id}.html`)), `${course.id} 不应生成课程页`);
  }
});

test('generated tutorial pages exist and carry attribution', () => {
  const index = load(readBuilt('tutorials/index.html'));
  assert.equal(index('.upstream-card').length, fullText.length);
  assert.match(index('title').text(), /上游教程/);
  assert.equal(index('.upstream-external').length, external.length);

  for (const course of fullText) {
    const page = load(readBuilt(`tutorials/${course.id}/index.html`));
    assert.equal(page('.upstream-chapters a').length, course.chapterCount, course.id);
    assert.match(page('.upstream-source-box').text(), new RegExp(course.upstream.license.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(page('.upstream-source-box').text(), /署名|attribution|Contributors|贡献者|Software Foundation|cppreference/);
    assert.ok(
      page(`.upstream-source-box a[href="${course.upstream.licenseUrl}"]`).length >= 1,
      `${course.id} 缺少许可证链接`,
    );
    for (const link of page('.upstream-chapters a, .secondary-mast a').toArray()) {
      const href = page(link).attr('href');
      const path = decodeURIComponent(new URL(href, 'https://example.org/').pathname);
      assert.ok(existsSync(resolve(base, '.' + path)), `${course.id} → ${href}`);
    }
  }
});

test('lesson pages render the converted body and the licence note', () => {
  for (const course of fullText) {
    for (const chapter of course.chapters) {
      const path = `tutorials/${course.id}/${chapter.slug}.html`;
      const page = load(readBuilt(path));
      assert.equal(page('h1').first().text().trim(), chapter.title, path);
      const body = page('#lessonBody');
      assert.equal(body.length, 1, path);
      assert.ok(body.children().length >= 3, `${path} 正文元素过少`);
      // 上游存在本身很短的条目（如 MDN 的 span、head），正文源文件已单独校验，
      // 这里只确认渲染后确有实际内容而不是空壳。
      assert.ok(body.text().length > 600, `${path} 正文过短`);
      assert.equal(page('[data-learning-ai="article"]').length, 1, path);
      assert.equal(page('[data-learning-ai="article"]').attr('data-ai-content'), '#lessonBody', path);
      const note = page('.upstream-source-box');
      assert.match(note.text(), new RegExp(course.upstream.license.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), path);
      assert.match(note.text(), /已修改|格式转换/, path);
      assert.equal(note.find(`a[href="${chapter.source.url}"]`).length, 1, `${path} 缺少原文链接`);
      assert.doesNotMatch(readBuilt(path), /w3ccoo\.com/, path);
    }
  }
});

test('knowledge page links to the imported tutorials', () => {
  const knowledge = load(readBuilt('knowledge.html'));
  const entry = knowledge('#upstream-tutorials a.study-item-link');
  assert.equal(entry.length, 1);
  assert.equal(entry.attr('href'), '/tutorials/index.html');
  assert.match(entry.text(), /上游正文/);
  assert.ok(existsSync(resolve(base, 'tutorials/index.html')));
});
