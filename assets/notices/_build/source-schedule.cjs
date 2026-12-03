'use strict';

const fs = require('node:fs');
const path = require('node:path');
const scheduleApi = require('../contest-schedule.js');

const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_HORIZON_DAYS = 90;
const ACTIVE_KEYS = new Set(['registering', 'competing', 'submitting', 'announcement']);
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const WARM_WEEKDAYS = [0, 2, 4];

function shanghaiDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return map.year + '-' + map.month + '-' + map.day;
}

function weekdayIndex(value) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', weekday: 'short' })
    .format(value instanceof Date ? value : new Date(value));
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(name);
}

function contestIndex(contests) {
  const result = new Map();
  for (const contest of contests || []) {
    if (!contest || !contest.id) continue;
    const tracks = new Map();
    for (const track of contest.tracks || []) {
      if (track && track.id) tracks.set(String(track.id), track);
    }
    result.set(String(contest.id), { contest, tracks });
  }
  return result;
}

function eventDateValues(track) {
  const events = track && track.schedule && Array.isArray(track.schedule.events)
    ? track.schedule.events : [];
  const values = [];
  for (const event of events) {
    for (const key of ['start', 'end', 'at', 'date']) {
      if (event && event[key]) values.push(event[key]);
    }
  }
  return values;
}

function trackCadence(track, now) {
  if (!track || track.placeholder === true) return { cadence: 'weekly', reason: 'placeholder-or-no-track' };
  const state = scheduleApi.getState(track, now);
  if (ACTIVE_KEYS.has(state.key)) return { cadence: 'daily', reason: 'active-' + state.key };
  if (state.nextAt) {
    const days = (state.nextAt.getTime() - now.getTime()) / DAY_MS;
    if (days <= DAILY_HORIZON_DAYS) return { cadence: 'daily', reason: 'upcoming-' + Math.max(0, Math.ceil(days)) + 'd' };
  }
  const dates = eventDateValues(track);
  if (!dates.length) return { cadence: 'warm', reason: 'no-dated-events' };
  if (state.ended) return { cadence: 'weekly', reason: 'cycle-ended' };
  return { cadence: 'weekly', reason: 'outside-daily-horizon' };
}

function sourceCoverage(config, sourceId) {
  return (config.coverage || []).filter((entry) =>
    entry && Array.isArray(entry.sourceIds) && entry.sourceIds.includes(sourceId));
}

function buildSourceSchedule(config, index, options) {
  const opts = options || {};
  const now = opts.now instanceof Date ? opts.now : new Date(opts.now || Date.now());
  if (Number.isNaN(now.getTime())) throw new Error('source-schedule now is invalid');
  const contests = contestIndex(index && index.contests);
  const rows = (config.sources || []).filter((source) => source.enabled !== false).map((source) => {
    const coverage = sourceCoverage(config, source.id);
    const decisions = coverage.map((entry) => {
      const contest = contests.get(String(entry.contestId));
      const track = contest && contest.tracks.get(String(entry.trackId));
      return Object.assign({ contestId: entry.contestId, trackId: entry.trackId },
        trackCadence(track, now));
    });
    const daily = decisions.some((decision) => decision.cadence === 'daily');
    const warm = !daily && decisions.some((decision) => decision.cadence === 'warm');
    return {
      id: source.id,
      tier: source.tier || 'primary',
      cadence: daily ? 'daily' : warm ? 'warm' : 'weekly',
      reason: daily ? decisions.find((decision) => decision.cadence === 'daily').reason :
        warm ? decisions.find((decision) => decision.cadence === 'warm').reason :
        (decisions[0] && decisions[0].reason || 'no-coverage'),
      contests: decisions.map((decision) => decision.contestId + ':' + decision.trackId)
    };
  }).sort((left, right) => left.id.localeCompare(right.id));
  const weekly = rows.filter((row) => row.cadence === 'weekly');
  weekly.forEach((row, indexValue) => {
    row.weekday = indexValue % 7;
  });
  const warm = rows.filter((row) => row.cadence === 'warm');
  warm.forEach((row, indexValue) => {
    const offset = indexValue % 7;
    row.weekdays = WARM_WEEKDAYS.map((day) => (day + offset) % 7);
  });
  const today = weekdayIndex(now);
  const selected = new Set(rows.filter((row) =>
    row.cadence === 'daily' || row.cadence === 'warm' && row.weekdays.includes(today) ||
    row.cadence === 'weekly' && row.weekday === today).map((row) => row.id));
  rows.forEach((row) => { row.selected = selected.has(row.id); });
  const weeklyByDay = WEEKDAYS.map((_, day) =>
    weekly.filter((row) => row.weekday === day).map((row) => row.id));
  const warmByDay = WEEKDAYS.map((_, day) =>
    warm.filter((row) => row.weekdays.includes(day)).map((row) => row.id));
  return {
    schemaVersion: 1,
    generatedAt: now.toISOString(),
    shanghaiDate: shanghaiDate(now),
    weekday: today,
    weekdayLabel: WEEKDAYS[today],
    dailyHorizonDays: DAILY_HORIZON_DAYS,
    daily: rows.filter((row) => row.cadence === 'daily').map((row) => row.id),
    weeklyByDay,
    warmByDay,
    selectedSourceIds: [...selected].sort(),
    counts: {
      total: rows.length,
      daily: rows.filter((row) => row.cadence === 'daily').length,
      warm: warm.length,
      weekly: weekly.length,
      todayWarm: warmByDay[today].length,
      todayWeekly: weeklyByDay[today].length,
      todayTotal: selected.size
    },
    sources: rows
  };
}

function filterSourceConfig(config, schedule) {
  if (!schedule || !Array.isArray(schedule.selectedSourceIds)) return config;
  const selected = new Set(schedule.selectedSourceIds);
  return Object.assign({}, config, {
    sources: (config.sources || []).filter((source) => selected.has(source.id)),
    coverage: (config.coverage || []).filter((entry) =>
      Array.isArray(entry.sourceIds) && entry.sourceIds.some((id) => selected.has(id)))
  });
}

function readSchedule(file) {
  if (!file || !fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

module.exports = {
  DAY_MS,
  DAILY_HORIZON_DAYS,
  WEEKDAYS,
  WARM_WEEKDAYS,
  shanghaiDate,
  weekdayIndex,
  trackCadence,
  buildSourceSchedule,
  filterSourceConfig,
  readSchedule
};
