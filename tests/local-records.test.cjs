'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const modulePath = path.resolve(__dirname, '..', 'assets', 'records', 'local-records.js');
const records = require(modulePath);

const EXPORTED_AT = '2026-11-29T08:00:00.000Z';

class MemoryStorage {
  constructor(entries) {
    this.data = new Map(entries || []);
    this.failWrites = new Map();
    this.failRemoves = new Map();
  }

  get length() {
    return this.data.size;
  }

  key(index) {
    return Array.from(this.data.keys())[index] ?? null;
  }

  getItem(key) {
    return this.data.has(key) ? this.data.get(key) : null;
  }

  setItem(key, value) {
    const failures = this.failWrites.get(key) || 0;
    if (failures > 0) {
      this.failWrites.set(key, failures - 1);
      throw new Error('simulated write failure: ' + key);
    }
    this.data.set(key, String(value));
  }

  removeItem(key) {
    const failures = this.failRemoves.get(key) || 0;
    if (failures > 0) {
      this.failRemoves.set(key, failures - 1);
      throw new Error('simulated remove failure: ' + key);
    }
    this.data.delete(key);
  }

  dump() {
    return Object.fromEntries(this.data.entries());
  }
}

function makeBackup(entries, exportedAt = EXPORTED_AT) {
  return {
    format: records.FORMAT,
    version: records.VERSION,
    exportedAt,
    entries
  };
}

function importEntries(storage, entries) {
  return records.importRecords(storage, makeBackup(entries));
}

function json(value) {
  return JSON.stringify(value);
}

test('export/import roundtrip preserves raw localStorage strings', () => {
  const answerRaw = '{ "q1" : {"k":"A","ok":true,"at":100} }';
  const cDraft = '#include <stdio.h>\nint main(void) { return 0; }\n';
  const lqDraft = 'def solve():\n    return 1\n';
  const source = new MemoryStorage([
    ['cquiz.ans.v1', answerRaw],
    ['cquiz.code.42', cDraft],
    ['lq.code.2023.paper.3142.cpp', lqDraft],
    [records.CONFIG_KEY, json({ apiKey: 'sk-must-not-export' })]
  ]);

  const exported = records.exportRecords(source, { clock: () => EXPORTED_AT });
  assert.equal(exported.ok, true);
  assert.equal(exported.keyCount, 3);
  assert.doesNotMatch(exported.text, /sk-must-not-export/);
  assert.doesNotMatch(exported.text, /contest\.ai\.config\.v1/);

  const target = new MemoryStorage();
  const imported = records.importRecords(target, exported.text);
  assert.equal(imported.ok, true);
  assert.equal(target.getItem('cquiz.ans.v1'), answerRaw);
  assert.equal(target.getItem('cquiz.code.42'), cDraft);
  assert.equal(target.getItem('lq.code.2023.paper.3142.cpp'), lqDraft);
});

test('timestamp conflicts keep ties, old imports, missing timestamps, and current invalid timestamps', () => {
  const storage = new MemoryStorage([
    ['cquiz.ans.v1', json({
      q1: { k: 'A', ok: true, at: 100 },
      q2: { k: 'B', ok: true, at: 200 },
      q3: { k: 'C', ok: false, at: true }
    })]
  ]);

  const result = importEntries(storage, {
    'cquiz.ans.v1': json({
      q1: { k: 'A', ok: true, at: 200 },
      q2: { k: 'B', ok: true, at: 100 },
      q3: { k: 'D', ok: true, at: 500 },
      q4: { k: 'E', ok: true, at: 300 }
    })
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.stats, { added: 1, updated: 1, retained: 2, skipped: 0 });
  const merged = JSON.parse(storage.getItem('cquiz.ans.v1'));
  assert.equal(merged.q1.at, 200);
  assert.equal(merged.q2.at, 200);
  assert.equal(merged.q3.at, true);
  assert.equal(merged.q3.k, 'C');
  assert.equal(merged.q4.k, 'E');
});

test('no-time preferences, profile, and hints preserve current leaves and supplement missing leaves', () => {
  const storage = new MemoryStorage([
    ['mistakes.preferences.v1', json({ hideAnswers: false, theme: 'dark' })],
    ['zyyc.profile.v1', json({ major: 'CS' })],
    ['hint.ladder.v1', json({ old: 1 })],
    ['hint.ladder.v2', json({ 'ctx-a': { level: 1, unlocked: false } })]
  ]);

  const result = importEntries(storage, {
    'mistakes.preferences.v1': json({ hideAnswers: true, compact: true }),
    'zyyc.profile.v1': json({ major: 'SE', grade: 'year-2' }),
    'hint.ladder.v1': json({ old: 2, added: 2 }),
    'hint.ladder.v2': json({
      'ctx-a': { level: 3, unlocked: true, extra: 'kept-import' },
      'ctx-b': { level: 1 }
    })
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.stats, { added: 5, updated: 0, retained: 5, skipped: 0 });
  assert.deepEqual(JSON.parse(storage.getItem('mistakes.preferences.v1')), {
    hideAnswers: false,
    theme: 'dark',
    compact: true
  });
  assert.deepEqual(JSON.parse(storage.getItem('zyyc.profile.v1')), {
    major: 'CS',
    grade: 'year-2'
  });
  assert.deepEqual(JSON.parse(storage.getItem('hint.ladder.v1')), { old: 1, added: 2 });
  assert.deepEqual(JSON.parse(storage.getItem('hint.ladder.v2')), {
    'ctx-a': { level: 1, unlocked: false, extra: 'kept-import' },
    'ctx-b': { level: 1 }
  });
});

test('arena merges drafts by problem and language, quizzes by question, and timestamp maps safely', () => {
  const storage = new MemoryStorage([
    ['arena.v1', json({
      status: { p1: 'reading' },
      book: { p1: 100 },
      lessons: { l1: 100 },
      quiz: { p1: { 0: 1 } },
      code: { p1: { cpp: 'current-cpp', py: '' } },
      wrong: { p1: true, p2: 100, p4: { at: 100, note: 'old' } }
    })]
  ]);

  const result = importEntries(storage, {
    'arena.v1': json({
      status: { p1: 'done', p2: 'reading' },
      book: { p1: 200, p2: 300 },
      lessons: { l1: 200, l2: 300 },
      quiz: { p1: { 0: 0, 1: 1 }, p2: { 0: 2 } },
      code: { p1: { cpp: 'new-cpp', java: 'new-java' }, p2: { cpp: 'other' } },
      wrong: { p1: 123, p2: 200, p3: true, p4: { at: 200, note: 'new' } }
    })
  });

  assert.equal(result.ok, true);
  const arena = JSON.parse(storage.getItem('arena.v1'));
  assert.equal(arena.status.p1, 'reading');
  assert.equal(arena.status.p2, 'reading');
  assert.equal(arena.book.p1, 200);
  assert.equal(arena.book.p2, 300);
  assert.equal(arena.lessons.l1, 200);
  assert.equal(arena.lessons.l2, 300);
  assert.equal(arena.quiz.p1['0'], 1);
  assert.equal(arena.quiz.p1['1'], 1);
  assert.equal(arena.quiz.p2['0'], 2);
  assert.equal(arena.code.p1.cpp, 'current-cpp');
  assert.equal(arena.code.p1.py, '');
  assert.equal(arena.code.p1.java, 'new-java');
  assert.equal(arena.code.p2.cpp, 'other');
  assert.equal(arena.wrong.p1, true);
  assert.equal(arena.wrong.p2, 200);
  assert.equal(arena.wrong.p3, true);
  assert.deepEqual(arena.wrong.p4, { at: 200, note: 'new' });
});

test('unknown arena scalar fields retain current values even when another field writes', () => {
  const storage = new MemoryStorage([
    ['arena.v1', json({
      status: {},
      foo: 'preserve',
      nested: { current: true }
    })]
  ]);
  const result = importEntries(storage, {
    'arena.v1': json({
      status: { p1: 'reading' },
      foo: 'do-not-replace',
      nested: { imported: true },
      newScalar: 'added'
    })
  });

  assert.equal(result.ok, true);
  const arena = JSON.parse(storage.getItem('arena.v1'));
  assert.equal(arena.foo, 'preserve');
  assert.deepEqual(arena.nested, { current: true, imported: true });
  assert.equal(arena.newScalar, 'added');
  assert.equal(arena.status.p1, 'reading');
});

test('raw cquiz, contest, and lq drafts preserve empty current strings and variable lq keys', () => {
  const storage = new MemoryStorage([
    ['cquiz.code.q1', ''],
    ['contest.code.cpp.paper.q2', 'current cpp'],
    ['lq.code.2023.paper.section.3142.cpp', '']
  ]);
  const key = 'lq.code.2023.第十四届.paper.with.dots.3142.python';
  assert.equal(records.isAllowedKey(key), true);

  const result = importEntries(storage, {
    'cquiz.code.q1': 'do not overwrite',
    'contest.code.cpp.paper.q2': 'new cpp',
    'lq.code.2023.paper.section.3142.cpp': 'new lq',
    'cquiz.code.q3': 'added c',
    'contest.code.java.paper.q4': 'added java',
    [key]: 'added dotted lq'
  });

  assert.equal(result.ok, true);
  assert.equal(result.stats.added, 3);
  assert.equal(result.stats.retained, 3);
  assert.equal(storage.getItem('cquiz.code.q1'), '');
  assert.equal(storage.getItem('contest.code.cpp.paper.q2'), 'current cpp');
  assert.equal(storage.getItem('lq.code.2023.paper.section.3142.cpp'), '');
  assert.equal(storage.getItem('cquiz.code.q3'), 'added c');
  assert.equal(storage.getItem('contest.code.java.paper.q4'), 'added java');
  assert.equal(storage.getItem(key), 'added dotted lq');
});

test('AI configuration credentials are excluded from export and cannot be injected by import', () => {
  const secret = 'sk-very-private';
  const source = new MemoryStorage([
    ['cquiz.ans.v1', json({ q1: { k: 'A', ok: true, at: 1 } })],
    [records.CONFIG_KEY, json({ apiKey: secret, baseUrl: 'https://example.test/v1' })]
  ]);

  const exported = records.exportRecords(source, { clock: () => EXPORTED_AT });
  assert.equal(exported.ok, true);
  assert.equal(Object.prototype.hasOwnProperty.call(exported.backup.entries, records.CONFIG_KEY), false);
  assert.doesNotMatch(exported.text, new RegExp(secret));

  const target = new MemoryStorage();
  const imported = importEntries(target, {
    [records.CONFIG_KEY]: json({ apiKey: secret }),
    'cquiz.ans.v1': json({ q2: { k: 'B', ok: false, at: 2 } })
  });
  assert.equal(imported.ok, true);
  assert.equal(target.getItem(records.CONFIG_KEY), null);
  assert.deepEqual(imported.excludedKeys, [records.CONFIG_KEY]);
  assert.equal(imported.ignoredKeys.some((item) => item.key === records.CONFIG_KEY), true);
});

test('malformed JSON, envelope, version, and recognized payloads reject without writes', () => {
  const original = json({ hideAnswers: false });
  const cases = [
    '{not json',
    { ...makeBackup({}), exportedAt: '' },
    makeBackup({}, 'not-a-date'),
    { ...makeBackup({}), format: 'other-format' },
    { ...makeBackup({}), version: 2 },
    { ...makeBackup({}), entries: [] },
    makeBackup({ 'cquiz.ans.v1': '{bad json' }),
    makeBackup({ 'cquiz.ans.v1': json({ q1: { k: 'A', ok: true, at: true } }) }),
    makeBackup({ 'cquiz.ans.v1': json({ q1: { k: 1, ok: true, at: 10 } }) }),
    makeBackup({ 'arena.v1': json({ code: { p1: { cpp: 4 } } }) }),
    makeBackup({ 'lq.seen': json({ q1: true }) })
  ];

  for (const input of cases) {
    const storage = new MemoryStorage([['mistakes.preferences.v1', original]]);
    const before = storage.dump();
    const result = records.importRecords(storage, input);
    assert.equal(result.ok, false);
    assert.deepEqual(storage.dump(), before);
  }
});

test('unknown keys are ignored and reported without being written', () => {
  const storage = new MemoryStorage();
  const result = importEntries(storage, {
    'unknown.record.v1': json({ anything: true }),
    'totally-unknown': 'raw value'
  });

  assert.equal(result.ok, true);
  assert.equal(result.ignoredKeys.length, 2);
  assert.equal(storage.getItem('unknown.record.v1'), null);
  assert.equal(storage.getItem('totally-unknown'), null);
  assert.deepEqual(result.stats, { added: 0, updated: 0, retained: 0, skipped: 0 });
});

test('prototype keys are rejected without polluting Object.prototype or imported maps', () => {
  delete Object.prototype.polluted;
  const text = json(makeBackup({
    'lq.seen': '{"__proto__":1,"constructor":1,"prototype":1,"safe":1}'
  }));
  const emptyStorage = new MemoryStorage();
  const existingStorage = new MemoryStorage([
    ['lq.seen', json({ existing: 1 })]
  ]);
  const emptyResult = records.importRecords(emptyStorage, text);
  const existingResult = records.importRecords(existingStorage, text);

  assert.equal(emptyResult.ok, false);
  assert.equal(existingResult.ok, false);
  assert.equal(emptyStorage.dump()['lq.seen'], undefined);
  assert.deepEqual(existingStorage.dump(), { 'lq.seen': json({ existing: 1 }) });
  assert.equal(Object.prototype.polluted, undefined);
});

test('write failure rolls back every touched key and reports rollback failure honestly', () => {
  const storage = new MemoryStorage([
    ['mistakes.preferences.v1', json({ hideAnswers: false })]
  ]);
  storage.failWrites.set('mistakes.preferences.v1', 1);
  const result = importEntries(storage, {
    'cquiz.code.new': 'new draft',
    'mistakes.preferences.v1': json({ hideAnswers: true, compact: true })
  });

  assert.equal(result.ok, false);
  assert.equal(result.stage, 'write');
  assert.equal(result.rollback.ok, true);
  assert.deepEqual(result.touchedKeys, ['cquiz.code.new']);
  assert.deepEqual(result.writtenKeys, []);
  assert.equal(storage.getItem('cquiz.code.new'), null);
  assert.equal(storage.getItem('mistakes.preferences.v1'), json({ hideAnswers: false }));

  const broken = new MemoryStorage([
    ['mistakes.preferences.v1', json({ hideAnswers: false })]
  ]);
  broken.failWrites.set('mistakes.preferences.v1', 1);
  broken.failRemoves.set('cquiz.code.new', 1);
  const brokenResult = importEntries(broken, {
    'cquiz.code.new': 'new draft',
    'mistakes.preferences.v1': json({ hideAnswers: true, compact: true })
  });

  assert.equal(brokenResult.ok, false);
  assert.equal(brokenResult.rollback.ok, false);
  assert.deepEqual(brokenResult.rollback.failedKeys, ['cquiz.code.new']);
  assert.deepEqual(brokenResult.touchedKeys, ['cquiz.code.new']);
  assert.deepEqual(brokenResult.writtenKeys, ['cquiz.code.new']);
  assert.equal(broken.getItem('cquiz.code.new'), 'new draft');
});

test('persistent failure on an unwritten key does not create a false rollback failure', () => {
  const storage = new MemoryStorage([
    ['mistakes.preferences.v1', json({ hideAnswers: false })]
  ]);
  storage.failWrites.set('mistakes.preferences.v1', 10);
  const result = importEntries(storage, {
    'cquiz.code.new': 'new draft',
    'mistakes.preferences.v1': json({ hideAnswers: true, compact: true })
  });

  assert.equal(result.ok, false);
  assert.equal(result.writeFailure.key, 'mistakes.preferences.v1');
  assert.equal(result.rollback.ok, true);
  assert.deepEqual(result.touchedKeys, ['cquiz.code.new']);
  assert.deepEqual(result.rollback.failedKeys, []);
  assert.deepEqual(result.writtenKeys, []);
  assert.equal(storage.getItem('cquiz.code.new'), null);
  assert.equal(storage.getItem('mistakes.preferences.v1'), json({ hideAnswers: false }));
});

test('review conflicts use updatedAt exclusively and never legacy last', () => {
  const storage = new MemoryStorage([
    ['mistakes.review.v1', json({
      newerImport: { stage: 1, due: 1, last: 9000, mastered: false, updatedAt: 100 },
      newerCurrent: { stage: 2, due: 2, last: 1, mastered: false, updatedAt: 300 },
      noUpdatedAt: { stage: 0, due: 0, last: 9000, mastered: false }
    })]
  ]);

  const result = importEntries(storage, {
    'mistakes.review.v1': json({
      newerImport: { stage: 2, due: 5, last: 1, mastered: false, updatedAt: 200 },
      newerCurrent: { stage: 3, due: 6, last: 999999, mastered: true, updatedAt: 200 },
      noUpdatedAt: { stage: 3, due: 7, last: 999999, mastered: true, updatedAt: 200 }
    })
  });

  assert.equal(result.ok, true);
  const review = JSON.parse(storage.getItem('mistakes.review.v1'));
  assert.equal(review.newerImport.stage, 2);
  assert.equal(review.newerCurrent.stage, 2);
  assert.equal(review.newerCurrent.last, 1);
  assert.equal(review.noUpdatedAt.stage, 0);
});

test('out-of-range timestamps are never treated as reliable or newer', () => {
  assert.equal(records.isTimestamp(1e100), false);
  const storage = new MemoryStorage([
    ['cquiz.ans.v1', json({
      q1: { k: 'A', ok: true, at: 1e100 }
    })]
  ]);
  const result = importEntries(storage, {
    'cquiz.ans.v1': json({
      q1: { k: 'B', ok: true, at: 200 }
    })
  });

  assert.equal(result.ok, true);
  assert.equal(result.stats.retained, 1);
  const answer = JSON.parse(storage.getItem('cquiz.ans.v1')).q1;
  assert.equal(answer.k, 'A');
  assert.equal(answer.at, 1e100);
});

test('stats count added, updated, retained, skipped, and ignored entries consistently', () => {
  const storage = new MemoryStorage([
    ['cquiz.ans.v1', json({
      q2: { k: 'B', ok: true, at: 100 },
      q3: { k: 'C', ok: true, at: 300 }
    })],
    ['mistakes.preferences.v1', 'not-json']
  ]);

  const result = importEntries(storage, {
    'cquiz.ans.v1': json({
      q1: { k: 'A', ok: true, at: 100 },
      q2: { k: 'B', ok: true, at: 200 },
      q3: { k: 'C', ok: true, at: 50 }
    }),
    'cquiz.code.new': 'draft',
    'mistakes.preferences.v1': json({ hideAnswers: true }),
    'unknown.record.v1': 'ignored'
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.stats, { added: 2, updated: 1, retained: 1, skipped: 1 });
  assert.equal(result.skippedKeys.length, 1);
  assert.equal(result.skippedKeys[0].key, 'mistakes.preferences.v1');
  assert.equal(result.ignoredKeys.length, 1);
  assert.equal(storage.getItem('mistakes.preferences.v1'), 'not-json');
  assert.equal(storage.getItem('unknown.record.v1'), null);
});
