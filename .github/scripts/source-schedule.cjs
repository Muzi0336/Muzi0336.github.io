'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { loadSourceConfig } = require('../../assets/notices/_build/source-config.cjs');
const { readIndex } = require('../../assets/notices/_build/index-files.cjs');
const sourceSchedule = require('../../assets/notices/_build/source-schedule.cjs');

const ROOT = path.resolve(__dirname, '..', '..');

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function safeOutput(value) {
  const target = path.resolve(ROOT, value || path.join('.cache', 'notices', 'source-schedule.json'));
  const relative = path.relative(path.join(ROOT, '.cache'), target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Source schedule output must stay under .cache.');
  }
  return target;
}

function main() {
  const nowValue = argument('--now', new Date().toISOString());
  const batch = argument('--batch', 'active-morning');
  if (!sourceSchedule.BATCHES.includes(batch)) throw new Error('Unknown source schedule batch: ' + batch);
  const report = sourceSchedule.buildSourceSchedule(
    loadSourceConfig(),
    readIndex(path.join(ROOT, 'assets', 'notices', 'index.json')),
    { now: nowValue, batch }
  );
  if (!report.selectedSourceIds.length) throw new Error('No sources selected for today.');
  const output = safeOutput(argument('--output'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  if (process.env.GITHUB_OUTPUT) {
    for (const [key, value] of Object.entries(report.counts)) {
      fs.appendFileSync(process.env.GITHUB_OUTPUT, key + '=' + value + '\n');
    }
  }
  console.log(JSON.stringify({
    output: path.relative(ROOT, output),
    shanghaiDate: report.shanghaiDate,
    weekday: report.weekdayLabel,
    batch: report.batch,
    counts: report.counts
  }, null, 2));
}

if (require.main === module) {
  try { main(); }
  catch (error) { console.error(error.stack || error.message); process.exitCode = 1; }
}

module.exports = { safeOutput };
