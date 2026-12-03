'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CATALOG_PATH = path.join(__dirname, '..', '..', 'contests', '_catalog', 'catalog.json');
const SCHOOL_LEVEL_RE = /校赛|校内|院赛|学院赛/;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[\s"'“”‘’·•—–\-—_（）()【】[\]：:，,。.、/\\]/g, '')
    .toLowerCase();
}

function loadCatalog(options) {
  const opts = options || {};
  const file = opts.file || CATALOG_PATH;
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
  validateCatalog(catalog);
  return catalog;
}

function validateCatalog(catalog) {
  assert(catalog && typeof catalog === 'object' && !Array.isArray(catalog),
    'Contest catalog must be an object.');
  assert(catalog.schemaVersion === 1, 'Unsupported contest catalog version.');
  assert(Array.isArray(catalog.documents) && catalog.documents.length,
    'Contest catalog must contain documents.');
  assert(Array.isArray(catalog.trackedContests),
    'Contest catalog must contain trackedContests.');
  const documentIds = new Set();
  const entriesByDocument = new Map();
  const nationalKeys = new Set();
  for (const document of catalog.documents) {
    assert(document && typeof document === 'object', 'Catalog document must be an object.');
    assert(/^[a-z0-9][a-z0-9-]+$/.test(document.id || ''),
      'Catalog document id is invalid.');
    assert(!documentIds.has(document.id), 'Duplicate catalog document id: ' + document.id);
    documentIds.add(document.id);
    assert(typeof document.title === 'string' && document.title,
      document.id + '.title is missing.');
    assert(typeof document.domain === 'string' && document.domain,
      document.id + '.domain is missing.');
    assert(typeof document.sourceLabel === 'string' && document.sourceLabel,
      document.id + '.sourceLabel is missing.');
    assert(Array.isArray(document.entries) && document.entries.length,
      document.id + '.entries must not be empty.');
    const numbers = new Set();
    const names = new Set();
    for (const entry of document.entries) {
      assert(entry && typeof entry === 'object', document.id + ' entry must be an object.');
      assert(Number.isInteger(entry.no) && entry.no > 0,
        document.id + ' entry number is invalid.');
      assert(!numbers.has(entry.no), document.id + ' has duplicate entry number ' + entry.no);
      numbers.add(entry.no);
      assert(typeof entry.name === 'string' && entry.name.trim(),
        document.id + ' entry ' + entry.no + ' name is missing.');
      assert(!SCHOOL_LEVEL_RE.test(entry.name),
        document.id + ' contains school-level event: ' + entry.name);
      const key = normalizeText(entry.name);
      assert(!names.has(key), document.id + ' contains duplicate event: ' + entry.name);
      names.add(key);
      if (!String(document.domain).includes('河北')) nationalKeys.add(key);
      if (entry.excluded) {
        assert(typeof entry.reason === 'string' && entry.reason,
          document.id + ' entry ' + entry.no + ' exclusion reason is missing.');
      }
      if (entry.category === 'national-selection') {
        assert(typeof entry.parent === 'string' && entry.parent,
          document.id + ' entry ' + entry.no + ' parent is missing.');
      }
    }
    entriesByDocument.set(document.id, document.entries);
  }

  const trackedKeys = new Set();
  for (const tracked of catalog.trackedContests) {
    assert(tracked && typeof tracked === 'object', 'trackedContests entry must be an object.');
    const entries = entriesByDocument.get(tracked.document);
    assert(entries, 'trackedContests references unknown document: ' + tracked.document);
    const entry = entries.find((item) => item.no === tracked.no);
    assert(entry, 'trackedContests references unknown entry: ' +
      tracked.document + '#' + tracked.no);
    assert(typeof tracked.contestId === 'string' && tracked.contestId,
      'trackedContests.contestId is missing.');
    const key = tracked.document + ':' + tracked.no;
    assert(!trackedKeys.has(key), 'Duplicate tracked contest mapping: ' + key);
    trackedKeys.add(key);
  }

  const hebei = catalog.documents.find((document) => document.id === 'hebei-2026');
  if (hebei) {
    for (const entry of hebei.entries) {
      if (entry.category !== 'national-selection') continue;
      assert(nationalKeys.has(normalizeText(entry.parent)),
        'Hebei selection has unknown national parent: ' + entry.name);
    }
  }
  return catalog;
}

function documentById(catalog, id) {
  return (catalog.documents || []).find((document) => document.id === id) || null;
}

function entryKey(document, entry) {
  return document.id + ':' + entry.no;
}

function trackedMap(catalog) {
  return new Map((catalog.trackedContests || []).map((item) => [
    item.document + ':' + item.no,
    item.contestId
  ]));
}

function nationalLookup(catalog) {
  const lookup = new Map();
  for (const document of catalog.documents) {
    if (String(document.domain).includes('河北')) continue;
    for (const entry of document.entries) {
      lookup.set(normalizeText(entry.name), { document, entry });
    }
  }
  return lookup;
}

function uniqueCatalogEntries(catalog) {
  const tracked = trackedMap(catalog);
  const seen = new Set();
  const rows = [];
  const excluded = [];
  const nationalSelectionDuplicates = [];
  const nationalByKey = nationalLookup(catalog);
  for (const document of catalog.documents) {
    for (const entry of document.entries) {
      const contestId = tracked.get(entryKey(document, entry)) || '';
      const base = {
        documentId: document.id,
        documentTitle: document.title,
        sourceLabel: document.sourceLabel,
        domain: document.domain,
        no: entry.no,
        name: entry.name,
        category: entry.category || (String(document.domain).includes('河北')
          ? 'provincial'
          : 'national'),
        contestId,
        remark: entry.remark || ''
      };
      if (entry.excluded) {
        excluded.push(Object.assign({}, base, { reason: entry.reason }));
        continue;
      }
      if (entry.category === 'national-selection') {
        const parent = nationalByKey.get(normalizeText(entry.parent));
        nationalSelectionDuplicates.push(Object.assign({}, base, {
          parentName: parent.entry.name,
          parentDocumentId: parent.document.id,
          parentNo: parent.entry.no
        }));
        continue;
      }
      const key = normalizeText(entry.name);
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push(base);
    }
  }
  return { rows, excluded, nationalSelectionDuplicates };
}

function configuredContests(root) {
  const directory = path.join(root, 'assets', 'contests');
  return fs.readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8')))
    .filter((contest) => contest && typeof contest === 'object' && contest.id)
    .map((contest) => resolveContestConfig(contest));
}

function resolveContestConfig(contest) {
  if (!contest.catalogRef) return contest;
  const ref = contest.catalogRef;
  const row = uniqueCatalogEntries(loadCatalog()).rows.find((entry) =>
    entry.documentId === ref.documentId && entry.no === ref.no);
  assert(row, 'Unknown catalog reference: ' + JSON.stringify(ref));
  const base = contestFromCatalogRow(row);
  assert(base.id === contest.id, 'Catalog reference id mismatch: ' + contest.id);
  return Object.assign(base, contest);
}

function loadPublicIndex(root) {
  const file = path.join(root, 'assets', 'notices', 'index.json');
  if (!fs.existsSync(file)) return null;
  return require('./index-files.cjs').readIndex(file);
}

function dataIntegrity(index, contests) {
  const contestsInIndex = Array.isArray(index && index.contests) ? index.contests : [];
  const notices = Array.isArray(index && index.notices) ? index.notices : [];
  const trackStatus = {
    ranged: 0,
    dated: 0,
    'text-only': 0,
    'missing-date': 0,
    'missing-events': 0,
    placeholder: 0
  };
  const trackGaps = [];
  const trackDetails = [];
  for (const contest of contestsInIndex) {
    const configured = contests.find((entry) => entry.id === contest.id);
    const coverage = configured && configured.automation && configured.automation.coverage || [];
    for (const track of contest.tracks || []) {
      if (track.placeholder === true) {
        trackStatus.placeholder += 1;
        trackGaps.push({ contestId: contest.id, trackId: track.id, status: 'placeholder' });
        continue;
      }
      const events = track.schedule && Array.isArray(track.schedule.events)
        ? track.schedule.events.filter((event) => event && event.status !== 'withdrawn')
        : [];
      const requirements = coverage.find((entry) => entry.trackId === track.id);
      const requiredFields = requirements && requirements.requiredFields || [];
      const schedule = track.schedule || {};
      trackDetails.push({
        contestId: contest.id,
        trackId: track.id,
        requiredFields,
        missingRequiredFields: requiredFields.filter((field) => !schedule[field]),
        requirementsDefined: requiredFields.length > 0,
        stages: events.map((event) => {
          const evidence = event.evidence || {};
          const dated = Boolean(event.start || event.end || event.at || event.date);
          return {
            id: event.phaseId || '',
            noticeId: event.noticeId || '',
            phase: event.phase || event.type || '',
            label: event.label || '',
            status: event.status || '',
            start: event.start || '',
            end: event.end || '',
            at: event.at || event.date || '',
            text: event.text || '',
            needsReview: event.status === 'needs-review' || !dated,
            missingLocator: !evidence.locator && !evidence.page && !evidence.image,
            missingDateExcerpt: dated && !evidence.excerpt
          };
        })
      });
      if (!events.length) {
        trackStatus['missing-events'] += 1;
        trackGaps.push({ contestId: contest.id, trackId: track.id, status: 'missing-events' });
        continue;
      }
      const dated = events.filter((event) =>
        event.start || event.end || event.at || event.date);
      if (!dated.length) {
        const hasText = events.some((event) => String(event.text || '').trim());
        const status = hasText ? 'text-only' : 'missing-date';
        trackStatus[status] += 1;
        trackGaps.push({ contestId: contest.id, trackId: track.id, status });
        continue;
      }
      if (dated.some((event) => event.start && event.end)) trackStatus.ranged += 1;
      else trackStatus.dated += 1;
    }
  }

  let phaseCount = 0;
  let datedPhaseCount = 0;
  let phasesMissingLocator = 0;
  let datedPhasesMissingExcerpt = 0;
  for (const notice of notices) {
    for (const phase of notice.phases || []) {
      phaseCount += 1;
      const evidence = phase.evidence || {};
      const dated = phase.start || phase.end || phase.at || phase.date;
      if (!evidence.locator && !evidence.page && !evidence.image) phasesMissingLocator += 1;
      if (dated) {
        datedPhaseCount += 1;
        if (!evidence.excerpt) datedPhasesMissingExcerpt += 1;
      }
    }
  }

  const tiers = { primary: 0, secondary: 0, repost: 0 };
  let contestsWithBackupSources = 0;
  for (const contest of contests) {
    const sources = contest.automation && Array.isArray(contest.automation.sources)
      ? contest.automation.sources
      : [];
    let backups = 0;
    for (const source of sources) {
      const tier = source.tier || 'primary';
      if (!Object.prototype.hasOwnProperty.call(tiers, tier)) continue;
      tiers[tier] += 1;
      if (tier === 'secondary' || tier === 'repost') backups += 1;
    }
    if (backups) contestsWithBackupSources += 1;
  }

  return {
    schedules: {
      tracks: Object.values(trackStatus).reduce((total, value) => total + value, 0),
      ...trackStatus,
      gaps: trackGaps
    },
    information: {
      dateRangeIsNotCompleteness: true,
      tracksWithoutDefinedRequirements: trackDetails.filter((track) =>
        !track.requirementsDefined).length,
      tracksMissingRequiredFields: trackDetails.filter((track) =>
        track.missingRequiredFields.length).length,
      tracksWithUnresolvedStages: trackDetails.filter((track) =>
        !track.stages.length || track.stages.some((stage) => stage.needsReview)).length,
      tracks: trackDetails
    },
    evidence: {
      notices: notices.length,
      phases: phaseCount,
      datedPhases: datedPhaseCount,
      phasesMissingLocator,
      datedPhasesMissingExcerpt
    },
    sources: {
      primary: tiers.primary,
      secondary: tiers.secondary,
      repost: tiers.repost,
      contestsWithBackupSources
    }
  };
}

function findConfigured(row, contests) {
  if (row.contestId) return contests.find((contest) => contest.id === row.contestId) || null;
  const key = normalizeText(row.name);
  return contests.find((contest) => normalizeText(contest.name) === key) || null;
}

function catalogContestId(row) {
  return 'catalog-' + row.documentId + '-' + String(row.no).padStart(3, '0');
}

function contestFromCatalogRow(row) {
  const id = catalogContestId(row);
  const regional = String(row.domain).includes('河北');
  const crossRegional = row.category === 'regional';
  const trackId = id + '-status';
  return {
    id,
    name: row.name,
    domain: crossRegional ? '区域赛事' : row.domain,
    status: crossRegional ? '区域赛事，待补官网来源' :
      regional ? '河北省级赛事，待补官网来源' : '目录已收录，待补官网来源',
    summary: '来源：' + row.sourceLabel + '第 ' + row.no + ' 项。' +
      (row.remark ? row.remark + '。' : '') +
      '尚未配置可验证的官方采集来源，先保留目录、分类与去重关系。',
    stats: [
      row.sourceLabel,
      crossRegional ? '区域赛事' : regional ? '河北省级' : '全国目录',
      '第 ' + row.no + ' 项'
    ],
    entry: {
      href: '',
      label: '查看赛事来源'
    },
    tracks: [
      {
        id: trackId,
        name: crossRegional ? '区域赛事信息' : regional ? '省级赛事信息' : '赛事信息',
        task: '官网来源、赛道与赛程待补充。',
        modules: [],
        placeholder: true,
        override: ''
      }
    ],
    modules: [
      {
        href: '',
        label: row.sourceLabel,
        note: row.documentTitle
      }
    ],
    source: {
      label: row.sourceLabel,
      href: ''
    },
    catalog: {
      documentId: row.documentId,
      documentTitle: row.documentTitle,
      no: row.no,
      category: row.category,
      sourceLabel: row.sourceLabel
    },
    archiveOrder: regional ? 9000 + row.no : 8000 + row.no
  };
}

function mergeCatalogContests(contests, catalog) {
  const merged = clone(contests);
  const ids = new Set(merged.map((contest) => contest.id));
  const names = new Set(merged.map((contest) => normalizeText(contest.name)));
  const unique = uniqueCatalogEntries(catalog);
  for (const row of unique.rows) {
    const existing = findConfigured(row, merged);
    if (existing) continue;
    if (names.has(normalizeText(row.name))) continue;
    const generated = contestFromCatalogRow(row);
    assert(!ids.has(generated.id), 'Catalog contest id collides: ' + generated.id);
    ids.add(generated.id);
    names.add(normalizeText(generated.name));
    merged.push(generated);
  }
  return merged.sort((left, right) =>
    Number(left.archiveOrder || Number.MAX_SAFE_INTEGER) -
      Number(right.archiveOrder || Number.MAX_SAFE_INTEGER) ||
    left.id.localeCompare(right.id));
}

function collectionStatus(contest) {
  if (!contest) return 'not-configured';
  const coverage = contest.automation && Array.isArray(contest.automation.coverage)
    ? contest.automation.coverage
    : [];
  if (!coverage.length) return 'not-configured';
  if (coverage.some((entry) => entry.status === 'enabled')) return 'enabled';
  return 'disabled';
}

function auditCatalog(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || path.resolve(__dirname, '..', '..', '..'));
  const catalog = opts.catalog || loadCatalog(opts);
  const contests = opts.contests || configuredContests(root);
  const index = opts.index === undefined ? loadPublicIndex(root) : opts.index;
  const unique = uniqueCatalogEntries(catalog);
  const tracked = trackedMap(catalog);
  const documentReports = [];
  for (const document of catalog.documents) {
    const rows = unique.rows.filter((row) => row.documentId === document.id);
    documentReports.push({
      id: document.id,
      title: document.title,
      publishedAt: document.publishedAt || null,
      entryCount: document.entries.length,
      uniqueContestCount: rows.length,
      deduplicatedNationalSelectionCount: unique.nationalSelectionDuplicates.filter((row) =>
        row.documentId === document.id).length,
      excludedCount: unique.excluded.filter((row) => row.documentId === document.id).length
    });
  }
  const rows = unique.rows.map((row) => {
    const contest = findConfigured(row, contests);
    const status = collectionStatus(contest);
    const sourceIds = contest && contest.automation && Array.isArray(contest.automation.sources)
      ? contest.automation.sources.map((source) => source.id)
      : [];
    return {
      documentId: row.documentId,
      no: row.no,
      name: row.name,
      domain: row.domain,
      category: row.category,
      contestId: contest ? contest.id : '',
      collectionStatus: status,
      sourceIds,
      gap: status === 'enabled' ? '' :
        status === 'disabled' ? 'source-disabled' : 'official-source-not-configured'
    };
  });
  const summary = rows.reduce((result, row) => {
    result[row.collectionStatus] = Number(result[row.collectionStatus] || 0) + 1;
    return result;
  }, { enabled: 0, disabled: 0, 'not-configured': 0 });
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    catalogPath: path.relative(root, opts.file || CATALOG_PATH).replace(/\\/g, '/'),
    documents: documentReports,
    summary: Object.assign(summary, {
      documents: catalog.documents.length,
      catalogEntries: catalog.documents.reduce((total, document) =>
        total + document.entries.length, 0),
      uniqueContests: rows.length,
      trackedMappings: (catalog.trackedContests || []).length,
      deduplicatedNationalSelections: unique.nationalSelectionDuplicates.length,
      excluded: unique.excluded.length
    }),
    gaps: rows.filter((row) => row.gap),
    excluded: unique.excluded,
    integrity: dataIntegrity(index, contests),
    content: require('./information-audit.cjs').auditInformation(root, index),
    contests: rows
  };
}

function auditMarkdown(report) {
  const summary = report.summary;
  const lines = [
    '## Contest catalog coverage',
    '',
    '- Catalog entries: ' + summary.catalogEntries,
    '- Unique contests: ' + summary.uniqueContests,
    '- Collection enabled: ' + summary.enabled,
    '- Disabled sources: ' + summary.disabled,
    '- Official source not configured: ' + summary['not-configured'],
    '- Full materials missing: ' + report.content.summary.withoutMaterials +
      '; unparsed attachments: ' + report.content.summary.withUnparsedAttachments +
      '; information review pending: ' + report.content.summary.requiresInformationReview,
    '- Hebei national-selection aliases deduplicated: ' +
      summary.deduplicatedNationalSelections,
    '- Non-student/non-competition exclusions: ' + summary.excluded,
    '- Track dates: ' + report.integrity.schedules.ranged + ' ranged, ' +
      report.integrity.schedules.dated + ' single-date, ' +
      report.integrity.schedules['text-only'] + ' text-only, ' +
      report.integrity.schedules['missing-date'] + ' missing-date, ' +
      report.integrity.schedules['missing-events'] + ' missing-events, ' +
      report.integrity.schedules.placeholder + ' catalog-only',
    '- Notice evidence: ' + report.integrity.evidence.datedPhases +
      ' dated phases, ' + report.integrity.evidence.datedPhasesMissingExcerpt +
      ' without excerpt, ' + report.integrity.evidence.phasesMissingLocator +
      ' without locator',
    '- Backup sources: ' + report.integrity.sources.secondary + ' secondary, ' +
      report.integrity.sources.repost + ' repost',
    '- Information review: ' + report.integrity.information.tracksMissingRequiredFields +
      ' tracks missing required fields, ' +
      report.integrity.information.tracksWithUnresolvedStages + ' with unresolved stages; ' +
      report.integrity.information.tracksWithoutDefinedRequirements +
      ' without defined field requirements. A dated range does not imply complete information.',
    ''
  ];
  if (report.gaps.length) {
    lines.push('### Missing source coverage', '');
    lines.push('| Document | No. | Contest | Status |');
    lines.push('| --- | ---: | --- | --- |');
    for (const gap of report.gaps.slice(0, 80)) {
      lines.push('| ' + gap.documentId + ' | ' + gap.no + ' | ' +
        String(gap.name).replace(/\|/g, '\\|') + ' | ' + gap.collectionStatus + ' |');
    }
    if (report.gaps.length > 80) {
      lines.push('', 'Only the first 80 gaps are shown; see the JSON artifact for the full list.');
    }
  }
  return lines.join('\n') + '\n';
}

module.exports = {
  CATALOG_PATH,
  SCHOOL_LEVEL_RE,
  normalizeText,
  loadCatalog,
  validateCatalog,
  uniqueCatalogEntries,
  contestFromCatalogRow,
  resolveContestConfig,
  mergeCatalogContests,
  auditCatalog,
  auditMarkdown
};
