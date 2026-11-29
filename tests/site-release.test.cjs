'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const packageSite = require(path.join(
  root, '.github', 'scripts', 'package-site.cjs'));
const deployState = require(path.join(
  root, '.github', 'scripts', 'deploy-state.cjs'));
const cacheRoot = path.join(root, '.cache');

function write(rootPath, file, content) {
  const target = path.join(rootPath, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

function git(rootPath, args) {
  return execFileSync('git', args, { cwd: rootPath, encoding: 'utf8' }).trim();
}

function fixture(name) {
  fs.mkdirSync(cacheRoot, { recursive: true });
  const directory = fs.mkdtempSync(path.join(cacheRoot, 'site-release-' + name + '-'));
  git(directory, ['init', '--quiet']);
  git(directory, ['config', 'user.name', 'Release Test']);
  git(directory, ['config', 'user.email', 'release-test@example.invalid']);
  write(directory, 'index.html', '<!doctype html><title>fixture</title>\n');
  write(directory, 'CNAME', 'example.invalid\n');
  write(directory, '.nojekyll', '');
  write(directory, 'assets/notices/detail.html', '<!doctype html><title>notice</title>\n');
  write(directory, 'assets/js/site.js', 'console.log("site");\n');
  write(directory, '_config.yml', 'exclude:\n  - tests\n  - problems/contest/_build\n');
  return directory;
}

function commitAll(directory, message) {
  git(directory, ['add', '-A']);
  git(directory, ['commit', '--quiet', '-m', message || 'fixture']);
  return git(directory, ['rev-parse', 'HEAD']);
}

test('production release includes tracked files plus explicit generated notice data', () => {
  const directory = fixture('production');
  const binary = Buffer.from([0x00, 0xff, 0x80, 0x0a]);
  write(directory, 'assets/images/binary.bin', binary);
  write(directory, 'assets/contests/tracked.json', JSON.stringify({
    id: 'tracked',
    name: 'Tracked contest',
    automation: {
      sources: [{ id: 'tracked-source' }],
      trackTargets: [],
      coverage: []
    }
  }, null, 2) + '\n');
  const revision = commitAll(directory);

  write(directory, 'assets/notices/index.json', JSON.stringify({
    contests: [{ id: 'tracked' }],
    notices: [{ id: 'notice-1' }]
  }));
  write(directory, 'assets/notices/archive/generated.md', '# Generated notice\n');
  write(directory, 'archive/2026/root.md', '# Root archive must not ship\n');
  write(directory, 'assets/contests/manual-untracked.json', '{"id":"manual"}\n');
  write(directory, 'articles/algorithm-competition/lessons/untracked.js', 'export default {};\n');
  write(directory, 'assets/notices/unlisted.json', '{}\n');

  const files = packageSite.packageSite({
    root: directory,
    output: path.join(directory, '.cache', 'pages-site'),
    mode: 'production',
    revision,
    now: '2026-11-29T00:00:00.000Z'
  });
  assert.ok(files.includes('assets/notices/index.json'));
  assert.ok(files.includes('assets/notices/archive/generated.md'));
  assert.ok(files.includes('assets/contests/tracked.json'));
  assert.deepEqual(
    fs.readFileSync(path.join(directory, '.cache', 'pages-site', 'assets', 'images', 'binary.bin')),
    binary
  );
  const packagedContest = JSON.parse(fs.readFileSync(path.join(
    directory, '.cache', 'pages-site', 'assets', 'contests', 'tracked.json'), 'utf8'));
  assert.equal(packagedContest.id, 'tracked');
  assert.equal(Object.prototype.hasOwnProperty.call(packagedContest, 'automation'), false);
  assert.equal(files.includes('archive/2026/root.md'), false);
  assert.equal(files.includes('assets/contests/manual-untracked.json'), false);
  assert.equal(files.includes('articles/algorithm-competition/lessons/untracked.js'), false);
  assert.equal(files.includes('assets/notices/unlisted.json'), false);
});

test('local worktree release includes new runtime files and generated notice data', () => {
  const directory = fixture('worktree');
  const revision = commitAll(directory);

  write(directory, 'assets/notices/index.json', JSON.stringify({
    contests: [{ id: 'generated' }],
    notices: [{ id: 'generated-notice' }]
  }));
  write(directory, 'assets/contests/generated.json', JSON.stringify({
    id: 'generated',
    name: 'Generated contest',
    automation: {
      sources: [{ id: 'generated-source' }],
      trackTargets: [],
      coverage: []
    }
  }, null, 2) + '\n');
  write(directory, 'assets/notices/archive/generated.md', '# Generated notice\n');
  write(directory, 'archive/2026/root.md', '# Root archive must not ship\n');
  write(directory, 'articles/algorithm-competition/lessons/new-lesson.js', 'export const lesson = true;\n');
  write(directory, 'tools/mistakes/index.html', '<!doctype html><title>mistakes</title>\n');
  write(directory, 'assets/notices/_build/scratch.json', '{}\n');
  write(directory, 'tests/generated.test.cjs', 'not shipped\n');

  const files = packageSite.packageSite({
    root: directory,
    output: path.join(directory, '.cache', 'pages-site'),
    mode: 'worktree',
    revision,
    now: '2026-11-29T00:00:00.000Z'
  });
  assert.ok(files.includes('assets/notices/index.json'));
  assert.ok(files.includes('assets/contests/generated.json'));
  const packagedContest = JSON.parse(fs.readFileSync(path.join(
    directory, '.cache', 'pages-site', 'assets', 'contests', 'generated.json'), 'utf8'));
  assert.equal(packagedContest.name, 'Generated contest');
  assert.equal(Object.prototype.hasOwnProperty.call(packagedContest, 'automation'), false);
  assert.ok(files.includes('assets/notices/archive/generated.md'));
  assert.ok(files.includes('articles/algorithm-competition/lessons/new-lesson.js'));
  assert.ok(files.includes('tools/mistakes/index.html'));
  assert.equal(files.includes('archive/2026/root.md'), false);
  assert.equal(files.includes('assets/notices/_build/scratch.json'), false);
  assert.equal(files.includes('tests/generated.test.cjs'), false);

  const marker = JSON.parse(fs.readFileSync(path.join(
    directory, '.cache', 'pages-site', packageSite.RELEASE_MARKER), 'utf8'));
  assert.equal(marker.revision, revision);
  assert.match(marker.indexDigest, /^[0-9a-f]{64}$/);
});

test('deployment state compares the generated notices index and build marker', async () => {
  const localIndex = {
    schemaVersion: 1,
    generatedAt: '2026-11-29T00:00:00.000Z',
    contests: [{ id: 'lanqiao', tracks: [] }],
    notices: [{ id: 'notice-1', title: 'Notice' }]
  };
  const publishedIndex = {
    notices: [{ title: 'Notice', id: 'notice-1' }],
    contests: [{ tracks: [], id: 'lanqiao' }],
    generatedAt: '2026-11-28T00:00:00.000Z',
    schemaVersion: 1
  };

  const current = await deployState.decideDeployment({
    eventName: 'schedule',
    localIndex,
    revision: 'current-revision',
    fetch: (url) => Promise.resolve({
      ok: true,
      json: () => Promise.resolve(url.includes('/assets/data/release.json')
        ? { revision: 'current-revision' }
        : publishedIndex)
    })
  });
  assert.equal(current.needed, false);
  assert.equal(current.reason, 'public-build-current');

  const changed = await deployState.decideDeployment({
    eventName: 'schedule',
    localIndex,
    revision: 'current-revision',
    fetch: (url) => Promise.resolve({
      ok: true,
      json: () => Promise.resolve(url.includes('/assets/data/release.json')
        ? { revision: 'current-revision' }
        : Object.assign({}, publishedIndex, {
          notices: [{ id: 'notice-2', title: 'Changed' }]
        }))
    })
  });
  assert.equal(changed.needed, true);
  assert.equal(changed.reason, 'public-index-differs');
});
