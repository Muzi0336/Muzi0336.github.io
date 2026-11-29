'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const archive = require(path.join(root, 'assets', 'notices', '_build', 'archive.cjs'));
const schedule = require(path.join(root, 'assets', 'notices', 'contest-schedule.js'));

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function tempRoot() {
  const directory = fs.mkdtempSync(path.join(root, '.cache', 'notice-archive-test-'));
  fs.mkdirSync(path.join(directory, 'assets'), { recursive: true });
  fs.cpSync(path.join(root, 'assets', 'contests'), path.join(directory, 'assets', 'contests'), {
    recursive: true
  });
  fs.mkdirSync(path.join(directory, 'assets', 'notices'), { recursive: true });
  fs.cpSync(
    path.join(root, 'assets', 'notices', 'archive'),
    path.join(directory, 'assets', 'notices', 'archive'),
    { recursive: true }
  );
  return directory;
}

function removeTemp(directory) {
  const resolved = path.resolve(directory);
  const cacheRoot = path.join(root, '.cache') + path.sep;
  assert.ok(resolved.startsWith(cacheRoot), 'test temp must stay under .cache');
  fs.rmSync(resolved, { recursive: true, force: true });
}

function nextRevision(record, recordedAt) {
  const next = clone(record);
  const revision = clone(next.revisions[next.currentRevision - 1]);
  revision.revision = next.currentRevision + 1;
  revision.recordedAt = recordedAt;
  revision.contentHash = archive.contentHashForRevision(revision);
  next.currentRevision = revision.revision;
  next.revisions.push(revision);
  return next;
}

function replaceMetadata(markdown, record) {
  return markdown.replace(
    /```json notice-archive\r?\n[\s\S]*?\r?\n```/,
    '```json notice-archive\n' + JSON.stringify(record, null, 2) + '\n```'
  );
}

test('archive directory contains one readable Markdown file per notice and no subdirectories', () => {
  const directory = path.join(root, 'assets', 'notices', 'archive');
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  assert.equal(entries.every((entry) => entry.isFile() && entry.name.endsWith('.md')), true);
  const records = archive.loadNoticeRecords({ root });
  assert.equal(entries.length, records.length);
  records.forEach((record) => {
    const text = fs.readFileSync(path.join(directory, record.id + '.md'), 'utf8');
    assert.match(text, /^# /);
    assert.match(text, /^## 阶段$/m);
    assert.match(text, /^## 依据与修订$/m);
    assert.match(text, /本站收录\/迁入时间：`2026-11-29`/);
    assert.match(text, /```json notice-archive/);
    record.revisions.forEach((revision) => {
      assert.equal(revision.archivedAt, '2026-11-29');
      assert.notEqual(revision.archivedAt, revision.publishedAt);
    });
  });
});

test('contest configs retain directories and resources while schedules come only from Markdown', () => {
  const configs = archive.loadContestDocs(root);
  assert.deepEqual(configs.map((contest) => contest.id), [
    'lanqiao',
    'computer-challenge',
    'future-programming-contest'
  ]);
  assert.equal(configs[0].tracks.length, 6);
  assert.equal(configs[1].tracks.length, 5);
  assert.ok(configs[1].modules.length >= 4);
  configs.forEach((contest) => {
    const source = JSON.stringify(contest);
    assert.doesNotMatch(source, /"schedule"|"events"|"legacySchedule"/);
  });

  const index = archive.buildIndex({ root });
  assert.ok(index.contests[0].tracks[0].schedule.events.length > 0);
  assert.ok(index.contests[0].tracks[0].schedule.noticeHref);
  assert.match(
    index.contests[0].tracks[0].schedule.events[0].noticeHref,
    /^assets\/notices\/detail\.html\?id=[^#]+#/
  );
});

test('legacy and unknown evidence never enters the effective schedule', () => {
  const records = archive.loadNoticeRecords({ root });
  let legacy = 0;
  let unknown = 0;
  for (const record of records) {
    for (const revision of record.revisions) {
      for (const phase of revision.phases) {
        if (phase.evidence.kind === 'legacy-reference') {
          legacy += 1;
          assert.equal(phase.status, 'needs-review');
          assert.equal(phase.countdownEligible, false);
        }
        if (phase.evidence.kind === 'unknown') {
          unknown += 1;
          assert.equal(phase.status, 'needs-review');
          assert.equal(phase.countdownEligible, false);
        }
      }
    }
  }
  assert.equal(legacy, 18);
  assert.equal(unknown, 13);

  const index = archive.buildIndex({ root });
  const lanqiao = index.contests.find((contest) => contest.id === 'lanqiao');
  const electronics = lanqiao.tracks.find((track) => track.id === 'lanqiao-electronics');
  assert.deepEqual(electronics.schedule.events.map((event) => event.phase), ['registration']);
  assert.equal(JSON.stringify(index.contests).includes('2027-04-24T09:00:00+08:00'), false);
});

test('homepage structured schedule and attachment metadata have separate evidence', () => {
  const index = archive.buildIndex({ root });
  const official = index.notices.find((notice) => notice.id === 'ncccu-2026-official');
  const officeReview = index.notices.find((notice) => notice.id === 'ncccu-2026-434');
  const programmingReview = index.notices.find((notice) => notice.id === 'ncccu-2026-435');

  assert.ok(official.phases.some((phase) =>
    phase.trackId === 'computer-challenge-office' &&
    phase.phase === 'competition' &&
    phase.evidence.kind === 'official-structured' &&
    phase.date === '2026-11-28'));
  assert.ok(official.phases.some((phase) =>
    phase.trackId === 'computer-challenge-programming' &&
    phase.evidence.kind === 'official-structured' &&
    phase.date === '2026-11-29'));
  for (const notice of [officeReview, programmingReview]) {
    assert.equal(notice.status, 'needs-review');
    assert.equal(notice.phases.length, 1);
    assert.equal(notice.phases[0].evidence.kind, 'notice-metadata');
    assert.equal(notice.phases[0].status, 'needs-review');
    assert.equal(notice.phases[0].countdownEligible, false);
    assert.equal('date' in notice.phases[0], false);
    assert.match(notice.phases[0].text, /附件/);
  }
});

test('Lanqiao registration windows synthesize both boundaries and start as upcoming', () => {
  const index = archive.buildIndex({ root });
  const lanqiao = index.contests.find((contest) => contest.id === 'lanqiao');
  const ids = ['lanqiao-software', 'lanqiao-electronics', 'lanqiao-special'];
  for (const id of ids) {
    const track = lanqiao.tracks.find((item) => item.id === id);
    assert.equal(track.schedule.registrationStart, '2026-10-08T10:00:00+08:00');
    assert.equal(track.schedule.registrationEnd, '2026-12-18T14:00:00+08:00');
    const event = track.schedule.events.find((item) => item.phase === 'registration');
    assert.equal(event.start, '2026-10-08T10:00:00+08:00');
    assert.equal(event.end, '2026-12-18T14:00:00+08:00');
    assert.equal('at' in event, false);
  }

  const flattened = schedule.flatten([lanqiao]);
  for (const id of ids) {
    const before = schedule.getState(
      flattened.find((entry) => entry.trackId === id),
      new Date('2026-10-07T12:00:00+08:00')
    );
    assert.equal(before.label, '报名即将开始');
    assert.equal(before.nextLabel, '报名开始');
    assert.equal(before.nextAt.toISOString(), '2026-10-08T02:00:00.000Z');
    const started = schedule.getState(
      flattened.find((entry) => entry.trackId === id),
      new Date('2026-10-08T10:00:00+08:00')
    );
    assert.equal(started.label, '报名中');
  }
});

test('readable body is generated from metadata and contradictions are rejected before render', () => {
  const directory = tempRoot();
  try {
    const file = path.join(
      directory,
      'assets',
      'notices',
      'archive',
      'ncccu-2026-official.md'
    );
    const before = fs.readFileSync(file, 'utf8');
    const record = archive.parseNoticeMarkdown(before, file, { metadataOnly: true });
    const next = nextRevision(record, '2026-12-01T09:00:00.000Z');
    const phase = next.revisions[next.currentRevision - 1].phases.find((item) =>
      item.trackId === 'computer-challenge-office' && item.phase === 'competition');
    const oldDate = phase.date;
    phase.date = '2026-11-30';
    next.revisions[next.currentRevision - 1].contentHash =
      archive.contentHashForRevision(next.revisions[next.currentRevision - 1]);
    fs.writeFileSync(file, replaceMetadata(before, next));

    assert.throws(
      () => archive.readNoticeArchive(file),
      /stage time does not match (?:structured )?metadata/
    );
    assert.equal(archive.renderNoticeArchiveFile(file).changed, true);
    assert.doesNotThrow(() => archive.readNoticeArchive(file));

    const index = archive.buildIndex({ root: directory });
    const office = index.contests.find((contest) => contest.id === 'computer-challenge')
      .tracks.find((track) => track.id === 'computer-challenge-office');
    assert.equal(
      office.schedule.events.find((event) => event.phase === 'competition').date,
      '2026-11-30'
    );
    const history = index.notices.find((notice) =>
      notice.id === 'ncccu-2026-official').history;
    const latest = history.at(-1);
    assert.equal(latest.recordedAt, '2026-12-01T09:00:00.000Z');
    assert.equal(latest.archivedAt, '2026-11-29');
    assert.ok(latest.changes.some((change) =>
      change.field.includes('phase:') &&
      change.field.endsWith('.date') &&
      change.from === oldDate &&
      change.to === '2026-11-30'));
  } finally {
    removeTemp(directory);
  }
});

test('multiple real exam windows use events only and do not synthesize a cross-window span', () => {
  const directory = tempRoot();
  try {
    const file = path.join(
      directory,
      'assets',
      'notices',
      'archive',
      'ncccu-2026-official.md'
    );
    const record = archive.readNoticeArchive(file);
    const next = nextRevision(record, '2026-12-02T09:00:00.000Z');
    const revision = next.revisions[next.currentRevision - 1];
    const first = revision.phases.find((phase) =>
      phase.trackId === 'computer-challenge-office' && phase.phase === 'competition');
    revision.phases.push(Object.assign({}, first, {
      id: 'computer-challenge-office--competition--fixture-final',
      phase: 'national',
      label: '国赛考试',
      date: '2026-12-20',
      at: undefined,
      start: undefined,
      end: undefined,
      noticeHref: 'assets/notices/detail.html?id=ncccu-2026-official#' +
        'computer-challenge-office--competition--fixture-final'
    }));
    revision.contentHash = archive.contentHashForRevision(revision);
    const written = archive.writeNoticeArchive(directory, next);
    assert.equal(written.changed, true);
    assert.equal(archive.writeNoticeArchive(directory, written.record).changed, false);

    const index = archive.buildIndex({ root: directory });
    const office = index.contests.find((contest) => contest.id === 'computer-challenge')
      .tracks.find((track) => track.id === 'computer-challenge-office');
    assert.deepEqual(
      office.schedule.events
        .filter((event) => event.phase === 'competition' || event.phase === 'national')
        .map((event) => event.date),
      ['2026-11-28', '2026-12-20']
    );
    assert.equal('examStart' in office.schedule, false);
    assert.equal('examEnd' in office.schedule, false);
    assert.equal('examDate' in office.schedule, false);

    const flattened = schedule.flatten([index.contests.find((contest) =>
      contest.id === 'computer-challenge')]).find((entry) =>
      entry.trackId === 'computer-challenge-office');
    const state = schedule.getState(flattened, new Date('2026-12-01T12:00:00+08:00'));
    assert.notEqual(state.active, true);
    assert.notEqual(state.key, 'competition');
    assert.notEqual(state.key, 'national');
  } finally {
    removeTemp(directory);
  }
});

test('only confirmed relations may deactivate targeted phases and history remains intact', () => {
  const directory = tempRoot();
  try {
    const officialFile = path.join(
      directory,
      'assets',
      'notices',
      'archive',
      'ncccu-2026-official.md'
    );
    const official = archive.readNoticeArchive(officialFile);
    const targetPhaseId = official.revisions[0].phases.find((phase) =>
      phase.trackId === 'computer-challenge-office' && phase.phase === 'competition');
    const base = archive.readNoticeArchive(path.join(
      directory,
      'assets',
      'notices',
      'archive',
      'ncccu-2026-434.md'
    ));
    const sourceId = 'ncccu-2026-pending-relation';
    const pending = clone(base);
    pending.id = sourceId;
    pending.currentRevision = 1;
    pending.revisions = [Object.assign(clone(base.revisions[0]), {
      revision: 1,
      recordedAt: '2026-12-03T09:00:00.000Z',
      title: '待核查撤回关系',
      status: 'needs-review',
      relations: [{
        type: 'supersedes',
        noticeId: official.id,
        phaseId: targetPhaseId.id,
        status: 'resolved'
      }]
    })];
    pending.revisions[0].phases = pending.revisions[0].phases.map((phase) => Object.assign({}, phase, {
      noticeHref: `assets/notices/detail.html?id=${sourceId}#${phase.id}`
    }));
    pending.revisions[0].contentHash = archive.contentHashForRevision(pending.revisions[0]);
    archive.writeNoticeArchive(directory, pending);

    let index = archive.buildIndex({ root: directory });
    let target = index.notices.find((notice) => notice.id === official.id);
    let targetPhase = target.phases.find((phase) => phase.id === targetPhaseId.id);
    assert.equal(targetPhase.status, 'active');
    let office = index.contests.find((contest) => contest.id === 'computer-challenge')
      .tracks.find((track) => track.id === 'computer-challenge-office');
    assert.ok(office.schedule.events.some((event) => event.phaseId === targetPhase.id));

    const confirmed = clone(pending);
    const revision = clone(confirmed.revisions[0]);
    revision.revision = 2;
    revision.recordedAt = '2026-12-04T09:00:00.000Z';
    revision.status = 'active';
    revision.contentHash = archive.contentHashForRevision(revision);
    confirmed.currentRevision = 2;
    confirmed.revisions.push(revision);
    archive.writeNoticeArchive(directory, confirmed);

    index = archive.buildIndex({ root: directory });
    target = index.notices.find((notice) => notice.id === official.id);
    targetPhase = target.phases.find((phase) => phase.id === targetPhaseId.id);
    assert.equal(targetPhase.status, 'withdrawn');
    assert.equal(targetPhase.countdownEligible, false);
    assert.equal(target.revisions.length, 1);
    assert.equal(target.history.length, 1);
    office = index.contests.find((contest) => contest.id === 'computer-challenge')
      .tracks.find((track) => track.id === 'computer-challenge-office');
    assert.equal(office.schedule.events.some((event) => event.phaseId === targetPhase.id), false);
    assert.ok(office.schedule.events.some((event) => event.phase === 'registration'));
  } finally {
    removeTemp(directory);
  }
});

test('withdrawal chains are independent of archive filename order and cycles are rejected', () => {
  function relationNotice(base, id, title, relation) {
    const record = clone(base);
    record.id = id;
    record.currentRevision = 1;
    record.revisions = [Object.assign(clone(base.revisions[0]), {
      revision: 1,
      recordedAt: '2026-12-05T09:00:00.000Z',
      archivedAt: '2026-11-29',
      title,
      status: 'active',
      relations: [relation]
    })];
    record.revisions[0].phases = record.revisions[0].phases.map((phase) =>
      Object.assign({}, phase, {
        noticeHref: `assets/notices/detail.html?id=${id}#${phase.id}`
      }));
    record.revisions[0].contentHash = archive.contentHashForRevision(record.revisions[0]);
    return record;
  }

  function assertChain(bId, cId) {
    const directory = tempRoot();
    try {
      const base = archive.readNoticeArchive(path.join(
        directory,
        'assets',
        'notices',
        'archive',
        'ncccu-2026-434.md'
      ));
      const b = relationNotice(base, bId, '撤回 A 公告', {
        type: 'withdraws',
        noticeId: 'ncccu-2026-official',
        status: 'resolved'
      });
      const c = relationNotice(base, cId, '撤回 B 公告', {
        type: 'withdraws',
        noticeId: bId,
        status: 'resolved'
      });
      archive.writeNoticeArchive(directory, b);
      archive.writeNoticeArchive(directory, c);
      const index = archive.buildIndex({ root: directory });
      const a = index.notices.find((notice) => notice.id === 'ncccu-2026-official');
      assert.equal(a.phases.find((phase) =>
        phase.trackId === 'computer-challenge-office' &&
        phase.phase === 'competition').status, 'active');
      assert.equal(index.notices.find((notice) => notice.id === bId).status, 'withdrawn');
      assert.equal(index.notices.find((notice) => notice.id === cId).status, 'active');
    } finally {
      removeTemp(directory);
    }
  }

  assertChain('ncccu-2026-b-withdraw', 'ncccu-2026-c-withdraw');
  assertChain('ncccu-2026-z-withdraw', 'ncccu-2026-a-withdraw');

  const directory = tempRoot();
  try {
    const base = archive.readNoticeArchive(path.join(
      directory,
      'assets',
      'notices',
      'archive',
      'ncccu-2026-434.md'
    ));
    const d = relationNotice(base, 'ncccu-2026-cycle-d', '循环撤回 D', {
      type: 'withdraws',
      noticeId: 'ncccu-2026-cycle-e',
      status: 'resolved'
    });
    const e = relationNotice(base, 'ncccu-2026-cycle-e', '循环撤回 E', {
      type: 'withdraws',
      noticeId: 'ncccu-2026-cycle-d',
      status: 'resolved'
    });
    archive.writeNoticeArchive(directory, d);
    archive.writeNoticeArchive(directory, e);
    assert.throws(
      () => archive.buildIndex({ root: directory }),
      /relation cycle/
    );
  } finally {
    removeTemp(directory);
  }
});

test('runtime archive code has no legacy catalog or overlay input and UI exposes revision value changes', () => {
  const source = fs.readFileSync(
    path.join(root, 'assets', 'notices', '_build', 'archive.cjs'),
    'utf8'
  );
  assert.doesNotMatch(source, /contest-catalog\.js|contest-updates\.json|persistCapture/);
  assert.match(source, /function buildIndex/);
  assert.match(source, /function parseNoticeMarkdown/);

  const data = fs.readFileSync(path.join(root, 'assets', 'notices', 'data.js'), 'utf8');
  const detail = fs.readFileSync(path.join(root, 'assets', 'notices', 'detail.js'), 'utf8');
  assert.match(data, /history: Array\.isArray\(notice\.history\)/);
  assert.match(detail, /notice-detail-history/);
  assert.match(detail, /本站收录\/迁入/);
  assert.match(detail, /非官方发布时间/);
  assert.match(detail, /escapeHtml\(historyValue\(change\.from\)\)/);
  assert.match(detail, /escapeHtml\(historyValue\(change\.to\)\)/);
});
