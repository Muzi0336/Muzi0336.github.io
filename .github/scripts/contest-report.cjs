'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const CACHE = path.join(ROOT, '.cache', 'notices');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function readJson(name, cache, issues) {
  const file = path.join(cache || CACHE, name);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    issues.push({ input: name, reason: error.code === 'ENOENT' ? 'missing' : 'unreadable' });
    return null;
  }
}

function readOptionalJson(name, cache) {
  try { return JSON.parse(fs.readFileSync(path.join(cache || CACHE, name), 'utf8')); }
  catch { return null; }
}

function compactDiscovery(value) {
  if (!value) return null;
  return {
    generatedAt: value.generatedAt || '',
    totalMissing: Number(value.totalMissing || 0),
    attempted: Number(value.attempted || 0),
    discovered: Number(value.discovered || 0),
    unresolved: Number(value.unresolved || 0),
    results: (value.results || []).map((result) => ({
      contestId: result.contest && (result.contest.contestId || result.contest.documentId + ':' + result.contest.no) || '',
      name: result.contest && result.contest.name || '',
      status: result.status,
      selected: result.selected ? {
        url: result.selected.url || '', title: result.selected.title || '',
        score: Number(result.selected.score || 0)
      } : null,
      error: result.error || '',
      duplicateOf: result.duplicateOf || ''
    }))
  };
}

function compactSourceSchedule(value) {
  if (!value) return null;
  return {
    generatedAt: value.generatedAt || '',
    shanghaiDate: value.shanghaiDate || '',
    weekday: value.weekdayLabel || '',
    batch: value.batch || '',
    counts: value.counts || {},
    weeklyByDay: value.weeklyByDay || []
  };
}

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function buildReport(cache, now) {
  const issues = [];
  const review = readJson('review-report.json', cache, issues) || { changes: [], failures: [] };
  const catalog = readJson('catalog-gaps.json', cache, issues) || { summary: {} };
  const sourceStatus = readJson('source-status.json', cache, issues) || { sources: [] };
  const sourceDiscovery = compactDiscovery(readOptionalJson('source-discovery.json', cache));
  const sourceSchedule = compactSourceSchedule(readOptionalJson('source-schedule.json', cache));
  // Source state is shared by the audit and PR; keep one canonical copy in the bundle.
  const { sources, failures, ...reviewDetails } = review;
  if (!Array.isArray(sourceStatus.failures)) sourceStatus.failures = failures || [];
  if (!(sourceStatus.sources || []).length && sources) sourceStatus.sources = sources;
  return {
    schemaVersion: 2,
    generatedAt: (now instanceof Date ? now : new Date()).toISOString(),
    retentionDays: 60,
    inputStatus: issues.length ? 'incomplete' : 'ready',
    inputIssues: issues,
    summary: {
      changes: (review.changes || []).length,
      fieldChanges: (review.changes || []).reduce(
        (total, change) => total + (change.fields || []).length,
        0
      ),
      failures: sourceStatus.failures.length,
      configuredSources: (sourceStatus.sources || []).length,
      enabledContests: Number(catalog.summary && catalog.summary.enabled || 0),
      disabledContests: Number(catalog.summary && catalog.summary.disabled || 0),
      unconfiguredContests: Number(
        catalog.summary && catalog.summary['not-configured'] || 0
      ),
      discoveredSources: Number(sourceDiscovery && sourceDiscovery.discovered || 0),
      unresolvedSources: Number(sourceDiscovery && sourceDiscovery.unresolved || 0),
      scheduledSources: Number(sourceSchedule && sourceSchedule.counts.todayTotal || 0),
      hotSources: Number(sourceSchedule && sourceSchedule.counts.hot || 0),
      warmSources: Number(sourceSchedule && sourceSchedule.counts.warm || 0),
      seasonStartSources: Number(sourceSchedule && sourceSchedule.counts.seasonStart || 0),
      coldSources: Number(sourceSchedule && sourceSchedule.counts.cold || 0),
      unknownSources: Number(sourceSchedule && sourceSchedule.counts.unknown || 0)
    },
    review: reviewDetails,
    catalog,
    sourceStatus,
    sourceDiscovery,
    sourceSchedule
  };
}

function main() {
  const output = path.resolve(ROOT, argument(
    '--output',
    path.join('.cache', 'notices', 'contest-report.json')
  ));
  const relative = path.relative(CACHE, output);
  assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative),
    'Contest report output must stay under .cache/notices.');
  const report = buildReport(CACHE);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({
    output,
    retentionDays: report.retentionDays,
    summary: report.summary
  }, null, 2));
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  }
}

module.exports = {
  ROOT,
  CACHE,
  buildReport
};
