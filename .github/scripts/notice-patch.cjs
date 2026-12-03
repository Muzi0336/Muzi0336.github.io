'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const NOTICE_PATHS = ['assets/notices/archive', 'assets/notices/index.json', 'assets/notices/index', 'assets/notices/materials'];
const CONTEST_PATH = 'assets/contests';
const DATA_PATHS = [...NOTICE_PATHS, CONTEST_PATH];
const ALLOWED = /^(?:assets\/notices\/(?:archive\/[^/]+\.md|index\.json|index\/(?:contests|notices)\/[a-z0-9][a-z0-9._-]*\.json|materials\/[a-f0-9]{64}\.json)|assets\/contests\/[a-z0-9][a-z0-9._-]*\.json)$/;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function runGit(root, args, options) {
  return execFileSync('git', args, Object.assign({
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  }, options || {}));
}

function argument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : '';
}

function safeOutput(root, output) {
  const cache = path.join(root, '.cache', 'notices');
  const target = path.resolve(root, output);
  const relative = path.relative(cache, target);
  assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative),
    'Notice patch output must stay under .cache/notices.');
  return target;
}

function createPatch(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || ROOT);
  const output = safeOutput(root, opts.output || '.cache/notices/notice-sync.patch');
  const untracked = runGit(root, [
    'ls-files',
    '--others',
    '--exclude-standard',
    '--',
    ...DATA_PATHS
  ]).split(/\r?\n/).filter(Boolean);
  const newFiles = untracked.filter((file) => ALLOWED.test(file));
  const newContestFiles = newFiles.filter((file) => file.startsWith(CONTEST_PATH + '/'));
  for (const file of newFiles) {
    const absolute = path.join(root, file);
    const stat = fs.lstatSync(absolute);
    assert(stat.isFile() && !stat.isSymbolicLink(),
      'Notice patch refuses non-regular untracked files: ' + file);
  }
  if (newFiles.length) runGit(root, ['add', '-N', '--', ...newFiles]);
  const patch = runGit(root, [
    'diff',
    '--binary',
    '--no-ext-diff',
    '--',
    ...NOTICE_PATHS,
    ...newContestFiles
  ]);
  assert(patch.trim(), 'No notice data changes were found for the review patch.');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, patch);
  return { output, newFiles, bytes: Buffer.byteLength(patch) };
}

if (require.main === module) {
  try {
    const result = createPatch({
      root: argument('--root') || ROOT,
      output: argument('--output') || '.cache/notices/notice-sync.patch'
    });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  }
}

module.exports = {
  ALLOWED,
  DATA_PATHS,
  safeOutput,
  createPatch
};
