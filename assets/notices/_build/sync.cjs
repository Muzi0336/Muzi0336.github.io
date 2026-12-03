'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  SOURCE_URLS,
  collectAll,
  captureFingerprint,
  documentUrlKey
} = require('./collector.cjs');
const { persistCapture, noticeIdForItem } = require('./persist.cjs');
const { loadSourceConfig } = require('./source-config.cjs');
const crossCheck = require('./cross-check.cjs');
const sourceSchedule = require('./source-schedule.cjs');

function loadArchive() {
  const modulePath = process.env.NOTICES_ARCHIVE_MODULE || path.join(__dirname, 'archive.cjs');
  return require(modulePath);
}

function changedFrom(result) {
  if (typeof result === 'boolean') return result;
  return Boolean(result && result.changed);
}

function documentDigestIndex(archive, root) {
  const index = {
    byUrl: new Map(),
    digests: new Set()
  };
  if (!archive || typeof archive.loadNoticeRecords !== 'function') return index;
  if (!fs.existsSync(path.join(root, 'assets', 'notices', 'archive'))) return index;
  const records = archive.loadNoticeRecords({ root });
  for (const record of records) {
    const revision = record.revisions && record.revisions[record.currentRevision - 1];
    if (!revision || !Array.isArray(revision.attachments)) continue;
    for (const attachment of revision.attachments) {
      const verifiedOrigin = attachment.extraction !== 'unchanged' ||
        (record.revisions || []).slice(0, record.currentRevision).some((previous) =>
          !/document-parse-failed|pdf-text-unreadable|pdf-page-unreadable/.test(previous.reviewReason || '') &&
          (previous.attachments || []).some((candidate) =>
            candidate.digest === attachment.digest &&
            ['poppler', 'docx', 'mixed', 'ocr'].includes(candidate.extraction)));
      if (!attachment.digest || !attachment.extraction ||
          !verifiedOrigin ||
          /document-parse-failed|pdf-text-unreadable|pdf-page-unreadable/.test(revision.reviewReason || '') ||
          !['poppler', 'docx', 'mixed', 'ocr', 'unchanged'].includes(attachment.extraction)) continue;
      index.byUrl.set(documentUrlKey(attachment.href), attachment.digest);
      index.digests.add(attachment.digest);
    }
  }
  return index;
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
    ' | ' + markdownCell(source.sourceStatus || 'unknown') +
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
  const changeCount = result && Array.isArray(result.changes)
    ? result.changes.reduce((total, change) => total + (change.fields || []).length, 0)
    : 0;
  const text = [
    '## Notice source sync',
    '',
    'Changed: `' + changed + '`',
    'Capture: `' + captureFingerprint(capture).slice(0, 12) + '`',
    'Items: `' + capture.items.length + '`',
    'Relations: `' + relationCount + '`',
    'Field changes: `' + changeCount + '`',
    'Archive result: `' + markdownCell(JSON.stringify({
      changed: Boolean(result && result.changed),
      written: Number(result && result.written || 0),
      preserved: Number(result && result.preserved || 0),
      skipped: Boolean(result && result.skipped)
    })) + '`',
    '',
    '### Sources',
    '',
    '| Source | Source status | Capture status | Pages | Items |',
    '| --- | --- | --- | ---: | ---: |',
    ...(sourceRows.length ? sourceRows : ['| - | - | - | 0 | 0 |']),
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

function reviewReport(capture, archiveResult, config) {
  const itemById = new Map((capture.items || []).map((item) => [
    noticeIdForItem(item),
    item
  ]));
  return {
    sources: crossCheck.reviewReport(capture, config).sources,
    crossVerification: capture.crossVerification || {
      enabled: false,
      reason: 'cross-verification-not-run'
    },
    failures: (capture.failures || []).map((failure) => ({
      sourceId: failure.sourceId,
      scope: failure.scope,
      officialId: failure.officialId || '',
      url: failure.url || '',
      message: failure.message
    })),
    pendingReview: (capture.items || [])
      .filter((item) => item.metadataOnly === true || item.review && item.review.required)
      .map((item) => ({
        id: noticeIdForItem(item),
        sourceId: item.sourceId,
        title: item.title,
        url: item.canonicalUrl,
        metadataOnly: item.metadataOnly === true,
        scope: item.scope || {},
        reasons: item.review && item.review.reasons || [],
        attachments: (item.attachments || []).map((attachment) => ({
          url: attachment.url,
          filename: attachment.filename,
          kind: attachment.kind,
          downloaded: attachment.downloaded === true,
          extraction: attachment.extraction || '',
          error: attachment.downloadError || ''
        })),
        documents: (item.documents || []).map((document) => ({
          locator: document.locator,
          kind: document.kind,
          extraction: document.extraction,
          reviewReason: document.reviewReason || '',
          error: document.extractionError || ''
        }))
      })),
    changes: (archiveResult && archiveResult.changes || []).map((change) => {
      const item = itemById.get(change.id) || {};
      return Object.assign({}, change, {
        reviewReasons: item.review && item.review.reasons || [],
        reposts: item.reposts || [],
        verification: item.verification || null,
        evidence: Array.isArray(item.factRecords) && item.factRecords.length
          ? item.factRecords.map((record) => ({
            field: record.contestId + ':' + record.trackId + ':' +
              record.phase + ':' + record.field,
            value: record.value,
            evidence: record.evidence
          }))
          : Object.keys(item.fieldEvidence || {}).sort().map((field) => ({
            field,
            value: item.facts && item.facts[field] || null,
            evidence: item.fieldEvidence[field]
          }))
      });
    })
  };
}

function writeReviewArtifacts(capture, archiveResult, config, options) {
  const opts = options || {};
  const root = path.resolve(opts.root || path.resolve(__dirname, '..', '..', '..'));
  const cache = path.join(root, '.cache', 'notices');
  fs.mkdirSync(cache, { recursive: true });
  const report = reviewReport(capture, archiveResult, config);
  const sourceState = {
    sources: crossCheck.reviewReport(capture, config).sources,
    failures: report.failures,
    coverage: config.coverage || []
  };
  const reportPath = opts.reportPath || path.join(cache, 'review-report.json');
  const statePath = opts.statePath || path.join(cache, 'source-status.json');
  for (const file of [reportPath, statePath]) {
    const relative = path.relative(cache, path.resolve(file));
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error('Notice review artifacts must stay under .cache/notices.');
    }
  }
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(statePath, JSON.stringify(sourceState, null, 2) + '\n');
  return { report, reportPath, statePath };
}

async function sync(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || path.resolve(__dirname, '..', '..', '..'));
  const archive = opts.archive || loadArchive();
  const loadedConfig = opts.sourceConfig || loadSourceConfig();
  const schedule = opts.sourceSchedule || sourceSchedule.readSchedule(
    opts.sourceSchedulePath || process.env.NOTICE_SOURCE_SCHEDULE
  );
  const config = sourceSchedule.filterSourceConfig(loadedConfig, schedule);
  const documentDigests = opts.documentDigests ||
    documentDigestIndex(archive, root);
  const collected = await collectAll({
    fetch: opts.fetch,
    season: opts.season,
    collectors: opts.collectors,
    targets: opts.targets || config.trackTargets,
    sourceConfig: config,
    maxPages: opts.maxPages,
    maxDetails: opts.maxDetails,
    concurrency: opts.concurrency,
    sourceConcurrency: opts.sourceConcurrency,
    sourceTimeoutMs: opts.sourceTimeoutMs,
    maxTotalMs: opts.maxTotalMs,
    onProgress: opts.onProgress,
    timeoutMs: opts.timeoutMs,
    maxBytes: opts.maxBytes,
    homepageUrl: opts.homepageUrl,
    noticeIndexUrl: opts.noticeIndexUrl,
    attachmentHosts: opts.attachmentHosts,
    downloadDocuments: opts.downloadDocuments === true,
    artifactRoot: opts.artifactRoot,
    maxAttachmentsPerNotice: opts.maxAttachmentsPerNotice,
    maxAttachmentBytes: opts.maxAttachmentBytes,
    aiEnabled: opts.aiEnabled,
    aiExtractor: opts.aiExtractor,
    aiEndpoint: opts.aiEndpoint,
    aiApiKey: opts.aiApiKey,
    aiModel: opts.aiModel,
    aiAllowedHosts: opts.aiAllowedHosts,
    maxAiItems: opts.maxAiItems,
    ocr: opts.ocr,
    runOcr: opts.runOcr,
    ocrOptions: opts.ocrOptions,
    documentDigests
  });
  const capture = opts.crossCheck === false
    ? collected
    : crossCheck.applyCrossChecks(collected, config);
  if (!capture.items.length) {
    const archiveResult = {
      changed: false,
      skipped: true,
      reason: 'no-official-notice-collected'
    };
    writeGithubOutput(false);
    writeSummary(capture, false, archiveResult);
    if (opts.persist !== false || opts.reportPath || opts.statePath) {
      writeReviewArtifacts(capture, archiveResult, config, {
        root: opts.root,
        reportPath: opts.reportPath,
        statePath: opts.statePath
      });
    }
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
      archive,
      root,
      now: opts.now,
      writeIndex: opts.writeIndex === true
    });
  let artifacts = null;
  if (opts.persist !== false || opts.reportPath || opts.statePath) {
    artifacts = writeReviewArtifacts(capture, archiveResult, config, {
      root: opts.root,
      reportPath: opts.reportPath,
      statePath: opts.statePath
    });
  }
  const changed = changedFrom(archiveResult) &&
    Boolean(artifacts && artifacts.report && artifacts.report.changes.length);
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
  const aiAllowedHosts = String(process.env.NOTICE_AI_ALLOWED_HOSTS || '')
    .split(',').map((value) => value.trim()).filter(Boolean);
  const result = await sync({
    sourceConcurrency: 4,
    onProgress: (event) => console.error('[notice-source] ' + JSON.stringify(event)),
    downloadDocuments: process.env.NOTICE_DOWNLOAD_DOCUMENTS === '1',
    artifactRoot: path.join(process.cwd(), '.cache', 'notices', 'raw'),
    ocr: process.env.NOTICE_OCR === '1',
    aiEnabled: Boolean(process.env.NOTICE_AI_API_KEY),
    aiEndpoint: process.env.NOTICE_AI_API_URL,
    aiApiKey: process.env.NOTICE_AI_API_KEY,
    aiModel: process.env.NOTICE_AI_MODEL,
    aiAllowedHosts: aiAllowedHosts.length ? aiAllowedHosts : undefined,
    maxAiItems: Number(process.env.NOTICE_AI_MAX_ITEMS || 10)
  });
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
  reviewReport,
  writeReviewArtifacts,
  documentDigestIndex,
  sync,
  main
};
