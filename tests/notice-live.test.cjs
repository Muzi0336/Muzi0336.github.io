'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const collector = require(path.join(root, 'assets', 'notices', '_build', 'collector.cjs'));
const sources = require(path.join(root, 'assets', 'notices', '_build', 'source-config.cjs'));

test('live official NCCCu homepage exposes structured registration and exam dates',
  { skip: process.env.NOTICE_LIVE_TESTS !== '1' },
  async () => {
    const source = sources.loadSourceConfig().sources.find((item) =>
      item.id === 'ncccu-2026');
    const response = await fetch(source.url, {
      headers: { 'User-Agent': 'zyyc-notice-collector/1.0' }
    });
    assert.equal(response.ok, true);
    const parsed = collector.parseNcccuHomepage(await response.text(), {
      url: source.url
    });
    assert.ok(parsed.factRecords.length >= 4);
    assert.equal(parsed.factRecords.every((record) =>
      record.evidence.verification.status === 'single-source'), true);
  });
