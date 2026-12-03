'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { digest } = require('./index-files.cjs');

const MATERIAL_RE = /^materials\/[a-f0-9]{64}\.json$/;

function saveMaterial(root, blocks) {
  const content = { schemaVersion: 1, blocks: blocks.filter((block) => block.text.trim()) };
  if (!content.blocks.length) return null;
  const text = JSON.stringify(content, null, 2) + '\n';
  const sha256 = digest(text);
  const relative = 'materials/' + sha256 + '.json';
  const file = path.join(root, 'assets', 'notices', relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) {
    if (digest(fs.readFileSync(file, 'utf8')) !== sha256) throw new Error('Corrupt material: ' + relative);
  } else fs.writeFileSync(file, text);
  return { path: relative, sha256 };
}

function materialLookup(records) {
  const lookup = new Map();
  for (const record of records) for (const revision of record.revisions || []) {
    for (const ref of revision.materials || []) if (ref.documentDigest) lookup.set(ref.documentDigest, ref);
  }
  return lookup;
}

function storeMaterials(root, item, previous, lookup) {
  const refs = [];
  const body = saveMaterial(root, String(item.bodyText || '').split(/\n\s*\n/)
    .map((text, index) => ({ paragraph: index + 1, text: text.trim() })));
  if (body) refs.push(Object.assign({ label: '公告正文', locator: item.canonicalUrl }, body));
  for (const document of item.documents || []) {
    let blocks = (document.pages || []).filter((page) => page.text)
      .map((page) => ({ page: page.page, text: page.text }));
    if (!blocks.length) blocks = (document.paragraphs || []).filter((entry) => entry.text)
      .map((entry, index) => ({ paragraph: entry.paragraph || index + 1, text: entry.text }));
    if (!blocks.length && document.text) blocks = [{ paragraph: 1, text: document.text }];
    const ref = saveMaterial(root, blocks);
    if (ref) refs.push(Object.assign({ label: document.kind || '附件正文', locator: document.locator,
      documentDigest: document.digest || '', extraction: document.extraction || '' }, ref));
  }
  // Digest-cache hits omit parsed text; retain references only for the identical attachment.
  for (const ref of previous && previous.materials || []) {
    if (ref.documentDigest && (item.attachments || []).some((attachment) =>
      attachment.digest === ref.documentDigest && attachment.url === ref.locator) &&
      !refs.some((entry) => entry.locator === ref.locator)) refs.push(ref);
  }
  // One parsed document can be reused by distinct notices and official mirror URLs.
  if (lookup) for (const attachment of item.attachments || []) {
    const stored = lookup.get(attachment.digest);
    if (stored && attachment.extraction === 'unchanged' && !refs.some((ref) => ref.locator === attachment.url)) {
      refs.push(Object.assign({}, stored, { locator: attachment.url }));
    }
  }
  if (lookup) for (const ref of refs) if (ref.documentDigest) lookup.set(ref.documentDigest, ref);
  return refs.filter((ref, index) => refs.findIndex((entry) =>
    entry.path === ref.path && entry.locator === ref.locator) === index);
}

function validateMaterials(root, records) {
  const checked = new Set();
  for (const record of records) for (const revision of record.revisions) {
    for (const ref of revision.materials || []) {
      if (!MATERIAL_RE.test(ref.path) || ref.path !== 'materials/' + ref.sha256 + '.json') {
        throw new Error('Invalid material reference in ' + record.id);
      }
      if (checked.has(ref.path)) continue;
      const file = path.join(root, 'assets', 'notices', ref.path);
      if (digest(fs.readFileSync(file, 'utf8')) !== ref.sha256) throw new Error('Corrupt material: ' + ref.path);
      const content = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (content.schemaVersion !== 1 || !Array.isArray(content.blocks) ||
          content.blocks.some((block) => typeof block.text !== 'string')) throw new Error('Invalid material: ' + ref.path);
      checked.add(ref.path);
    }
  }
  return checked;
}

function referencedMaterialPaths(source) {
  const paths = new Set();
  if (source && Array.isArray(source.records)) {
    for (const record of source.records) for (const revision of record.revisions || []) {
      for (const ref of revision.materials || []) {
        if (ref && MATERIAL_RE.test(ref.path)) paths.add(ref.path);
      }
    }
    return paths;
  }
  const index = source;
  for (const notice of index && index.notices || []) {
    const revisions = Array.isArray(notice.revisions) && notice.revisions[0] && notice.revisions[0].materials
      ? notice.revisions : [notice];
    for (const revision of revisions) {
      for (const ref of revision && revision.materials || []) {
        if (ref && MATERIAL_RE.test(ref.path)) paths.add(ref.path);
      }
    }
  }
  return paths;
}

function pruneMaterials(root, source) {
  const directory = path.join(root, 'assets', 'notices', 'materials');
  if (!fs.existsSync(directory)) return [];
  const referenced = referencedMaterialPaths(source);
  const removed = [];
  for (const name of fs.readdirSync(directory)) {
    const relative = 'materials/' + name;
    if (!MATERIAL_RE.test(relative) || referenced.has(relative)) continue;
    const file = path.join(directory, name);
    if (!fs.lstatSync(file).isFile()) continue;
    fs.unlinkSync(file);
    removed.push(relative);
  }
  return removed.sort();
}

module.exports = {
  MATERIAL_RE,
  saveMaterial,
  storeMaterials,
  validateMaterials,
  materialLookup,
  referencedMaterialPaths,
  pruneMaterials
};
