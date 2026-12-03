'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const OUTPUT_RELATIVE = path.join('.cache', 'pages-site');
const SITE_DIRECTORIES = ['assets/', 'articles/', 'problems/', 'tools/'];
const SITE_ROOT_FILES = new Set([
  'index.html',
  '404.html',
  'contests.html',
  'knowledge.html',
  'ai.html',
  'settings.html',
  'sw.js',
  'CNAME',
  '.nojekyll',
  'dcfe347e64a5c755d3f03163960726d4.txt'
]);
const EXPLICIT_GENERATED_FILES = [
  'assets/notices/index.json'
];
const GENERATED_DIRECTORIES = [
  'assets/notices/archive/',
  'assets/notices/index/',
  'assets/notices/materials/'
];
const REQUIRED_SITE_FILES = [
  'index.html',
  'CNAME',
  '.nojekyll',
  'assets/notices/index.json',
  'assets/notices/detail.html'
];
const MAINTENANCE_SEGMENTS = new Set([
  '_build',
  'source',
  'tests',
  '.cache',
  '.github',
  '.playwright-cli',
  '.serena',
  'model模板',
  '笔记'
]);
const MAINTENANCE_BASENAMES = new Set(['README.md', 'AGENTS.md']);
const MAINTENANCE_EXTENSIONS = new Set(['.py']);
const RELEASE_MARKER = 'assets/data/release.json';
const CONTEST_CONFIG_PREFIX = 'assets/contests/';

function normalized(file) {
  return file.replace(/\\/g, '/');
}

function gitTrackedFiles(root) {
  return execFileSync('git', ['ls-files', '-z'], {
    cwd: root || ROOT,
    encoding: 'utf8'
  }).split('\0').filter(Boolean).map(normalized);
}

function readConfigExclusions(root) {
  const configPath = path.join(root || ROOT, '_config.yml');
  if (!fs.existsSync(configPath)) return [];

  const source = fs.readFileSync(configPath, 'utf8');
  const lines = source.split(/\r?\n/);
  const exclusions = [];
  let inExclude = false;
  for (const line of lines) {
    if (/^exclude:\s*$/.test(line)) {
      inExclude = true;
      continue;
    }
    if (inExclude && /^\S/.test(line)) break;
    if (!inExclude) continue;
    const match = line.match(/^\s*-\s+(.+?)\s*$/);
    if (match) {
      exclusions.push(match[1].replace(/^['"]|['"]$/g, '').replace(/\\/g, '/'));
    }
  }
  return exclusions;
}

function isExcluded(file, configExclusions) {
  const value = normalized(file);
  const segments = value.split('/');
  if (value.startsWith('assets/notices/archive/assets/')) return true;
  if (segments.some((segment) => MAINTENANCE_SEGMENTS.has(segment))) return true;
  if (value.startsWith('articles/') && segments.includes('tools')) return true;
  if (MAINTENANCE_BASENAMES.has(segments[segments.length - 1])) return true;
  if (MAINTENANCE_EXTENSIONS.has(path.extname(value).toLowerCase())) return true;
  return (configExclusions || []).some((entry) => {
    const excluded = normalized(entry).replace(/\/+$/, '');
    return value === excluded || value.startsWith(excluded + '/');
  });
}

function selectSiteFiles(files, configExclusions, root) {
  const exclusions = configExclusions || readConfigExclusions(root || ROOT);
  return files.map(normalized).filter((file) => {
    if (isExcluded(file, exclusions)) return false;
    if (SITE_ROOT_FILES.has(file)) return true;
    if (file.startsWith('assets/notices/archive/')) {
      return path.extname(file).toLowerCase() === '.md';
    }
    return SITE_DIRECTORIES.some((directory) => file.startsWith(directory));
  }).sort();
}

function walkFiles(root, relativeDirectory, predicate) {
  const directory = path.join(root, relativeDirectory);
  if (!fs.existsSync(directory)) return [];

  const result = [];
  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        visit(absolute);
      } else if (entry.isFile()) {
        const relative = normalized(path.relative(root, absolute));
        if (predicate(relative)) result.push(relative);
      }
    }
  }
  visit(directory);
  return result;
}

function worktreeFiles(root) {
  const result = Array.from(SITE_ROOT_FILES).filter((file) =>
    fs.existsSync(path.join(root, file)));
  for (const directory of SITE_DIRECTORIES) {
    result.push(...walkFiles(root, directory, () => true));
  }
  return result;
}

function generatedFiles(root) {
  const result = EXPLICIT_GENERATED_FILES.filter((file) =>
    fs.existsSync(path.join(root, file)));
  for (const directory of GENERATED_DIRECTORIES) {
    result.push(...walkFiles(root, directory, (file) =>
      /\.(?:md|json)$/.test(file)));
  }
  return result;
}

function assertInsideRoot(root, target, label) {
  const realRoot = fs.realpathSync(root);
  const absolute = path.resolve(target);
  const relative = path.relative(realRoot, absolute);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(label + ' must stay inside the repository.');
  }
}

function assertOutputPath(root, output) {
  const expectedCache = path.join(fs.realpathSync(root), '.cache');
  const outputParent = path.dirname(path.resolve(output));
  fs.mkdirSync(outputParent, { recursive: true });
  const realParent = fs.realpathSync(outputParent);
  assertInsideRoot(root, realParent, 'Pages output parent');
  if (realParent !== expectedCache && !realParent.startsWith(expectedCache + path.sep)) {
    throw new Error('Pages output must stay inside the repository .cache directory.');
  }
  if (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink()) {
    throw new Error('Refusing to clean a linked Pages output directory.');
  }
  assertInsideRoot(root, path.resolve(output), 'Pages output');
}

function isContestConfig(file) {
  return file.startsWith(CONTEST_CONFIG_PREFIX) &&
    path.extname(file).toLowerCase() === '.json';
}

function sanitizeSiteFile(file, source) {
  if (!isContestConfig(file)) {
    return null;
  }
  const contest = JSON.parse(source);
  if (!contest || !Object.prototype.hasOwnProperty.call(contest, 'automation')) {
    return null;
  }
  delete contest.automation;
  return JSON.stringify(contest, null, 2) + '\n';
}

function currentRevision(root) {
  return execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: root || ROOT,
    encoding: 'utf8'
  }).trim();
}

function releaseMarker(root, revision, options) {
  const index = fs.readFileSync(path.join(root || ROOT, 'assets', 'notices', 'index.json'));
  return {
    revision: revision || currentRevision(root),
    indexDigest: crypto.createHash('sha256').update(index).digest('hex'),
    generatedAt: (options && options.now) || new Date().toISOString()
  };
}

function packageSite(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || ROOT);
  const output = path.resolve(opts.output || path.join(root, OUTPUT_RELATIVE));
  assertOutputPath(root, output);

  const mode = opts.mode || 'production';
  if (mode !== 'production' && mode !== 'worktree') {
    throw new Error('Unsupported package mode: ' + mode);
  }
  const candidates = mode === 'production'
    ? gitTrackedFiles(root)
      .filter((file) => fs.existsSync(path.join(root, file)))
      .concat(generatedFiles(root))
    : worktreeFiles(root);
  const files = selectSiteFiles(
    Array.from(new Set(candidates)),
    readConfigExclusions(root),
    root
  );
  for (const required of REQUIRED_SITE_FILES) {
    if (!files.includes(required)) {
      throw new Error('Required Pages file is missing: ' + required);
    }
  }

  fs.rmSync(output, { recursive: true, force: true });
  for (const file of files) {
    const source = path.join(root, file);
    assertInsideRoot(root, source, 'Site source');
    if (fs.lstatSync(source).isSymbolicLink()) {
      throw new Error('Refusing to copy a linked site file: ' + file);
    }
    const destination = path.join(output, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    const sanitized = isContestConfig(file)
      ? sanitizeSiteFile(file, fs.readFileSync(source, 'utf8'))
      : null;
    if (sanitized === null) {
      fs.copyFileSync(source, destination);
    } else {
      fs.writeFileSync(destination, sanitized);
    }
  }

  const markerPath = path.join(output, RELEASE_MARKER);
  fs.mkdirSync(path.dirname(markerPath), { recursive: true });
  fs.writeFileSync(
    markerPath,
    JSON.stringify(releaseMarker(root, opts.revision, { now: opts.now }), null, 2) + '\n'
  );
  return files;
}

if (require.main === module) {
  const files = packageSite({
    mode: process.argv.includes('--worktree') ? 'worktree' : 'production'
  });
  console.log('Packaged ' + files.length + ' site files into ' + path.join(ROOT, OUTPUT_RELATIVE));
}

module.exports = {
  SITE_DIRECTORIES,
  SITE_ROOT_FILES,
  EXPLICIT_GENERATED_FILES,
  GENERATED_DIRECTORIES,
  REQUIRED_SITE_FILES,
  RELEASE_MARKER,
  CONTEST_CONFIG_PREFIX,
  readConfigExclusions,
  isExcluded,
  generatedFiles,
  worktreeFiles,
  currentRevision,
  releaseMarker,
  isContestConfig,
  sanitizeSiteFile,
  selectSiteFiles,
  packageSite
};
