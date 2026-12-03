'use strict';

const fs = require('node:fs');
const path = require('node:path');
const catalog = require('./catalog.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');

function argument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : '';
}

function safeOutput(value) {
  const target = path.resolve(
    ROOT,
    value || path.join('.cache', 'notices', 'catalog-gaps.json')
  );
  const cache = path.join(ROOT, '.cache');
  const relative = path.relative(cache, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Catalog audit output must stay under .cache.');
  }
  return target;
}

function main() {
  const report = catalog.auditCatalog({ root: ROOT });
  const output = safeOutput(argument('--output'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  const summary = argument('--summary');
  if (summary) {
    const summaryPath = path.resolve(ROOT, summary);
    const relative = path.relative(ROOT, summaryPath);
    const githubSummary = process.env.GITHUB_STEP_SUMMARY;
    const isGithubSummary = githubSummary && summaryPath === path.resolve(githubSummary);
    if ((!relative || relative.startsWith('..') || path.isAbsolute(relative)) && !isGithubSummary) {
      throw new Error('Catalog audit summary must stay inside the repository.');
    }
    fs.mkdirSync(path.dirname(summaryPath), { recursive: true });
    fs.appendFileSync(summaryPath, catalog.auditMarkdown(report));
  }
  console.log(JSON.stringify({
    output,
    summary: report.summary,
    gaps: report.gaps.length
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
  safeOutput
};
