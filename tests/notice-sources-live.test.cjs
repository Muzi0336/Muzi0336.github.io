'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const collector = require(path.join(root, 'assets', 'notices', '_build', 'collector.cjs'));
const sources = require(path.join(root, 'assets', 'notices', '_build', 'source-config.cjs'));
const crossCheck = require(path.join(root, 'assets', 'notices', '_build', 'cross-check.cjs'));

test('live official HTML sources report bounded extraction availability',
  { skip: process.env.NOTICE_LIVE_SOURCES !== '1' },
  async (t) => {
    const config = sources.loadSourceConfig();
    const failures = [];
    let extracted = 0;
    for (const sourceId of [
      'c4-bdc-2026',
      'cmit-2026',
      'cnsoftbei-2026',
      'hitwh-cnsoftbei-2026-repost',
      'jlu-c4-gplt-2026'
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

test('live CMIT and MCM secondary sources confirm independent national fields',
  { skip: process.env.NOTICE_LIVE_SOURCES !== '1' },
  async (t) => {
    const config = sources.loadSourceConfig();
    const sourceIds = [
      'cmit-ysu-2026',
      'cmit-hytc-2026',
      'mcm-nuaa-2026',
      'mcm-neepu-2026'
    ];
    const items = [];
    const failures = [];
    for (const sourceId of sourceIds) {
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
        items.push(item);
      } catch (error) {
        failures.push(sourceId + ': ' + error.message);
      }
    }
    t.diagnostic('Secondary source availability failures: ' + JSON.stringify(failures));
    const checked = crossCheck.applyCrossChecks({ items }, config).items;
    const cmit = checked.find((item) => item.sourceId === 'cmit-ysu-2026');
    const mcm = checked.find((item) => item.sourceId === 'mcm-nuaa-2026');
    const cmitRecord = cmit && cmit.factRecords.find((record) =>
      record.field === 'registrationEnd');
    const mcmRecord = mcm && mcm.factRecords.find((record) =>
      record.field === 'examStart');
    assert.equal(cmitRecord && cmitRecord.evidence.verification.status, 'confirmed');
    assert.equal(mcmRecord && mcmRecord.evidence.verification.status, 'confirmed');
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
    assert.equal(organizer.factRecords.length, 0);
    assert.equal(organizer.review.reasons.includes(
      'organizer-application-not-student-registration'), true);
    assert.ok(registrationNotice.attachments.some((attachment) =>
      attachment.downloaded === true));
    assert.ok(registrationNotice.documents.length > 0);
  });
