'use strict';

const crypto = require('node:crypto');
const path = require('node:path');

const PHASE_DATE_FIELDS = ['at', 'start', 'end', 'date'];
const FACT_PHASES = {
  registrationStart: 'registration',
  registrationEnd: 'registration',
  submissionStart: 'submission',
  submissionEnd: 'submission',
  examStart: 'competition',
  examEnd: 'competition',
  examDate: 'competition'
};
const SOURCE_META = {
  'lanqiao-individual': {
    title: '蓝桥杯官网 · 个人赛',
    url: 'https://dasai.lanqiao.cn/pages/v7/dasai/competition/individual_competition.html'
  },
  'ncccu-2026': {
    title: '全国高校计算机能力挑战赛官网',
    url: 'https://www.ncccu.org.cn/'
  }
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stableStringify(value) {
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

function stableHash(value) {
  return crypto.createHash('sha256').update(stableStringify(value)).digest('hex');
}

function shortHash(value) {
  return crypto.createHash('sha1').update(String(value)).digest('hex').slice(0, 12);
}

function normalizeSourceUrl(value) {
  const source = String(value || '').trim();
  if (!source) return '';
  try {
    const url = new URL(source);
    url.hash = '';
    url.username = '';
    url.password = '';
    if (url.pathname.length > 1) {
      url.pathname = url.pathname.replace(/\/+$/, '');
    }
    const query = [];
    for (const [name, entryValue] of url.searchParams) {
      if (/^utm_/i.test(name)) continue;
      query.push([name, entryValue]);
    }
    query.sort((left, right) =>
      left[0].localeCompare(right[0]) ||
      left[1].localeCompare(right[1]));
    url.search = '';
    for (const [name, entryValue] of query) url.searchParams.append(name, entryValue);
    return url.href;
  } catch (error) {
    return source.replace(/#.*$/, '');
  }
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

function seasonToken(value) {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

function noticeIdFor(sourceId, officialId, canonicalUrl, season) {
  const source = String(sourceId || 'notice');
  const normalizedUrl = normalizeSourceUrl(canonicalUrl);
  const official = String(officialId || shortHash(normalizedUrl));
  const base = source + '-' + official;
  const normalizedSeason = seasonToken(season);
  if (source === 'lanqiao-individual' && official === 'official' &&
      normalizedSeason === '2026-2027') {
    return 'lanqiao-individual-official';
  }
  const seasonYears = String(season || '').match(/\d{4}/g) || [];
  const baseHasSeason = seasonYears.length > 0 &&
    seasonYears.every((year) => base.includes(year));
  if (normalizedSeason && !baseHasSeason) {
    return constrainId(base + '-' + normalizedSeason, 128);
  }
  return constrainId(base, 128);
}

function noticeIdForItem(item) {
  return noticeIdFor(
    item.sourceId,
    item.officialId,
    item.canonicalUrl,
    item.facts && item.facts.season
  );
}

function detailHref(noticeId, phaseId) {
  return 'assets/notices/detail.html?id=' + encodeURIComponent(noticeId) +
    '#' + encodeURIComponent(phaseId);
}

function sourceMeta(item, capture) {
  const declared = (capture.sources || []).find((source) => source.id === item.sourceId) || {};
  const fallback = SOURCE_META[item.sourceId] || {};
  const title = declared.title || fallback.title || item.sourceId;
  const url = declared.url || fallback.url || item.canonicalUrl || '';
  return {
    id: String(item.sourceId),
    title,
    label: title,
    url,
    href: url,
    season: String(declared.season || item.facts && item.facts.season || ''),
    family: String(declared.family || ''),
    tier: String(declared.tier || fallback.tier || 'primary')
  };
}

function hasDate(phase) {
  return PHASE_DATE_FIELDS.some((field) => phase && phase[field]);
}

function inferPhase(item) {
  const value = [item.title, item.bodyText].filter(Boolean).join(' ');
  if (/报名/.test(value)) return 'registration';
  if (/作品提交|提交截止|方案提交/.test(value)) return 'submission';
  if (/国赛|总决赛|全国决赛/.test(value)) return 'national';
  if (/区域赛|省赛|考试|比赛|竞赛/.test(value)) return 'competition';
  if (/结束|完赛/.test(value)) return 'finished';
  return 'announcement';
}

function phaseId(noticeId, trackId, phase) {
  return constrainId(
    noticeId + '--' + constrainId(trackId || 'unmatched', 52) + '--' + phase,
    160
  );
}

function phaseStatus(item) {
  return item.review && item.review.required ? 'needs-review' : 'active';
}

function structuredPhase(noticeId, item, match, phase, schedule, field) {
  const id = phaseId(noticeId, match.trackId, phase);
  const date = schedule[field];
  const fieldEvidence = item.fieldEvidence && (
    item.fieldEvidence[field] ||
    item.fieldEvidence[match.trackId + ':' + field]
  );
  const result = {
    id,
    contestId: String(match.contestId || 'unmatched'),
    trackId: String(match.trackId || 'unmatched'),
    phase,
    label: phase === 'registration'
      ? '报名'
      : phase === 'submission'
        ? '作品提交'
        : phase === 'national'
          ? '全国总决赛'
          : '区域赛 / 省赛',
    status: phaseStatus(item),
    evidence: Object.assign({
      kind: 'official-structured',
      locator: 'source:' + (item.officialId || item.canonicalUrl) + '#' + field,
      label: item.title || '官网结构化赛程'
    }, fieldEvidence || {}, {
      excerpt: String(fieldEvidence && fieldEvidence.excerpt || date || '').slice(0, 1000)
    }),
    noticeHref: detailHref(noticeId, id),
    countdownEligible: true
  };
  if (item.scope && Object.keys(item.scope).length) {
    result.scope = clone(item.scope);
  }
  if (field === 'examStart') result.start = date;
  else if (field === 'examEnd') result.end = date;
  else if (field === 'examDate') result.date = date;
  else if (field === 'registrationStart') result.start = date;
  else if (field === 'submissionStart') result.start = date;
  else result.at = date;
  return result;
}

function genericPhase(noticeId, item, match) {
  const phase = inferPhase(item);
  const id = phaseId(noticeId, match.trackId, phase);
  const result = {
    id,
    contestId: String(match.contestId || 'unmatched'),
    trackId: String(match.trackId || 'unmatched'),
    phase,
    label: item.title || '赛事通知',
    status: phaseStatus(item),
    evidence: {
      kind: 'official-notice',
      locator: 'notice:' + (item.officialId || item.canonicalUrl || noticeId) + '#body',
      label: '官方公告原文',
      excerpt: String(item.bodyText || item.title || '').slice(0, 1000)
    },
    text: String(item.bodyText || item.title || '原文未提取到阶段日期').slice(0, 1200),
    noticeHref: detailHref(noticeId, id),
    countdownEligible: false
  };
  if (item.scope && Object.keys(item.scope).length) {
    result.scope = clone(item.scope);
  }
  return result;
}

function scheduleForTrack(item, trackId) {
  const tracks = item.facts && Array.isArray(item.facts.tracks) ? item.facts.tracks : [];
  const match = tracks.find((track) => track && track.trackId === trackId);
  return match && match.schedule ? match.schedule : null;
}

function factRecordsForMatch(item, match) {
  return (item.factRecords || []).filter((record) =>
    record.contestId === match.contestId &&
    record.trackId === match.trackId &&
    FACT_PHASES[record.field]);
}

function phaseFromFactRecords(noticeId, item, match, phase, records) {
  const schedule = {};
  for (const record of records) schedule[record.field] = record.value;
  const primary = schedule.registrationStart
    ? 'registrationStart'
    : schedule.registrationEnd
      ? 'registrationEnd'
      : schedule.submissionStart
        ? 'submissionStart'
        : schedule.submissionEnd
          ? 'submissionEnd'
          : schedule.examStart
            ? 'examStart'
            : schedule.examEnd
              ? 'examEnd'
              : 'examDate';
  const evidence = (records.find((record) => record.field === primary) || records[0]).evidence;
  const pseudo = clone(item);
  pseudo.scope = records[0].scope || item.scope;
  pseudo.fieldEvidence = Object.assign({}, item.fieldEvidence || {}, {
    [primary]: evidence,
    [match.trackId + ':' + primary]: evidence
  });
  const base = structuredPhase(noticeId, pseudo, match, phase, schedule, primary);
  for (const dateField of PHASE_DATE_FIELDS) delete base[dateField];
  if (schedule.registrationStart || schedule.submissionStart || schedule.examStart) {
    base.start = schedule.registrationStart || schedule.submissionStart || schedule.examStart;
  }
  if (schedule.registrationEnd || schedule.submissionEnd || schedule.examEnd) {
    base.end = schedule.registrationEnd || schedule.submissionEnd || schedule.examEnd;
  }
  if (schedule.examDate) base.date = schedule.examDate;
  if (evidence) base.evidence = clone(evidence);
  return base;
}

function phasesForMatch(noticeId, item, match) {
  const records = factRecordsForMatch(item, match);
  if (records.length) {
    const byPhase = new Map();
    for (const record of records) {
      const phase = record.phase;
      if (!byPhase.has(phase)) byPhase.set(phase, []);
      byPhase.get(phase).push(record);
    }
    return Array.from(byPhase.entries()).map(([phase, phaseRecords]) =>
      phaseFromFactRecords(noticeId, item, match, phase, phaseRecords));
  }
  const schedule = scheduleForTrack(item, match.trackId) ||
    (item.facts && Object.assign({}, item.facts));
  const phases = [];
  if (schedule) {
    for (const definition of [
      {
        phase: 'registration',
        start: 'registrationStart',
        end: 'registrationEnd',
        locator: 'registration'
      },
      {
        phase: 'submission',
        start: 'submissionStart',
        end: 'submissionEnd',
        locator: 'submission'
      },
      {
        phase: 'competition',
        start: 'examStart',
        end: 'examEnd',
        date: 'examDate',
        locator: 'exam'
      }
    ]) {
      const start = definition.start && schedule[definition.start];
      const end = definition.end && schedule[definition.end];
      const date = definition.date && schedule[definition.date];
      if (!start && !end && !date) continue;
      const primaryField = start
        ? definition.start
        : end
          ? definition.end
          : definition.date;
      const base = structuredPhase(
        noticeId,
        item,
        match,
        definition.phase,
        schedule,
        primaryField
      );
      for (const dateField of PHASE_DATE_FIELDS) delete base[dateField];
      if (start || end) {
        if (start) base.start = start;
        if (end) base.end = end;
      } else {
        base.date = date;
      }
      base.evidence.locator = 'source:' + (item.officialId || item.canonicalUrl) +
        '#' + definition.locator;
      phases.push(base);
    }
  }
  if (!phases.length) phases.push(genericPhase(noticeId, item, match));
  return phases;
}

function fallbackMatches(item) {
  return Array.isArray(item.matches) && item.matches.length
    ? item.matches
    : [{ contestId: 'unmatched', trackId: 'unmatched-1' }];
}

function genericPhaseKeys(phase) {
  return String(phase.text || '').trim().length > 0 && !hasDate(phase);
}

function phaseDateSnapshot(phase) {
  const snapshot = {};
  for (const field of PHASE_DATE_FIELDS) {
    if (phase && phase[field]) snapshot[field] = phase[field];
  }
  return snapshot;
}

function conflictingDateFields(existing, incoming) {
  const before = phaseDateSnapshot(existing);
  const after = phaseDateSnapshot(incoming);
  const beforeValues = [...new Set(Object.values(before).map(String))].sort();
  const afterValues = [...new Set(Object.values(after).map(String))].sort();
  if (JSON.stringify(beforeValues) === JSON.stringify(afterValues)) return [];
  return Object.keys(Object.assign({}, before, after)).filter((field) =>
    String(before[field]) !== String(after[field]));
}

function mergePhases(existingPhases, incomingPhases) {
  const existingById = new Map((existingPhases || []).map((phase) => [phase.id, clone(phase)]));
  const existingByKey = new Map();
  for (const phase of existingPhases || []) {
    const key = phase.contestId + '|' + phase.trackId + '|' + phase.phase;
    if (!existingByKey.has(key)) existingByKey.set(key, phase);
  }
  const consumed = new Set();
  const merged = [];
  for (const incoming of incomingPhases) {
    const key = incoming.contestId + '|' + incoming.trackId + '|' + incoming.phase;
    const existing = existingById.get(incoming.id) || existingByKey.get(key);
    let phase = clone(incoming);
    if (existing) {
      consumed.add(existing.id);
      const conflicts = conflictingDateFields(existing, incoming);
      if (conflicts.length) {
        phase = clone(existing);
        phase.sourceConflict = {
          conflicts: conflicts.map((field) => ({
            field,
            existing: existing[field],
            incoming: incoming[field]
          })),
          incomingEvidence: clone(incoming.evidence || {}),
          incomingStatus: incoming.status
        };
      } else if (hasDate(existing) && !hasDate(incoming)) {
        phase = clone(existing);
        phase.status = incoming.status;
        if (incoming.status === 'withdrawn') {
          phase.countdownEligible = false;
        }
      } else if (!hasDate(existing) && !hasDate(incoming) &&
          genericPhaseKeys(existing) && !genericPhaseKeys(incoming)) {
        phase = clone(existing);
        phase.status = incoming.status;
      }
      phase.id = existing.id;
    }
    phase.id = phase.id || incoming.id;
    phase.noticeHref = detailHref(noticeIdFromPhase(phase) || incoming.noticeHref.split('?id=')[1].split('#')[0], phase.id);
    merged.push(phase);
  }
  for (const existing of existingPhases || []) {
    if (consumed.has(existing.id)) continue;
    merged.push(clone(existing));
  }
  return merged;
}

function noticeIdFromPhase(phase) {
  if (!phase || typeof phase.noticeHref !== 'string') return '';
  try {
    const url = new URL(phase.noticeHref, 'https://example.invalid/');
    return url.searchParams.get('id') || '';
  } catch (error) {
    return '';
  }
}

function buildPhases(noticeId, item, existingRevision) {
  if (item.metadataOnly === true || item.nonStudent === true) return [];
  const incoming = [];
  for (const match of fallbackMatches(item)) {
    incoming.push(...phasesForMatch(noticeId, item, match));
  }
  const phases = mergePhases(
    existingRevision && Array.isArray(existingRevision.phases) ? existingRevision.phases : [],
    incoming
  );
  const ids = new Set();
  return phases.map((phase) => {
    const next = clone(phase);
    next.id = ids.has(next.id) ? constrainId(next.id + '-' + shortHash(stableStringify(next)), 160) : next.id;
    ids.add(next.id);
    next.noticeHref = detailHref(noticeId, next.id);
    return next;
  }).sort((left, right) =>
    left.contestId.localeCompare(right.contestId) ||
    left.trackId.localeCompare(right.trackId) ||
    left.phase.localeCompare(right.phase) ||
    left.id.localeCompare(right.id));
}

function normalizedTitle(value) {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .toLowerCase();
}

function relationTargetId(relation, item, itemIds, existingRecords) {
  const target = relation && relation.target || {};
  const sourceId = target.sourceId || item.sourceId;
  if (target.officialId) {
    const id = noticeIdFor(sourceId, target.officialId, target.canonicalUrl, target.season);
    if (itemIds.has(id) || existingRecords.has(id)) return id;
  }
  if (target.title) {
    const expected = normalizedTitle(target.title);
    const candidates = Array.from(existingRecords.values()).map((record) => {
      const latest = latestRevision(record);
      const actual = normalizedTitle(latest && latest.title);
      return { record, actual };
    }).filter((entry) => entry.actual);
    const exact = candidates.filter((entry) => entry.actual === expected);
    const matches = (exact.length ? exact : candidates.filter((entry) =>
      entry.actual.includes(expected) ||
      expected.includes(entry.actual))).filter((entry) => {
      return entry.record.id !== item.id;
    }).map((entry) => entry.record);
    if (matches.length === 1) return matches[0].id;
  }
  return '';
}

function buildRelations(item, recordMap, existingRecords) {
  return (item.relations || []).map((relation) => {
    const type = relation.type === 'corrects' ? 'amends' : relation.type;
    const targetId = relationTargetId(
      relation,
      item,
      new Set(recordMap.keys()),
      existingRecords
    );
    const target = relation.target || {};
    const targetRecord = targetId
      ? recordMap.get(targetId) || existingRecords.get(targetId) || null
      : null;
    return {
      type,
      noticeId: targetId || undefined,
      targetTitle: targetId
        ? undefined
        : target.title || (target.officialId ? '公告 #' + target.officialId : undefined),
      revision: targetRecord ? targetRecord.currentRevision : undefined,
      evidence: relation.evidence || '',
      status: targetId ? 'resolved' : 'pending-review'
    };
  }).sort((left, right) =>
    String(left.noticeId || left.targetTitle || '').localeCompare(
      String(right.noticeId || right.targetTitle || '')
    ) || left.type.localeCompare(right.type));
}

function revisionHash(revision) {
  return stableHash({
    title: revision.title,
    url: revision.url,
    publishedAt: revision.publishedAt,
    summary: revision.summary,
    reviewReason: revision.reviewReason,
    metadataOnly: revision.metadataOnly === true,
    materials: revision.materials || [],
    scope: revision.scope,
    attachments: revision.attachments,
    relations: revision.relations,
    phases: revision.phases
  });
}

function buildRevision(item, capture, existingRecord, recordMap, existingRecords, now) {
  const id = noticeIdForItem(item);
  const previous = existingRecord
    ? existingRecord.revisions[existingRecord.currentRevision - 1]
    : null;
  const relations = buildRelations(item, recordMap, existingRecords);
  const unresolved = relations.some((relation) => relation.status === 'pending-review');
  const reviewReasons = (item.review && item.review.reasons) || [];
  const phases = buildPhases(id, item, previous);
  const conflictReasons = phases
    .filter((phase) => phase.sourceConflict)
    .map((phase) => 'incoming-date-conflict:' + phase.id);
  const allReviewReasons = [...new Set(reviewReasons.concat(conflictReasons))].sort();
  const needsReview = Boolean(item.review && item.review.required) ||
    unresolved ||
    allReviewReasons.length > 0;
  const revision = {
    revision: existingRecord ? existingRecord.currentRevision + 1 : 1,
    recordedAt: now,
    archivedAt: String(now).slice(0, 10),
    status: needsReview ? 'needs-review' : 'active',
    kind: 'official',
    title: String(item.title || '赛事通知'),
    url: normalizeSourceUrl(item.canonicalUrl),
    publishedAt: item.publishedAt || null,
    summary: String(item.bodyText || item.title || '').slice(0, 500),
    reviewReason: allReviewReasons.join(', '),
    contestId: '',
    trackId: '',
    contestName: '',
    trackName: '',
    attachments: (item.attachments || []).map((attachment) => ({
      label: attachment.title || attachment.filename || attachment.url,
      href: attachment.url,
      kind: attachment.kind || '',
      contentType: attachment.contentType || undefined,
      digest: attachment.digest || undefined,
      size: attachment.size || undefined,
      page: attachment.page || undefined,
      extraction: attachment.extraction || undefined
    })),
    materials: item.materials || [],
    scope: item.scope && typeof item.scope === 'object' ? clone(item.scope) : {},
    relations,
    phases,
    contentHash: ''
  };
  if (item.metadataOnly === true || item.nonStudent === true) {
    revision.metadataOnly = true;
    revision.status = 'needs-review';
    revision.contestId = String(item.contestId || '');
  } else {
    revision.contestId = revision.phases[0].contestId;
    revision.trackId = revision.phases[0].trackId;
  }
  revision.contentHash = revisionHash(revision);
  return revision;
}

function buildRecord(item, capture, existingRecord, recordMap, existingRecords, archive, now) {
  const id = noticeIdForItem(item);
  const revision = buildRevision(
    item,
    capture,
    existingRecord,
    recordMap,
    existingRecords,
    now
  );
  const record = {
    schemaVersion: archive.SCHEMA_VERSION,
    id,
    sourceId: item.sourceId,
    source: sourceMeta(item, capture),
    currentRevision: revision.revision,
    revisions: existingRecord
      ? existingRecord.revisions.concat(revision)
      : [revision]
  };
  archive.serializeNoticeMarkdown(record);
  return record;
}

function latestRevision(record) {
  return record.revisions[record.currentRevision - 1];
}

function changeFields(revision) {
  const fields = {
    title: revision.title,
    url: revision.url,
    publishedAt: revision.publishedAt,
    summary: revision.summary,
    status: revision.status,
    reviewReason: revision.reviewReason,
    metadataOnly: revision.metadataOnly === true,
    materials: revision.materials || [],
    scope: revision.scope,
    relations: revision.relations,
    attachments: revision.attachments
  };
  for (const phase of revision.phases || []) {
    const prefix = 'phase:' + phase.id;
    for (const field of [
      'label',
      'phase',
      'status',
      'at',
      'start',
      'end',
      'date',
      'text',
      'countdownEligible',
      'evidence',
      'scope'
    ]) {
      fields[prefix + '.' + field] = phase[field];
    }
  }
  return fields;
}

function describeChanges(previous, incoming) {
  const before = previous ? changeFields(latestRevision(previous)) : {};
  const after = changeFields(latestRevision(incoming));
  const keys = new Set(Object.keys(before).concat(Object.keys(after)));
  const changes = [];
  for (const field of Array.from(keys).sort()) {
    const from = before[field] === undefined ? null : before[field];
    const to = after[field] === undefined ? null : after[field];
    if (JSON.stringify(from) === JSON.stringify(to)) continue;
    changes.push({ field, from, to });
  }
  return changes;
}

function hasConfirmedDates(record) {
  if (!record) return false;
  return latestRevision(record).phases.some((phase) =>
    ['at', 'start', 'end', 'date'].some((field) => phase[field]));
}

function preserveForFailure(item, previous) {
  if (!previous) return false;
  if (item.preserveExisting === true) return true;
  if (!hasConfirmedDates(previous)) return false;
  if (item.metadataOnly === true && !(item.relations || []).length) return true;
  const reasons = item.review && item.review.reasons || [];
  return reasons.some((reason) => [
    'document-download-failed',
    'document-parse-failed',
    'pdf-text-unreadable',
    'pdf-page-unreadable',
    'ai-extraction-failed',
    'ocr-extraction-failed'
  ].includes(reason));
}

function persistCapture(capture, options) {
  const opts = options || {};
  const archive = opts.archive;
  if (!archive || typeof archive.loadNoticeRecords !== 'function' ||
      typeof archive.writeNoticeArchive !== 'function' ||
      typeof archive.serializeNoticeMarkdown !== 'function') {
    throw new Error('persistCapture requires archive.cjs read, validate and serialize APIs.');
  }
  if (!capture || !Array.isArray(capture.items) || !capture.items.length) {
    throw new Error('Refusing to persist an empty notice capture.');
  }
  const root = path.resolve(opts.root || path.resolve(__dirname, '..', '..', '..'));
  const now = opts.now || new Date().toISOString();
  const existingRecords = new Map(
    archive.loadNoticeRecords({ root }).map((record) => [record.id, record])
  );
  const recordMap = new Map();
  const materialsApi = require('./materials.cjs');
  const materialLookup = materialsApi.materialLookup(existingRecords.values());
  for (const item of capture.items) {
    const id = noticeIdForItem(item);
    recordMap.set(id, existingRecords.get(id) || null);
  }

  const changed = [];
  const changes = [];
  let written = 0;
  let preserved = 0;
  for (const item of capture.items) {
    const id = noticeIdForItem(item);
    const previous = existingRecords.get(id) || null;
    if (preserveForFailure(item, previous)) {
      preserved += 1;
      continue;
    }
    item.materials = materialsApi.storeMaterials(root, item,
      previous && latestRevision(previous), materialLookup);
    const record = buildRecord(
      item,
      capture,
      previous,
      recordMap,
      existingRecords,
      archive,
      now
    );
    const latest = latestRevision(record);
    if (previous && latest.contentHash === latestRevision(previous).contentHash) {
      recordMap.set(id, previous);
      continue;
    }
    const stored = archive.writeNoticeArchive(root, record);
    changes.push({
      id,
      sourceId: item.sourceId,
      title: latest.title,
      url: latest.url,
      fields: describeChanges(previous, stored.record || record)
    });
    existingRecords.set(id, record);
    recordMap.set(id, record);
    changed.push(id);
    written += 1;
  }

  let index = null;
  if (opts.writeIndex === true) {
    index = archive.writeIndex({ root });
  }
  return {
    changed: changed.length > 0,
    changedNotices: changed.sort(),
    notices: existingRecords.size,
    written,
    preserved,
    changes,
    index: index ? {
      contests: index.contests.length,
      notices: index.notices.length,
      withdrawn: index.notices.filter((notice) => notice.status === 'withdrawn').length
    } : null
  };
}

module.exports = {
  noticeIdFor,
  noticeIdForItem,
  normalizeSourceUrl,
  detailHref,
  buildPhases,
  buildRelations,
  buildRevision,
  buildRecord,
  describeChanges,
  persistCapture
};
