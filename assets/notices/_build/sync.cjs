'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  SOURCE_URLS,
  collectAll,
  captureFingerprint
} = require('./collector.cjs');
const { persistCapture } = require('./persist.cjs');

function loadArchive() {
  const modulePath = process.env.NOTICES_ARCHIVE_MODULE || path.join(__dirname, 'archive.cjs');
  return require(modulePath);
}

function changedFrom(result) {
  if (typeof result === 'boolean') return result;
  return Boolean(result && result.changed);
}

function markdownCell(value) {
  return String(value == null ? '' : value)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ');
}

function writeGithubOutput(changed) {
  if (!process.env.GITHUB_OUTPUT) return;
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'changed=' + (changed ? 'true' : 'false') + '\n');
}

function writeSummary(capture, changed, result) {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const sourceRows = (capture.sources || []).map((source) =>
    '| ' + markdownCell(source.id) +
    ' | ' + markdownCell(source.status) +
    ' | ' + markdownCell(source.pages) +
    ' | ' + markdownCell(source.items) +
    ' |');
  const failureRows = (capture.failures || []).map((failure) =>
    '| ' + markdownCell(failure.sourceId) +
    ' | ' + markdownCell(failure.scope) +
    ' | ' + markdownCell(failure.officialId || '-') +
    ' | ' + markdownCell(failure.message) +
    ' |');
  const reviewRows = (capture.items || [])
    .filter((item) => item.review && item.review.required)
    .map((item) =>
      '| ' + markdownCell(item.officialId) +
      ' | [' + markdownCell(item.title) + '](' + item.canonicalUrl + ')' +
      ' | ' + markdownCell(item.review.reasons.join(', ')) +
      ' |');
  const relationCount = (capture.items || []).reduce(
    (total, item) => total + (item.relations || []).length,
    0
  );
  const text = [
    '## Notice source sync',
    '',
    'Changed: `' + changed + '`',
    'Capture: `' + captureFingerprint(capture).slice(0, 12) + '`',
    'Items: `' + capture.items.length + '`',
    'Relations: `' + relationCount + '`',
    'Archive result: `' + markdownCell(JSON.stringify(result || {})) + '`',
    '',
    '### Sources',
    '',
    '| Source | Status | Pages | Items |',
    '| --- | --- | ---: | ---: |',
    ...(sourceRows.length ? sourceRows : ['| - | - | 0 | 0 |']),
    '',
    '### Failures',
    '',
    '| Source | Scope | Official ID | Detail |',
    '| --- | --- | --- | --- |',
    ...(failureRows.length ? failureRows : ['| - | - | - | None |']),
    '',
    '### Manual review',
    '',
    '| Official ID | Notice | Reasons |',
    '| --- | --- | --- |',
    ...(reviewRows.length ? reviewRows : ['| - | None | - |'])
  ].join('\n') + '\n';
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}

async function sync(options) {
  const opts = options || {};
  const capture = await collectAll({
    fetch: opts.fetch,
    season: opts.season,
    collectors: opts.collectors,
    targets: opts.targets,
    maxPages: opts.maxPages,
    maxDetails: opts.maxDetails,
    concurrency: opts.concurrency,
    timeoutMs: opts.timeoutMs,
    maxBytes: opts.maxBytes,
    homepageUrl: opts.homepageUrl,
    noticeIndexUrl: opts.noticeIndexUrl,
    attachmentHosts: opts.attachmentHosts
  });
  if (!capture.items.length) {
    const archiveResult = {
      changed: false,
      skipped: true,
      reason: 'no-official-notice-collected'
    };
    writeGithubOutput(false);
    writeSummary(capture, false, archiveResult);
    if ((opts.eventName || process.env.GITHUB_EVENT_NAME) === 'schedule') {
      throw new Error('No official notice could be collected; scheduled sync has no fallback update.');
    }
    return {
      capture,
      archiveResult,
      changed: false,
      skipped: true,
      sources: capture.sources,
      failures: capture.failures
    };
  }

  const archiveResult = opts.persist === false
    ? { changed: false, skipped: true }
    : await persistCapture(capture, {
      archive: opts.archive || loadArchive(),
      root: opts.root || path.resolve(__dirname, '..', '..', '..'),
      now: opts.now,
      writeIndex: opts.writeIndex === true
    });
  const changed = changedFrom(archiveResult);
  writeGithubOutput(changed);
  writeSummary(capture, changed, archiveResult);
  return {
    capture,
    archiveResult,
    changed,
    sources: capture.sources,
    failures: capture.failures
  };
}

async function main() {
  const result = await sync();
  console.log(JSON.stringify({
    changed: result.changed,
    capture: captureFingerprint(result.capture),
    items: result.capture.items.length,
    sources: result.sources,
    failures: result.failures,
    archiveResult: result.archiveResult
  }, null, 2));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  SOURCE_URLS,
  persistCapture,
  writeGithubOutput,
  writeSummary,
  sync,
  main
};
