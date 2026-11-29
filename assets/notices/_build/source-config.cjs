'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, 'source-config.json');
const OVERLAY_PATH = path.join(__dirname, 'source-overlays.json');
const CONTEST_DIR = path.resolve(__dirname, '..', '..', 'contests');
const AUTOMATION_FIELDS = ['sources', 'trackTargets', 'coverage'];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeHost(value) {
  return String(value || '').trim().toLowerCase();
}

function validateSource(source, index) {
  const label = 'sources[' + index + ']';
  assert(source && typeof source === 'object', label + ' must be an object.');
  assert(/^[a-z0-9][a-z0-9._-]+$/.test(source.id || ''),
    label + '.id is invalid.');
  assert(['lanqiao', 'ncccu', 'html', 'sanchuang-api'].includes(source.parser),
    label + '.parser is unsupported.');
  if (source.parser === 'html') {
    assert(source.extract && typeof source.extract === 'object',
      label + '.extract is required for html sources.');
    assert(source.extract.documentOnly === true ||
      Array.isArray(source.extract.rules) && source.extract.rules.length,
    label + '.extract.rules must be a non-empty array unless documentOnly is true.');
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
  assert(/^[a-z0-9][a-z0-9._-]+$/.test(source.family || ''),
    label + '.family is invalid.');
  assert(['primary', 'secondary', 'repost'].includes(source.tier),
    label + '.tier is invalid.');
  assert(Array.isArray(source.hosts) && source.hosts.length,
    label + '.hosts must be a non-empty array.');
  assert(Array.isArray(source.attachmentHosts),
    label + '.attachmentHosts must be an array.');
  try {
    const url = new URL(source.url);
    assert(url.protocol === 'https:', label + '.url must use HTTPS.');
    assert(source.hosts.map(normalizeHost).includes(url.hostname),
      label + '.url host is not allowlisted.');
  } catch (error) {
    if (/must use|allowlisted/.test(error.message)) throw error;
    throw new Error(label + '.url is invalid.');
  }
  const limits = source.limits || {};
  for (const name of [
    'maxPages',
    'maxDetails',
    'maxBytes',
    'timeoutMs',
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

function readContestAutomation(directory) {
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

function readSourceOverlays(file) {
  if (!fs.existsSync(file)) return { sources: [], coverage: [] };
  let overlay;
  try {
    overlay = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error('source-overlays.json is not valid JSON: ' + error.message);
  }
  assert(overlay && typeof overlay === 'object' && !Array.isArray(overlay),
    'Source overlays must be an object.');
  assert(overlay.sources === undefined || Array.isArray(overlay.sources),
    'Source overlay sources must be an array.');
  assert(overlay.coverage === undefined || Array.isArray(overlay.coverage),
    'Source overlay coverage must be an array.');
  return {
    sources: clone(overlay.sources || []),
    coverage: clone(overlay.coverage || [])
  };
}

function mergeByKey(base, overlays, keyFor) {
  const result = new Map((base || []).map((entry) => [keyFor(entry), clone(entry)]));
  for (const entry of overlays || []) result.set(keyFor(entry), clone(entry));
  return [...result.values()];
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
    opts.contestDir || path.resolve(path.dirname(file), '..', '..', 'contests'));
  const overlays = readSourceOverlays(
    opts.overlayFile || path.resolve(path.dirname(file), 'source-overlays.json'));
  const merged = Object.assign({}, globalConfig, contestAutomation, {
    sources: mergeByKey(contestAutomation.sources, overlays.sources,
      (source) => source.id),
    coverage: mergeByKey(contestAutomation.coverage, overlays.coverage,
      (entry) => entry.contestId + ':' + entry.trackId)
  });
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
  OVERLAY_PATH,
  CONTEST_DIR,
  AUTOMATION_FIELDS,
  validateConfig,
  validateContestAutomation,
  readContestAutomation,
  readSourceOverlays,
  loadSourceConfig,
  sourceById,
  sourceStatusReport,
  normalizeHost,
  clone
};
