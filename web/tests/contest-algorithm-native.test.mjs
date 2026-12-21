import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {
  contestCodeInfo,
  contestConfig,
  contestDisplayTitle,
  contestNavigation,
  contestStemParagraphs,
  contestSubblocks,
  contestTitle,
} from '../src/data/contest-unit.ts';
import {
  algorithmInfoRows,
  algorithmNavigation,
  algorithmSameTrack,
  algorithmSourceInfo,
  formatAlgorithmText,
} from '../src/data/algorithm-unit.ts';

function readContest(relative, globalName) {
  const context = { window: {} };
  vm.runInNewContext(readFileSync(relative, 'utf8'), context, { filename: relative });
  return context.window[globalName];
}

test('contest 四个入口路由到各自的题库、语言文案与草稿键', () => {
  assert.equal(contestConfig('/problems/contest/q.html').variant, 'c');
  assert.equal(contestConfig('/problems/contest/cpp/q.html').lang, 'C++');
  assert.equal(contestConfig('/problems/contest/java/q.html').dataGlobal, 'CDATA_JAVA');
  assert.equal(contestConfig('/problems/contest/python/q.html').answerKey, 'contest.ans.python.v1');
  assert.equal(contestConfig('/problems/contest/python/q.html').langLabel, 'Python 3');
  assert.equal(contestTitle({ id: '1', title: 'T', year: '2025' }, contestConfig('/problems/contest/q.html')), 'T · 2025 C 语言真题');
  assert.equal(contestTitle({ id: '1', title: 'T', year: '2025' }, contestConfig('/problems/contest/java/q.html')), 'T · 2025 Java真题');
});

test('contest 单选题显示标题保留“单选题 N”，编程题仍用题名', () => {
  assert.equal(
    contestDisplayTitle({ id: '2025-1', title: '以下哪项正确', kind: 'single', no: 1 }),
    '单选题 1',
  );
  assert.equal(
    contestDisplayTitle({ id: '2025-P1', title: '统计大写字母', kind: 'program', no: 1 }),
    '统计大写字母',
  );
  assert.equal(contestDisplayTitle({ id: 'x', title: '缺题号兜底', kind: 'single' }), '缺题号兜底');
});

test('contest 上下题按同年非重复序列计算并保留 review 参数', () => {
  const data = readContest('../problems/contest/data.js', 'CDATA');
  const q = data.questions.find((item) => item.id === '2025-1');
  const got = contestNavigation(data.questions, q, false);
  assert.equal(got.back, 'index.html?year=2025');
  assert.equal(got.prev, undefined);
  assert.equal(got.next, 'q.html?id=' + data.questions.filter((x) => x.year === 2025 && !x.dup)[1].id);
  assert.equal(contestNavigation(data.questions, q, true).next?.endsWith('&review=1'), true);
  const seq = data.questions.filter((item) => item.year === 2025 && !item.dup);
  const last = contestNavigation(data.questions, seq.at(-1), false);
  assert.equal(last.next, undefined);
  assert.equal(last.prev?.startsWith('q.html?id='), true);
});

test('contest 题干、IO 子块与参考代码判定保持旧口径', () => {
  const data = readContest('../problems/contest/data.js', 'CDATA');
  const single = data.questions.find((item) => item.kind === 'single');
  const program = data.questions.find((item) => item.kind === 'program' && item.codeBlocks?.length);
  assert.deepEqual(contestStemParagraphs(single), []);
  assert.deepEqual(contestStemParagraphs(program), program.sections[0].p);
  const blocks = contestSubblocks(program);
  assert.equal(blocks.io.length + blocks.tail.length, program.sections.slice(1).filter((s) => s.h !== '样例').length);
  for (const block of blocks.io) assert.match(block.h, /输入|输出/);
  for (const block of blocks.tail) assert.doesNotMatch(block.h, /输入|输出/);
  const code = contestCodeInfo(program);
  assert.equal(code.hasCode, true);
  assert.equal(code.lines.length, code.text.split('\n').length);
  assert.match(code.note, /原卷配套参考代码|AI 参考代码/);
  const none = contestCodeInfo({ ...program, codeBlocks: [] });
  assert.equal(none.hasCode, false);
  assert.equal(none.text, '');
  const ai = contestCodeInfo({ ...program, codeSource: 'ai' });
  assert.equal(ai.title, 'AI 参考代码');
});

test('algorithm 文本渲染转义原始 HTML，只把 $...$ 变成行内公式', () => {
  const html = formatAlgorithmText('求 $x^2+\\mathrm{d}$ 与 "<b>raw</b>"\n下一行');
  assert.match(html, /<span class="mx">x\^2\+d<\/span>/);
  assert.doesNotMatch(html, /<b>raw<\/b>/);
  assert.match(html, /&lt;b&gt;raw&lt;\/b&gt;/);
  assert.ok(html.includes('\n下一行'));
  assert.equal(formatAlgorithmText(undefined), '');
});

test('algorithm 导航取相邻题号，同轨列表排除自身并保留 review 参数', () => {
  const arena = {
    problems: [
      { id: '1', idx: 1, title: '一', track: 'T' },
      { id: '2', idx: 2, title: '二', track: 'T' },
      { id: '3', idx: 3, title: '三', track: 'U' },
    ],
  };
  const p2 = arena.problems[1];
  assert.deepEqual(algorithmNavigation(arena, p2, false), {
    prev: 'q.html?id=1',
    next: 'q.html?id=3',
    back: 'bank.html',
  });
  assert.deepEqual(algorithmNavigation(arena, p2, true), {
    prev: 'q.html?id=1&review=1',
    next: 'q.html?id=3&review=1',
    back: 'bank.html',
  });
  assert.deepEqual(algorithmSameTrack(arena, p2).map((item) => item.id), ['1']);
  assert.deepEqual(algorithmInfoRows({ ...p2, difficulty: '入门', minutes: 15, version: '0.1.0' }), [
    ['分类', 'T'],
    ['难度', '入门'],
    ['建议时长', '15 分钟'],
    ['题号', '2'],
    ['版本', 'v0.1.0'],
  ]);
  assert.deepEqual(algorithmSourceInfo({ id: 'x', title: 'x', source: '真题 275；对应 OJ；https://example.com/q' }), {
    url: 'https://example.com/q',
    text: '真题 275 · 对应 OJ',
  });
});
