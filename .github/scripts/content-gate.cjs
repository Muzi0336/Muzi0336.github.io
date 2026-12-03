'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const BAD_TITLE_RE = /专刊征稿|征稿通知|新闻广播|荔枝网|南京晨报|交点汇|媒体|开幕|开赛|获奖作品|获奖$/;

function parseArchive(source) {
  const match = String(source || '').match(/```json notice-archive\r?\n([\s\S]*?)\r?\n```/);
  if (!match) throw new Error('Archive metadata block is missing.');
  const data = JSON.parse(match[1]);
  return { data, revision: data.revisions[data.currentRevision - 1] };
}

function recordYear(revision) {
  const season = Number(revision.scope && revision.scope.season);
  if (Number.isInteger(season) && season > 1900) return season;
  const source = [revision.title, revision.publishedAt].filter(Boolean).join(' ');
  const match = source.match(/(?:19|20)\d{2}/);
  return match ? Number(match[0]) : null;
}

function evaluateRecords(records, options) {
  const currentYear = Number((options || {}).currentYear || new Date().getFullYear());
  const violations = [];
  for (const record of records || []) {
    const { revision } = parseArchive(record.source);
    const title = String(revision.title || '');
    const year = recordYear(revision);
    const reasons = [];
    if (BAD_TITLE_RE.test(title)) reasons.push('irrelevant-title-pattern');
    if (year && year < currentYear) reasons.push('historical-year-' + year);
    if (!year) reasons.push('missing-current-year-evidence');
    for (const reason of reasons) violations.push({
      path: record.path,
      title,
      reason,
      year
    });
  }
  return {
    schemaVersion: 1,
    currentYear,
    checked: (records || []).length,
    passed: violations.length === 0,
    violations
  };
}

function stagedArchiveAdditions(root) {
  const names = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=A', '--', 'assets/notices/archive'], {
    cwd: root, encoding: 'utf8'
  }).split(/\r?\n/).filter(Boolean);
  return names.map((file) => ({
    path: file,
    source: fs.readFileSync(path.join(root, file), 'utf8')
  }));
}

function main() {
  const records = stagedArchiveAdditions(ROOT);
  const report = evaluateRecords(records, { currentYear: new Date().getFullYear() });
  const index = process.argv.indexOf('--output');
  const output = path.resolve(ROOT, index >= 0 ? process.argv[index + 1] : '.cache/notices/content-gate.json');
  const relative = path.relative(path.join(ROOT, '.cache'), output);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Content gate output must stay under .cache.');
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
}

if (require.main === module) {
  try { main(); }
  catch (error) { console.error(error.stack || error.message); process.exitCode = 1; }
}

module.exports = { BAD_TITLE_RE, parseArchive, recordYear, evaluateRecords, stagedArchiveAdditions };
