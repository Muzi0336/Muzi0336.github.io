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

function indexFor(trackFactory, count) {
  const contests = Array.from({ length: count || 9 }, (_, index) => ({
    id: 'contest-' + index,
    tracks: [{ id: 'track-' + index, schedule: trackFactory(index) }]
  }));
  return { contests };
}

test('cold sources are distributed across all seven dormant days', () => {
  const ended = { events: [{ start: '2025-06-01', end: '2025-07-01', status: 'active' }] };
  const report = schedule.buildSourceSchedule(config(9), indexFor(() => ended), {
    now: '2026-12-03T04:00:00.000Z', batch: 'dormant'
  });
  assert.equal(report.counts.hot, 0);
  assert.equal(report.counts.cold, 9);
  assert.equal(report.counts.weekly, 9);
  assert.deepEqual(report.weeklyByDay.map((day) => day.length), [2, 2, 1, 1, 1, 1, 1]);
  assert.equal(report.counts.dormantToday, report.weeklyByDay[report.weekday].length);
  assert.deepEqual(report.batches.activeMorning, []);
  assert.deepEqual(report.batches.activeEvening, []);
});

test('hot, warm, season-start, unknown and cold stay in the requested batches', () => {
  const report = schedule.buildSourceSchedule(config(5), indexFor((index) => {
    if (index === 0) return { events: [{ type: 'registration', start: '2026-07-20', end: '2026-08-20' }] };
    if (index === 1) return { events: [{ type: 'exam', start: '2026-10-01', end: '2026-10-02' }] };
    if (index === 2) return { events: [{ type: 'registration', start: '2025-09-15', end: '2025-10-01' }] };
    if (index === 3) return { events: [] };
    return { events: [{ start: '2025-01-01', end: '2025-02-01' }] };
  }, 5), { now: '2026-08-01T04:00:00.000Z', batch: 'active-morning' });
  assert.equal(report.counts.hot, 1);
  assert.equal(report.counts.warm, 1);
  assert.equal(report.counts.seasonStart, 1);
  assert.equal(report.counts.unknown, 1);
  assert.equal(report.counts.cold, 1);
  assert.deepEqual(new Set(report.batches.activeMorning.concat(report.batches.activeEvening)),
    new Set(['source-0', 'source-1']));
  assert.deepEqual(report.batches.activeMorning, ['source-0', 'source-1']);
  assert.deepEqual(report.batches.activeEvening, ['source-0']);
  assert.ok(report.batches.dormant.includes('source-2'));
  assert.equal(report.batches.activeMorning.includes('source-2'), false);
});

test('tracks with content but no parsed dates are warm instead of unknown', () => {
  const report = schedule.buildSourceSchedule(config(1), indexFor(() => ({
    events: [{ type: 'registration', label: '报名时间待公布', text: '具体时间另行通知' }]
  }), 1), { now: '2026-08-01T04:00:00.000Z', batch: 'active-morning' });
  assert.equal(report.sources[0].cadence, 'warm');
  assert.equal(report.sources[0].reason, 'date-pending-events');
  assert.deepEqual(report.batches.activeMorning, ['source-0']);
});

test('hot sources run in both active batches while warm sources are split evenly', () => {
  const active = { events: [{ type: 'registration', start: '2026-07-20', end: '2027-08-20' }] };
  const report = schedule.buildSourceSchedule(config(9), indexFor(() => active), {
    now: '2026-08-01T04:00:00.000Z', batch: 'active-morning'
  });
  assert.equal(report.counts.activeMorning, 9);
  assert.equal(report.counts.activeEvening, 9);
  assert.equal(report.counts.todayTotal, 9);
  const warm = { events: [{ type: 'exam', start: '2026-09-01', end: '2026-09-02' }] };
  const warmReport = schedule.buildSourceSchedule(config(9), indexFor(() => warm), {
    now: '2026-08-01T04:00:00.000Z', batch: 'active-morning'
  });
  assert.equal(warmReport.counts.hot, 0);
  assert.equal(warmReport.counts.warm, 9);
  assert.equal(warmReport.counts.warmMorning, 5);
  assert.equal(warmReport.counts.warmEvening, 4);
});

test('season-start becomes warm during the final 30 days before historical registration', () => {
  const historical = { events: [{ type: 'registration', start: '2025-09-15', end: '2025-10-01' }] };
  const sourceConfig = config(1);
  const index = indexFor(() => historical, 1);
  const early = schedule.buildSourceSchedule(sourceConfig, index, {
    now: '2026-08-01T04:00:00.000Z', batch: 'dormant'
  });
  assert.equal(early.sources[0].cadence, 'season-start');
  const warm = schedule.buildSourceSchedule(sourceConfig, index, {
    now: '2026-08-20T04:00:00.000Z', batch: 'active-morning'
  });
  assert.equal(warm.sources[0].cadence, 'warm');
  assert.equal(warm.sources[0].reason, 'season-start-warm-30d');
  assert.deepEqual(warm.batches.activeMorning, ['source-0']);
});

test('source filtering keeps only the selected batch', () => {
  const sourceConfig = config(5);
  const report = schedule.buildSourceSchedule(sourceConfig, indexFor((index) => {
    if (index === 0) return { events: [{ type: 'registration', start: '2026-07-20', end: '2026-08-20' }] };
    if (index === 1) return { events: [{ type: 'exam', start: '2026-10-01', end: '2026-10-02' }] };
    if (index === 2) return { events: [{ start: '2025-09-15', end: '2025-10-01' }] };
    return { events: [] };
  }, 5), { now: '2026-08-01T04:00:00.000Z', batch: 'dormant' });
  const filtered = schedule.filterSourceConfig(sourceConfig, report);
  assert.deepEqual(filtered.sources.map((source) => source.id), report.selectedSourceIds);
  assert.equal(filtered.coverage.length, report.selectedSourceIds.length);
  assert.ok(report.selectedSourceIds.includes('source-2'));
  assert.equal(report.selectedSourceIds.includes('source-0'), false);
});

test('manual unknown batch selects all sources without usable dates', () => {
  const report = schedule.buildSourceSchedule(config(3), indexFor(() => ({ events: [] }), 3), {
    now: '2026-08-01T04:00:00.000Z', batch: 'unknown'
  });
  assert.deepEqual(report.batches.unknown, ['source-0', 'source-1', 'source-2']);
  assert.equal(report.counts.todayTotal, 3);
  assert.equal(report.counts.cold, 0);
});
