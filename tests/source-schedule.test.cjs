'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const schedule = require('../assets/notices/_build/source-schedule.cjs');

function config(count) {
  return {
    sources: Array.from({ length: count }, (_, index) => ({ id: 'source-' + index, tier: 'primary' })),
    coverage: Array.from({ length: count }, (_, index) => ({
      contestId: 'contest-' + index, trackId: 'track-' + index,
      status: 'enabled', sourceIds: ['source-' + index], urls: ['https://example.test/' + index]
    }))
  };
}

function indexFor(trackFactory) {
  const contests = Array.from({ length: 9 }, (_, index) => ({
    id: 'contest-' + index,
    tracks: [{ id: 'track-' + index, schedule: trackFactory(index) }]
  }));
  return { contests };
}

test('weekly sources are distributed across all seven days with balanced counts', () => {
  const ended = { events: [{ start: '2025-01-01', end: '2025-02-01', status: 'active' }] };
  const report = schedule.buildSourceSchedule(config(9), indexFor(() => ended), {
    now: '2026-12-03T04:00:00.000Z'
  });
  assert.equal(report.counts.daily, 0);
  assert.equal(report.counts.weekly, 9);
  assert.deepEqual(report.weeklyByDay.map((day) => day.length), [2, 2, 1, 1, 1, 1, 1]);
  assert.equal(report.counts.todayTotal, report.weeklyByDay[report.weekday].length);
});

test('active and near-future tracks remain daily while no-date tracks use warm cadence', () => {
  const report = schedule.buildSourceSchedule(config(9), indexFor((index) => {
    if (index === 0) return { events: [{ type: 'registration', start: '2026-12-01', end: '2026-12-20' }] };
    if (index === 1) return { events: [{ type: 'exam', start: '2027-01-10', end: '2027-01-11' }] };
    return { events: [] };
  }), { now: '2026-12-03T04:00:00.000Z' });
  assert.equal(report.counts.daily, 2);
  assert.equal(report.counts.warm, 7);
  assert.equal(report.counts.weekly, 0);
  assert.ok(report.daily.includes('source-0'));
  assert.ok(report.daily.includes('source-1'));
  assert.ok(report.warmByDay.every((ids) => ids.length > 0));
});

test('source filtering keeps only the selected daily and weekday batch', () => {
  const sourceConfig = config(9);
  const ended = { events: [{ start: '2025-01-01', end: '2025-02-01', status: 'active' }] };
  const report = schedule.buildSourceSchedule(sourceConfig, indexFor(() => ended), {
    now: '2026-12-03T04:00:00.000Z'
  });
  const filtered = schedule.filterSourceConfig(sourceConfig, report);
  assert.deepEqual(filtered.sources.map((source) => source.id), report.selectedSourceIds);
  assert.equal(filtered.coverage.length, report.selectedSourceIds.length);
});
