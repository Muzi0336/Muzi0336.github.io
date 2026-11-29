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

test('contest review pages isolate answers, hints, resets, and navigation', () => {
  const pages = [
    'problems/contest/q.html',
    'problems/contest/cpp/q.html',
    'problems/contest/java/q.html',
    'problems/contest/python/q.html'
  ];

  for (const page of pages) {
    const source = read(page);
    assert.match(source, /hints\/hint-ladder\.js\?v=4/, page);
    assert.match(source, /const REVIEW_MODE = params\.get\('review'\) === '1'/, page);
    assert.match(source, /function saveAns\(id, rec\) \{\s*if \(REVIEW_MODE\) return;/, page);
    assert.match(source, /let rec = REVIEW_MODE \? reviewAnswer : loadAns\(\)\[q\.id\]/, page);
    assert.match(source, /if \(REVIEW_MODE\) \{\s*rec = null;[\s\S]*?window\.__contestLadder\.reset\(\)/, page);
    assert.match(source, /ephemeral: REVIEW_MODE/, page);
    assert.match(source, /href="\$\{questionHref\(prev\.id\)\}"/, page);
    assert.match(source, /href="\$\{questionHref\(next\.id\)\}"/, page);
    assert.match(source, /e\.key === 'ArrowLeft' && prev\) location\.href = questionHref\(prev\.id\)/, page);
    assert.match(source, /REVIEW_MODE \? 'disabled' : ''/, page);
  }
});

test('contest answer saves are no-ops only in review mode', () => {
  const pages = [
    'problems/contest/q.html',
    'problems/contest/cpp/q.html',
    'problems/contest/java/q.html',
    'problems/contest/python/q.html'
  ];

  for (const page of pages) {
    const source = read(page);
    const { values, api: localStorage } = storageFrom([]);
    const context = {
      ANS_KEY: 'answers',
      REVIEW_MODE: true,
      localStorage
    };
    vm.createContext(context);
    vm.runInContext([
      'function loadAns() { try { return JSON.parse(localStorage.getItem(ANS_KEY) || "{}"); } catch (e) { return {}; } }',
      extractFunction(source, 'saveAns'),
      'result = { saveAns };'
    ].join('\n'), context, { filename: page });

    context.result.saveAns('q1', { k: 'A' });
    assert.equal(values.has('answers'), false, page + ' review write');

    context.REVIEW_MODE = false;
    context.result.saveAns('q1', { k: 'A' });
    assert.deepEqual(JSON.parse(values.get('answers')), { q1: { k: 'A' } }, page + ' normal write');
  }
});

test('algorithm and lanqiao review modes preserve navigation and temporary quiz state', () => {
  const algorithm = read('problems/algorithm/q.html');
  assert.match(algorithm, /const REVIEW_MODE = A\.qp\('review'\) === '1'/);
  assert.match(algorithm, /let qState = REVIEW_MODE \? \{\} : \(A\.state\.quiz\[p\.id\] \|\| \{\}\)/);
  assert.match(algorithm, /if \(REVIEW_MODE\) \{\s*qState\[qi\] = oi;\s*\} else \{\s*A\.state\.quiz\[p\.id\]/);
  assert.match(algorithm, /ephemeral: REVIEW_MODE/);
  assert.match(algorithm, /重新自测/);
  assert.match(algorithm, /window\.__deriveLadder\.reset\(\)/);
  assert.match(algorithm, /href="\$\{questionHref\(x\.id\)\}"/);
  assert.match(algorithm, /e\.key === 'ArrowRight' && next\) location\.href = questionHref\(next\.id\)/);

  const lanqiao = read('problems/lanqiao/problem.html');
  assert.match(lanqiao, /var reviewMode = LQ\.qs\('review'\) === '1'/);
  assert.match(lanqiao, /var qs = \(paper \? .* : ''\) \+ reviewQuery/);
  assert.match(lanqiao, /at: Date\.now\(\)/);
  assert.match(lanqiao, /wrongBtn\.disabled = reviewMode/);
});

test('inline scripts in the changed HTML pages parse', () => {
  const pages = [
    'tools/mistakes/index.html',
    'problems/contest/q.html',
    'problems/contest/cpp/q.html',
    'problems/contest/java/q.html',
    'problems/contest/python/q.html',
    'problems/algorithm/q.html',
    'problems/lanqiao/problem.html'
  ];

  for (const page of pages) {
    const source = read(page);
    const scripts = Array.from(source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi));
    scripts.forEach((match, index) => {
      assert.doesNotThrow(
        () => new vm.Script(match[1], { filename: page + '#inline-' + index }),
        page + ' inline script ' + index
      );
    });
  }
});


// Run the real editor handlers with a small DOM/timer adapter, without a browser.
class EditorElement extends FakeElement {
  constructor() {
    super();
    this.value = '';
    this.selectionStart = this.selectionEnd = 0;
    this.style = {};
    this.dataset = {};
    this.clientWidth = 600;
    this.parentNode = this;
  }
  focus() {}
  appendChild() {}
  remove() {}
  getBoundingClientRect() { return { top: 0, left: 0 }; }
  fire(type, extra = {}) {
    assert.equal(typeof this.listeners[type], 'function', 'missing handler: ' + type);
    this.listeners[type]({ target: this, preventDefault() {}, ...extra });
  }
}

function editorHarness(entries) {
  const { values, api } = storageFrom(entries);
  const accesses = [];
  const localStorage = Object.fromEntries(Object.entries(api).map(([name, fn]) => [name, (...args) => {
    accesses.push([name, ...args]);
    return fn(...args);
  }]));
  let nodes = new Map();
  const get = (id) => {
    if (!nodes.has(id)) nodes.set(id, new EditorElement());
    return nodes.get(id);
  };
  const languages = ['cpp', 'c', 'py'].map(lang => {
    const button = new EditorElement();
    button.dataset.lang = lang;
    return button;
  });
  const mount = new EditorElement();
  Object.defineProperty(mount, 'innerHTML', {
    set() { nodes = new Map(); },
    get() { return ''; }
  });
  mount.querySelector = selector => get(selector.slice(1));
  mount.querySelectorAll = selector => selector === '#edLangs button' ? languages : [];
  let nextTimer = 0;
  const pending = new Map();
  const context = {
    localStorage, window: {}, confirm: () => true,
    getComputedStyle: () => ({ lineHeight: '18' }),
    document: {
      getElementById: get,
      createElement: () => new EditorElement()
    },
    setTimeout(fn) { pending.set(++nextTimer, fn); return nextTimer; },
    clearTimeout(id) { pending.delete(id); }
  };
  vm.createContext(context);
  return {
    values, accesses, context, get, mount,
    run(code, file) { vm.runInContext(code, context, { filename: file }); },
    type(id, text) {
      const ed = get(id);
      ed.value = text;
      ed.selectionStart = ed.selectionEnd = text.length;
      ed.fire('input');
    },
    flush() {
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach(fn => fn());
    },
    switchLanqiao(lang) {
      languages.find(button => button.dataset.lang === lang).fire('click');
    }
  };
}

const contestPages = [
  ['problems/contest/q.html', 'cquiz.code.'],
  ['problems/contest/cpp/q.html', 'contest.code.cpp.'],
  ['problems/contest/java/q.html', 'contest.code.java.'],
  ['problems/contest/python/q.html', 'contest.code.python.']
];

for (const [page, prefix] of contestPages) {
  test(page + ': review editor starts blank and isolates typing, completion, keys and clear', () => {
    const source = read(page);
    const h = editorHarness([[prefix + 'q1', 'historical code'], ['answers', '{"q1":{"k":"A"}}']]);
    const before = [...h.values];
    Object.assign(h.context, {
      REVIEW_MODE: true, CODE_PREFIX: prefix, q: { id: 'q1' },
      $: selector => h.get(selector.slice(1))
    });
    h.run(source.slice(source.indexOf('const KEYWORDS ='), source.indexOf('// ---------- 复制')) + '\ninitEditor();', page);
    assert.equal(h.get('ed').value, '');
    h.type('ed', 'ret');
    h.get('ed').fire('keydown', { key: 'Enter' });
    assert.equal(h.get('ed').value, 'return');
    h.flush();
    h.get('ed').fire('keydown', { key: 'Tab' });
    h.get('ed').fire('keydown', { key: '(' });
    h.flush();
    h.type('ed', '123'); // Also clear while a delayed save is pending.
    h.get('edClear').fire('click');
    h.flush();
    assert.equal(h.get('ed').value, '');
    assert.match(h.get('edState').textContent, /仅本页暂存/);
    assert.deepEqual([...h.values], before);
    assert.deepEqual(h.accesses, [], 'review editor must never access persistent drafts');
  });

  test(page + ': normal editor still loads, saves and clears persistent drafts', () => {
    const source = read(page);
    const h = editorHarness([[prefix + 'q1', 'historical code']]);
    Object.assign(h.context, {
      REVIEW_MODE: false, CODE_PREFIX: prefix, q: { id: 'q1' },
      $: selector => h.get(selector.slice(1))
    });
    h.run(source.slice(source.indexOf('const KEYWORDS ='), source.indexOf('// ---------- 复制')) + '\ninitEditor();', page);
    assert.equal(h.get('ed').value, 'historical code');
    h.type('ed', '123'); h.flush();
    assert.equal(h.values.get(prefix + 'q1'), '123');
    h.get('edClear').fire('click'); h.flush();
    assert.equal(h.values.get(prefix + 'q1'), '');
  });
}

function algorithmEditor(review) {
  const page = 'problems/algorithm/q.html';
  const source = read(page);
  const h = editorHarness([['arena.v1', JSON.stringify({ code: { q1: { cpp: 'old cpp', python: 'old python' } }, quiz: { q1: { 0: 2 } } })]]);
  // Exercise the actual arena storage methods as well as the editor handlers.
  h.run(read('problems/algorithm/assets/arena.js'), 'problems/algorithm/assets/arena.js');
  h.context.A = h.context.window.A;
  h.context.p = { id: 'q1' };
  h.context.REVIEW_MODE = review;
  h.get('edLang').value = 'cpp';
  h.run(source.slice(source.indexOf('const KW ='), source.indexOf('// 自测选择')), page);
  h.switchAlgorithm = lang => { h.get('edLang').value = lang; h.get('edLang').fire('change'); };
  return h;
}

for (const review of [true, false]) {
  test('algorithm editor: language switching, delayed saves, completion and clear (' + (review ? 'review' : 'normal') + ')', () => {
    const h = algorithmEditor(review);
    const beforeStorage = [...h.values];
    const beforeArena = JSON.stringify(h.context.A.state);
    assert.equal(h.get('edText').value, review ? '' : 'old cpp');
    h.type('edText', '111'); // Switch before debounce fires: save under OLD language.
    h.switchAlgorithm('python');
    assert.equal(h.get('edText').value, review ? '' : 'old python');
    h.type('edText', '222'); h.flush();
    h.switchAlgorithm('cpp');
    assert.equal(h.get('edText').value, '111');
    h.flush();
    assert.equal(h.get('edText').value, '111');
    h.type('edText', 'ret');
    h.get('edText').fire('keydown', { key: 'Enter' });
    assert.equal(h.get('edText').value, 'return');
    h.flush();
    h.switchAlgorithm('python');
    assert.equal(h.get('edText').value, '222');
    h.get('edClear').fire('click'); h.flush();
    h.switchAlgorithm('cpp');
    assert.equal(h.get('edText').value, 'return');
    h.switchAlgorithm('python');
    assert.equal(h.get('edText').value, '');
    if (review) {
      assert.deepEqual([...h.values], beforeStorage);
      assert.equal(JSON.stringify(h.context.A.state), beforeArena);
      assert.deepEqual(h.accesses.filter(([method]) => method !== 'getItem'), []);
      assert.equal(algorithmEditor(true).get('edText').value, '', 'new review loses temporary drafts');
    } else {
      const saved = JSON.parse(h.values.get('arena.v1'));
      assert.deepEqual(saved.code.q1, { cpp: 'return', python: '' });
      assert.deepEqual(saved.quiz.q1, { 0: 2 });
    }
  });
}

function lanqiaoEditor(ephemeral) {
  const h = editorHarness([
    ['lq.code.q1.cpp', 'old cpp'], ['lq.code.q1.py', 'old python'], ['unrelated', 'unchanged']
  ]);
  h.run(read('problems/lanqiao/assets/exam.js'), 'problems/lanqiao/assets/exam.js');
  const options = { mount: h.mount, key: 'q1', lang: 'cpp' };
  if (ephemeral) options.ephemeral = true;
  h.context.window.LQ.mountEditor(options);
  return h;
}

for (const ephemeral of [true, false]) {
  test('lanqiao editor: language switching, delayed saves, template, completion and clear (' + (ephemeral ? 'review' : 'normal') + ')', () => {
    const h = lanqiaoEditor(ephemeral);
    const before = [...h.values];
    assert.equal(h.get('ed').value, ephemeral ? '' : 'old cpp');
    h.type('ed', '111');
    h.switchLanqiao('py');
    assert.equal(h.get('ed').value, ephemeral ? '' : 'old python');
    h.type('ed', '222'); h.flush();
    h.switchLanqiao('cpp');
    assert.equal(h.get('ed').value, '111');
    h.flush();
    h.type('ed', 'ret'); h.get('ed').fire('keydown', { key: 'Enter' }); h.flush();
    assert.equal(h.get('ed').value, 'return');
    h.get('edSample').fire('click');
    const template = h.get('ed').value;
    assert.ok(template.includes('main'), 'C++ template inserted');
    h.switchLanqiao('py');
    assert.equal(h.get('ed').value, '222');
    h.type('ed', '333');
    h.get('edClear').fire('click'); h.flush();
    h.switchLanqiao('cpp');
    assert.equal(h.get('ed').value, template);
    h.switchLanqiao('py');
    assert.equal(h.get('ed').value, '');
    if (ephemeral) {
      assert.deepEqual([...h.values], before);
      assert.deepEqual(h.accesses, []);
      assert.equal(lanqiaoEditor(true).get('ed').value, '', 'new review loses temporary drafts');
    } else {
      assert.equal(h.values.get('lq.code.q1.cpp'), template);
      assert.equal(h.values.get('lq.code.q1.py'), '');
    }
  });
}

test('lanqiao problem opts into ephemeral editor and versions the shared script', () => {
  const source = read('problems/lanqiao/problem.html');
  assert.match(source, /assets\/exam\.js\?v=2/);
  assert.match(source, /LQ\.mountEditor\(\{[^}]*ephemeral: reviewMode/);
});
