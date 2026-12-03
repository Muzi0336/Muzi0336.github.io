'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const materials = require('../assets/notices/_build/materials.cjs');
const storage = require('../assets/notices/_build/index-files.cjs');
const archive = require('../assets/notices/_build/archive.cjs');

function fixture(t) {
  const cache = path.resolve(__dirname, '../.cache');
  fs.mkdirSync(cache, { recursive: true });
  const root = fs.mkdtempSync(path.join(cache, 'notice-storage-'));
  t.after(() => {
    assert.ok(root.startsWith(cache + path.sep));
    fs.rmSync(root, { recursive: true, force: true });
  });
  return root;
}

test('full bodies share a single content-addressed material across notices and reruns', (t) => {
  const root = fixture(t);
  const text = 'complete notice body '.repeat(4000);
  const first = materials.storeMaterials(root, { bodyText: text, canonicalUrl: 'https://one.test/a' });
  const second = materials.storeMaterials(root, { bodyText: text, canonicalUrl: 'https://two.test/b' });
  assert.equal(first[0].path, second[0].path);
  const file = path.join(root, 'assets/notices', first[0].path);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).blocks[0].text, text.trim());
  assert.equal(fs.readdirSync(path.dirname(file)).length, 1);
  assert.deepEqual(materials.storeMaterials(root, { bodyText: text, canonicalUrl: 'https://one.test/a' }), first);
});

test('cached attachment parsing retains only refs belonging to the identical attachment', (t) => {
  const root = fixture(t);
  const first = materials.storeMaterials(root, { documents: [{
    kind: 'pdf', locator: 'https://one.test/a.pdf', digest: 'original',
    pages: [{ page: 2, text: 'page two evidence' }], extraction: 'poppler'
  }] });
  const previous = { materials: first };
  const cached = materials.storeMaterials(root, { attachments: [
    { url: 'https://one.test/a.pdf', digest: 'original' }
  ] }, previous);
  assert.deepEqual(cached, first);
  assert.deepEqual(materials.storeMaterials(root, { attachments: [
    { url: 'https://one.test/a.pdf', digest: 'changed' }
  ] }, previous), []);
  const records = [{ id: 'notice', revisions: [{ materials: cached }] }];
  assert.equal(materials.validateMaterials(root, records).size, 1);
  fs.appendFileSync(path.join(root, 'assets/notices', first[0].path), 'corrupt');
  assert.throws(() => materials.validateMaterials(root, records), /Corrupt material/);
});

test('manifest expands all shards and rejects corrupt, missing and unsafe refs', (t) => {
  const root = fixture(t);
  const file = path.join(root, 'assets/notices/index.json');
  const index = { contests: [{ id: 'contest' }], notices: [{ id: 'notice' }] };
  archive.writeIndex(index, { root });
  assert.deepEqual(storage.readIndex(file), index);
  const noticeFile = path.join(root, 'assets/notices/index/notices/notice.json');
  fs.appendFileSync(noticeFile, ' ');
  assert.throws(() => storage.readIndex(file), /Stale index shard/);
  archive.writeIndex(index, { root });
  fs.unlinkSync(noticeFile);
  assert.throws(() => storage.readIndex(file), /ENOENT/);
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  manifest.notices[0].path = '../outside.json';
  fs.writeFileSync(file, JSON.stringify(manifest));
  assert.throws(() => storage.readIndex(file), /Invalid index reference/);
});

test('digest cache reuses one attachment material across separate notices and mirror URLs', (t) => {
  const root = fixture(t);
  const lookup = materials.materialLookup([]);
  const first = materials.storeMaterials(root, { documents: [{
    locator: 'https://one.test/a.pdf', digest: 'shared', text: 'full PDF text', extraction: 'poppler'
  }] }, null, lookup);
  const second = materials.storeMaterials(root, { attachments: [{
    url: 'https://two.test/mirror.pdf', digest: 'shared', extraction: 'unchanged'
  }] }, null, lookup);
  assert.equal(first[0].path, second[0].path);
  assert.equal(second[0].locator, 'https://two.test/mirror.pdf');
  assert.equal(fs.readdirSync(path.join(root, 'assets/notices/materials')).length, 1);
});

test('index regeneration removes only obsolete shards owned by the preceding manifest', (t) => {
  const root = fixture(t);
  archive.writeIndex({ contests: [], notices: [{ id: 'old' }] }, { root });
  const directory = path.join(root, 'assets/notices/index/notices');
  fs.writeFileSync(path.join(directory, 'unrelated.json'), '{}');
  archive.writeIndex({ contests: [], notices: [{ id: 'new' }] }, { root });
  assert.equal(fs.existsSync(path.join(directory, 'old.json')), false);
  assert.equal(fs.existsSync(path.join(directory, 'new.json')), true);
  assert.equal(fs.existsSync(path.join(directory, 'unrelated.json')), true);
});

test('material pruning removes only unreferenced content-addressed materials', (t) => {
  const root = fixture(t);
  const directory = path.join(root, 'assets', 'notices', 'materials');
  fs.mkdirSync(directory, { recursive: true });
  const keep = path.join(directory, 'a'.repeat(64) + '.json');
  const remove = path.join(directory, 'b'.repeat(64) + '.json');
  fs.writeFileSync(keep, '{}\n');
  fs.writeFileSync(remove, '{}\n');
  const store = require('../assets/notices/_build/materials.cjs');
  const removed = store.pruneMaterials(root, {
    records: [{ revisions: [{ materials: [{ path: 'materials/' + path.basename(keep) }] }] }]
  });
  assert.deepEqual(removed, ['materials/' + path.basename(remove)]);
  assert.equal(fs.existsSync(keep), true);
  assert.equal(fs.existsSync(remove), false);
});
