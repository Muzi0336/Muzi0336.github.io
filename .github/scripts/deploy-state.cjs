'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const LOCAL_INDEX = path.join(ROOT, 'assets', 'notices', 'index.json');
const PUBLIC_SITE = (process.env.PUBLIC_SITE_URL || 'https://git.zyyc.cc').replace(/\/+$/, '');

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== 'object') return value;
  const result = {};
  for (const key of Object.keys(value).sort()) {
    if (key !== 'generatedAt' && key !== 'generated_at') {
      result[key] = stableValue(value[key]);
    }
  }
  return result;
}

function comparableIndex(index) {
  return JSON.stringify(stableValue(index));
}

function validateIndex(index) {
  if (!index || typeof index !== 'object' || Array.isArray(index)) {
    throw new Error('Notice index must be an object.');
  }
  if (!Array.isArray(index.contests)) {
    throw new Error('Notice index contests must be an array.');
  }
  if (!Array.isArray(index.notices)) {
    throw new Error('Notice index notices must be an array.');
  }
  return index;
}

function readIndex(indexPath) {
  return validateIndex(JSON.parse(fs.readFileSync(indexPath || LOCAL_INDEX, 'utf8')));
}

async function publicJson(fetchImpl, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetchImpl(url, {
      cache: 'no-store',
      redirect: 'follow',
      signal: controller.signal
    });
    if (!response || !response.ok) {
      throw new Error('Public request failed with HTTP ' + (response && response.status) + ': ' + url);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function currentRevision() {
  return execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: ROOT,
    encoding: 'utf8'
  }).trim();
}

async function decideDeployment(options) {
  const opts = options || {};
  const local = validateIndex(opts.localIndex || readIndex(opts.localIndexPath));
  if (opts.eventName !== 'schedule') {
    return { needed: true, reason: 'push-or-manual-deployment' };
  }

  const cacheBust = 'deploy-check=' + Date.now();
  const indexUrl = opts.publicIndexUrl ||
    (PUBLIC_SITE + '/assets/notices/index.json?' + cacheBust);
  const markerUrl = opts.publicMarkerUrl ||
    (PUBLIC_SITE + '/assets/data/release.json?' + cacheBust);
  const revision = opts.revision || currentRevision();
  try {
    const fetchImpl = opts.fetch || globalThis.fetch;
    const published = validateIndex(await publicJson(fetchImpl, indexUrl));
    if (comparableIndex(published) !== comparableIndex(local)) {
      return { needed: true, reason: 'public-index-differs', revision };
    }

    const marker = await publicJson(fetchImpl, markerUrl);
    if (!marker || typeof marker.revision !== 'string' || !marker.revision) {
      return { needed: true, reason: 'public-build-marker-invalid', revision };
    }
    if (marker.revision !== revision) {
      return {
        needed: true,
        reason: 'published-build-stale',
        revision,
        publishedRevision: marker.revision
      };
    }
    return { needed: false, reason: 'public-build-current', revision };
  } catch (error) {
    return {
      needed: true,
      reason: 'public-build-unavailable',
      message: error.message
    };
  }
}

function writeOutput(result) {
  if (!process.env.GITHUB_OUTPUT) return;
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'needed=' + (result.needed ? 'true' : 'false') + '\n');
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'reason=' + result.reason + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      '## Pages deployment check\n\nNeeded: `' + result.needed + '`  \nReason: `' +
      result.reason + '`' + (result.message ? '  \nDetail: ' + result.message : '') + '\n');
  }
}

async function main() {
  const result = await decideDeployment({
    eventName: process.env.GITHUB_EVENT_NAME || 'workflow_dispatch'
  });
  writeOutput(result);
  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  LOCAL_INDEX,
  PUBLIC_SITE,
  comparableIndex,
  validateIndex,
  readIndex,
  currentRevision,
  decideDeployment
};
