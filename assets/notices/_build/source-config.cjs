'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, 'source-config.json');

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
  assert(['lanqiao', 'ncccu', 'html'].includes(source.parser),
    label + '.parser is unsupported.');
  if (source.parser === 'html') {
    assert(source.extract && typeof source.extract === 'object',
      label + '.extract is required for html sources.');
    assert(source.extract.documentOnly === true ||
      Array.isArray(source.extract.rules) && source.extract.rules.length,
    label + '.extract.rules must be a non-empty array unless documentOnly is true.');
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
  return validateConfig(JSON.parse(fs.readFileSync(file, 'utf8')));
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
  validateConfig,
  loadSourceConfig,
  sourceById,
  sourceStatusReport,
  normalizeHost,
  clone
};
