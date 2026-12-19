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
  assert.equal(problems.filter((p) => match(p, { stage: '省赛及国赛' })).length, 151);
  assert.equal(problems.filter((p) => p.tracks.length > 1).length, 135);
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
