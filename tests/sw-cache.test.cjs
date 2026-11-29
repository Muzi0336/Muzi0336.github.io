'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const precacheMatch = sw.match(/const PRECACHE = \[([\s\S]*?)\];/);
const precache = precacheMatch
  ? Array.from(precacheMatch[1].matchAll(/'([^']+)'/g), (match) => match[1])
  : [];

test('service worker cache version and integration assets stay in sync', () => {
  assert.match(sw, /const CACHE = 'zyyc-static-v13';/);
  assert.doesNotMatch(sw, /zyyc-static-v12/);
  assert.ok(precache.includes('assets/js/local-records.js'));
  assert.ok(precache.includes('assets/js/hint-ladder.js?v=4'));
  assert.equal(precache.some((entry) => entry.includes('.cache')), false);
});

test('question pages reference the versioned hint ladder included in precache', () => {
  const pages = [
    'problems/contest/q.html',
    'problems/contest/cpp/q.html',
    'problems/contest/java/q.html',
    'problems/contest/python/q.html',
    'problems/algorithm/q.html'
  ];

  for (const page of pages) {
    const source = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(source, /assets\/js\/hint-ladder\.js\?v=4/, page);
    assert.doesNotMatch(source, /assets\/js\/hint-ladder\.js\?v=3/, page);
  }
});
