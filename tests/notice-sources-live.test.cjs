'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const collector = require(path.join(root, 'assets', 'notices', '_build', 'collector.cjs'));
const sources = require(path.join(root, 'assets', 'notices', '_build', 'source-config.cjs'));

test('live verified official HTML sources extract configured facts',
  { skip: process.env.NOTICE_LIVE_SOURCES !== '1' },
  async () => {
    const config = sources.loadSourceConfig();
    for (const sourceId of [
      'c4-bdc-official',
      'cmit-2026-official',
      'cnsoftbei-2026-official',
      'hitwh-cnsoftbei-2026-repost',
      'jlu-c4-gplt-2026'
    ]) {
      const source = config.sources.find((item) => item.id === sourceId);
      const response = await fetch(source.url, {
        headers: { 'User-Agent': 'zyyc-notice-collector/1.0' }
      });
      assert.equal(response.ok, true, sourceId + ' fetch failed');
      const item = collector.parseGenericHtml(await response.text(), {
        url: source.url,
        sourceDefinition: source
      });
      assert.ok(item.factRecords.length > 0, sourceId + ' produced no facts');
    }
  });

test('live MCM official notice page exposes its PDF attachment',
  { skip: process.env.NOTICE_LIVE_SOURCES !== '1' },
  async () => {
    const source = sources.loadSourceConfig().sources.find((item) =>
      item.id === 'mcm-2026-official');
    const response = await fetch(source.url, {
      headers: { 'User-Agent': 'zyyc-notice-collector/1.0' }
    });
    assert.equal(response.ok, true);
    const html = await response.text();
    assert.match(html, /第一次通知\.pdf/);
    const item = collector.parseGenericHtml(html, {
      url: source.url,
      sourceDefinition: source
    });
    assert.equal(item.explicitMatches[0].trackId, 'mcm-2026-main');
  });
