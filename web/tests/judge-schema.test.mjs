import test from 'node:test';
import assert from 'node:assert/strict';
import { validateJudgeConfig, sumCaseScores } from '../src/data/judge/schema.ts';
import { JUDGE_LANGUAGES, JUDGE_STATUSES, CHECKER_KINDS } from '../src/data/judge/types.ts';

// 与 problems/lanqiao/data/judge/1882.js 同构的最小合法配置。
const validConfig = () => ({
  problemId: '1882',
  kind: 'program',
  languages: ['cpp', 'c', 'java', 'python'],
  totalScore: 100,
  scoring: 'sum',
  timeLimitMs: 1000,
  memLimitMb: 128,
  checker: 'whitespace',
  version: 1,
  testCases: [
    { id: 'sample-1', input: '5 2\n1\n2\n3\n4\n5', expected: '6', score: 20, visible: true, kind: 'sample', source: 'sample' },
    { id: 'boundary-n1', input: '1 1\n1', expected: '1', score: 30, visible: false, kind: 'boundary', source: 'generated' },
    { id: 'all-divisible', input: '3 2\n2\n4\n6', expected: '6', score: 30, visible: false, kind: 'normal', source: 'generated' },
    { id: 'prefix-mod3', input: '4 3\n1\n2\n3\n4', expected: '4', score: 20, visible: false, kind: 'normal', source: 'generated' },
  ],
});

test('合法配置通过校验，分值可求和', () => {
  const r = validateJudgeConfig(validConfig());
  assert.equal(r.ok, true, r.errors.join('; '));
  assert.equal(sumCaseScores(r.config), 100);
});

test('缺 problemId / 空用例 / 非法语言 / 非法 checker / 非法 kind 均报错', () => {
  const base = validConfig();
  assert.equal(validateJudgeConfig({ ...base, problemId: '' }).ok, false);
  assert.equal(validateJudgeConfig({ ...base, testCases: [] }).ok, false);
  assert.equal(validateJudgeConfig({ ...base, languages: ['go'] }).ok, false);
  assert.equal(validateJudgeConfig({ ...base, checker: 'fuzzy' }).ok, false);
  assert.equal(validateJudgeConfig({ ...base, kind: 'essay' }).ok, false);
  assert.equal(validateJudgeConfig({ ...base, timeLimitMs: 0 }).ok, false);
});

test('用例分值合计与 totalScore 不一致时报错', () => {
  const c = validConfig();
  c.testCases[0].score = 25; // 合计 105
  const r = validateJudgeConfig(c);
  assert.equal(r.ok, false);
  assert.match(r.errors.join('; '), /合计/);
});

test('重复 case id 报错', () => {
  const c = validConfig();
  c.testCases[1].id = 'sample-1';
  assert.equal(validateJudgeConfig(c).ok, false);
});

test('用例字段类型错误报错（负分、visible 非布尔、缺 input）', () => {
  const c = validConfig();
  c.testCases[0].score = -1;
  assert.equal(validateJudgeConfig(c).ok, false);

  const c2 = validConfig();
  c2.testCases[0].visible = 'yes';
  assert.equal(validateJudgeConfig(c2).ok, false);

  const c3 = validConfig();
  delete c3.testCases[0].input;
  assert.equal(validateJudgeConfig(c3).ok, false);
});

test('常量覆盖 4 种语言、7 种状态与 4 种 checker', () => {
  assert.deepEqual([...JUDGE_LANGUAGES], ['cpp', 'c', 'java', 'python']);
  assert.equal(JUDGE_STATUSES.length, 7);
  assert.ok(CHECKER_KINDS.includes('numeric'));
  assert.ok(CHECKER_KINDS.includes('tokenset'));
});
