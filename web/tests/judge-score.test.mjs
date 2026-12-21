import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregate } from '../src/data/judge/score.ts';

const config = (scoring = 'sum') => ({
  totalScore: 100,
  scoring,
  testCases: [
    { id: 'a', score: 20 },
    { id: 'b', score: 30 },
    { id: 'c', score: 30 },
    { id: 'd', score: 20 },
  ],
});
const cr = (caseId, status, score = 0) => ({ caseId, status, score });

test('全 AC 满分 100、passed=4、status=AC', () => {
  const r = aggregate(
    [cr('a', 'AC', 20), cr('b', 'AC', 30), cr('c', 'AC', 30), cr('d', 'AC', 20)],
    config(),
  );
  assert.equal(r.earned, 100);
  assert.equal(r.maxScore, 100);
  assert.equal(r.passed, 4);
  assert.equal(r.total, 4);
  assert.equal(r.status, 'AC');
  assert.equal(r.ratio, 1);
});

test('部分 AC 按点得分（20+30=50），status=WA', () => {
  const r = aggregate(
    [cr('a', 'AC', 20), cr('b', 'WA', 0), cr('c', 'AC', 30), cr('d', 'WA', 0)],
    config(),
  );
  assert.equal(r.earned, 50);
  assert.equal(r.passed, 2);
  assert.equal(r.status, 'WA');
  assert.equal(r.ratio, 0.5);
});

test('CE 整题 0 分、status=CE', () => {
  const r = aggregate([cr('a', 'CE', 0), cr('b', 'CE', 0)], config());
  assert.equal(r.earned, 0);
  assert.equal(r.status, 'CE');
});

test('sum 与 partition 均逐点累加（本站统一按点计分）', () => {
  for (const scoring of ['sum', 'partition']) {
    const r = aggregate(
      [cr('a', 'AC', 20), cr('b', 'AC', 30), cr('c', 'WA', 0), cr('d', 'WA', 0)],
      config(scoring),
    );
    assert.equal(r.earned, 50, scoring);
  }
});

test('无用例结果时 status=SE', () => {
  assert.equal(aggregate([], config()).status, 'SE');
});

test('混合失败时 TLE 优先于 WA 反映主要失败原因', () => {
  const r = aggregate(
    [cr('a', 'AC', 20), cr('b', 'TLE', 0), cr('c', 'WA', 0)],
    config(),
  );
  assert.equal(r.status, 'TLE');
});

test('MLE/RE 状态可聚合', () => {
  assert.equal(aggregate([cr('a', 'MLE', 0)], config()).status, 'MLE');
  assert.equal(aggregate([cr('a', 'RE', 0)], config()).status, 'RE');
});
