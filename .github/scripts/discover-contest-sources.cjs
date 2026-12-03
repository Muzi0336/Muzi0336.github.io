'use strict';

const fs = require('node:fs');
const path = require('node:path');
const discovery = require('../../assets/notices/_build/source-discovery.cjs');

const ROOT = path.resolve(__dirname, '..', '..');

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function safeCachePath(value) {
  if (!value) return path.join(ROOT, '.cache', 'notices', 'source-discovery.json');
  const target = path.resolve(ROOT, value);
  const relative = path.relative(path.join(ROOT, '.cache'), target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Discovery report must stay under .cache.');
  }
  return target;
}

(async () => {
  const report = await discovery.discoverMissingSources({
    root: ROOT,
    offset: Number(argument('--offset', '0')) || 0,
    limit: Number(argument('--limit', '0')) || undefined,
    delayMs: Number(argument('--delay-ms', '750')),
    searchRetryMs: Number(argument('--search-retry-ms', '5000')),
    searchAttempts: Number(argument('--search-attempts', '2')),
    searchEngine: argument('--engine', 'sogou'),
    threshold: Number(argument('--threshold', '64')),
    timeoutMs: Number(argument('--timeout-ms', '20000'))
  });
  const output = safeCachePath(argument('--output'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  const written = process.argv.includes('--write') ? discovery.writeDiscoveredConfigs(report, ROOT) : [];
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

module.exports = { safeCachePath };
