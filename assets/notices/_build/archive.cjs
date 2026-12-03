'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const contestCatalog = require('./catalog.cjs');
const indexStorage = require('./index-files.cjs');
const materialStorage = require('./materials.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const SCHEMA_VERSION = 1;
const PHASES = [
  'submission',
  'competition',
  'registration',
  'national',
  'announcement',
  'finished'
];
const STATUSES = new Set(['active', 'needs-review', 'withdrawn']);
const EVIDENCE_KINDS = new Set([
  'official-structured',
  'official-notice',
  'official-document',
  'official-image',
  'ocr',
  'ai-assisted',
  'legacy-reference',
  'notice-metadata',
  'unknown'
]);
const RELATION_TYPES = new Set([
  'supersedes',
  'amends',
  'corrects',
  'withdraws',
  'relates-to'
]);
const NOTICE_ID_RE = /^[a-z0-9][a-z0-9._-]{0,127}$/;
const PHASE_ID_RE = /^[a-z0-9][a-z0-9._-]{0,159}$/;
const METADATA_RE = /```json notice-archive\r?\n([\s\S]*?)\r?\n```/;
const DATE_FIELDS = ['at', 'start', 'end', 'date'];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function normalizeNewlines(value) {
  return String(value == null ? '' : value).replace(/\r\n?/g, '\n');
}

function sameText(left, right) {
  return normalizeNewlines(left) === normalizeNewlines(right);
}

function rootOf(options) {
  return path.resolve(options && options.root || ROOT);
}

function contestDir(root) {
  return path.join(root, 'assets', 'contests');
}

function archiveDir(root) {
  return path.join(root, 'assets', 'notices', 'archive');
}

function indexPath(root) {
  return path.join(root, 'assets', 'notices', 'index.json');
}

function slug(value, maxLength) {
  const normalized = String(value || '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength || 64);
  return normalized || 'item';
}

function shortHash(value) {
  return crypto.createHash('sha1').update(String(value)).digest('hex').slice(0, 12);
}

function stableHash(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function constrainId(value, maxLength) {
  const normalized = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[^a-z0-9]+/, '')
    .replace(/[^a-z0-9]+$/, '');
  if (normalized.length <= maxLength) return normalized || 'item-' + shortHash(value);
  return normalized.slice(0, maxLength - 13).replace(/[^a-z0-9]+$/, '') +
    '-' + shortHash(value);
}

function validDate(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    return check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day;
  }
  return !Number.isNaN(Date.parse(value));
}

function validPublished(value) {
  return value === null || value === undefined ||
    (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      validDate(value));
}

function evidenceContainsDate(excerpt, value) {
  const text = String(excerpt || '').normalize('NFKC').replace(/\s+/g, ' ');
  const raw = String(value || '').slice(0, 10);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  return [
    raw,
    match[1] + '年' + Number(match[2]) + '月' + Number(match[3]) + '日',
    match[1] + '年' + match[2] + '月' + match[3] + '日',
    match[1] + '/' + Number(match[2]) + '/' + Number(match[3])
  ].some((token) => text.includes(token));
}

function detailHref(noticeId, phaseId) {
  return 'assets/notices/detail.html?id=' + encodeURIComponent(noticeId) +
    '#' + encodeURIComponent(phaseId);
}

function markdownText(value) {
  return String(value == null ? '' : value).replace(/\r?\n/g, ' ').trim();
}

function markdownHeading(value) {
  return markdownText(value).replace(/^#+\s*/, '') || '赛事通知';
}

function sourceObject(source) {
  const next = clone(source || {});
  next.id = String(next.id || '');
  next.title = String(next.title || next.label || next.id);
  next.label = String(next.label || next.title || next.id);
  next.url = String(next.url || next.href || '');
  next.href = String(next.href || next.url || '');
  next.season = String(next.season || '');
  return next;
}

function latestRevision(record) {
  return record.revisions.find((revision) => revision.revision === record.currentRevision);
}

function normalizeRelations(relations, noticeId) {
  return (relations || []).map((relation) => {
    const next = clone(relation || {});
    if (next.type === 'corrects') next.type = 'amends';
    next.type = String(next.type || 'relates-to');
    next.status = next.status || (next.noticeId || next.targetTitle ? 'resolved' : 'pending-review');
    if (next.noticeId) next.noticeId = String(next.noticeId);
    if (next.noticeId === noticeId && next.type !== 'supersedes') {
      next.status = 'pending-review';
    }
    return next;
  }).sort((left, right) =>
    String(left.noticeId || left.targetTitle || '').localeCompare(
      String(right.noticeId || right.targetTitle || '')
    ) ||
    left.type.localeCompare(right.type) ||
    Number(left.revision || 0) - Number(right.revision || 0));
}

function normalizePhase(phase, noticeId) {
  const next = clone(phase || {});
  next.id = String(next.id || '');
  next.contestId = String(next.contestId || '');
  next.trackId = String(next.trackId || '');
  next.phase = String(next.phase || 'announcement');
  next.label = String(next.label || '赛事阶段');
  next.status = String(next.status || 'needs-review');
  next.evidence = clone(next.evidence || {
    kind: 'unknown',
    locator: 'notice-archive',
    label: '未提供阶段依据'
  });
  next.noticeHref = String(next.noticeHref || detailHref(noticeId, next.id));
  next.countdownEligible = Boolean(next.countdownEligible);
  return next;
}

function normalizeRevision(revision, record) {
  const next = clone(revision || {});
  next.revision = Number(next.revision);
  next.recordedAt = next.recordedAt || null;
  next.archivedAt = next.archivedAt || '';
  next.status = next.status || 'needs-review';
  next.kind = next.kind || 'official';
  next.title = String(next.title || latestRevision(record).title || '赛事通知');
  next.url = String(next.url || '');
  next.publishedAt = next.publishedAt || null;
  next.summary = String(next.summary || '');
  next.reviewReason = String(next.reviewReason || '');
  next.contestId = String(next.contestId || '');
  next.trackId = String(next.trackId || '');
  next.contestName = String(next.contestName || '');
  next.trackName = String(next.trackName || '');
  next.scope = next.scope && typeof next.scope === 'object' && !Array.isArray(next.scope)
    ? clone(next.scope)
    : {};
  next.attachments = Array.isArray(next.attachments) ? clone(next.attachments) : [];
  next.relations = normalizeRelations(next.relations);
  next.phases = (Array.isArray(next.phases) ? next.phases : []).map((phase) =>
    normalizePhase(phase, record.id));
  next.contentHash = String(next.contentHash || stableHash({
    title: next.title,
    url: next.url,
    publishedAt: next.publishedAt,
    summary: next.summary,
    relations: next.relations,
    phases: next.phases
  }));
  return next;
}

function validateRelation(relation, label) {
  assert(relation && typeof relation === 'object', label + ' must be an object.');
  assert(RELATION_TYPES.has(relation.type), label + '.type is invalid.');
  assert(relation.noticeId || relation.targetTitle,
    label + ' must contain noticeId or targetTitle.');
  if (relation.noticeId) {
    assert(NOTICE_ID_RE.test(relation.noticeId), label + '.noticeId is invalid.');
  }
  if (relation.revision !== undefined) {
    assert(Number.isInteger(relation.revision) && relation.revision > 0,
      label + '.revision is invalid.');
  }
  if (relation.phaseId !== undefined) {
    assert(typeof relation.phaseId === 'string' && PHASE_ID_RE.test(relation.phaseId),
      label + '.phaseId is invalid.');
  }
  if (relation.phaseIds !== undefined) {
    assert(Array.isArray(relation.phaseIds) && relation.phaseIds.length,
      label + '.phaseIds must be a non-empty array.');
    relation.phaseIds.forEach((phaseId, index) => {
      assert(typeof phaseId === 'string' && PHASE_ID_RE.test(phaseId),
        label + '.phaseIds[' + index + '] is invalid.');
    });
  }
  assert(['resolved', 'pending-review'].includes(relation.status),
    label + '.status is invalid.');
}

function validatePhase(phase, noticeId, label) {
  assert(phase && typeof phase === 'object', label + ' must be an object.');
  assert(typeof phase.id === 'string' && PHASE_ID_RE.test(phase.id),
    label + '.id is invalid.');
  assert(typeof phase.contestId === 'string' && phase.contestId,
    label + '.contestId is missing.');
  assert(typeof phase.trackId === 'string' && phase.trackId,
    label + '.trackId is missing.');
  assert(PHASES.includes(phase.phase), label + '.phase is invalid.');
  assert(typeof phase.label === 'string' && phase.label, label + '.label is missing.');
  assert(STATUSES.has(phase.status), label + '.status is invalid.');
  assert(phase.evidence && EVIDENCE_KINDS.has(phase.evidence.kind),
    label + '.evidence.kind is invalid.');
  assert(typeof phase.evidence.locator === 'string' && phase.evidence.locator,
    label + '.evidence.locator is missing.');
  assert(typeof phase.evidence.label === 'string' && phase.evidence.label,
    label + '.evidence.label is missing.');
  if (phase.evidence.extraction === 'ai-assisted' ||
      phase.evidence.kind === 'ai-assisted' ||
      phase.evidence.extraction === 'ocr' ||
      phase.evidence.kind === 'ocr') {
    assert(typeof phase.evidence.excerpt === 'string' && phase.evidence.excerpt.trim(),
      label + '.evidence.excerpt is required for OCR/AI evidence.');
    assert(Number.isInteger(Number(phase.evidence.page)) && Number(phase.evidence.page) > 0 ||
      Number.isInteger(Number(phase.evidence.paragraph)) && Number(phase.evidence.paragraph) > 0 ||
      typeof phase.evidence.image === 'string' && phase.evidence.image.trim(),
    label + '.evidence.page, paragraph or image location is required for OCR/AI evidence.');
    const evidenceDate = DATE_FIELDS.map((field) => phase[field]).find(Boolean);
    if (evidenceDate) {
      assert(evidenceContainsDate(phase.evidence.excerpt, evidenceDate),
        label + '.evidence.excerpt does not contain the phase date.');
    }
  }
  assert(phase.noticeHref === detailHref(noticeId, phase.id),
    label + '.noticeHref is not canonical.');
  assert(typeof phase.countdownEligible === 'boolean',
    label + '.countdownEligible must be boolean.');
  DATE_FIELDS.forEach((field) => {
    if (phase[field] !== undefined) {
      assert(validDate(phase[field]), label + '.' + field + ' is invalid.');
    }
  });
  if (!DATE_FIELDS.some((field) => phase[field]) && !phase.text) {
    assert(phase.status === 'needs-review',
      label + ' has no date or readable text and must need review.');
  }
  if (phase.status === 'withdrawn') {
    assert(phase.countdownEligible === false,
      label + ' is withdrawn but countdown remains enabled.');
  }
}

function validateRevision(revision, record, label) {
  assert(revision && typeof revision === 'object', label + ' must be an object.');
  assert(Number.isInteger(revision.revision) && revision.revision > 0,
    label + '.revision is invalid.');
  assert(revision.recordedAt === null || !Number.isNaN(Date.parse(revision.recordedAt)),
    label + '.recordedAt is invalid.');
  assert(typeof revision.archivedAt === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(revision.archivedAt) &&
    validDate(revision.archivedAt),
  label + '.archivedAt must be a valid site archive date.');
  assert(STATUSES.has(revision.status), label + '.status is invalid.');
  assert(['official', 'review', 'legacy'].includes(revision.kind),
    label + '.kind is invalid.');
  assert(typeof revision.title === 'string' && revision.title, label + '.title is missing.');
  assert(typeof revision.url === 'string', label + '.url must be a string.');
  assert(validPublished(revision.publishedAt), label + '.publishedAt is invalid.');
  assert(typeof revision.summary === 'string', label + '.summary must be a string.');
  assert(revision.scope === undefined ||
    revision.scope && typeof revision.scope === 'object' && !Array.isArray(revision.scope),
  label + '.scope must be an object.');
  assert(Array.isArray(revision.relations), label + '.relations must be an array.');
  assert(Array.isArray(revision.attachments), label + '.attachments must be an array.');
  assert(Array.isArray(revision.phases) &&
    (revision.metadataOnly === true ? revision.phases.length === 0 : revision.phases.length > 0),
    label + '.phases must be empty for metadata-only notices and non-empty otherwise.');
  if (revision.metadataOnly === true) {
    assert(revision.status === 'needs-review', label + ' metadata must remain pending review.');
  }
  const phaseIds = new Set();
  revision.relations.forEach((relation, index) =>
    validateRelation(relation, label + '.relations[' + index + ']'));
  revision.phases.forEach((phase, index) => {
    validatePhase(phase, record.id, label + '.phases[' + index + ']');
    assert(!phaseIds.has(phase.id), label + ' contains duplicate phase id ' + phase.id);
    phaseIds.add(phase.id);
  });
  if (revision.status === 'withdrawn') {
    revision.phases.forEach((phase) => {
      assert(phase.status === 'withdrawn' && phase.countdownEligible === false,
        label + ' is withdrawn but a phase remains eligible for countdown.');
    });
  }
  assert(typeof revision.contentHash === 'string' && /^[0-9a-f]{64}$/.test(revision.contentHash),
    label + '.contentHash is invalid.');
}

function validateNoticeRecord(record) {
  assert(record && typeof record === 'object', 'Notice archive must be an object.');
  assert(record.schemaVersion === SCHEMA_VERSION, 'Unsupported notice archive version.');
  assert(typeof record.id === 'string' && NOTICE_ID_RE.test(record.id),
    'Notice id is invalid.');
  assert(record.sourceId === record.source.id,
    'Notice sourceId does not match source.id.');
  assert(record.source && typeof record.source === 'object',
    'Notice source is missing.');
  assert(typeof record.source.id === 'string' && NOTICE_ID_RE.test(record.source.id),
    'Notice source id is invalid.');
  assert(typeof record.source.title === 'string' && record.source.title,
    'Notice source title is missing.');
  assert(typeof record.source.url === 'string', 'Notice source url must be a string.');
  assert(Number.isInteger(record.currentRevision) && record.currentRevision > 0,
    'Notice currentRevision is invalid.');
  assert(Array.isArray(record.revisions) && record.revisions.length,
    'Notice revisions must be a non-empty array.');
  const revisions = record.revisions.map((revision) => revision.revision);
  assert(revisions.every((revision, index) => revision === index + 1),
    'Notice revisions must be contiguous and sorted from 1.');
  assert(record.currentRevision === revisions[revisions.length - 1],
    'Notice currentRevision must equal the latest revision.');
  record.revisions.forEach((revision, index) =>
    validateRevision(revision, record, 'revisions[' + index + ']'));
  return record;
}

function contentHashForRevision(revision) {
  return stableHash({
    archivedAt: revision.archivedAt,
    title: revision.title,
    url: revision.url,
    publishedAt: revision.publishedAt,
    archivedAt: revision.archivedAt,
    summary: revision.summary,
    scope: revision.scope,
    relations: revision.relations,
    phases: revision.phases
  });
}

function readableSummary(revision) {
  return markdownText(revision.summary || revision.reviewReason || '暂无摘要。');
}

function readableTime(phase) {
  const dates = DATE_FIELDS
    .filter((field) => phase[field])
    .map((field) => field + '=' + phase[field]);
  return dates.length ? dates.join('；') : phase.text || '待核实';
}

function renderNoticeMarkdown(record) {
  validateNoticeRecord(record);
  const revision = latestRevision(record);
  const lines = [
    '# ' + markdownHeading(revision.title),
    '',
    readableSummary(revision),
    '',
    '- 公告 ID：`' + record.id + '`',
    '- 来源：[' + markdownText(record.source.title) + '](' + record.source.url + ')',
    '- 状态：`' + revision.status + '`',
    '- 当前修订：`' + record.currentRevision + '`',
    revision.publishedAt ? '- 发布时间：`' + revision.publishedAt + '`' : '- 发布时间：未提供',
    '- 本站收录/迁入时间：`' + revision.archivedAt + '`',
    revision.url ? '- 原文：' + revision.url : '- 原文：未提供',
    '',
    '## 阶段',
    ''
  ];
  for (const phase of revision.phases) {
    lines.push('### ' + phase.label);
    lines.push('');
    lines.push('- 阶段 ID：`' + phase.id + '`');
    lines.push('- 赛事/赛道：`' + phase.contestId + '` / `' + phase.trackId + '`');
    lines.push('- 类型：`' + phase.phase + '`');
    lines.push('- 时间：' + readableTime(phase));
    lines.push('- 状态：`' + phase.status + '`；倒计时：`' +
      (phase.countdownEligible ? '允许' : '禁止') + '`');
    lines.push('- 依据：' + phase.evidence.label + '（`' + phase.evidence.kind +
      '`，`' + phase.evidence.locator + '`）');
    if (phase.evidence.excerpt) {
      lines.push('- 原文摘录：' + markdownText(phase.evidence.excerpt));
    }
    if (phase.evidence.page || phase.evidence.paragraph || phase.evidence.image) {
      lines.push('- 证据位置：' +
        (phase.evidence.page ? '第 ' + phase.evidence.page + ' 页' : '') +
        (phase.evidence.paragraph ? '第 ' + phase.evidence.paragraph + ' 段' : '') +
        ((phase.evidence.page || phase.evidence.paragraph) && phase.evidence.image ? '；' : '') +
        (phase.evidence.image ? '图片 ' + markdownText(phase.evidence.image) : ''));
    }
    lines.push('');
  }
  lines.push('## 依据与修订');
  lines.push('');
  record.revisions.forEach((item) => {
    lines.push('- 修订 `' + item.revision + '`：状态 `' + item.status +
      '`，记录时间 ' + (item.recordedAt || '未提供') +
      '，内容摘要 `' + item.contentHash.slice(0, 12) + '`');
  });
  if (revision.relations.length) {
    lines.push('');
    lines.push('## 关联');
    lines.push('');
    revision.relations.forEach((relation) => {
      lines.push('- `' + relation.type + '`：' +
        (relation.noticeId ? '`' + relation.noticeId + '`' : markdownText(relation.targetTitle)) +
        '（`' + relation.status + '`）');
    });
  }
  lines.push('');
  lines.push('## 结构化元数据');
  lines.push('');
  lines.push('```json notice-archive');
  lines.push(JSON.stringify(record, null, 2));
  lines.push('```');
  lines.push('');
  return lines.join('\n');
}

function parseReadableNotice(markdown, record, filename) {
  const revision = latestRevision(record);
  const source = String(markdown || '').replace(/^\uFEFF/, '');
  const heading = source.match(/^#\s+(.+)$/m);
  assert(heading, 'Notice Markdown is missing a readable title: ' + filename);
  assert(markdownHeading(heading[1]) === revision.title,
    'Notice Markdown title does not match structured metadata: ' + filename);

  const beforeStages = source.slice(heading.index + heading[0].length)
    .split(/^##\s+/m)[0];
  const summary = beforeStages.split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('- '))
    .join(' ');
  assert(summary === readableSummary(revision),
    'Notice Markdown summary does not match structured metadata: ' + filename);

  const stageSectionMatch = source.match(/^##\s+阶段\s*\r?\n([\s\S]*?)(?=^##\s+)/m);
  assert(stageSectionMatch, 'Notice Markdown is missing the 阶段 section: ' + filename);
  const headings = Array.from(stageSectionMatch[1].matchAll(/^###\s+(.+)$/gm));
  assert(headings.length === revision.phases.length,
    'Notice Markdown stage count does not match structured metadata: ' + filename);
  headings.forEach((match, index) => {
    const phase = revision.phases[index];
    const start = match.index + match[0].length;
    const next = headings[index + 1];
    const body = stageSectionMatch[1].slice(start, next ? next.index : undefined);
    assert(markdownHeading(match[1]) === phase.label,
      'Notice Markdown stage label does not match metadata: ' + filename + '#' + phase.id);
    assert(body.includes('- 阶段 ID：`' + phase.id + '`'),
      'Notice Markdown stage id does not match metadata: ' + filename + '#' + phase.id);
    assert(body.includes('- 赛事/赛道：`' + phase.contestId + '` / `' + phase.trackId + '`'),
      'Notice Markdown contest/track does not match metadata: ' + filename + '#' + phase.id);
    assert(body.includes('- 类型：`' + phase.phase + '`'),
      'Notice Markdown phase type does not match metadata: ' + filename + '#' + phase.id);
    assert(body.includes('- 时间：' + readableTime(phase)),
      'Notice Markdown stage time does not match metadata: ' + filename + '#' + phase.id);
    assert(body.includes('- 状态：`' + phase.status + '`；倒计时：`' +
      (phase.countdownEligible ? '允许' : '禁止') + '`'),
    'Notice Markdown status/countdown does not match metadata: ' +
      filename + '#' + phase.id);
    assert(body.includes('- 依据：' + phase.evidence.label + '（`' +
      phase.evidence.kind + '`，`' + phase.evidence.locator + '`）'),
    'Notice Markdown evidence does not match metadata: ' + filename + '#' + phase.id);
    if (phase.evidence.excerpt) {
      assert(body.includes('- 原文摘录：' + markdownText(phase.evidence.excerpt)),
        'Notice Markdown evidence excerpt does not match metadata: ' +
        filename + '#' + phase.id);
    }
    if (phase.evidence.page || phase.evidence.paragraph || phase.evidence.image) {
      assert(body.includes('- 证据位置：' +
        (phase.evidence.page ? '第 ' + phase.evidence.page + ' 页' : '') +
        (phase.evidence.paragraph ? '第 ' + phase.evidence.paragraph + ' 段' : '') +
        ((phase.evidence.page || phase.evidence.paragraph) && phase.evidence.image ? '；' : '') +
        (phase.evidence.image ? '图片 ' + markdownText(phase.evidence.image) : '')),
      'Notice Markdown evidence location does not match metadata: ' +
      filename + '#' + phase.id);
    }
  });
}

function parseNoticeMarkdown(markdown, filename, options) {
  const opts = options || {};
  const source = String(markdown || '').replace(/^\uFEFF/, '');
  const metadata = source.match(METADATA_RE);
  assert(metadata, 'Notice Markdown is missing a json notice-archive block: ' + filename);
  const record = JSON.parse(metadata[1]);
  validateNoticeRecord(record);
  if (!opts.metadataOnly) parseReadableNotice(source, record, filename);
  return record;
}

function serializeNoticeMarkdown(record) {
  return renderNoticeMarkdown(record);
}

function noticeFileName(id) {
  return constrainId(id, 120) + '.md';
}

function noticeFile(root, id) {
  return path.join(archiveDir(root), noticeFileName(id));
}

function readNoticeArchive(file) {
  return parseNoticeMarkdown(fs.readFileSync(file, 'utf8'), file);
}

function renderNoticeArchiveFile(file) {
  const before = fs.readFileSync(file, 'utf8');
  const record = parseNoticeMarkdown(before, file, { metadataOnly: true });
  const after = serializeNoticeMarkdown(record);
  const changed = !sameText(before, after);
  if (changed) writeFileAtomic(file, after);
  return { record, changed };
}

function listNoticeFiles(root) {
  const directory = archiveDir(root);
  if (!fs.existsSync(directory)) return [];
  const files = fs.readdirSync(directory).sort();
  const invalid = files.filter((name) => name.endsWith('.json') || (
    !name.endsWith('.md') && fs.statSync(path.join(directory, name)).isFile()
  ));
  assert(!invalid.length,
    'Notice archive directory may contain only .md notices: ' + invalid.join(', '));
  return files.filter((name) => name.endsWith('.md'))
    .map((name) => path.join(directory, name));
}

function loadNoticeRecords(options) {
  const root = rootOf(options);
  const ids = new Set();
  return listNoticeFiles(root).map((file) => {
    const record = readNoticeArchive(file);
    assert(!ids.has(record.id), 'Duplicate notice id in archive: ' + record.id);
    ids.add(record.id);
    assert(path.basename(file) === noticeFileName(record.id),
      'Notice filename does not match id: ' + file);
    return record;
  }).sort((left, right) => left.id.localeCompare(right.id));
}

function mergeNoticeArchive(existing, incoming) {
  validateNoticeRecord(existing);
  validateNoticeRecord(incoming);
  assert(existing.id === incoming.id, 'Cannot merge different notice ids.');
  if (incoming.currentRevision < existing.currentRevision) {
    throw new Error('Revision regression for notice ' + existing.id + '.');
  }
  if (incoming.currentRevision === existing.currentRevision) {
    if (JSON.stringify(latestRevision(existing)) !== JSON.stringify(latestRevision(incoming))) {
      throw new Error('Same revision cannot overwrite notice ' + existing.id + '.');
    }
    return clone(existing);
  }
  const existingLatest = latestRevision(existing);
  const incomingLatest = latestRevision(incoming);
  if (existingLatest.status === 'withdrawn' &&
      incomingLatest.status !== 'withdrawn' &&
      !incomingLatest.relations.some((relation) =>
        relation.type === 'supersedes' &&
        relation.noticeId === existing.id &&
        relation.revision === existing.currentRevision)) {
    throw new Error('Withdrawn notice must be explicitly superseded: ' + existing.id + '.');
  }
  const revisions = new Map(existing.revisions.map((revision) => [
    revision.revision,
    clone(revision)
  ]));
  for (const revision of incoming.revisions) {
    if (revision.revision <= existing.currentRevision) continue;
    assert(revision.revision === revisions.size + 1,
      'Notice revisions must append contiguously: ' + existing.id + '.');
    revisions.set(revision.revision, clone(revision));
  }
  return validateNoticeRecord({
    schemaVersion: SCHEMA_VERSION,
    id: existing.id,
    sourceId: incoming.sourceId,
    source: clone(incoming.source),
    currentRevision: incoming.currentRevision,
    revisions: Array.from(revisions.values())
  });
}

function writeFileAtomic(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = file + '.tmp';
  fs.writeFileSync(temporary, content);
  fs.renameSync(temporary, file);
}

function writeFileIfChanged(file, content) {
  const changed = !fs.existsSync(file) || !sameText(fs.readFileSync(file, 'utf8'), content);
  if (changed) writeFileAtomic(file, content);
  return changed;
}

function writeNoticeArchive(rootOrFile, record, options) {
  const opts = options || {};
  let file = rootOrFile;
  if (path.extname(rootOrFile) !== '.md') {
    file = path.basename(rootOrFile) === 'archive'
      ? path.join(rootOrFile, noticeFileName(record.id))
      : path.join(rootOrFile, 'assets', 'notices', 'archive', noticeFileName(record.id));
  }
  let next = validateNoticeRecord(record);
  if (fs.existsSync(file)) next = mergeNoticeArchive(readNoticeArchive(file), next);
  const content = serializeNoticeMarkdown(next);
  const changed = writeFileIfChanged(file, content);
  return { record: next, changed };
}

function buildIndex(options) {
  const root = rootOf(options);
  const configuredContests = loadContestDocs(root);
  const catalogFile = path.join(root, 'assets', 'contests', '_catalog', 'catalog.json');
  const contestConfigs = (fs.existsSync(catalogFile)
    ? contestCatalog.mergeCatalogContests(
      configuredContests,
      contestCatalog.loadCatalog({ file: catalogFile })
    )
    : configuredContests).map(displayContest);
  const records = loadNoticeRecords({ root });
  require('./materials.cjs').validateMaterials(root, records);
  const notices = records.map((record) => flattenNotice(record));
  applyWithdrawalRelations(notices);
  notices.sort((left, right) => left.id.localeCompare(right.id));
  const index = {
    contests: synthesizeContests(contestConfigs, notices),
    notices
  };
  return validateIndex(index);
}

function displayContest(contest) {
  const next = clone(contest);
  delete next.automation;
  return next;
}

function loadContestDocs(root) {
  const directory = contestDir(root);
  assert(fs.existsSync(directory), 'Contest archive directory is missing: ' + directory);
  const files = fs.readdirSync(directory).filter((name) => name.endsWith('.json')).sort();
  assert(files.length, 'Contest archive directory has no JSON files.');
  const contests = files.map((name) => {
    const contest = contestCatalog.resolveContestConfig(JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8')));
    validateContestDoc(contest, name);
    return contest;
  });
  const ids = new Set();
  contests.forEach((contest) => {
    assert(!ids.has(contest.id), 'Duplicate contest id: ' + contest.id);
    ids.add(contest.id);
  });
  return contests.sort((left, right) =>
    Number(left.archiveOrder || Number.MAX_SAFE_INTEGER) -
      Number(right.archiveOrder || Number.MAX_SAFE_INTEGER) ||
    left.id.localeCompare(right.id));
}

function displayValue(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return JSON.stringify(value);
}

function revisionFields(revision) {
  const fields = {
    title: revision.title,
    url: revision.url,
    publishedAt: revision.publishedAt,
    summary: revision.summary,
    reviewReason: revision.reviewReason,
    scope: revision.scope,
    status: revision.status,
    relations: revision.relations,
    attachments: revision.attachments
  };
  for (const phase of revision.phases || []) {
    const prefix = 'phase:' + phase.id;
    fields[prefix + '.label'] = phase.label;
    fields[prefix + '.phase'] = phase.phase;
    fields[prefix + '.status'] = phase.status;
    fields[prefix + '.at'] = phase.at;
    fields[prefix + '.start'] = phase.start;
    fields[prefix + '.end'] = phase.end;
    fields[prefix + '.date'] = phase.date;
    fields[prefix + '.text'] = phase.text;
    fields[prefix + '.countdownEligible'] = phase.countdownEligible;
    fields[prefix + '.evidence'] = phase.evidence;
  }
  return fields;
}

function historyForRecord(record) {
  const history = [];
  let previous = {};
  for (const revision of record.revisions) {
    const current = revisionFields(revision);
    const keys = new Set(Object.keys(current).concat(Object.keys(previous)));
    const changes = [];
    for (const field of Array.from(keys).sort()) {
      const before = displayValue(previous[field]);
      const after = displayValue(current[field]);
      if (before === after) continue;
      changes.push({ field, from: before, to: after });
    }
    history.push({
      revision: revision.revision,
      recordedAt: revision.recordedAt,
      archivedAt: revision.archivedAt,
      status: revision.status,
      changes
    });
    previous = current;
  }
  return history;
}

function validateContestDoc(contest, filename) {
  assert(contest && typeof contest === 'object', 'Contest file must be an object: ' + filename);
  assert(typeof contest.id === 'string' && contest.id,
    'Contest id is missing: ' + filename);
  assert(contest.automation === undefined ||
    contest.automation && typeof contest.automation === 'object' &&
      !Array.isArray(contest.automation),
  'Contest automation must be an object: ' + contest.id);
  assert(!Object.prototype.hasOwnProperty.call(contest, 'schedule') &&
    !Object.prototype.hasOwnProperty.call(contest, 'legacySchedule'),
  'Contest config must not contain schedule/legacySchedule: ' + contest.id);
  assert(contest.placeholder !== true || !(contest.tracks || []).length,
    'Placeholder contest must not contain tracks: ' + contest.id);
  for (const track of contest.tracks || []) {
    assert(!Object.prototype.hasOwnProperty.call(track, 'schedule') &&
      !Object.prototype.hasOwnProperty.call(track, 'events'),
    'Track config must not contain schedule/events: ' + contest.id + '/' + track.id);
  }
}

function flattenNotice(record) {
  const revision = latestRevision(record);
  const source = sourceObject(record.source);
  const notice = clone(revision);
  notice.id = record.id;
  notice.sourceId = record.sourceId;
  notice.source = source;
  notice.revision = record.currentRevision;
  notice.revisions = record.revisions.map((item) => ({
    revision: item.revision,
    recordedAt: item.recordedAt,
    archivedAt: item.archivedAt,
    status: item.status,
    contentHash: item.contentHash,
    summary: item.summary
  }));
  notice.phases = notice.phases.map((phase) => normalizePhase(phase, notice.id));
  notice.stages = clone(notice.phases);
  notice.history = historyForRecord(record);
  return notice;
}

function applyWithdrawalRelations(notices) {
  const byId = new Map(notices.map((notice) => [notice.id, notice]));
  const effectiveTypes = new Set(['withdraws', 'supersedes', 'corrects', 'amends']);
  const activeIds = new Set(notices
    .filter((notice) => notice.status === 'active')
    .map((notice) => notice.id));
  const outgoing = new Map(Array.from(activeIds).map((id) => [id, []]));
  const indegree = new Map(Array.from(activeIds).map((id) => [id, 0]));

  for (const source of notices) {
    if (!activeIds.has(source.id)) continue;
    for (const relation of source.relations || []) {
      if (!effectiveTypes.has(relation.type) ||
          relation.status !== 'resolved' ||
          !relation.noticeId ||
          relation.noticeId === source.id) continue;
      const target = byId.get(relation.noticeId);
      if (!target) continue;
      if (relation.revision && target.revision !== relation.revision) continue;
      const targetedIds = new Set(
        [].concat(
          relation.phaseId ? [relation.phaseId] : [],
          Array.isArray(relation.phaseIds) ? relation.phaseIds : []
        )
      );
      const targets = targetedIds.size
        ? target.phases.filter((phase) => targetedIds.has(phase.id))
        : target.phases;
      if (!targets.length) continue;
      outgoing.get(source.id).push({ relation, target, targets });
    }
  }

  for (const edges of outgoing.values()) {
    const uniqueTargets = new Set(edges.map((edge) => edge.target.id));
    uniqueTargets.forEach((targetId) => {
      if (activeIds.has(targetId)) {
        indegree.set(targetId, (indegree.get(targetId) || 0) + 1);
      }
    });
  }

  const queue = Array.from(activeIds)
    .filter((id) => indegree.get(id) === 0)
    .sort();
  let processed = 0;
  while (queue.length) {
    const sourceId = queue.shift();
    const source = byId.get(sourceId);
    processed += 1;
    for (const edge of outgoing.get(sourceId) || []) {
      if (source.status === 'active') {
        edge.targets.forEach((phase) => {
          phase.status = 'withdrawn';
          phase.countdownEligible = false;
        });
        if (!edge.relation.phaseId && !Array.isArray(edge.relation.phaseIds)) {
          edge.target.status = edge.relation.type === 'corrects' ||
            edge.relation.type === 'amends'
            ? 'needs-review'
            : 'withdrawn';
        }
        edge.target.stages = clone(edge.target.phases);
      }
      const next = indegree.get(edge.target.id) - 1;
      if (activeIds.has(edge.target.id)) {
        indegree.set(edge.target.id, next);
        if (next === 0) {
          queue.push(edge.target.id);
          queue.sort();
        }
      }
    }
  }
  if (processed !== activeIds.size) {
    throw new Error('Confirmed notice relation cycle detected.');
  }
}

function eventFromPhase(phase, notice) {
  const event = {
    type: phase.phase === 'announcement' ? 'announcement' :
      phase.phase === 'registration' || phase.phase === 'submission'
        ? phase.phase
        : phase.phase === 'finished' ? 'finished' : 'exam',
    phase: phase.phase,
    label: phase.label,
    phaseId: phase.id,
    noticeId: notice.id,
    noticeHref: phase.noticeHref,
    status: phase.status,
    countdownEligible: phase.countdownEligible,
    evidence: clone(phase.evidence)
  };
  DATE_FIELDS.forEach((field) => {
    if (phase[field]) event[field] = phase[field];
  });
  if (phase.text) event.text = phase.text;
  return event;
}

function eventSortValue(event) {
  const value = event.end || event.start || event.at || event.date;
  if (value) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Number.MAX_SAFE_INTEGER;
}

function applyScheduleFields(schedule, events) {
  const registration = events.filter((event) => event.phase === 'registration');
  const submission = events.filter((event) => event.phase === 'submission');
  const exams = events.filter((event) =>
    event.phase === 'competition' || event.phase === 'national');
  if (registration.length === 1) {
    if (registration[0].start) schedule.registrationStart = registration[0].start;
    if (registration[0].end) schedule.registrationEnd = registration[0].end;
    if (registration[0].at) schedule.registrationEnd = registration[0].at;
  }
  if (submission.length === 1) {
    if (submission[0].start) schedule.submissionStart = submission[0].start;
    if (submission[0].end) schedule.submissionEnd = submission[0].end;
    if (submission[0].at) schedule.submissionEnd = submission[0].at;
  }
  if (exams.length === 1) {
    if (exams[0].start) schedule.examStart = exams[0].start;
    if (exams[0].end) schedule.examEnd = exams[0].end;
    if (exams[0].date) schedule.examDate = exams[0].date;
  }
}

function synthesizeContests(contestConfigs, notices) {
  const effective = [];
  for (const notice of notices) {
    if (notice.status === 'withdrawn') continue;
    for (const phase of notice.phases) {
      if (phase.status !== 'active') continue;
      effective.push(eventFromPhase(phase, notice));
    }
  }
  const contests = clone(contestConfigs);
  for (const contest of contests) {
    for (const track of contest.tracks || []) {
      const events = effective.filter((event) =>
        event.noticeId && event.phaseId &&
        notices.some((notice) => notice.id === event.noticeId &&
          notice.phases.some((phase) =>
            phase.id === event.phaseId &&
            phase.contestId === contest.id &&
            phase.trackId === track.id)))
        .sort((left, right) =>
          eventSortValue(left) - eventSortValue(right) ||
          left.phaseId.localeCompare(right.phaseId));
      if (!events.length) continue;
      const schedule = { events };
      applyScheduleFields(schedule, events);
      schedule.noticeId = events[0].noticeId;
      schedule.noticeHref = events[0].noticeHref;
      schedule.noticeIds = Array.from(new Set(events.map((event) => event.noticeId)));
      schedule.note = '赛程由公告档案中的当前有效阶段生成。';
      track.schedule = schedule;
    }
  }
  return contests;
}

function validateIndex(index) {
  assert(index && typeof index === 'object', 'Notice index must be an object.');
  assert(Object.keys(index).length === 2 &&
    Array.isArray(index.contests) && Array.isArray(index.notices),
  'Notice index must contain only contests and notices arrays.');
  const notices = new Map();
  for (const notice of index.notices) {
    assert(typeof notice.id === 'string' && NOTICE_ID_RE.test(notice.id),
      'Index notice id is invalid.');
    assert(!notices.has(notice.id), 'Duplicate index notice id: ' + notice.id);
    assert(Array.isArray(notice.phases) && (notice.phases.length || notice.metadataOnly === true),
      'Index notice has no phases: ' + notice.id);
    assert(Array.isArray(notice.stages) && (notice.stages.length || notice.metadataOnly === true),
      'Index notice has no UI stages: ' + notice.id);
    const phaseIds = new Set(notice.phases.map((phase) => phase.id));
    assert(phaseIds.size === notice.phases.length,
      'Index notice has duplicate phase ids: ' + notice.id);
    notices.set(notice.id, notice);
  }
  for (const notice of index.notices) {
    for (const relation of notice.relations || []) {
      validateRelation(relation, notice.id + '.relations');
      if (relation.noticeId) {
        assert(notices.has(relation.noticeId),
          'Relation references an unknown notice: ' + relation.noticeId);
      }
    }
  }
  const contestIds = new Set();
  for (const contest of index.contests) {
    assert(!contestIds.has(contest.id), 'Duplicate index contest id: ' + contest.id);
    contestIds.add(contest.id);
    for (const track of contest.tracks || []) {
      const schedule = track && track.schedule;
      const events = schedule && Array.isArray(schedule.events) ? schedule.events : [];
      if (!events.length) continue;
      assert(typeof schedule.noticeHref === 'string' && schedule.noticeHref,
        'Displayable track is missing schedule.noticeHref: ' + track.id);
      events.forEach((event) => {
        const notice = notices.get(event.noticeId);
        assert(notice, 'Event references an unknown notice: ' + track.id);
        assert(notice.phases.some((phase) => phase.id === event.phaseId),
          'Event references an unknown phase: ' + event.noticeId + '#' + event.phaseId);
        assert(event.noticeHref === detailHref(event.noticeId, event.phaseId),
          'Event noticeHref is not canonical: ' + track.id);
        if (notice.status === 'withdrawn') {
          assert(event.countdownEligible === false,
            'Withdrawn event cannot count down: ' + track.id);
        }
      });
    }
  }
  return index;
}

function serializeIndex(index) {
  validateIndex(index);
  return JSON.stringify(index, null, 2) + '\n';
}

function writeIndex(indexOrOptions, options) {
  const opts = options || indexOrOptions || {};
  const root = rootOf(opts);
  const index = indexOrOptions && indexOrOptions.contests
    ? indexOrOptions
    : buildIndex({ root });
  const files = indexStorage.indexFiles(index);
  const manifestFile = path.join(root, 'assets', 'notices', 'index.json');
  const previous = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
  for (const [relative, text] of files) {
    writeFileIfChanged(path.join(root, 'assets', 'notices', relative), text);
  }
  if (previous.schemaVersion === 2) for (const ref of [...previous.contests, ...previous.notices]) {
    if (indexStorage.SHARD_RE.test(ref.path) && !files.has(ref.path)) {
      const stale = path.join(root, 'assets', 'notices', ref.path);
      if (fs.existsSync(stale) && fs.lstatSync(stale).isFile()) fs.unlinkSync(stale);
    }
  }
  const records = listNoticeFiles(root).map(readNoticeArchive);
  materialStorage.pruneMaterials(root, { records });
  return index;
}

function main() {
  const render = process.argv.includes('--render');
  if (render) {
    const rendered = listNoticeFiles(ROOT).map((file) => ({
      file,
      changed: renderNoticeArchiveFile(file).changed
    }));
    const index = buildIndex();
    writeIndex(index);
    console.log(JSON.stringify({
      rendered: rendered.length,
      changed: rendered.filter((item) => item.changed).length,
      contests: index.contests.length,
      notices: index.notices.length
    }, null, 2));
    return;
  }
  const check = process.argv.includes('--check');
  const index = buildIndex();
  if (check) {
    for (const [relative, expected] of indexStorage.indexFiles(index)) {
      const file = path.join(ROOT, 'assets', 'notices', relative);
      assert(fs.existsSync(file) && sameText(fs.readFileSync(file, 'utf8'), expected),
        'Notice index is missing or stale: ' + relative);
    }
  } else {
    writeIndex(index);
  }
  console.log(JSON.stringify({
    contests: index.contests.length,
    notices: index.notices.length,
    withdrawn: index.notices.filter((notice) => notice.status === 'withdrawn').length,
    archiveFiles: listNoticeFiles(ROOT).length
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
  SCHEMA_VERSION,
  PHASES,
  normalizeNewlines,
  sameText,
  parseNoticeMarkdown,
  serializeNoticeMarkdown,
  readNoticeArchive,
  renderNoticeArchiveFile,
  writeNoticeArchive,
  mergeNoticeArchive,
  contentHashForRevision,
  loadContestDocs,
  displayContest,
  loadNoticeRecords,
  buildIndex,
  validateIndex,
  writeIndex,
  textToAnchor: (value) => constrainId(value, 160)
};
