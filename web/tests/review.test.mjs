import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewRows, advanceReview } from '../src/records/review.ts';

test('native review retains legacy keys, safe deep links and due priority', () => {
  const rows = reviewRows({
    'cquiz.ans.v1': JSON.stringify({ 'id&review=0': { ok: false }, correct: { ok: true } }),
    'lq.wrong': JSON.stringify({ paper: { title: '蓝桥题目' } }),
    'arena.v1': JSON.stringify({ wrong: { problem: true } }),
    'mistakes.review.v1': JSON.stringify({ 'lq::paper': { due: 200 }, 'a::problem': { mastered: true } }),
  }, 100);
  assert.deepEqual(rows.map((r) => r.key), ['contest:c:id&review=0', 'lq::paper', 'a::problem']);
  assert.match(rows[0].href, /id=id%26review%3D0&review=1$/);
  assert.deepEqual(rows.map((r) => r.state), ['due', 'later', 'mastered']);
});
test('review follows original 1/3/7 day progression and resets without touching last', () => {
  let state = { last: 10 };
  for (const days of [1, 3, 7]) {
    state = advanceReview(state, 'master', 100);
    assert.equal(state.due, 100 + days * 86400000);
    assert.equal(state.last, 10);
  }
  state = advanceReview(state, 'master', 200);
  assert.equal(state.mastered, true);
  assert.equal(state.due, 0);
  assert.deepEqual(advanceReview(state, 'again', 300), { stage: 0, due: 300, last: 10, mastered: false, updatedAt: 300 });
});
