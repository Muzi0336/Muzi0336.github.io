import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateAnswerShard,
  validateAnswerCatalog,
  confidenceMeta,
  ANSWER_CONFIDENCES,
} from '../src/data/answers/schema.ts';

// 与 problems/lanqiao/data/answers/lq1018.js 同构的最小合法分片（verified-run，2 源）。
const validShard = () => ({
  id: 'lq1018',
  kind: 'result-fill',
  title: '美丽的 2',
  answer: '563',
  confidence: 'verified-run',
  source: [
    { aid: '1', author: '甲', lang: 'python', source: 'lanqiao', url: 'https://example/1', method: 'run' },
    { aid: '2', author: '乙', lang: 'cpp', source: 'lanqiao', url: 'https://example/2', method: 'run' },
  ],
  candidates: [{ answer: '563', runs: 2 }],
  updatedAt: '2026-12-21',
});

test('合法 verified-run 分片通过校验', () => {
  const r = validateAnswerShard(validShard());
  assert.equal(r.ok, true, r.errors.join('; '));
  assert.equal(r.answer.answer, '563');
});

test('合法 single-run 分片（1 源）通过', () => {
  const s = validShard();
  s.confidence = 'single-run';
  s.source = [s.source[0]];
  const r = validateAnswerShard(s);
  assert.equal(r.ok, true, r.errors.join('; '));
});

test('缺 id / 空 answer / 非法 confidence / source 非数组均报错', () => {
  assert.equal(validateAnswerShard({ ...validShard(), id: '' }).ok, false);
  assert.equal(validateAnswerShard({ ...validShard(), answer: '   ' }).ok, false);
  assert.equal(validateAnswerShard({ ...validShard(), confidence: 'guess' }).ok, false);
  assert.equal(validateAnswerShard({ ...validShard(), source: 'x' }).ok, false);
  assert.equal(validateAnswerShard(null).ok, false);
});

test('verified-run 少于 2 源、来源缺 aid/method 报错', () => {
  const one = validShard();
  one.source = [one.source[0]];
  assert.equal(validateAnswerShard(one).ok, false);

  const badMethod = validShard();
  badMethod.source[0].method = 'manual';
  assert.equal(validateAnswerShard(badMethod).ok, false);

  const noAid = validShard();
  delete noAid.source[1].aid;
  assert.equal(validateAnswerShard(noAid).ok, false);
});

test('single-run 零来源报错；manual/authorized 不强制来源', () => {
  const zero = validShard();
  zero.confidence = 'single-run';
  zero.source = [];
  assert.equal(validateAnswerShard(zero).ok, false);

  for (const conf of ['manual', 'authorized']) {
    const m = validShard();
    m.confidence = conf;
    m.source = [];
    assert.equal(validateAnswerShard(m).ok, true, conf);
  }
});

test('catalog count 与 items 不一致、缺字段报错；合法目录通过', () => {
  const catalog = {
    generated: '2026-12-21',
    count: 2,
    items: [
      { id: 'lq1018', kind: 'result-fill', answer: '563', confidence: 'verified-run', sources: 2 },
      { id: 'lq1019', kind: 'result-fill', answer: '20312088', confidence: 'verified-run', sources: 4 },
    ],
  };
  assert.equal(validateAnswerCatalog(catalog).ok, true);

  const mismatch = { ...catalog, count: 3 };
  assert.equal(validateAnswerCatalog(mismatch).ok, false);

  const badItem = { ...catalog, items: [{ id: '', answer: '1', confidence: 'verified-run' }] };
  assert.equal(validateAnswerCatalog(badItem).ok, false);
});

test('confidenceMeta 覆盖全部置信度并给出 tone', () => {
  for (const c of ANSWER_CONFIDENCES) {
    const meta = confidenceMeta(c);
    assert.ok(meta.label.length > 0, c);
    assert.ok(['ok', 'warn', 'bad', 'muted'].includes(meta.tone), c);
    assert.ok(meta.hint.length > 0, c);
  }
  assert.equal(confidenceMeta('verified-run').tone, 'ok');
  assert.equal(confidenceMeta('single-run').tone, 'warn');
  assert.equal(confidenceMeta('conflict').tone, 'bad');
});

test('合法 code-fill 分片（fill-cross + fills 结构）通过校验', () => {
  const shard = {
    id: 'lq410',
    kind: 'code-fill',
    title: '打印图形',
    answer: 'size/3',
    confidence: 'fill-cross',
    source: [
      { aid: '1', method: 'extract' },
      { aid: '2', method: 'extract' },
    ],
    fills: [
      {
        fam: 'c',
        starterIndex: 0,
        slots: [
          { slot: 0, confidence: 'fill-cross', top: [{ fill: 'size/3', votes: 3, aids: ['1', '2'] }] },
        ],
      },
    ],
    updatedAt: '2026-12-22',
  };
  const r = validateAnswerShard(shard);
  assert.equal(r.ok, true, r.errors.join('; '));
  assert.equal(r.answer.fills[0].slots[0].top[0].fill, 'size/3');
});

test('code-fill 缺 fills / 无有效候选 / 组缺 fam 均报错', () => {
  const base = {
    id: 'lq410',
    kind: 'code-fill',
    answer: 'x',
    confidence: 'fill-single',
    source: [{ aid: '1', method: 'extract' }],
  };
  assert.equal(validateAnswerShard({ ...base }).ok, false);

  const noTop = { ...base, fills: [{ fam: 'c', slots: [{ slot: 0, top: [] }] }] };
  assert.equal(validateAnswerShard(noTop).ok, false);

  const badFam = {
    ...base,
    fills: [{ slots: [{ slot: 0, top: [{ fill: 'a', votes: 1 }] }] }],
  };
  assert.equal(validateAnswerShard(badFam).ok, false);
});

test('fill-* 与 cross 置信度在枚举内且 confidenceMeta 给出 tone', () => {
  for (const c of ['fill-verified', 'fill-cross', 'fill-single', 'fill-conflict', 'cross']) {
    assert.ok(ANSWER_CONFIDENCES.includes(c), c);
    const m = confidenceMeta(c);
    assert.ok(m.label.length > 0 && ['ok', 'warn', 'bad', 'muted'].includes(m.tone), c);
  }
  assert.equal(confidenceMeta('fill-cross').tone, 'ok');
  assert.equal(confidenceMeta('fill-single').tone, 'warn');
  assert.equal(confidenceMeta('fill-conflict').tone, 'bad');
});
