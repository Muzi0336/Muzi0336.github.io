'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, 'source-config.json');
const CONTEST_DIR = path.resolve(__dirname, '..', '..', 'contests');
const AUTOMATION_FIELDS = ['sources', 'trackTargets', 'coverage'];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function shanghaiYear(now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric'
  }).formatToParts(now instanceof Date ? now : new Date(now || Date.now()));
  return Number(parts.find((part) => part.type === 'year').value);
}

function expandYearTokens(value, now) {
  const year = shanghaiYear(now);
  const replacements = {
    '{{YEAR}}': String(year),
    '{{CURRENT_YEAR}}': String(year),
    '{{NEXT_YEAR}}': String(year + 1),
    '{{PREVIOUS_YEAR}}': String(year - 1)
  };
  if (typeof value === 'string') {
    return Object.entries(replacements).reduce((text, [token, replacement]) =>
      text.split(token).join(replacement), value);
  }
  if (Array.isArray(value)) return value.map((item) => expandYearTokens(item, now));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key, expandYearTokens(item, now)
    ]));
  }
  return value;
}

function normalizeHost(value) {
  return String(value || '').trim().toLowerCase();
}

function validateSource(source, index) {
  const label = 'sources[' + index + ']';
  assert(source && typeof source === 'object', label + ' must be an object.');
  assert(/^[a-z0-9][a-z0-9._-]+$/.test(source.id || ''),
    label + '.id is invalid.');
  assert([
    'lanqiao',
    'lanqiao-match-api',
    'lanqiao-design',
    'ncccu',
    'html',
    'document',
    'official-list',
    'official-json',
    'official-embedded',
    'sanchuang-api'
  ].includes(source.parser),
    label + '.parser is unsupported.');
  if (source.parser === 'html' || source.parser === 'document' || source.parser.startsWith('official-')) {
    assert(source.extract && typeof source.extract === 'object',
      label + '.extract is required for html sources.');
    assert(source.extract.documentOnly === true ||
      source.extract.bodySchedule === true ||
      Array.isArray(source.extract.rules) && source.extract.rules.length,
    label + '.extract must enable bodySchedule or provide rules unless documentOnly is true.');
    for (const flag of ['documentOnly', 'metadataOnly', 'nonStudent', 'bodySchedule']) {
      assert(source.extract[flag] === undefined || typeof source.extract[flag] === 'boolean',
        label + '.extract.' + flag + ' must be a boolean.');
    }
    if (source.parser === 'document') {
      assert(source.documentAttachments === true && source.extract.documentOnly === true,
        label + ' document sources must download and parse the configured document.');
      assert(/\.(?:pdf|docx)(?:[?#]|$)/i.test(source.url),
        label + '.url must identify a PDF or DOCX document.');
    }
    if (source.parser.startsWith('official-')) {
      assert(typeof source.extract.metadataOnly === 'boolean' &&
        typeof source.extract.contestId === 'string' && source.extract.contestId,
      label + ' discovery sources must declare metadataOnly and contestId.');
      const listing = source.listing || {};
      for (const field of ['detailUrlRegex', 'titleRegex', 'contentPattern', 'contentTitlePattern']) {
        if (listing[field] !== undefined) {
          assert(typeof listing[field] === 'string' && listing[field].length < 1000,
            label + '.listing.' + field + ' is invalid.');
          new RegExp(listing[field], 'i');
        }
      }
      for (const field of ['contentJsonPath', 'contentTitleJsonPath', 'contentDateJsonPath']) {
        if (listing[field] !== undefined) assert(/^[a-zA-Z0-9_.]+$/.test(listing[field]),
          label + '.listing.' + field + ' is invalid.');
      }
      if (listing.contentAttachmentJsonPaths !== undefined) assert(
        Array.isArray(listing.contentAttachmentJsonPaths) && listing.contentAttachmentJsonPaths.length <= 20 &&
        listing.contentAttachmentJsonPaths.every(key => /^[a-zA-Z0-9_.]+$/.test(key)),
        label + '.listing.contentAttachmentJsonPaths is invalid.');
      if (listing.contentAttachmentBaseUrl !== undefined) {
        const base = new URL(listing.contentAttachmentBaseUrl);
        assert(base.protocol === 'https:' && !base.username && !base.password &&
          base.pathname.endsWith('/') && !base.search && !base.hash &&
          (source.attachmentHosts || []).map(normalizeHost).includes(base.hostname),
          label + '.listing.contentAttachmentBaseUrl must be an allowlisted HTTPS directory.');
      }
      if (listing.identityQueryParams !== undefined) assert(Array.isArray(listing.identityQueryParams) &&
        listing.identityQueryParams.every((key) => /^[a-zA-Z0-9_]+$/.test(key)),
        label + '.listing.identityQueryParams is invalid.');
      if (source.parser === 'official-embedded') {
        const mapping = listing.embedded;
        assert(mapping && typeof mapping.pattern === 'string' && mapping.pattern.length < 1000 &&
          Array.isArray(mapping.arrays) && mapping.arrays.length > 0 && mapping.arrays.length <= 10,
          label + '.listing.embedded is invalid.');
        new RegExp(mapping.pattern, 'i');
        for (const group of mapping.arrays) {
          for (const field of ['path', 'titlePath']) assert(/^[a-zA-Z0-9_.]+$/.test(group[field] || ''),
            label + '.listing.embedded.' + field + ' is invalid.');
          assert(group.urlPath && /^[a-zA-Z0-9_.]+$/.test(group.urlPath) ||
            /^[a-zA-Z0-9_.]+$/.test(group.idPath || '') && typeof group.urlTemplate === 'string' &&
            group.urlTemplate.includes('{id}'), label + '.listing.embedded URL mapping is invalid.');
        }
      }
      if (source.parser === 'official-json') {
        const mapping = listing.json;
        assert(mapping && typeof mapping === 'object', label + '.listing.json is required.');
        for (const field of ['pageParam', 'itemsPath', 'titlePath', 'datePath']) {
          assert(typeof mapping[field] === 'string' && /^[a-zA-Z0-9_.]+$/.test(mapping[field]),
            label + '.listing.json.' + field + ' is invalid.');
        }
        assert(mapping.pageCountPath && /^[a-zA-Z0-9_.]+$/.test(mapping.pageCountPath) ||
          /^[a-zA-Z0-9_.]+$/.test(mapping.totalPath || '') && Number.isInteger(mapping.pageSize) &&
          mapping.pageSize > 0 && mapping.pageSize <= 200,
          label + '.listing.json pagination mapping is invalid.');
        assert(mapping.urlPath && /^[a-zA-Z0-9_.]+$/.test(mapping.urlPath) ||
          /^[a-zA-Z0-9_.]+$/.test(mapping.idPath || '') && typeof mapping.urlTemplate === 'string' &&
          mapping.urlTemplate.includes('{id}'), label + '.listing.json URL mapping is invalid.');
        if (mapping.successPath !== undefined) assert(/^[a-zA-Z0-9_.]+$/.test(mapping.successPath),
          label + '.listing.json.successPath is invalid.');
        if (mapping.countUrl !== undefined || mapping.countPath !== undefined) {
          const count = new URL(mapping.countUrl);
          assert(count.protocol === 'https:' && !count.username && !count.password && !count.hash &&
            source.hosts.map(normalizeHost).includes(count.hostname) &&
            /^[a-zA-Z0-9_.]+$/.test(mapping.countPath || '') && !mapping.pageCountPath,
            label + '.listing.json count endpoint must be an allowlisted HTTPS total-count source.');
        }
      }
    }
    if (source.extract.attachmentKinds !== undefined) {
      assert(Array.isArray(source.extract.attachmentKinds) &&
        source.extract.attachmentKinds.every((kind) =>
          typeof kind === 'string' && kind.trim()),
      label + '.extract.attachmentKinds must be a string array.');
    }
  }
  if (source.parser === 'sanchuang-api') {
    assert(source.extract && typeof source.extract === 'object',
      label + '.extract is required for sanchuang-api sources.');
    assert(Array.isArray(source.extract.noticeRules) &&
      source.extract.noticeRules.length,
    label + '.extract.noticeRules must be a non-empty array.');
    assert(Number.isInteger(source.extract.recentLimit) &&
      source.extract.recentLimit > 0 && source.extract.recentLimit <= 50,
    label + '.extract.recentLimit must be between 1 and 50.');
  }
  if (source.parser === 'lanqiao-match-api') {
    assert(source.extract && typeof source.extract === 'object',
      label + '.extract is required for lanqiao-match-api sources.');
    assert(Array.isArray(source.extract.matchIds) && source.extract.matchIds.length,
      label + '.extract.matchIds must be a non-empty array.');
    source.extract.matchIds.forEach((matchId) => {
      assert(Number.isInteger(matchId) && matchId > 0,
        label + '.extract.matchIds contains an invalid id.');
    });
    assert(typeof source.extract.contestId === 'string' && source.extract.contestId,
      label + '.extract.contestId is missing.');
    assert(typeof source.extract.trackId === 'string' && source.extract.trackId,
      label + '.extract.trackId is missing.');
  }
  if (source.parser === 'lanqiao-design') {
    assert(source.extract && typeof source.extract === 'object',
      label + '.extract is required for lanqiao-design sources.');
    assert(source.extract.contestId === 'lanqiao',
      label + '.extract.contestId must be lanqiao.');
    assert(source.extract.trackId === 'lanqiao-visual-design',
      label + '.extract.trackId must be lanqiao-visual-design.');
  }
  assert(/^[a-z0-9][a-z0-9._-]+$/.test(source.family || ''),
    label + '.family is invalid.');
  assert(['primary', 'secondary', 'repost'].includes(source.tier),
    label + '.tier is invalid.');
  assert(Array.isArray(source.hosts) && source.hosts.length,
    label + '.hosts must be a non-empty array.');
  assert(Array.isArray(source.attachmentHosts),
    label + '.attachmentHosts must be an array.');
  if (source.noticeFilter !== undefined) {
    assert(source.noticeFilter && typeof source.noticeFilter === 'object' &&
      !Array.isArray(source.noticeFilter),
    label + '.noticeFilter must be an object.');
    for (const field of ['includeTitleRegex', 'excludeTitleRegex']) {
      if (source.noticeFilter[field] === undefined) continue;
      assert(typeof source.noticeFilter[field] === 'string' &&
        source.noticeFilter[field].trim(),
      label + '.noticeFilter.' + field + ' must be a non-empty string.');
      try {
        new RegExp(source.noticeFilter[field], 'i');
      } catch (error) {
        throw new Error(label + '.noticeFilter.' + field + ' is invalid: ' +
          error.message);
      }
    }
  }
  try {
    const url = new URL(source.url);
    assert(url.protocol === 'https:' ||
      (url.protocol === 'http:' && source.allowInsecureHttp === true),
      label + '.url must use HTTPS unless allowInsecureHttp is explicitly enabled.');
    assert(!url.username && !url.password, label + '.url must not contain credentials.');
    assert(source.hosts.map(normalizeHost).includes(url.hostname),
      label + '.url host is not allowlisted.');
  } catch (error) {
    if (/must use|allowlisted|credentials/.test(error.message)) throw error;
    throw new Error(label + '.url is invalid.');
  }
  const limits = source.limits || {};
  for (const name of [
    'maxPages',
    'maxDetails',
    'maxBytes',
    'timeoutMs',
    'sourceTimeoutMs',
    'maxAttachmentsPerNotice',
    'maxAttachmentBytes',
    'maxPdfPages',
    'maxOcrPages',
    'maxOcrImages',
    'ocrDpi',
    'maxOcrPagePixels',
    'maxOcrTotalPixels'
  ]) {
    if (limits[name] !== undefined) {
      assert(Number.isInteger(limits[name]) && limits[name] > 0,
        label + '.limits.' + name + ' is invalid.');
    }
  }
}

function validateContestAutomation(contest, filename) {
  const automation = contest.automation;
  if (automation === undefined) return;
  assert(automation && typeof automation === 'object' && !Array.isArray(automation),
    filename + '.automation must be an object.');
  for (const field of AUTOMATION_FIELDS) {
    if (automation[field] !== undefined) {
      assert(Array.isArray(automation[field]),
        filename + '.automation.' + field + ' must be an array.');
    }
  }
  if (automation.collectionOrder !== undefined) {
    assert(Number.isInteger(automation.collectionOrder) &&
      automation.collectionOrder > 0,
    filename + '.automation.collectionOrder must be a positive integer.');
  }
  (automation.trackTargets || []).forEach((target, index) => {
    assert(target && target.contestId === contest.id,
      filename + '.automation.trackTargets[' + index +
      '] must belong to contest ' + contest.id + '.');
  });
  (automation.coverage || []).forEach((entry, index) => {
    assert(entry && entry.contestId === contest.id,
      filename + '.automation.coverage[' + index +
      '] must belong to contest ' + contest.id + '.');
  });
  (automation.sources || []).forEach((source, index) => {
    if (source && source.collectionOrder !== undefined) {
      assert(Number.isInteger(source.collectionOrder) && source.collectionOrder > 0,
        filename + '.automation.sources[' + index +
        '].collectionOrder must be a positive integer.');
    }
  });
}

function readContestAutomation(directory, options) {
  assert(fs.existsSync(directory), 'Contest config directory is missing: ' + directory);
  const files = fs.readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort();
  assert(files.length, 'Contest config directory has no JSON files.');
  const result = {
    sources: [],
    trackTargets: [],
    coverage: [],
    contests: []
  };
  for (const filename of files) {
    let contest;
    try {
      contest = JSON.parse(fs.readFileSync(path.join(directory, filename), 'utf8'));
    } catch (error) {
      throw new Error(filename + ' is not valid JSON: ' + error.message);
    }
    contest = expandYearTokens(contest, options && options.now);
    assert(contest && typeof contest === 'object' && !Array.isArray(contest),
      filename + ' must contain a contest object.');
    assert(typeof contest.id === 'string' && contest.id,
      filename + ' must contain a contest id.');
    validateContestAutomation(contest, filename);
    result.contests.push({
      filename,
      contest,
      automation: contest.automation || {}
    });
  }
  result.contests.sort((left, right) =>
    Number(left.automation.collectionOrder || Number.MAX_SAFE_INTEGER) -
      Number(right.automation.collectionOrder || Number.MAX_SAFE_INTEGER) ||
    left.filename.localeCompare(right.filename));
  const sourceRows = [];
  for (const item of result.contests) {
    const automation = item.automation;
    for (const field of AUTOMATION_FIELDS) {
      if (field === 'sources') {
        sourceRows.push(...clone(automation[field] || []).map((source) => ({
          source,
          order: Number(source.collectionOrder || Number.MAX_SAFE_INTEGER)
        })));
      } else {
        result[field].push(...clone(automation[field] || []));
      }
    }
  }
  result.sources = sourceRows.sort((left, right) =>
    left.order - right.order ||
    left.source.id.localeCompare(right.source.id)).map((row) => {
    delete row.source.collectionOrder;
    return row.source;
  });
  delete result.contests;
  return result;
}

function validateConfig(config) {
  assert(config && typeof config === 'object', 'Source config must be an object.');
  assert(config.schemaVersion === 1, 'Unsupported source config version.');
  assert(Array.isArray(config.sources) && config.sources.length,
    'Source config must contain sources.');
  assert(Array.isArray(config.trackTargets) && config.trackTargets.length,
    'Source config must contain trackTargets.');
  assert(config.crossVerification === undefined ||
    config.crossVerification && typeof config.crossVerification === 'object',
  'Source config crossVerification must be an object.');
  const ids = new Set();
  config.sources.forEach((source, index) => {
    validateSource(source, index);
    assert(!ids.has(source.id), 'Duplicate source id: ' + source.id);
    ids.add(source.id);
  });
  const targetIds = new Set();
  config.trackTargets.forEach((target, index) => {
    assert(target && typeof target === 'object',
      'trackTargets[' + index + '] must be an object.');
    assert(typeof target.contestId === 'string' && target.contestId,
      'trackTargets[' + index + '].contestId is missing.');
    assert(typeof target.trackId === 'string' && target.trackId,
      'trackTargets[' + index + '].trackId is missing.');
    assert(Array.isArray(target.aliases) && target.aliases.length,
      'trackTargets[' + index + '].aliases must not be empty.');
    const key = target.contestId + ':' + target.trackId;
    assert(!targetIds.has(key), 'Duplicate track target: ' + key);
    targetIds.add(key);
  });
  assert(Array.isArray(config.coverage) && config.coverage.length,
    'Source config must contain coverage entries.');
  const coverageIds = new Set();
  const sourceIds = new Set(config.sources.map((source) => source.id));
  config.coverage.forEach((entry, index) => {
    const label = 'coverage[' + index + ']';
    assert(entry && typeof entry === 'object', label + ' must be an object.');
    assert(typeof entry.contestId === 'string' && entry.contestId,
      label + '.contestId is missing.');
    assert(typeof entry.trackId === 'string' && entry.trackId,
      label + '.trackId is missing.');
    assert(['enabled', 'disabled'].includes(entry.status),
      label + '.status is invalid.');
    assert(Array.isArray(entry.urls) && entry.urls.length,
      label + '.urls must be a non-empty array.');
    assert(typeof entry.reason === 'string' && entry.reason,
      label + '.reason is missing.');
    const key = entry.contestId + ':' + entry.trackId;
    assert(!coverageIds.has(key), 'Duplicate coverage entry: ' + key);
    coverageIds.add(key);
    if (entry.status === 'enabled') {
      assert(Array.isArray(entry.sourceIds) && entry.sourceIds.length,
        label + '.sourceIds must be non-empty when enabled.');
      entry.sourceIds.forEach((id) => assert(sourceIds.has(id),
        label + ' references unknown source: ' + id));
    }
  });
  return config;
}

function loadSourceConfig(options) {
  const opts = options || {};
  const file = opts.file || CONFIG_PATH;
  const globalConfig = JSON.parse(fs.readFileSync(file, 'utf8'));
  const legacyFields = AUTOMATION_FIELDS.filter((field) =>
    Object.prototype.hasOwnProperty.call(globalConfig, field));
  assert(!legacyFields.length,
    'Per-contest automation must live in assets/contests/*.json, not source-config.json: ' +
    legacyFields.join(', '));
  const contestAutomation = readContestAutomation(
    opts.contestDir || path.resolve(path.dirname(file), '..', '..', 'contests'),
    { now: opts.now });
  const merged = Object.assign({}, globalConfig, contestAutomation);
  return validateConfig(merged);
}

function sourceById(config, id) {
  return (config.sources || []).find((source) => source.id === id) || null;
}

function sourceStatusReport(capture, config) {
  const sources = (config.sources || []).map((source) => {
    const run = (capture.sources || []).find((item) => item.id === source.id) || {};
    return {
      id: source.id,
      family: source.family,
      sourceStatus: source.enabled === false ? 'disabled' : 'approved',
      captureStatus: run.status || 'not-run',
      pages: Number(run.pages || 0),
      items: Number(run.items || 0)
    };
  });
  const failures = (capture.failures || []).map((failure) => ({
    sourceId: failure.sourceId,
    scope: failure.scope,
    officialId: failure.officialId || '',
    url: failure.url || '',
    message: failure.message
  }));
  return { sources, failures };
}

module.exports = {
  CONFIG_PATH,
  CONTEST_DIR,
  AUTOMATION_FIELDS,
  validateConfig,
  validateContestAutomation,
  expandYearTokens,
  shanghaiYear,
  readContestAutomation,
  loadSourceConfig,
  sourceById,
  sourceStatusReport,
  normalizeHost,
  clone
};
