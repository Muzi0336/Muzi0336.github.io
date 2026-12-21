import test from 'node:test';
import assert from 'node:assert/strict';
import {
  serializeSubmission,
  parseSubmission,
  judgeRecordKey,
  MemoryJudgeStore,
  LocalJudgeStore,
  JUDGE_RECORD_PREFIX,
} from '../src/data/judge/storage.ts';

const sub = (over = {}) => ({
  id: 's1',
  problemId: '1882',
  language: 'cpp',
  code: 'int main(){}',
  totalScore: 80,
  maxScore: 100,
  status: 'WA',
  cases: [{ caseId: 'c1', status: 'AC', score: 20 }],
  submittedAt: 1000,
  engine: 'wandbox',
  configVersion: 1,
  ...over,
});

test('序列化带版本号，解析往返保留关键字段', () => {
  const raw = serializeSubmission(sub());
  assert.match(raw, /"v":1/);
  const parsed = parseSubmission(raw);
  assert.equal(parsed.id, 's1');
  assert.equal(parsed.problemId, '1882');
  assert.equal(parsed.totalScore, 80);
  assert.equal(parsed.cases.length, 1);
});

test('坏 JSON 与缺字段记录抛错', () => {
  assert.throws(() => parseSubmission('not-json{'), /合法 JSON/);
  assert.throws(() => parseSubmission(JSON.stringify({ id: 'x' })), /必填字段/);
  assert.throws(() => parseSubmission(JSON.stringify(sub({ cases: 'x' }))), /用例结果/);
});

test('key 格式为 practice.judge.<problemId>.<id>', () => {
  assert.equal(judgeRecordKey('1882', 's1'), `${JUDGE_RECORD_PREFIX}1882.s1`);
});

test('MemoryJudgeStore 保存/读取/过滤/倒序/清空', () => {
  const store = new MemoryJudgeStore();
  const key1 = store.save(sub({ id: 's1', submittedAt: 1000 }));
  const key2 = store.save(sub({ id: 's2', submittedAt: 2000, problemId: '97' }));
  assert.equal(key1, 'practice.judge.1882.s1');
  assert.equal(store.get('s1')?.problemId, '1882');
  assert.equal(store.get('missing'), undefined);
  assert.equal(store.list().length, 2);
  assert.equal(store.list('1882').length, 1);
  assert.equal(store.list('97')[0].id, 's2');
  assert.equal(store.list()[0].id, 's2'); // 时间倒序
  store.clear();
  assert.equal(store.list().length, 0);
  assert.equal(key2.startsWith(JUDGE_RECORD_PREFIX), true);
});

function mockStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

test('LocalJudgeStore 用内存 Storage 实现 save/list/get/clear', () => {
  const store = new LocalJudgeStore(mockStorage());
  store.save(sub({ id: 's1' }));
  store.save(sub({ id: 's2', problemId: '97' }));
  assert.equal(store.list().length, 2);
  assert.equal(store.list('1882').length, 1);
  assert.equal(store.get('s2')?.problemId, '97');
  store.clear();
  assert.equal(store.list().length, 0);
});
