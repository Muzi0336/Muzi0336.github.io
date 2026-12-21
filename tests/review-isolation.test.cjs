'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

class FakeClassList {
  constructor() {
    this.values = new Set();
  }

  add(value) {
    this.values.add(value);
  }

  remove(value) {
    this.values.delete(value);
  }

  contains(value) {
    return this.values.has(value);
  }

  toggle(value, force) {
    const next = force === undefined ? !this.values.has(value) : !!force;
    if (next) this.values.add(value);
    else this.values.delete(value);
    return next;
  }
}

class FakeElement {
  constructor(className) {
    this.className = className || '';
    this.classList = new FakeClassList();
    this.attributes = {};
    this.disabled = false;
    this.listeners = {};
    this.textContent = '';
    this.steps = [];
    this.skip = null;
    this.note = null;
    this._innerHTML = '';
  }

  addEventListener(type, handler) {
    this.listeners[type] = handler;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return this.attributes[name];
  }

  set innerHTML(value) {
    this._innerHTML = String(value);
    if (this.className !== 'hint-root') return;
    const count = (this._innerHTML.match(/class="hl-step"/g) || []).length;
    this.steps = Array.from({ length: count }, () => {
      const step = new FakeElement('hl-step');
      step.button = new FakeElement('hl-step-btn');
      step.state = new FakeElement('hl-state');
      return step;
    });
    this.skip = new FakeElement('hl-skip');
    this.note = new FakeElement('hl-note');
  }

  get innerHTML() {
    return this._innerHTML;
  }

  querySelector(selector) {
    if (selector === '.hl-skip') return this.skip;
    if (selector === '.hl-note') return this.note;
    if (selector === '.hl-step-btn') return this.button || null;
    if (selector === '.hl-state') return this.state || null;
    return null;
  }

  querySelectorAll(selector) {
    if (selector === '.hl-step') return this.steps;
    return [];
  }
}

function storageFrom(entries) {
  const values = new Map(entries);
  return {
    values,
    api: {
      getItem(key) {
        return values.has(key) ? values.get(key) : null;
      },
      setItem(key, value) {
        values.set(key, String(value));
      },
      removeItem(key) {
        values.delete(key);
      }
    }
  };
}

function loadHintLadder(storage, query) {
  const context = {
    window: {},
    localStorage: storage,
    location: { pathname: '/problems/contest/q.html', search: query || '' }
  };
  vm.createContext(context);
  vm.runInContext(read('assets/hints/hint-ladder.js'), context, {
    filename: 'assets/hints/hint-ladder.js'
  });
  return context.window.HintLadder;
}

function extractFunction(source, name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'missing function ' + name);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) return source.slice(start, index + 1);
  }
  throw new Error('unterminated function ' + name);
}

test('ephemeral hint ladder ignores v1/v2 state and never writes or deletes', () => {
  const key = 'contest:C:2025-1';
  const originalV2 = JSON.stringify({
    [key]: { level: 3, unlocked: true, open: [0, 1, 2] },
    untouched: { level: 1 }
  });
  const originalV1 = JSON.stringify({ [key]: 2 });
  const { values, api: localStorage } = storageFrom([
    ['hint.ladder.v2', originalV2],
    ['hint.ladder.v1', originalV1]
  ]);
  const HintLadder = loadHintLadder(localStorage, '?id=2025-1&review=1');
  const rootElement = new FakeElement('hint-root');
  const ladder = HintLadder.mount(rootElement, {
    key,
    ephemeral: true,
    steps: [{ title: 'one' }, { title: 'two' }, { title: 'three' }]
  });

  assert.equal(ladder.isEphemeral(), true);
  assert.equal(ladder.level(), 0);
  assert.equal(ladder.isUnlocked(), false);

  ladder.open(1);
  assert.equal(ladder.level(), 1);
  ladder.unlock({ expand: true });
  assert.equal(ladder.isUnlocked(), true);
  ladder.reset();
  assert.equal(ladder.level(), 0);
  assert.equal(ladder.isUnlocked(), false);

  assert.equal(values.get('hint.ladder.v2'), originalV2);
  assert.equal(values.get('hint.ladder.v1'), originalV1);
});

test('non-ephemeral hint ladder still persists v2 state', () => {
  const key = 'algorithm:269';
  const { values, api: localStorage } = storageFrom([
    ['hint.ladder.v2', JSON.stringify({ [key]: { level: 1, unlocked: false, open: [] } })],
    ['hint.ladder.v1', '{}']
  ]);
  const HintLadder = loadHintLadder(localStorage);
  const ladder = HintLadder.mount(new FakeElement('hint-root'), {
    key,
    steps: [{ title: 'one' }, { title: 'two' }]
  });

  assert.equal(ladder.level(), 1);
  ladder.open(2);
  const saved = JSON.parse(values.get('hint.ladder.v2'));
  assert.equal(saved[key].level, 2);
});

test('wrong dates are Shanghai-local, strict about booleans, and never fall back to today', () => {
  const source = read('tools/mistakes/mistakes.js');
  const code = [
    extractFunction(source, 'asTimestamp'),
    extractFunction(source, 'formatWrongDate'),
    'result = { asTimestamp, formatWrongDate };'
  ].join('\n');
  const context = {};
  vm.createContext(context);
  vm.runInContext(code, context, { filename: 'tools/mistakes/mistakes.js' });

  assert.equal(context.result.formatWrongDate(undefined), '日期未记录');
  assert.equal(context.result.formatWrongDate('not-a-time'), '日期未记录');
  assert.equal(context.result.formatWrongDate(true), '日期未记录');
  assert.equal(context.result.formatWrongDate(false), '日期未记录');
  assert.equal(
    context.result.formatWrongDate(Date.parse('2026-11-28T16:00:00.000Z')),
    '做错于 2026.11.29'
  );
});

test('review schedule timestamps preserve updatedAt and only mutate it on schedule changes', () => {
  const source = read('tools/mistakes/mistakes.js');
  const code = [
    extractFunction(source, 'asTimestamp'),
    extractFunction(source, 'reviewOf'),
    extractFunction(source, 'setReview'),
    'result = { reviewOf, setReview };'
  ].join('\n');
  const reviewAll = {
    'contest:c:q1': {
      stage: 1,
      due: 100,
      last: 111,
      updatedAt: '1700000000000',
      mastered: false
    }
  };
  const saves = [];
  const context = {
    reviewAll,
    DAY: 86400000,
    REVIEW_KEY: 'mistakes.review.v1',
    save(key, value) {
      saves.push({ key, value: JSON.parse(JSON.stringify(value)) });
    }
  };
  vm.createContext(context);
  vm.runInContext(code, context, { filename: 'tools/mistakes/mistakes.js' });

  const before = context.result.reviewOf('contest:c:q1');
  assert.equal(before.updatedAt, 1700000000000);
  assert.equal(before.last, 111);

  context.result.setReview('contest:c:q1', 'seen');
  assert.equal(context.reviewAll['contest:c:q1'].updatedAt, 1700000000000);
  assert.ok(context.reviewAll['contest:c:q1'].last > 111);

  context.result.setReview('contest:c:q1', 'master');
  assert.ok(context.reviewAll['contest:c:q1'].updatedAt > 1700000000000);
  assert.equal(context.reviewAll['contest:c:q1'].stage, 2);
  assert.equal('reviewedAt' in context.reviewAll['contest:c:q1'], false);
  assert.equal(saves.at(-1).key, 'mistakes.review.v1');
});

test('notebook preferences, links, and answer evidence follow the shared contract', () => {
  const source = read('tools/mistakes/mistakes.js');
  const page = read('tools/mistakes/index.html');

  assert.match(source, /mistakes\.preferences\.v1/);
  assert.match(source, /typeof savedPreferences\.hideAnswers === 'boolean' \? savedPreferences\.hideAnswers : true/);
  assert.match(source, /save\(PREFERENCES_KEY, \{ hideAnswers \}\)/);
  assert.match(source, /!hideAnswers && item\.evidence/);
  assert.match(page, /href="\.\.\/\.\.\/tools\/settings\/index\.html#data"/);
  assert.match(source, /formatWrongDate\(item\.wrongAt\)/);
  assert.match(source, /wrongAt:rec\.at/);
  assert.match(source, /wrongAt:p\.at/);
  assert.match(source, /wrongAt:arena\.wrong\[p\.id\]/);
  assert.match(source, /\+ '&review=1'/);
  assert.doesNotMatch(source, /reviewedAt/);
});

test('contest and algorithm problem pages use native practice routes', () => {
  const retired = [
    'problems/contest/q.html',
    'problems/contest/cpp/q.html',
    'problems/contest/java/q.html',
    'problems/contest/python/q.html',
    'problems/algorithm/q.html'
  ];
  for (const page of retired) assert.equal(fs.existsSync(path.join(root, page)), false, page);
  for (const page of [
    'web/src/pages/problems/contest/q.astro',
    'web/src/pages/problems/contest/cpp/q.astro',
    'web/src/pages/problems/contest/java/q.astro',
    'web/src/pages/problems/contest/python/q.astro',
    'web/src/pages/problems/algorithm/q.astro'
  ]) {
    const source = read(page);
    assert.match(source, /PracticeShell/, page);
    assert.match(source, /hints\/hint-ladder\.js\?v=4/, page);
  }
  assert.match(read('web/src/components/PracticeShell.astro'), /<PracticeDesk client:only="vue" \/>/);
});

test('lanqiao problem page uses the native practice desk instead of the legacy source page', () => {
  assert.equal(fs.existsSync(path.join(root, 'problems/lanqiao/problem.html')), false);
  const source = read('web/src/pages/problems/lanqiao/problem.astro');
  assert.match(source, /<PracticeDesk client:only="vue" \/>/);
  assert.match(source, /id="practice-host"/);
  assert.doesNotMatch(source, /exam\.js|practice-ready|practiceQuestion/);
});
