import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { match, filters } from '../src/data/bank.ts';
import { parseAdvice } from '../src/data/diagnose.ts';
import { backup, decode } from '../src/records/backup.ts';
import { reviewRows } from '../src/records/review.ts';
import { draftKey } from '../src/records/practice.ts';
test('every Lanqiao problem is discoverable; cross-track combinations are not invented', () => {
  const raw = readFileSync('../problems/lanqiao/data/catalog.js', 'utf8');
  const { problems } = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
  assert.equal(new Set(problems.map((p) => p.id)).size, 1393);
  for (const p of problems) {
    assert.ok(match(p, {}));
    for (const k of ['track', 'group', 'stage', 'diff'])
      assert.ok(
        filters[k].slice(1).some((v) => match(p, { [k]: v })),
        `${p.id} ${k} ${p[k]}`,
      );
  }
  // 快照基线随 problems/lanqiao/data/catalog.js 重建更新（2026-12-22：stages 为数组口径，
  // “省赛及国赛”是精确赛段标签共 49 题；多语言/多组别 tracks 共 553 题）。
  assert.equal(problems.filter((p) => match(p, { stage: '省赛及国赛' })).length, 49);
  assert.equal(problems.filter((p) => p.tracks.length > 1).length, 553);
  const p = { ...problems[0], tracks: ['Java 大学A组', 'Python 大学B组'] };
  assert.equal(match(p, { track: 'Java', group: '大学B组' }), false);
});
test('unverified AI lines do not attach to code', () => {
  const a = parseAdvice(
    JSON.stringify({
      summary: 'test',
      issues: [1, 2, 99].map((line) => ({ line, snippet: 'print(1)', reason: 'test' })),
    }),
    'print(1)\nprint(2)',
  );
  assert.deepEqual(
    a.issues.map((i) => i.line),
    [1, undefined, undefined],
  );
  assert.equal(parseAdvice('not JSON', 'x').issues.length, 0);
});
test('attempt histories round trip and solving does not erase a scheduled mistake', () => {
  const entries = {};
  for (const [i, outcome] of ['wrong', 'solved'].entries()) {
    const id = crypto.randomUUID();
    entries['practice.attempt.' + id] = JSON.stringify({
      id,
      key: 'lq::3351',
      title: '循环右移',
      code: 'a',
      at: i + 1,
      updated: i + 1,
      method: 'test',
      lang: 'cpp',
      seconds: 0,
      outcome,
      tags: ['边界条件'],
      aids: [],
      input: '',
      expected: '',
      output: '',
      error: '',
      note: '',
      diagnosis: '',
    });
  }
  const file = backup({ ...entries, 'contest.ai.config.v1': 'excluded' });
  assert.equal(file.version, 3);
  assert.throws(() => decode(JSON.stringify(backup({ 'practice.draft.lq::3351': '{}' }))), /草稿信息无效/);
  const saved = decode(JSON.stringify(file)).entries;
  assert.deepEqual({ ...saved }, entries);
  assert.equal(reviewRows(saved)[0].practice.status, '已解决');
  assert.equal(reviewRows(saved)[0].state, 'due');
  assert.notEqual(draftKey('lq::3351', 'cpp', true), draftKey('lq::3351', 'cpp', false));
});

test('lanqiao first-attempt draft keys match legacy lq.code.<id>.<lang> storage', () => {
  // 旧版 exam.js 历史草稿裸键为 lq.code.<id>.<cpp|c|java|py>；新练习台首次练习沿用同一键，
  // readDraft() 直接 localStorage.getItem 读取，旧草稿不丢失。Python 内部语言码映射为 py。
  assert.equal(draftKey('lq::1882', 'cpp', false), 'lq.code.1882.cpp');
  assert.equal(draftKey('lq::1882', 'c', false), 'lq.code.1882.c');
  assert.equal(draftKey('lq::1882', 'java', false), 'lq.code.1882.java');
  assert.equal(draftKey('lq::1882', 'python', false), 'lq.code.1882.py');
  // 重做（retry）走独立 practice.code 键，不覆盖首次草稿。
  assert.equal(draftKey('lq::1882', 'java', true), 'practice.code.lq::1882.java.retry');
});

test('legacy lq.code drafts survive backup and restore', () => {
  // backup.ts 白名单放行 lq.code.*（最后一段为语言），旧草稿可随备份导出/恢复。
  const entries = {
    'lq.code.1882.cpp': 'int main(){}',
    'lq.code.1882.c': 'int main(void){return 0;}',
    'lq.code.1882.java': 'class Main {}',
    'lq.code.1882.py': 'print(1)',
  };
  const restored = decode(JSON.stringify(backup(entries))).entries;
  for (const [key, value] of Object.entries(entries)) {
    assert.equal(restored[key], value, key);
  }
});
