'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const collector = require(path.join(root, 'assets', 'notices', '_build', 'collector.cjs'));
const sources = require(path.join(root, 'assets', 'notices', '_build', 'source-config.cjs'));

test('live expanded Lanqiao sources preserve API windows and uncertain month precision',
  { skip: process.env.NOTICE_LIVE_SOURCES !== '1' },
  async () => {
    const config = sources.loadSourceConfig();
    for (const id of ['lanqiao-ai-api', 'lanqiao-digital-api']) {
      const source = config.sources.find((entry) => entry.id === id);
      const result = await collector.collectAll({
        sourceConfig: { ...config, sources: [source] },
        maxTotalMs: 25000, sourceTimeoutMs: 20000, downloadDocuments: false
      });
      assert.equal(result.failures.length, 0, JSON.stringify(result.failures));
      assert.deepEqual(result.items.map((item) => Number(item.officialId.replace('match-', ''))).sort(),
        source.extract.matchIds.slice().sort());
      for (const item of result.items) {
        assert.equal(item.factRecords.length, 2);
        assert.ok(item.factRecords.every((fact) => fact.phase === 'registration'));
        assert.ok(item.factRecords.every((fact) => fact.evidence.excerpt.includes('itemApply')));
        assert.equal(item.factRecords[0].trackId, source.extract.trackId);
      }
    }
    const source = config.sources.find((entry) => entry.id === 'lanqiao-design-source');
    const result = await collector.collectAll({
      sourceConfig: { ...config, sources: [source] },
      maxTotalMs: 25000, sourceTimeoutMs: 20000
    });
    assert.equal(result.failures.length, 0, JSON.stringify(result.failures));
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].factRecords.length, 0);
    assert.ok(result.items[0].review.reasons.includes('official-month-range-needs-review'));
  });

test('live official HTML sources report bounded extraction availability',
  { skip: process.env.NOTICE_LIVE_SOURCES !== '1' },
  async (t) => {
    const config = sources.loadSourceConfig();
    const failures = [];
    let extracted = 0;
    for (const sourceId of [
      'c4-bdc-2026',
      'cmit-2026',
      'cnsoftbei-2026'
    ]) {
      const source = config.sources.find((item) => item.id === sourceId);
      try {
        const fetched = await collector.fetchText(source.url, {
          allowedHosts: source.hosts,
          timeoutMs: 10000,
          fetchAttempts: 2,
          retryDelayMs: 100
        });
        const item = collector.parseGenericHtml(fetched.text, {
          url: source.url,
          sourceDefinition: source
        });
        assert.ok(item.factRecords.length > 0, 'produced no facts');
        extracted += 1;
      } catch (error) {
        failures.push(sourceId + ': ' + error.message);
      }
    }
    t.diagnostic('Source availability failures: ' + JSON.stringify(failures));
    assert.ok(extracted >= 3,
      'fewer than three official sources were available: ' + failures.join('; '));
  });

test('live MCM official notice page exposes its PDF attachment',
  { skip: process.env.NOTICE_LIVE_SOURCES !== '1' },
  async () => {
    const source = sources.loadSourceConfig().sources.find((item) =>
      item.id === 'mcm-2026');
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

test('live Sanchuang official JSON API extracts registration start only',
  { skip: process.env.NOTICE_LIVE_SOURCES !== '1' },
  async () => {
    const config = sources.loadSourceConfig();
    const source = config.sources.find((item) => item.id === 'sanchuang-api-2026');
    const captured = await collector.collectSanchuangApi({
      sourceDefinition: source,
      maxDetails: 10,
      maxBytes: source.limits.maxBytes,
      timeoutMs: 10000
    });
    const start = captured.items.find((item) =>
      item.officialId === '3chuang-notice-178');
    const registrationNotice = captured.items.find((item) =>
      item.officialId === '3chuang-notice-179');
    const organizer = captured.items.find((item) =>
      item.officialId === '3chuang-notice-180');
    assert.equal(start.factRecords.find((record) =>
      record.field === 'registrationStart').value, '2026-11-01');
    assert.equal(organizer, undefined, 'organizer notices are excluded before enrichment');
    assert.ok(registrationNotice.attachments.some((attachment) =>
      attachment.downloaded === true));
    assert.ok(registrationNotice.documents.length > 0);
  });
