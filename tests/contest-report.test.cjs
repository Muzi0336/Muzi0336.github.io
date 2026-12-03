'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
fs.mkdirSync(path.join(root, '.cache'), { recursive: true });
const reportApi = require(path.join(root, '.github', 'scripts', 'contest-report.cjs'));

test('unified contest report combines review, catalog, source status and retains 60 days', () => {
  const cache = fs.mkdtempSync(path.join(root, '.cache', 'contest-report-'));
  try {
    fs.writeFileSync(path.join(cache, 'review-report.json'), JSON.stringify({
      changes: [{
        id: 'change-1',
        title: 'Official notice',
        url: 'https://example.test/notice',
        fields: [{ field: 'status', from: 'old', to: 'new' }]
      }],
      failures: [{ sourceId: 'source-1', scope: 'source', message: 'offline' }]
    }));
    fs.writeFileSync(path.join(cache, 'catalog-gaps.json'), JSON.stringify({
      summary: { enabled: 3, disabled: 1, 'not-configured': 5 },
      integrity: { schedules: { ranged: 2 } }
    }));
    fs.writeFileSync(path.join(cache, 'source-status.json'), JSON.stringify({
      sources: [{ id: 'source-1', captureStatus: 'error' }]
    }));
    fs.writeFileSync(path.join(cache, 'source-discovery.json'), JSON.stringify({
      generatedAt: '2026-12-02T15:00:00.000Z', totalMissing: 5, attempted: 5,
      discovered: 2, unresolved: 3, results: [{
        contest: { documentId: 'analysis-2023-main', no: 6, name: '全国大学生电子设计竞赛' },
        status: 'candidate', selected: { url: 'https://nuedc.example.edu.cn/', title: '官网', score: 80 }
      }]
    }));
    fs.writeFileSync(path.join(cache, 'source-schedule.json'), JSON.stringify({
      generatedAt: '2026-12-02T15:05:00.000Z', shanghaiDate: '2026-12-03', weekdayLabel: '周四', batch: 'active',
      counts: { total: 7, hot: 2, warm: 1, seasonStart: 1, cold: 2, unknown: 1,
        weekly: 3, todayWeekly: 1, activeToday: 3, dormantToday: 2, todayTotal: 3 },
      weeklyByDay: [['a'], ['b'], ['c'], ['d'], [], ['e'], []]
    }));

    const report = reportApi.buildReport(cache, new Date('2026-12-03T00:00:00+08:00'));
    assert.equal(report.retentionDays, 60);
    assert.equal(report.generatedAt, '2026-12-02T16:00:00.000Z');
    assert.deepEqual(report.summary, {
      changes: 1,
      fieldChanges: 1,
      failures: 1,
      configuredSources: 1,
      enabledContests: 3,
      disabledContests: 1,
      unconfiguredContests: 5,
      discoveredSources: 2,
      unresolvedSources: 3,
      scheduledSources: 3,
      hotSources: 2,
      warmSources: 1,
      seasonStartSources: 1,
      coldSources: 2,
      unknownSources: 1
    });
    assert.equal(report.review.changes[0].id, 'change-1');
    assert.equal(report.catalog.summary.enabled, 3);
    assert.equal(report.sourceStatus.sources[0].id, 'source-1');
    assert.equal(report.sourceDiscovery.discovered, 2);
    assert.equal(report.sourceSchedule.counts.todayTotal, 3);
    assert.equal(report.review.sources, undefined);
    assert.equal(report.review.failures, undefined);
    assert.equal(report.sourceStatus.failures[0].message, 'offline');
    fs.writeFileSync(path.join(cache, 'contest-report.json'), JSON.stringify(report));
    const restored = require('../.github/scripts/notice-pr.cjs').reportBundle(path.join(cache, 'contest-report.json'));
    assert.equal(restored.report.failures[0].message, 'offline');
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('a failed collection still produces a unified report explaining missing inputs', () => {
  const cache = fs.mkdtempSync(path.join(root, '.cache', 'contest-report-failed-'));
  try {
    fs.writeFileSync(path.join(cache, 'review-report.json'), '{broken');
    const report = reportApi.buildReport(cache);
    assert.equal(report.inputStatus, 'incomplete');
    assert.deepEqual(report.inputIssues, [
      { input: 'review-report.json', reason: 'unreadable' },
      { input: 'catalog-gaps.json', reason: 'missing' },
      { input: 'source-status.json', reason: 'missing' }
    ]);
    assert.equal(report.retentionDays, 60);
    assert.deepEqual(report.review.changes, []);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});
