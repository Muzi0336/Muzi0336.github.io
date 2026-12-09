'use strict';

const fs = require('node:fs');
const path = require('node:path');
const discovery = require('../../assets/notices/_build/source-discovery.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const CACHE = path.join(ROOT, '.cache', 'notices');

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function cachePath(value) {
  const target = path.resolve(ROOT, value || '.cache/notices/source-discovery-leads.json');
  const relative = path.relative(CACHE, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Lead discovery report must stay under .cache/notices.');
  }
  return target;
}

function mergeIntoReviewReport(report) {
  const file = path.join(CACHE, 'source-discovery.json');
  if (!fs.existsSync(file)) return;
  const current = JSON.parse(fs.readFileSync(file, 'utf8'));
  const results = new Map((current.results || []).map((result) => {
    const contest = result.contest || {};
    return [contest.contestId || contest.documentId + ':' + contest.no, result];
  }));
  for (const result of report.results || []) {
    const contest = result.contest || {};
    const key = contest.contestId || contest.documentId + ':' + contest.no;
    const previous = results.get(key);
    if (!previous || result.config) results.set(key, result);
  }
  const mergedResults = [...results.values()];
  const merged = {
    ...current,
    results: mergedResults,
    attempted: mergedResults.length,
    discovered: mergedResults.filter((item) => item.config).length,
    unresolved: mergedResults.filter((item) => !item.config).length,
    leadDiscovery: {
      generatedAt: report.generatedAt,
      totalMissing: report.totalMissing,
      attempted: report.attempted,
      discovered: report.discovered,
      unresolved: report.unresolved
    }
  };
  fs.writeFileSync(file, JSON.stringify(merged, null, 2) + '\n');
}

(async () => {
  const report = await discovery.discoverContestLeads({
    root: ROOT,
    maxPages: Number(argument('--max-pages', '12')),
    threshold: Number(argument('--threshold', '64')),
    leadThreshold: Number(argument('--lead-threshold', '0.62')),
    timeoutMs: Number(argument('--timeout-ms', '15000')),
    delayMs: Number(argument('--delay-ms', '300'))
  });
  const output = cachePath(argument('--output'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  const written = process.argv.includes('--write')
    ? discovery.writeDiscoveredConfigs(report, ROOT)
    : [];
  mergeIntoReviewReport({ ...report, discovered: written.length || report.discovered });
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT,
      'written=' + written.length + '\nchanged=' + (written.length > 0 ? 'true' : 'false') + '\n');
  }
  console.log(JSON.stringify({
    output: path.relative(ROOT, output),
    totalMissing: report.totalMissing,
    attempted: report.attempted,
    discovered: report.discovered,
    unresolved: report.unresolved,
    written: written.length
  }, null, 2));
})().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
