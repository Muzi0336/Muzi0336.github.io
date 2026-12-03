'use strict';

const fs = require('node:fs');
const scheduleApi = require('../contest-schedule.js');

const DAY_MS = 24 * 60 * 60 * 1000;
const HOT_HORIZON_DAYS = 14;
const WARM_HORIZON_DAYS = 90;
const SEASON_LEAD_DAYS = 60;
const SEASON_WARM_DAYS = 30;
const SEASON_START_GRACE_DAYS = 30;
const ACTIVE_STATE_RE = /(?:报名中|比赛中|提交中|公示中|进行中)$/;
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const BATCHES = ['active-morning', 'active-evening', 'dormant', 'unknown'];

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

function hasScheduledEvents(track) {
  return Boolean(track && track.schedule && Array.isArray(track.schedule.events) &&
    track.schedule.events.length);
}

function parseDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function seasonStartWindow(track, now) {
  const dates = eventDateValues(track).map(parseDate).filter(Boolean);
  if (!dates.length) return null;
  const earliest = dates.reduce((left, right) => left < right ? left : right);
  const currentYear = Number(shanghaiDate(now).slice(0, 4));
  for (const year of [currentYear, currentYear + 1]) {
    const candidate = new Date(earliest);
    candidate.setUTCFullYear(year);
    const start = new Date(candidate.getTime() - SEASON_LEAD_DAYS * DAY_MS);
    const warmAt = new Date(candidate.getTime() - SEASON_WARM_DAYS * DAY_MS);
    const end = new Date(candidate.getTime() + SEASON_START_GRACE_DAYS * DAY_MS);
    if (now >= start && now <= end) return { start, warmAt, end, candidate };
  }
  return null;
}

function trackCadence(track, now) {
  if (!track || track.placeholder === true) return { cadence: 'unknown', reason: 'placeholder-or-no-track' };
  const dates = eventDateValues(track);
  if (!dates.length) return hasScheduledEvents(track)
    ? { cadence: 'warm', reason: 'date-pending-events' }
    : { cadence: 'unknown', reason: 'no-dated-events' };
  const state = scheduleApi.getState(track, now);
  if (ACTIVE_STATE_RE.test(String(state.label || ''))) {
    return { cadence: 'hot', reason: 'active-' + state.key };
  }
  if (state.nextAt) {
    const days = (state.nextAt.getTime() - now.getTime()) / DAY_MS;
    if (days <= HOT_HORIZON_DAYS) return { cadence: 'hot', reason: 'upcoming-' + Math.max(0, Math.ceil(days)) + 'd' };
    if (days <= WARM_HORIZON_DAYS) return { cadence: 'warm', reason: 'upcoming-' + Math.max(0, Math.ceil(days)) + 'd' };
  }
  const season = seasonStartWindow(track, now);
  if (season && now >= season.warmAt) return { cadence: 'warm', reason: 'season-start-warm-30d' };
  if (season) return { cadence: 'season-start', reason: 'historical-start-window' };
  if (state.ended) return { cadence: 'cold', reason: 'cycle-ended' };
  return { cadence: 'cold', reason: 'outside-active-horizon' };
}

function sourceCoverage(config, sourceId) {
  return (config.coverage || []).filter((entry) =>
    entry && Array.isArray(entry.sourceIds) && entry.sourceIds.includes(sourceId));
}

const PRIORITY = ['hot', 'warm', 'season-start', 'unknown', 'cold'];

function strongestDecision(decisions) {
  return decisions.slice().sort((left, right) =>
    PRIORITY.indexOf(left.cadence) - PRIORITY.indexOf(right.cadence))[0] || {
    cadence: 'unknown', reason: 'no-coverage'
  };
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
    const selected = strongestDecision(decisions);
    return {
      id: source.id,
      tier: source.tier || 'primary',
      cadence: selected.cadence,
      reason: selected.reason,
      contests: decisions.map((decision) => decision.contestId + ':' + decision.trackId)
    };
  }).sort((left, right) => left.id.localeCompare(right.id));

  const weekly = rows.filter((row) => row.cadence === 'cold' || row.cadence === 'unknown');
  weekly.forEach((row, indexValue) => { row.weekday = indexValue % 7; });
  const today = weekdayIndex(now);
  const hot = rows.filter((row) => row.cadence === 'hot');
  const warm = rows.filter((row) => row.cadence === 'warm');
  const warmMorning = warm.filter((_, indexValue) => indexValue % 2 === 0);
  const warmEvening = warm.filter((_, indexValue) => indexValue % 2 === 1);
  const activeMorning = hot.concat(warmMorning);
  const activeEvening = hot.concat(warmEvening);
  const seasonStart = rows.filter((row) => row.cadence === 'season-start');
  const dormant = seasonStart.concat(weekly.filter((row) => row.weekday === today));
  const selectedByBatch = {
    'active-morning': activeMorning.map((row) => row.id),
    'active-evening': activeEvening.map((row) => row.id),
    dormant: dormant.map((row) => row.id),
    unknown: rows.filter((row) => row.cadence === 'unknown').map((row) => row.id)
  };
  const selected = new Set(selectedByBatch[opts.batch || 'active-morning'] || []);
  rows.forEach((row) => { row.selected = selected.has(row.id); });
  const weeklyByDay = WEEKDAYS.map((_, day) =>
    weekly.filter((row) => row.weekday === day).map((row) => row.id));
  const byCadence = (cadence) => rows.filter((row) => row.cadence === cadence).map((row) => row.id);
  return {
    schemaVersion: 2,
    generatedAt: now.toISOString(),
    shanghaiDate: shanghaiDate(now),
    weekday: today,
    weekdayLabel: WEEKDAYS[today],
    batch: opts.batch || 'active-morning',
    hotHorizonDays: HOT_HORIZON_DAYS,
    warmHorizonDays: WARM_HORIZON_DAYS,
    seasonLeadDays: SEASON_LEAD_DAYS,
    batches: {
      activeMorning: selectedByBatch['active-morning'],
      activeEvening: selectedByBatch['active-evening'],
      dormant: selectedByBatch.dormant,
      unknown: selectedByBatch.unknown
    },
    hot: byCadence('hot'),
    warm: byCadence('warm'),
    seasonStart: byCadence('season-start'),
    cold: byCadence('cold'),
    unknown: byCadence('unknown'),
    weeklyByDay,
    selectedSourceIds: [...selected].sort(),
    counts: {
      total: rows.length,
      hot: byCadence('hot').length,
      warm: byCadence('warm').length,
      seasonStart: seasonStart.length,
      cold: byCadence('cold').length,
      unknown: byCadence('unknown').length,
      weekly: weekly.length,
      todayWeekly: weeklyByDay[today].length,
      activeMorning: selectedByBatch['active-morning'].length,
      activeEvening: selectedByBatch['active-evening'].length,
      warmMorning: warmMorning.length,
      warmEvening: warmEvening.length,
      dormantToday: selectedByBatch.dormant.length,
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
  HOT_HORIZON_DAYS,
  WARM_HORIZON_DAYS,
  SEASON_LEAD_DAYS,
  SEASON_WARM_DAYS,
  SEASON_START_GRACE_DAYS,
  WEEKDAYS,
  BATCHES,
  shanghaiDate,
  weekdayIndex,
  seasonStartWindow,
  hasScheduledEvents,
  trackCadence,
  buildSourceSchedule,
  filterSourceConfig,
  readSchedule
};
