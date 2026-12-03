'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SHARD_RE = /^index\/(?:contests|notices)\/[a-z0-9][a-z0-9._-]*\.json$/;

function digest(text) {
  return crypto.createHash('sha256').update(text.replace(/\r\n?/g, '\n')).digest('hex');
}

function indexFiles(index) {
  const files = new Map();
  const manifest = { schemaVersion: 2, contests: [], notices: [] };
  for (const kind of ['contests', 'notices']) {
    for (const item of index[kind]) {
      const relative = 'index/' + kind + '/' + item.id + '.json';
      if (!SHARD_RE.test(relative)) throw new Error('Invalid index shard: ' + relative);
      const text = JSON.stringify(item, null, 2) + '\n';
      files.set(relative, text);
      manifest[kind].push({ id: item.id, path: relative, sha256: digest(text) });
    }
  }
  files.set('index.json', JSON.stringify(manifest, null, 2) + '\n');
  return files;
}

function readIndex(file) {
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (manifest.schemaVersion !== 2) return manifest;
  const result = { contests: [], notices: [] };
  for (const kind of ['contests', 'notices']) {
    for (const ref of manifest[kind]) {
      if (!SHARD_RE.test(ref.path) || !ref.path.startsWith('index/' + kind + '/')) {
        throw new Error('Invalid index reference: ' + ref.path);
      }
      const text = fs.readFileSync(path.join(path.dirname(file), ref.path), 'utf8');
      if (digest(text) !== ref.sha256) throw new Error('Stale index shard: ' + ref.path);
      const item = JSON.parse(text);
      if (item.id !== ref.id) throw new Error('Index shard id mismatch: ' + ref.path);
      result[kind].push(item);
    }
  }
  return result;
}

module.exports = { SHARD_RE, digest, indexFiles, readIndex };
