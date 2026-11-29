'use strict';

const crypto = require('node:crypto');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

function digest(value) {
  return crypto.createHash('sha256').update(stable(value)).digest('hex');
}

function normalizeTitle(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/^\s*(?:转载|转发|来源)[:：]?\s*/i, '')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function sourceMap(config) {
  return new Map((config.sources || []).map((source) => [source.id, source]));
}

function sourcePriority(source) {
  return ({ primary: 0, secondary: 1, repost: 2 })[source && source.tier] ?? 9;
}

function matchSignature(item) {
  return (item.matches || []).map((match) =>
    match.contestId + ':' + match.trackId).sort().join('|') || 'unmatched';
}

function repostKey(item) {
  return [
    normalizeTitle(item.title),
    String(item.publishedAt || ''),
    matchSignature(item),
    stable(item.facts || {}),
    stable(item.factRecords || [])
  ].join('|');
}

function extractScope(item, config) {
  const text = String([item.title, item.bodyText].filter(Boolean).join(' '))
    .normalize('NFKC');
  const configured = config.scopes || {};
  const season = (String(text).match(/(20\d{2})(?:\s*[–—-]\s*(20\d{2}))?/) || [])[0] || '';
  const region = (configured.regions || []).find((value) => text.includes(value)) || '';
  const group = (configured.groups || []).find((value) => text.includes(value)) || '';
  const stage = (configured.stages || []).find((value) => text.includes(value)) || '';
  return {
    season: String(item.scope && item.scope.season || season || ''),
    region: String(item.scope && item.scope.region || region || ''),
    group: String(item.scope && item.scope.group || group || ''),
    stage: String(item.scope && item.scope.stage || stage || '')
  };
}

function scopeMatches(scope, target) {
  const expected = target || {};
  if (expected.season && String(scope.season || '') &&
      !String(scope.season).includes(String(expected.season))) return false;
  if (expected.region && String(scope.region || '') &&
      scope.region !== expected.region) return false;
  if (expected.group && String(scope.group || '') &&
      scope.group !== expected.group) return false;
  return true;
}

function scopeKey(scope) {
  const value = scope || {};
  return [
    String(value.season || ''),
    String(value.region || ''),
    String(value.group || ''),
    String(value.stage || '')
  ].map((part) => part.replace(/[|\r\n]+/g, ' ').trim()).join('|');
}

function independentFamilies(sourceIds, sources) {
  return [...new Set((sourceIds || []).map((id) =>
    (sources.get(id) || {}).family || id))].sort();
}

const FACT_PHASES = {
  registrationStart: 'registration',
  registrationEnd: 'registration',
  submissionStart: 'submission',
  submissionEnd: 'submission',
  examStart: 'competition',
  examEnd: 'competition',
  examDate: 'competition'
};

function verificationRecords(item) {
  if (Array.isArray(item.factRecords) && item.factRecords.length) {
    return item.factRecords.map((record) => ({ item, record, legacy: false }));
  }
  const result = [];
  for (const match of item.matches || []) {
    for (const [field, value] of Object.entries(item.facts || {})) {
      if (!FACT_PHASES[field]) continue;
      result.push({
        item,
        legacy: true,
        record: {
          contestId: match.contestId,
          trackId: match.trackId,
          phase: FACT_PHASES[field],
          field,
          value,
          evidence: item.fieldEvidence && item.fieldEvidence[field] || null,
          scope: clone(item.scope || {})
        }
      });
    }
  }
  return result;
}

function dedupeReposts(items, config) {
  const sources = sourceMap(config);
  const sorted = items.slice().sort((left, right) => {
    const leftSource = sources.get(left.sourceId);
    const rightSource = sources.get(right.sourceId);
    return sourcePriority(leftSource) - sourcePriority(rightSource) ||
      String(left.sourceId).localeCompare(String(right.sourceId)) ||
      String(left.canonicalUrl).localeCompare(String(right.canonicalUrl));
  });
  const groups = new Map();
  for (const item of sorted) {
    const source = sources.get(item.sourceId) || {};
    const family = source.family || item.sourceId;
    const key = repostKey(item);
    let group = groups.get(key + '|' + family);
    if (!group && source.tier === 'repost') {
      group = Array.from(groups.values()).find((candidate) =>
        candidate.key === key && candidate.source.tier !== 'repost');
    }
    if (!group) {
      group = {
        key,
        source,
        primary: clone(item),
        items: []
      };
      groups.set(key + '|' + family, group);
    }
    group.items.push(item);
  }
  const kept = [];
  for (const group of groups.values()) {
    const primary = clone(group.primary);
    primary.reposts = group.items.filter((item) =>
      item.sourceId !== primary.sourceId ||
      item.canonicalUrl !== primary.canonicalUrl).map((item) => ({
      sourceId: item.sourceId,
      family: (sources.get(item.sourceId) || {}).family || item.sourceId,
      url: item.canonicalUrl,
      title: item.title
    }));
    primary.repostFingerprint = digest(group.items.map((item) => ({
      sourceId: item.sourceId,
      canonicalUrl: item.canonicalUrl,
      title: item.title
    })));
    kept.push(primary);
  }
  return kept.sort((left, right) =>
    left.sourceId.localeCompare(right.sourceId) ||
    left.officialId.localeCompare(right.officialId));
}

function sameFactSet(items) {
  return items.every((item) => stable(item.facts || {}) === stable(items[0].facts || {}));
}

function crossVerify(items, config) {
  const sources = sourceMap(config);
  const liveVerification = !(config.crossVerification &&
    config.crossVerification.enabled === false);
  const next = items.map((item) => {
    const result = clone(item);
    result.scope = extractScope(result, config);
    result.fieldEvidence = result.fieldEvidence || {};
    return result;
  });
  const groups = new Map();
  for (const item of next) {
    const source = sources.get(item.sourceId);
    if (!source || source.tier === 'repost') continue;
    for (const entry of verificationRecords(item)) {
      const record = entry.record;
      const recordScope = record.scope || item.scope;
      const key = record.contestId + ':' + record.trackId + '|' + scopeKey(recordScope);
      if (!groups.has(key)) {
        groups.set(key, {
          contestId: record.contestId,
          trackId: record.trackId,
          scope: recordScope,
          items: []
        });
      }
      groups.get(key).items.push(item);
    }
  }
  for (const group of groups.values()) {
    const families = new Set(group.items.map((item) =>
      ((sources.get(item.sourceId) || {}).family || item.sourceId)));
    if (families.size < 2 || !liveVerification) {
      group.items.forEach((item) => {
        item.verification = { status: 'single-source', sourceIds: [item.sourceId] };
        for (const entry of verificationRecords(item)) {
          if (entry.record.contestId !== group.contestId ||
              entry.record.trackId !== group.trackId ||
              scopeKey(entry.record.scope || item.scope) !== scopeKey(group.scope)) continue;
          entry.record.evidence = Object.assign({}, entry.record.evidence || {}, {
            value: String(entry.record.value),
            verification: {
              status: 'single-source',
              sourceIds: [item.sourceId],
              families: independentFamilies([item.sourceId], sources)
            }
          });
          if (entry.legacy) {
            item.fieldEvidence[entry.record.field] = entry.record.evidence;
          }
        }
      });
      continue;
    }
    const entriesByField = new Map();
    group.items.forEach((item) => {
      for (const entry of verificationRecords(item)) {
        if (entry.record.contestId !== group.contestId ||
            entry.record.trackId !== group.trackId ||
            scopeKey(entry.record.scope || item.scope) !== scopeKey(group.scope)) continue;
        const key = entry.record.phase + ':' + entry.record.field;
        if (!entriesByField.has(key)) entriesByField.set(key, []);
        entriesByField.get(key).push(entry);
      }
    });
    for (const [fieldKey, entries] of entriesByField) {
      const field = entries[0].record.field;
      const values = new Map();
      for (const entry of entries) {
        const value = String(entry.record.value);
        if (!values.has(value)) values.set(value, []);
        values.get(value).push(entry);
      }
      if (values.size === 1) {
        const [value, matches] = Array.from(values.entries())[0];
        const sourceIds = [...new Set(matches.map((entry) => entry.item.sourceId))].sort();
        const families = independentFamilies(sourceIds, sources);
        matches.forEach((entry) => {
          entry.record.evidence = Object.assign({}, entry.record.evidence || {}, {
            value,
            verification: {
              status: families.length > 1 ? 'confirmed' : 'single-source',
              sourceIds,
              families
            }
          });
          if (entry.legacy) {
            entry.item.fieldEvidence[field] = entry.record.evidence;
          }
          entry.item.verification = {
            status: families.length > 1 ? 'confirmed' : 'single-source',
            field: fieldKey,
            sourceIds,
            families
          };
        });
      } else {
        entries.forEach((entry) => {
          const item = entry.item;
          const conflicts = Array.from(values.entries()).map(([value, matches]) => ({
            value,
            sourceIds: matches.map((match) => match.item.sourceId).sort()
          }));
          entry.record.evidence = Object.assign({}, entry.record.evidence || {}, {
            verification: {
              status: 'conflict',
              conflicts,
              families: independentFamilies(
                conflicts.flatMap((conflict) => conflict.sourceIds),
                sources
              )
            }
          });
          item.verification = { status: 'conflict', field: fieldKey };
          if (entry.legacy) {
            item.fieldEvidence[field] = entry.record.evidence;
            delete item.facts[field];
          } else {
            item.factRecords = (item.factRecords || []).filter((record) =>
              record !== entry.record);
          }
          item.review = item.review || { required: false, reasons: [] };
          item.review.reasons = [...new Set((item.review.reasons || [])
            .concat('cross-source-conflict:' + field))].sort();
          item.review.required = true;
        });
      }
    }
  }
  return next;
}

function applyCrossChecks(capture, config) {
  assert(capture && Array.isArray(capture.items), 'Capture items are required.');
  const deduped = dedupeReposts(capture.items, config);
  const items = crossVerify(deduped, config);
  const crossVerification = {
    enabled: Boolean(config.crossVerification && config.crossVerification.enabled),
    reason: config.crossVerification && config.crossVerification.reason || '',
    confirmedItems: items.filter((item) =>
      item.verification && item.verification.status === 'confirmed').length,
    conflictItems: items.filter((item) =>
      item.verification && item.verification.status === 'conflict').length
  };
  return Object.assign({}, capture, { items, crossVerification });
}

function reviewReport(capture, config) {
  return {
    sources: (config.sources || []).map((source) => {
      const run = (capture.sources || []).find((item) => item.id === source.id) || {};
      return {
        id: source.id,
        family: source.family,
        sourceStatus: source.enabled === false ? 'disabled' : 'approved',
        captureStatus: run.status || 'not-run',
        items: Number(run.items || 0)
      };
    }),
    notices: (capture.items || []).map((item) => ({
      sourceId: item.sourceId,
      officialId: item.officialId,
      title: item.title,
      url: item.canonicalUrl,
      reviewReasons: item.review && item.review.reasons || [],
      reposts: item.reposts || [],
      verification: item.verification || null,
      fields: Array.isArray(item.factRecords) && item.factRecords.length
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
    }))
  };
}

module.exports = {
  normalizeTitle,
  extractScope,
  scopeKey,
  scopeMatches,
  dedupeReposts,
  crossVerify,
  applyCrossChecks,
  reviewReport,
  digest
};
