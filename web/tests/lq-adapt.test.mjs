import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  extractIoFormat,
  parseLanqiaoExamples,
  detectNoStdin,
  detectMultiGroup,
  buildFill,
  parseCodeStarters,
  buildLqInfo,
} from '../src/data/lq.ts';

test('parseLanqiaoExamples 解析云课“输入 txt … 输出 txt …”文本', () => {
  const sections = [
    { h: '题目描述', md: '无关正文' },
    { h: '示例 1', md: '输入 txt 2 2 5 1 5 1 1 5 1 5 2 输出 txt 14 3' },
  ];
  assert.deepEqual(parseLanqiaoExamples(sections), [
    { in: '2 2 5 1 5 1 1 5 1 5 2', out: '14 3' },
  ]);
});

test('parseLanqiaoExamples 兼容冒号与代码块围栏', () => {
  const sections = [
    {
      h: '示例',
      md: '输入：\n```\n1 2\n```\n输出：\n```\n3\n```',
    },
  ];
  assert.deepEqual(parseLanqiaoExamples(sections), [{ in: '1 2', out: '3' }]);
});

test('parseLanqiaoExamples 忽略“样例说明”纯文字与缺输出的小节', () => {
  assert.deepEqual(
    parseLanqiaoExamples([{ h: '样例说明', md: '示例 1 符合条件的积木如图所示' }]),
    [],
  );
  assert.deepEqual(
    parseLanqiaoExamples([{ h: '示例 2', md: '输入 txt 1 2 3' }]),
    [],
  );
});

test('detectNoStdin 识别洛谷/云课结果填空，普通编程题不误判', () => {
  const fillInput =
    '这是一道结果填空题，你只需要算出结果后提交即可。本题的结果为一个整数，在提交答案时只填写这个整数。';
  assert.equal(detectNoStdin(fillInput, '').likely, true);
  const fillOutput =
    '这是一道结果填空的题，你只需要算出结果后提交即可。本题的结果为一个字符串，在提交答案时只需要编写一个程序输出这个字符串。';
  assert.equal(detectNoStdin('', fillOutput).likely, true);
  assert.equal(detectNoStdin('X和Y', '输出dis(X,Y)').likely, false);
});

test('extractIoFormat 兼容“输入描述”等标题并清洗 markdown', () => {
  const sections = [
    { h: '题目描述', md: '正文' },
    { h: '输入描述', md: '第一行一个整数 $n$，接下来 $n$ 行。' },
  ];
  assert.equal(extractIoFormat(sections, 'input'), '第一行一个整数 n，接下来 n 行。');
  assert.equal(extractIoFormat(sections, 'output'), '');
});

test('detectMultiGroup 只对 Dotcpp 空行样例提示', () => {
  assert.equal(detectMultiGroup('dotcpp', [{ in: '3 \n\n1 \n\n3 ' }]), true);
  assert.equal(detectMultiGroup('dotcpp', [{ in: '0 1' }]), false);
  assert.equal(detectMultiGroup('luogu', [{ in: '3 \n\n1' }]), false);
});

const load = (id) => {
  const raw = readFileSync(`../problems/lanqiao/data/q/${id}.js`, 'utf8');
  const eq = raw.indexOf('=');
  return JSON.parse(raw.slice(eq + 1, raw.lastIndexOf(';')).trim()).q;
};

test('真实分片冒烟：云课示例兜底与洛谷填空信号', () => {
  const lq1006 = load('lq1006');
  const fallback = parseLanqiaoExamples(lq1006.sections);
  assert.ok(fallback.length >= 1, 'lq1006 应从“示例 1”解析出样例');
  assert.match(fallback[0].in, /2\s+2 5 1 5 1/);
  assert.equal(fallback[0].out, '14\n3');

  const p10385 = load('P10385');
  const inputFmt = extractIoFormat(p10385.sections, 'input');
  assert.equal(detectNoStdin(inputFmt, '').likely, true);
});

test('代码补全填空：解析题干多语言源码并默认无输入', () => {
  const q = load('lq1630');
  const fill = buildFill(q);
  assert.equal(fill.kind, 'code');
  assert.deepEqual(fill.langs.slice().sort(), ['c', 'java']);
  assert.match(fill.starters.c, /int f\(const char\* s1/);
  assert.match(fill.starters.java, /public class Main/);
  assert.match(fill.starters.c, /_{4,}/, '题干源码应保留下划线空位');
  const info = buildLqInfo(q, []);
  assert.equal(info.noStdin, true);
  assert.match(info.noStdinReason, /源代码|划线处/);
});

test('结果填空：识别无输入无样例，普通编程题不误判', () => {
  const q = load('lq1018');
  const fill = buildFill(q);
  assert.equal(fill.kind, 'result');
  assert.deepEqual(fill.starters, {});
  const info = buildLqInfo(q, []);
  assert.equal(info.noStdin, true);
  assert.match(info.noStdinReason, /没有标准输入/);
  const plain = { id: 'x', title: '求和', sections: [{ h: '题目描述', md: '给定 n，输出 n 的平方。' }] };
  assert.equal(buildFill(plain).kind, '');
  assert.equal(buildLqInfo(plain, []).noStdin, false);
});

test('parseCodeStarters 兼容无加粗语言名的代码围栏', () => {
  const starters = parseCodeStarters([
    { h: '源代码', md: '```c\nint main(){ return 0; }\n```' },
  ]);
  assert.deepEqual(Object.keys(starters), ['c']);
});

test('题目描述内嵌源码的代码填空可识别，样例 text 块不误判', () => {
  const fill = buildFill(load('lq443'));
  assert.equal(fill.kind, 'code');
  assert.deepEqual(fill.langs, ['c']);
  assert.match(fill.starters.c, /#include <stdio.h>/);
  assert.equal(buildFill(load('lq2264')).kind, '', 'lq2264 的矩阵样例不是源码');
});

