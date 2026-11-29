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

function fixtureHref(noticeId, phaseId) {
  return 'assets/notices/detail.html?id=' + encodeURIComponent(noticeId) +
    '#' + encodeURIComponent(phaseId);
}

function fixturePhase(noticeId, phase) {
  const status = phase.status || 'active';
  const next = Object.assign({
    id: phase.id,
    contestId: phase.contestId,
    trackId: phase.trackId,
    phase: phase.phase,
    label: phase.label,
    status,
    evidence: phase.evidence || {
      kind: 'official-structured',
      locator: 'fixture/' + noticeId + '/' + phase.id,
      label: '冻结测试依据'
    },
    noticeHref: fixtureHref(noticeId, phase.id),
    countdownEligible: phase.countdownEligible !== undefined
      ? phase.countdownEligible
      : status === 'active'
  }, phase);
  next.evidence = phase.evidence || {
    kind: 'official-structured',
    locator: 'fixture/' + noticeId + '/' + phase.id,
    label: '冻结测试依据'
  };
  next.noticeHref = fixtureHref(noticeId, phase.id);
  return next;
}

function fixtureRecord(options) {
  const source = Object.assign({
    id: options.sourceId,
    title: options.sourceTitle || '冻结测试来源',
    label: options.sourceTitle || '冻结测试来源',
    url: 'https://example.test/' + options.sourceId,
    href: 'https://example.test/' + options.sourceId,
    season: options.season || '2026'
  }, options.source || {});
  const phases = options.phases.map((phase) => fixturePhase(options.id, phase));
  const revision = {
    revision: 1,
    recordedAt: null,
    archivedAt: '2026-11-29',
    status: options.status || 'active',
    kind: 'official',
    title: options.title,
    url: options.url || 'https://example.test/notice/' + options.id,
    publishedAt: options.publishedAt || null,
    summary: options.summary || '',
    reviewReason: options.reviewReason || '',
    contestId: options.contestId || phases[0].contestId,
    trackId: options.trackId || phases[0].trackId,
    contestName: options.contestName || '',
    trackName: options.trackName || '',
    attachments: options.attachments || [],
    relations: options.relations || [],
    phases
  };
  revision.contentHash = archive.contentHashForRevision(revision);
  return {
    schemaVersion: archive.SCHEMA_VERSION,
    id: options.id,
    sourceId: source.id,
    source,
    currentRevision: 1,
    revisions: [revision]
  };
}

function writeContestFixtures(directory) {
  const contestDir = path.join(directory, 'assets', 'contests');
  fs.mkdirSync(contestDir, { recursive: true });
  const lanqiaoTracks = [
    'lanqiao-software',
    'lanqiao-electronics',
    'lanqiao-ai',
    'lanqiao-special',
    'lanqiao-visual-design',
    'lanqiao-digital-tech'
  ].map((id) => ({ id, name: id }));
  const computerTracks = [
    'computer-challenge-big-data',
    'computer-challenge-ai',
    'computer-challenge-digital-media',
    'computer-challenge-office',
    'computer-challenge-programming'
  ].map((id) => ({ id, name: id }));
  [
    {
      id: 'lanqiao',
      name: '蓝桥杯',
      domain: '全国赛事',
      archiveOrder: 1,
      entry: { href: 'problems/lanqiao/index.html', label: '进入蓝桥杯' },
      source: { label: '蓝桥杯官网', href: 'https://dasai.lanqiao.cn/' },
      tracks: lanqiaoTracks,
      modules: [],
      automation: {
        sources: [],
        trackTargets: [],
        coverage: []
      }
    },
    {
      id: 'computer-challenge',
      name: '计算机挑战赛',
      domain: '全国赛事',
      archiveOrder: 2,
      entry: { href: 'problems/contest/languages.html', label: '进入计算机挑战赛' },
      source: { label: '计算机挑战赛官网', href: 'https://www.ncccu.org.cn/' },
      tracks: computerTracks,
      modules: [
        { href: 'problems/contest/index.html', label: 'C 语言' },
        { href: 'problems/contest/cpp/index.html', label: 'C++' },
        { href: 'problems/contest/java/index.html', label: 'Java' },
        { href: 'problems/contest/python/index.html', label: 'Python' }
      ]
    },
    {
      id: 'future-programming-contest',
      name: '下一项程序设计赛事',
      domain: '待公布',
      archiveOrder: 3,
      placeholder: true,
      entry: { href: '', label: '' },
      source: { label: '待公布', href: '' },
      tracks: [],
      modules: []
    }
  ].forEach((contest) => {
    fs.writeFileSync(
      path.join(contestDir, contest.id + '.json'),
      JSON.stringify(contest, null, 2) + '\n'
    );
  });
}

function tempRoot() {
  fs.mkdirSync(path.join(root, '.cache'), { recursive: true });
  const directory = fs.mkdtempSync(path.join(root, '.cache', 'notice-archive-test-'));
  writeContestFixtures(directory);
  const records = [
    fixtureRecord({
      id: 'lanqiao-individual-official',
      sourceId: 'lanqiao-fixture',
      sourceTitle: '蓝桥杯冻结来源',
      title: '蓝桥杯个人赛冻结窗口',
      contestId: 'lanqiao',
      contestName: '蓝桥杯',
      phases: [
        {
          id: 'lanqiao-software--registration--fixture',
          contestId: 'lanqiao',
          trackId: 'lanqiao-software',
          phase: 'registration',
          label: '软件赛报名',
          start: '2026-10-08T10:00:00+08:00',
          end: '2026-12-18T14:00:00+08:00'
        },
        {
          id: 'lanqiao-electronics--registration--fixture',
          contestId: 'lanqiao',
          trackId: 'lanqiao-electronics',
          phase: 'registration',
          label: '电子赛报名',
          start: '2026-10-08T10:00:00+08:00',
          end: '2026-12-18T14:00:00+08:00'
        },
        {
          id: 'lanqiao-special--registration--fixture',
          contestId: 'lanqiao',
          trackId: 'lanqiao-special',
          phase: 'registration',
          label: '专项赛报名',
          start: '2026-10-08T10:00:00+08:00',
          end: '2026-12-18T14:00:00+08:00'
        },
        {
          id: 'lanqiao-electronics--legacy--fixture',
          contestId: 'lanqiao',
          trackId: 'lanqiao-electronics',
          phase: 'announcement',
          label: '旧目录参考',
          status: 'needs-review',
          countdownEligible: false,
          text: '旧资料未提供精确时间',
          evidence: {
            kind: 'legacy-reference',
            locator: 'fixture/legacy',
            label: '旧目录参考'
          }
        },
        {
          id: 'lanqiao-ai--unknown--fixture',
          contestId: 'lanqiao',
          trackId: 'lanqiao-ai',
          phase: 'national',
          label: '总决赛待公布',
          status: 'needs-review',
          countdownEligible: false,
          text: '时间待官网后续通知',
          evidence: {
            kind: 'unknown',
            locator: 'fixture/unknown',
            label: '未提供阶段依据'
          }
        }
      ]
    }),
    fixtureRecord({
      id: 'ncccu-2026-official',
      sourceId: 'ncccu-fixture',
      sourceTitle: '计算机挑战赛冻结来源',
      title: '计算机挑战赛首页结构化赛程',
      contestId: 'computer-challenge',
      contestName: '计算机挑战赛',
      phases: [
        {
          id: 'computer-challenge-office--registration--fixture',
          contestId: 'computer-challenge',
          trackId: 'computer-challenge-office',
          phase: 'registration',
          label: 'Office 报名截止',
          at: '2026-11-20'
        },
        {
          id: 'computer-challenge-office--competition--fixture',
          contestId: 'computer-challenge',
          trackId: 'computer-challenge-office',
          phase: 'competition',
          label: 'Office 区域赛',
          date: '2026-11-28'
        },
        {
          id: 'computer-challenge-programming--competition--fixture',
          contestId: 'computer-challenge',
          trackId: 'computer-challenge-programming',
          phase: 'competition',
          label: '程序设计区域赛',
          date: '2026-11-29'
        }
      ]
    }),
    fixtureRecord({
      id: 'ncccu-2026-434',
      sourceId: 'ncccu-fixture',
      sourceTitle: '计算机挑战赛冻结来源',
      title: 'Office 附件通知',
      contestId: 'computer-challenge',
      trackId: 'computer-challenge-office',
      contestName: '计算机挑战赛',
      trackName: 'Office 高级应用赛',
      status: 'needs-review',
      phases: [{
        id: 'computer-challenge-office--annex--fixture',
        contestId: 'computer-challenge',
        trackId: 'computer-challenge-office',
        phase: 'announcement',
        label: '附件通知',
        status: 'needs-review',
        countdownEligible: false,
        text: '公告正文仅提供附件，阶段日期尚未核实',
        evidence: {
          kind: 'notice-metadata',
          locator: 'fixture/attachment/office',
          label: '公告附件元数据'
        }
      }]
    }),
    fixtureRecord({
      id: 'ncccu-2026-435',
      sourceId: 'ncccu-fixture',
      sourceTitle: '计算机挑战赛冻结来源',
      title: '程序设计附件通知',
      contestId: 'computer-challenge',
      trackId: 'computer-challenge-programming',
      contestName: '计算机挑战赛',
      trackName: '程序设计挑战赛',
      status: 'needs-review',
      phases: [{
        id: 'computer-challenge-programming--annex--fixture',
        contestId: 'computer-challenge',
        trackId: 'computer-challenge-programming',
        phase: 'announcement',
        label: '附件通知',
        status: 'needs-review',
        countdownEligible: false,
        text: '公告正文仅提供附件，阶段日期尚未核实',
        evidence: {
          kind: 'notice-metadata',
          locator: 'fixture/attachment/programming',
          label: '公告附件元数据'
        }
      }]
    })
  ];
  records.forEach((record) => archive.writeNoticeArchive(directory, record));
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
  const fixture = tempRoot();
  try {
    const directory = path.join(fixture, 'assets', 'notices', 'archive');
    const entries = fs.readdirSync(directory, { withFileTypes: true });
    assert.equal(entries.every((entry) => entry.isFile() && entry.name.endsWith('.md')), true);
    const records = archive.loadNoticeRecords({ root: fixture });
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
  } finally {
    removeTemp(fixture);
  }
});

test('contest configs retain directories and resources while schedules come only from Markdown', () => {
  const fixture = tempRoot();
  try {
    const configs = archive.loadContestDocs(fixture);
    assert.deepEqual(configs.map((contest) => contest.id), [
      'lanqiao',
      'computer-challenge',
      'future-programming-contest'
    ]);
    assert.equal(configs[0].tracks.length, 6);
    assert.ok(configs[0].automation);
    assert.equal(configs[1].tracks.length, 5);
    assert.ok(configs[1].modules.length >= 4);
    configs.forEach((contest) => {
      const source = JSON.stringify(contest);
      assert.doesNotMatch(source, /"schedule"|"events"|"legacySchedule"/);
    });

    const index = archive.buildIndex({ root: fixture });
    assert.equal(index.contests.every((contest) =>
      !Object.prototype.hasOwnProperty.call(contest, 'automation')), true);
    const software = index.contests[0].tracks.find((track) =>
      track.id === 'lanqiao-software');
    assert.ok(software.schedule.events.length > 0);
    assert.ok(software.schedule.noticeHref);
    assert.match(
      software.schedule.events[0].noticeHref,
      /^assets\/notices\/detail\.html\?id=[^#]+#/
    );
  } finally {
    removeTemp(fixture);
  }
});

test('legacy and unknown evidence never enters the effective schedule', () => {
  const fixture = tempRoot();
  try {
    const records = archive.loadNoticeRecords({ root: fixture });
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
    assert.ok(legacy > 0);
    assert.ok(unknown > 0);

    const index = archive.buildIndex({ root: fixture });
    const lanqiao = index.contests.find((contest) => contest.id === 'lanqiao');
    const electronics = lanqiao.tracks.find((track) => track.id === 'lanqiao-electronics');
    assert.deepEqual(
      electronics.schedule.events.map((event) => event.phase),
      ['registration']
    );
  } finally {
    removeTemp(fixture);
  }
});

test('homepage structured schedule and attachment metadata have separate evidence', () => {
  const fixture = tempRoot();
  try {
    const index = archive.buildIndex({ root: fixture });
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
  } finally {
    removeTemp(fixture);
  }
});

test('Lanqiao registration windows synthesize both boundaries and start as upcoming', () => {
  const fixture = tempRoot();
  try {
    const index = archive.buildIndex({ root: fixture });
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
  } finally {
    removeTemp(fixture);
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

test('CRLF and LF are equivalent for check and render without accidental rewrites', () => {
  assert.equal(archive.sameText('a\nb\n', 'a\r\nb\r\n'), true);
  assert.equal(archive.normalizeNewlines('a\r\nb\rc\n'), 'a\nb\nc\n');

  const directory = tempRoot();
  try {
    const markdownFile = path.join(
      directory,
      'assets',
      'notices',
      'archive',
      'ncccu-2026-official.md'
    );
    const canonical = fs.readFileSync(markdownFile, 'utf8');
    const crlf = canonical.replace(/\n/g, '\r\n');
    fs.writeFileSync(markdownFile, crlf);
    const rendered = archive.renderNoticeArchiveFile(markdownFile);
    assert.equal(rendered.changed, false);
    assert.equal(fs.readFileSync(markdownFile, 'utf8'), crlf);

    const index = archive.buildIndex({ root: directory });
    archive.writeIndex(index, { root: directory });
    const indexFile = path.join(directory, 'assets', 'notices', 'index.json');
    const lfIndex = fs.readFileSync(indexFile, 'utf8');
    const crlfIndex = lfIndex.replace(/\n/g, '\r\n');
    fs.writeFileSync(indexFile, crlfIndex);
    archive.writeIndex(index, { root: directory });
    assert.equal(fs.readFileSync(indexFile, 'utf8'), crlfIndex);
    assert.equal(archive.sameText(fs.readFileSync(indexFile, 'utf8'), lfIndex), true);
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
    const baselineRevisionCount = official.revisions.length;
    const targetPhaseId = official.revisions[official.currentRevision - 1].phases.find((phase) =>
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
    assert.equal(target.revisions.length, baselineRevisionCount);
    assert.equal(target.history.length, baselineRevisionCount);
    office = index.contests.find((contest) => contest.id === 'computer-challenge')
      .tracks.find((track) => track.id === 'computer-challenge-office');
    assert.equal(office.schedule.events.some((event) => event.phaseId === targetPhase.id), false);
    assert.ok(office.schedule.events.some((event) => event.phase === 'registration'));
  } finally {
    removeTemp(directory);
  }
});

test('relation projection preserves existing CI-synced revisions and history', () => {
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
    const withSecondRevision = nextRevision(official, '2026-12-06T09:00:00.000Z');
    archive.writeNoticeArchive(directory, withSecondRevision);
    const current = withSecondRevision.revisions[withSecondRevision.currentRevision - 1];
    const targetPhase = current.phases.find((phase) =>
      phase.trackId === 'computer-challenge-office' && phase.phase === 'competition');

    const base = archive.readNoticeArchive(path.join(
      directory,
      'assets',
      'notices',
      'archive',
      'ncccu-2026-434.md'
    ));
    const sourceId = 'ncccu-2026-history-relation';
    const source = clone(base);
    source.id = sourceId;
    source.currentRevision = 1;
    source.revisions = [Object.assign(clone(base.revisions[0]), {
      revision: 1,
      recordedAt: '2026-12-06T10:00:00.000Z',
      archivedAt: '2026-11-29',
      title: '历史修订存在时的确认撤回',
      status: 'active',
      relations: [{
        type: 'supersedes',
        noticeId: official.id,
        revision: withSecondRevision.currentRevision,
        phaseId: targetPhase.id,
        status: 'resolved'
      }]
    })];
    source.revisions[0].phases = source.revisions[0].phases.map((phase) => Object.assign({}, phase, {
      noticeHref: `assets/notices/detail.html?id=${sourceId}#${phase.id}`
    }));
    source.revisions[0].contentHash = archive.contentHashForRevision(source.revisions[0]);
    archive.writeNoticeArchive(directory, source);

    const index = archive.buildIndex({ root: directory });
    const target = index.notices.find((notice) => notice.id === official.id);
    const projected = target.phases.find((phase) => phase.id === targetPhase.id);
    assert.equal(projected.status, 'withdrawn');
    assert.equal(target.revisions.length, 2);
    assert.equal(target.history.length, 2);
    assert.equal(target.revision, 2);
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
  assert.match(detail, /evidence\.excerpt/);
  assert.match(detail, /字段依据/);
  assert.match(detail, /本站收录\/迁入/);
  assert.match(detail, /非官方发布时间/);
  assert.match(detail, /escapeHtml\(historyValue\(change\.from\)\)/);
  assert.match(detail, /escapeHtml\(historyValue\(change\.to\)\)/);
});

test('real archive includes verified historical contests and keeps uncertain schedules out of current state', () => {
  const index = archive.buildIndex({ root });
  const byId = new Map(index.contests.map((contest) => [contest.id, contest]));

  for (const id of ['sanchuang', 'challenge-cup', 'cmit-2026', 'mcm-2026', 'cnsoftbei-2026', 'c4']) {
    assert.ok(byId.has(id), 'missing contest ' + id);
  }

  const c4 = byId.get('c4');
  assert.equal(c4.tracks.length, 5);
  assert.deepEqual(
    c4.tracks.map((track) => track.name),
    ['团体程序设计天梯赛', '大数据挑战赛', '移动应用创新赛', '网络技术挑战赛', '人工智能创意赛']
  );

  const network = c4.tracks.find((track) => track.id === 'c4-network');
  assert.equal(network.schedule.registrationEnd, '2026-04-20T23:59:59+08:00');
  assert.ok(network.schedule.events.some((event) => event.date === '2026-08-29'));
  assert.ok(network.schedule.events.some((event) => event.date === '2026-09-01'));

  const bdc = c4.tracks.find((track) => track.id === 'c4-big-data');
  assert.equal(bdc.schedule.registrationEnd, '2026-07-15T12:00:00+08:00');
  assert.ok(bdc.schedule.events.some((event) => event.date === '2026-08-29'));

  const gplt = c4.tracks.find((track) => track.id === 'c4-gplt');
  assert.equal(gplt.schedule.registrationEnd, '2026-03-22T23:59:59+08:00');

  const softwareCup = byId.get('cnsoftbei-2026').tracks[0];
  assert.ok(softwareCup.schedule.events.some((event) =>
    event.phase === 'submission' && event.at === '2026-07-20T15:00:00+08:00'));
  assert.ok(softwareCup.schedule.events.some((event) =>
    event.phase === 'submission' && event.start === '2026-08-15T09:00:00+08:00'));

  const mcm = byId.get('mcm-2026').tracks[0];
  assert.equal(mcm.schedule.registrationEnd, '2026-09-07T20:00:00+08:00');

  const challenge = byId.get('challenge-cup').tracks[0];
  assert.equal(challenge.schedule, undefined);

  const cmit = byId.get('cmit-2026');
  assert.ok(cmit.tracks.find((track) => track.id === 'cmit-2026-main').schedule);
  assert.equal(cmit.tracks.find((track) => track.id === 'cmit-2026-special').schedule, undefined);
  const cmitNotice = index.notices.find((notice) => notice.id === 'cmit-2026-official');
  assert.ok(cmitNotice.phases.some((phase) =>
    phase.id === 'cmit-2026-main--announcement--finalists'));
  assert.ok(cmitNotice.phases.some((phase) =>
    phase.id === 'cmit-2026-main--award--ceremony'));
});
