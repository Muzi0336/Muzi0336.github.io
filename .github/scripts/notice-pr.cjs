'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const REPORT = path.join(ROOT, '.cache', 'notices', 'review-report.json');
const STATE = path.join(ROOT, '.cache', 'notices', 'source-status.json');
const ALLOWED = require('./notice-patch.cjs').ALLOWED;
const MAX_BODY_CHARS = 50000;
const MAX_BODY_BYTES = 50000;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function short(value, limit) {
  const text = value == null ? '未设置' : typeof value === 'string'
    ? value
    : JSON.stringify(value);
  return text.replace(/\s+/g, ' ').slice(0, limit || 240);
}

function markdownSafe(value, limit) {
  return short(value, limit)
    .replace(/\\/g, '\\\\')
    .replace(/([`*_\[\]{}<>|])/g, '\\$1');
}

function cell(value) {
  return markdownSafe(value, 300);
}

function readJson(file, label) {
  assert(fs.existsSync(file), label + ' is missing.');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function argument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : '';
}

function reportBundle(file) {
  const raw = readJson(file, 'Contest report');
  if (raw && raw.review && Array.isArray(raw.review.changes)) {
    return {
      report: Object.assign({}, raw.review, {
        failures: raw.sourceStatus && raw.sourceStatus.failures || raw.review.failures || []
      }),
      state: raw.sourceStatus || null
    };
  }
  return { report: raw, state: null };
}

function changedFiles() {
  return execFileSync('git', ['diff', '--cached', '--name-only'], {
    cwd: ROOT,
    encoding: 'utf8'
  }).split(/\r?\n/).filter(Boolean);
}

function validateReport(report) {
  assert(report && typeof report === 'object', 'Review report must be an object.');
  assert(Array.isArray(report.changes), 'Review report changes must be an array.');
  assert(report.changes.length > 0 || report.sourceDiscovery && report.sourceDiscovery.discovered > 0,
    'Review report has no field changes or discovered sources.');
  for (const change of report.changes) {
    assert(Array.isArray(change.fields) && change.fields.length,
      'Review change has no field diffs: ' + (change.id || 'unknown'));
    assert(change.title && change.url,
      'Review change is missing notice title or source URL: ' + (change.id || 'unknown'));
  }
  return report;
}

function bodyFor(report, state) {
  const changes = (report.changes || []).slice(0, 80);
  const failures = (report.failures || []).slice(0, 40);
  const discoveryRows = (report.sourceDiscovery && report.sourceDiscovery.results || [])
    .filter((item) => item.selected).slice(0, 80);
  const sourceRows = (state.sources || []).slice(0, 80);
  const lines = [
    '## 赛事通知数据审核',
    '',
    '本 PR 仅包含官网发现生成的赛事配置、采集生成的通知归档和派生索引。请核对官网域名、字段变化、原文摘录、页码/图片位置及跨源冲突；合并后由部署工作流发布。',
    '',
    '跨源核验：`' + cell(report.crossVerification && report.crossVerification.enabled
      ? 'enabled' : 'not-enabled') + '`' +
      (report.crossVerification && report.crossVerification.reason
        ? '；' + cell(report.crossVerification.reason)
        : ''),
    '',
    '官网发现：`' + cell(report.sourceDiscovery
      ? report.sourceDiscovery.discovered + ' 个候选，' + report.sourceDiscovery.unresolved + ' 个待处理'
      : '未运行') + '`',
    '今日采集调度：`' + cell(report.sourceSchedule
      ? report.sourceSchedule.shanghaiDate + ' ' + report.sourceSchedule.weekday + ' · ' +
        report.sourceSchedule.batch + '，' + report.sourceSchedule.counts.todayTotal +
        ' 个来源（hot ' + report.sourceSchedule.counts.hot + '，warm ' +
        report.sourceSchedule.counts.warm + '，season-start ' + report.sourceSchedule.counts.seasonStart +
        '，cold ' + report.sourceSchedule.counts.cold + '，unknown ' +
        report.sourceSchedule.counts.unknown + '）'
      : '未启用') + '`',
    '',
    '### 来源状态',
    '',
    '| 来源 | 来源状态 | 抓取状态 | 条目 |',
    '| --- | --- | --- | ---: |',
    ...sourceRows.map((source) =>
      '| ' + cell(source.id) + ' | ' + cell(source.sourceStatus) +
      ' | ' + cell(source.captureStatus) + ' | ' + Number(source.items || 0) + ' |'),
    '',
    '### 官网发现',
    '',
    ...discoveryRows.map((item) => '- ' + cell(item.name) + '：' + item.selected.url +
        '（' + Number(item.selected.score || 0) + '）'),
    ...((report.sourceDiscovery && report.sourceDiscovery.results || []).filter((item) => item.selected).length > 80
      ? ['- 其余官网发现明细见 60 天 artifact。'] : []),
    '',
    '### 字段变更'
  ];
  for (const change of changes) {
    lines.push('', '#### ' + (change.title || change.id), '');
    lines.push('原文：' + change.url);
    if (change.reviewReasons && change.reviewReasons.length) {
      lines.push('待审核：' + change.reviewReasons.join(', '));
    }
    if (change.reposts && change.reposts.length) {
      lines.push('去重转载：' + change.reposts.map((item) =>
        item.sourceId + ' ' + item.url).join('；'));
    }
    lines.push('', '| 字段 | 原值 | 新值 |', '| --- | --- | --- |');
    for (const field of change.fields) {
      lines.push('| ' + cell(field.field) + ' | ' + cell(field.from) +
        ' | ' + cell(field.to) + ' |');
    }
    if (change.evidence && change.evidence.length) {
      lines.push('', '**字段证据**', '');
      for (const entry of change.evidence) {
        const evidence = entry.evidence || {};
        lines.push('- `' + cell(entry.field) + '`：' +
          cell(evidence.label || evidence.kind || '官方原文') +
          '；位置 `' + cell(evidence.locator) + '`' +
          (evidence.page ? '；页 ' + Number(evidence.page) : '') +
          (evidence.paragraph ? '；段 ' + Number(evidence.paragraph) : '') +
          (evidence.image ? '；图片 ' + cell(evidence.image) : ''));
        if (evidence.excerpt) lines.push('  > ' + markdownSafe(evidence.excerpt, 500));
        if (evidence.verification) {
          lines.push('  核验：`' + cell(evidence.verification.status) + '`');
        }
      }
    }
  }
  if (changes.length < (report.changes || []).length) {
    lines.push('', '> 字段变更仅展示前 80 条；完整审核报告见 `contest-sync-report` artifact。');
  }
  if (failures.length) {
    lines.push('', '### 抓取失败（未写入归档）', '');
    lines.push('| 来源 | 范围 | 官方 ID | 说明 |', '| --- | --- | --- | --- |');
    for (const failure of failures) {
      lines.push('| ' + cell(failure.sourceId) + ' | ' + cell(failure.scope) +
        ' | ' + cell(failure.officialId || '-') + ' | ' + cell(failure.message) + ' |');
    }
    if (failures.length < (report.failures || []).length) {
      lines.push('', '> 抓取失败仅展示前 40 条；完整列表见 60 天 artifact。');
    }
  }
  lines.push('', '> 合并前请确认：日期均有原文证据，AI/OCR 结果未被文档指令影响，冲突项保持待审核。');
  const body = lines.join('\n') + '\n';
  if (Buffer.byteLength(body, 'utf8') <= MAX_BODY_BYTES) return body;
  const suffix = '\n\n> PR 正文已截断；完整审核报告见 `contest-sync-report` artifact。\n';
  const chars = Array.from(body);
  const available = MAX_BODY_BYTES - Buffer.byteLength(suffix, 'utf8');
  let low = 0;
  let high = chars.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (Buffer.byteLength(chars.slice(0, middle).join(''), 'utf8') <= available) low = middle;
    else high = middle - 1;
  }
  const partial = chars.slice(0, low).join('');
  const cut = partial.lastIndexOf('\n');
  return (cut > 0 ? partial.slice(0, cut) : partial) + suffix;
}

function main() {
  const reportPath = argument('--report') || REPORT;
  const bundle = reportBundle(path.resolve(ROOT, reportPath));
  const report = validateReport(bundle.report);
  const state = bundle.state || readJson(STATE, 'Source status');
  if (process.argv.includes('--check-report')) {
    const files = changedFiles();
    if (files.length) {
      const rejected = files.filter((file) => !ALLOWED.test(file));
      assert(!rejected.length, 'PR patch contains non-notice files: ' + rejected.join(', '));
    }
    console.log(JSON.stringify({
      changes: report.changes.length,
      fieldChanges: report.changes.reduce((total, change) => total + change.fields.length, 0)
    }, null, 2));
    return;
  }
  const index = process.argv.indexOf('--output');
  const output = index >= 0 ? process.argv[index + 1] : '';
  assert(output, 'Usage: notice-pr.cjs --output <file> | --check-report');
  const target = path.resolve(ROOT, output);
  const cache = path.join(ROOT, '.cache');
  assert(target.startsWith(cache + path.sep), 'PR body must stay under .cache.');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bodyFor(report, state));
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
  ALLOWED,
  MAX_BODY_CHARS,
  MAX_BODY_BYTES,
  reportBundle,
  validateReport,
  bodyFor
};
