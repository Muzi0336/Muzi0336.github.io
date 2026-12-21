import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { renderQuestionMarkdown } from '../src/data/site-markdown.ts';
import {
  buildInfoRows,
  lanqiaoLinks,
  solutionMarkdown,
  statementText,
} from '../src/data/lanqiao-unit.ts';

const shardDir = '../problems/lanqiao/data/q';
function readShard(name) {
  const raw = readFileSync(`${shardDir}/${name}`, 'utf8');
  return JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)).q;
}

test('蓝桥题面渲染与旧 SiteMD 在全部单题分片上输出一致', () => {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync('../assets/content/markdown.js', 'utf8'), sandbox);
  const options = {
    keepHtml: true,
    images: true,
    links: false,
    lineBreaks: false,
    directives: true,
    tableLoose: true,
    headings: false,
    strike: false,
  };
  let sections = 0;
  for (const file of readdirSync(shardDir).filter((name) => name.endsWith('.js'))) {
    const q = readShard(file);
    for (const section of q.sections || []) {
      const md = section.md || '';
      assert.equal(
        renderQuestionMarkdown(md),
        sandbox.window.SiteMD.render(md, options),
        `${file} / ${section.h}`,
      );
      sections++;
    }
  }
  assert.ok(sections > 1393, `expected to compare every section, got ${sections}`);
  const sample = readShard('3351.js');
  assert.match(
    renderQuestionMarkdown(sample.sections.map((s) => s.md).join('\n')),
    /10<sup>3<\/sup>/,
  );
});

test('蓝桥题面渲染保留上标/图片/表格并转义未知 HTML', () => {
  const html = renderQuestionMarkdown(
    '第一行\n第二行\n\n10<sup>3</sup> <script>alert(1)</script>\n\n| 列 | 值 |\n| --- | --- |\n| a | `b` |',
  );
  assert.match(html, /<p>第一行 第二行<\/p>/);
  assert.match(html, /10<sup>3<\/sup>/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /<table>/);
  assert.match(html, /<code>b<\/code>/);
});

test('上下题链接按试卷优先、次选年份，并保留 review 参数', () => {
  const q = { id: '3351', title: 't' };
  const unit = {
    id: '3351',
    q,
    nav: {
      year: { prev: ['3350', 'a'], next: ['3352', 'b'] },
      papers: { '1180': { prev: ['3300', 'c'], next: ['3301', 'd'] } },
    },
  };
  assert.deepEqual(lanqiaoLinks(unit, new URLSearchParams('id=3351')), {
    prev: 'problem.html?id=3350',
    next: 'problem.html?id=3352',
  });
  assert.deepEqual(lanqiaoLinks(unit, new URLSearchParams('id=3351&p=1180')), {
    prev: 'problem.html?id=3300&p=1180',
    next: 'problem.html?id=3301&p=1180',
  });
  assert.equal(
    lanqiaoLinks(unit, new URLSearchParams('id=3351&p=1180&review=1')).next,
    'problem.html?id=3301&p=1180&review=1',
  );
  assert.deepEqual(lanqiaoLinks(unit, new URLSearchParams('id=3351&p=unknown')), {});
  assert.deepEqual(lanqiaoLinks({ id: 'x', q }, new URLSearchParams('id=x')), {});
});

test('来源信息行沿用旧口径', () => {
  const q = readShard('3351.js');
  const rows = buildInfoRows(q, '');
  assert.deepEqual(rows.slice(0, 9), [
    ['题号', '#3351'],
    ['来源', 'Dotcpp'],
    ['组内题号', '第 3 题'],
    ['首见年份', '2026年第十七届'],
    ['赛段', '省赛'],
    ['科目', 'C++ / C/C++'],
    ['赛道', 'C++ 大学B组、C/C++ 大学B组'],
    ['组别', '大学B组'],
    ['难度', '中等'],
  ]);
  assert.deepEqual(rows.at(-2), ['通过率', '36.21%（站点口径）']);
  assert.deepEqual(rows.at(-1), ['时限 / 内存', '1s / 128MB']);
  assert.ok(statementText(q).includes('Bk−1'));
  assert.ok(!statementText(q).includes('Bk?1'));
});

test('题解正文按旧规则转义并渲染代码、标题与链接', () => {
  const html = solutionMarkdown(
    '## 标题\n\n**粗体** `x` 与 [链接](https://example.com/a)\n\n```cpp\n#include <stdio.h>\n```\n\n<script>alert(1)</script>',
  );
  assert.match(html, /<h5 class="sol-h">标题<\/h5>/);
  assert.match(html, /<b>粗体<\/b>/);
  assert.match(html, /<code>x<\/code>/);
  assert.match(html, /<a href="https:\/\/example.com\/a" target="_blank" rel="noopener">链接<\/a>/);
  assert.match(html, /<pre class="sol-code">#include &lt;stdio.h&gt;<\/pre>/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});
