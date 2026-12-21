import test from 'node:test';
import assert from 'node:assert/strict';
import { validAttempt, isMistakeAttempt } from '../src/records/practice.ts';

// 阶段3：Attempt 新增可选分点字段。旧记录（无字段）必须继续合法，新字段非法时拒绝。
function baseAttempt(overrides = {}) {
  const id = crypto.randomUUID();
  return {
    storageKey: 'practice.attempt.' + id,
    attempt: {
      id,
      key: 'lq::1882',
      title: 'k倍区间',
      at: 1,
      updated: 1,
      seconds: 0,
      lang: 'cpp',
      code: 'int main(){}',
      outcome: 'sample',
      method: 'test',
      input: '',
      expected: '',
      output: '',
      error: '',
      tags: [],
      note: '',
      aids: [],
      diagnosis: '',
      ...overrides,
    },
  };
}

test('旧版 Attempt（无 score/caseResults 等字段）仍通过校验', () => {
  const { storageKey, attempt } = baseAttempt();
  assert.equal(validAttempt(storageKey, attempt), true);
});

test('带分点结果的 Attempt 通过校验', () => {
  const { storageKey, attempt } = baseAttempt({
    score: 70,
    maxScore: 100,
    judgeConfigVersion: 1,
    judgeEngine: 'wandbox',
    caseResults: [
      { caseId: 'sample-1', status: 'AC', score: 20, timeMs: 12 },
      { caseId: 'boundary-n1', status: 'WA', score: 0, timeMs: 3 },
    ],
  });
  assert.equal(validAttempt(storageKey, attempt), true);
});

test('部分分记录（score>0 且 <maxScore）合法，供历史回放', () => {
  const { storageKey, attempt } = baseAttempt({
    outcome: 'mismatch',
    score: 30,
    maxScore: 100,
    caseResults: [{ caseId: 'all-divisible', status: 'AC', score: 30 }],
  });
  assert.equal(validAttempt(storageKey, attempt), true);
});

test('非法分点字段被拒绝', () => {
  const bad = (overrides) => {
    const { storageKey, attempt } = baseAttempt(overrides);
    return validAttempt(storageKey, attempt);
  };
  assert.equal(bad({ score: -1 }), false);
  assert.equal(bad({ score: Number.NaN }), false);
  assert.equal(bad({ maxScore: '100' }), false);
  assert.equal(bad({ judgeConfigVersion: 0 }), false);
  assert.equal(bad({ judgeConfigVersion: 1.5 }), false);
  assert.equal(bad({ judgeEngine: 123 }), false);
  assert.equal(bad({ caseResults: 'nope' }), false);
  assert.equal(bad({ caseResults: [{ caseId: 'x', status: 'AC', score: -2 }] }), false);
  assert.equal(bad({ caseResults: [{ status: 'AC', score: 1 }] }), false);
  assert.equal(bad({ caseResults: [{ caseId: 'x', score: 1 }] }), false);
});

test('storage 键与 Attempt.id 不一致时拒绝', () => {
  const { attempt } = baseAttempt();
  assert.equal(validAttempt('practice.attempt.' + crypto.randomUUID(), attempt), false);
});

test('isMistakeAttempt：整题失败与分点部分分收录，旧 mismatch/CE/满分不收录', () => {
  const caseResults = [{ caseId: 'a', status: 'WA', score: 0 }];
  assert.equal(isMistakeAttempt({ outcome: 'wrong' }), true);
  assert.equal(
    isMistakeAttempt({ outcome: 'mismatch', score: 50, maxScore: 100, caseResults }),
    true,
    '分点部分分应进错题本',
  );
  assert.equal(isMistakeAttempt({ outcome: 'mismatch' }), false, '旧单样例 mismatch 不进');
  assert.equal(
    isMistakeAttempt({ outcome: 'mismatch', score: 0, maxScore: 100, caseResults }),
    false,
    '0 分 mismatch 不按部分分收录（0 分走 wrong）',
  );
  assert.equal(
    isMistakeAttempt({ outcome: 'mismatch', score: 100, maxScore: 100, caseResults }),
    false,
    '满分不应是部分分',
  );
  assert.equal(isMistakeAttempt({ outcome: 'error' }), false, 'CE 不自动进错题本');
  assert.equal(isMistakeAttempt({ outcome: 'solved' }), false);
});
