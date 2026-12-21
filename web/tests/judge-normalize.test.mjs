import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWhitespace, compareOutput, compareNumeric, compareTokenset } from '../src/data/judge/normalize.ts';

test('whitespace 规范化 CRLF、行尾空白与首尾空行（行首缩进/行内空格保留，严格口径）', () => {
  assert.equal(normalizeWhitespace('a\r\nb  \r\n\r\n'), 'a\nb');
  assert.equal(normalizeWhitespace('\n\nx\n\n'), 'x');
  assert.equal(normalizeWhitespace('\n\n  x  \n'), '  x'); // 行首缩进保留，仅去首尾空行与行尾空白
  assert.equal(normalizeWhitespace('  a \t\n b \n'), '  a\n b');
});

test('whitespace 不压缩行内空格（严格格式，行内多空格仍 WA）', () => {
  assert.equal(compareOutput('a  b', 'a b', 'whitespace'), false);
  assert.equal(compareOutput('a b\n', 'a b', 'whitespace'), true);
  assert.equal(compareOutput('a b\r\n', 'a b', 'whitespace'), true);
});

test('exact 逐字节严格比较', () => {
  assert.equal(compareOutput('a\n', 'a', 'exact'), false);
  assert.equal(compareOutput('a', 'a', 'exact'), true);
  assert.equal(compareOutput('a b', 'a  b', 'exact'), false);
});

test('numeric 相对+绝对容差，token 数不同或非数字退化精确比较', () => {
  assert.equal(compareOutput('1 2', '1.0000001 2.0000001', 'numeric'), true);
  assert.equal(compareOutput('1', '1.5', 'numeric'), false);
  assert.equal(compareOutput('1 2', '1', 'numeric'), false);
  assert.equal(compareOutput('x', 'x', 'numeric'), true);
  assert.equal(compareOutput('x', 'y', 'numeric'), false);
  assert.equal(compareNumeric('3.14159', '3.14159265', 1e-4), true);
});

test('tokenset 无序多重集合（顺序无关、保留重复）', () => {
  assert.equal(compareOutput('a b c', 'c b a', 'tokenset'), true);
  assert.equal(compareOutput('a a b', 'b a a', 'tokenset'), true);
  assert.equal(compareOutput('a a', 'a', 'tokenset'), false);
  assert.equal(compareOutput('a b', 'a c', 'tokenset'), false);
});
