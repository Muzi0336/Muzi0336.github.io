'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const catalogApi = require(path.join(root, 'assets', 'notices', '_build', 'catalog.cjs'));
const collectorApi = require(path.join(root, 'assets', 'notices', '_build', 'collector.cjs'));
const syncApi = require(path.join(root, 'assets', 'notices', '_build', 'sync.cjs'));
const sourceApi = require(path.join(root, 'assets', 'notices', '_build', 'source-config.cjs'));

test('attachment catalogs preserve all rows and reject school-level events', () => {
  const catalog = catalogApi.loadCatalog();
  const counts = Object.fromEntries(catalog.documents.map((document) => [
    document.id,
    document.entries.length
  ]));
  assert.deepEqual(counts, {
    'analysis-2023-main': 84,
    'analysis-2023-observation': 34,
    'hebei-2026': 52
  });
  assert.doesNotMatch(JSON.stringify(catalog), catalogApi.SCHOOL_LEVEL_RE);
});

test('Hebei national selections merge into national contests while province-only student events remain', () => {
  const catalog = catalogApi.loadCatalog();
  const unique = catalogApi.uniqueCatalogEntries(catalog);
  assert.equal(unique.rows.length, 128);
  assert.equal(unique.nationalSelectionDuplicates.length, 36);
  assert.equal(unique.excluded.length, 6);

  const lanqiao = unique.nationalSelectionDuplicates.find((row) => row.no === 36);
  assert.equal(lanqiao.category, 'national-selection');
  assert.equal(lanqiao.parentNo, 27);
  assert.equal(unique.rows.some((row) => row.no === 36 &&
    row.documentId === 'hebei-2026'), false);

  const provinceOnly = unique.rows.filter((row) => row.documentId === 'hebei-2026');
  assert.deepEqual(provinceOnly.map((row) => row.name), [
    '华北五省（市、自治区）大学生机器人大赛（河北赛区）',
    '华北五省（市、自治区）大学生人文知识竞赛（河北赛区）',
    '第十届河北省大学生程序设计竞赛',
    '第七届河北省高校财务数智化大赛',
    '河北省高校会计技能大赛',
    '第四届河北省高校大数据应用创新大赛',
    '河北省大学生“用外语讲好中国故事”短视频比赛',
    '第二届大学生新文科实践创新大赛',
    '第五届东方创意之星设计大赛（学生赛）河北赛区',
    '第八届大学生期货投资电子对抗赛'
  ]);
  assert.equal(provinceOnly.some((row) => /教师|微课|金课|图书馆/.test(row.name)), false);
  assert.equal(provinceOnly.filter((row) => row.category === 'provincial').length, 7);
  const regional = provinceOnly.filter((row) => row.category === 'regional');
  assert.equal(regional.length, 3);
  assert.ok(regional.every((row) =>
    catalogApi.contestFromCatalogRow(row).domain === '区域赛事'));
});

test('catalog merge reuses configured contests and reports missing official sources', () => {
  const catalog = catalogApi.loadCatalog();
  const configured = fs.readdirSync(path.join(root, 'assets', 'contests'))
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(fs.readFileSync(
      path.join(root, 'assets', 'contests', name),
      'utf8'
    ))).map(catalogApi.resolveContestConfig);
  const merged = catalogApi.mergeCatalogContests(configured, catalog);
  const addedSources = configured.filter((contest) => contest.catalogRef).length;
  const ids = merged.map((contest) => contest.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(merged.filter((contest) =>
    contest.catalog && !contest.automation).length, 118 - addedSources);

  const report = catalogApi.auditCatalog({
    root,
    catalog,
    contests: configured
  });
  const enabled = configured.filter((contest) =>
    (contest.automation?.sources || []).some((source) => source.enabled !== false)).length;
  assert.deepEqual(report.summary, {
    enabled,
    disabled: 3,
    'not-configured': 118 - addedSources,
    documents: 3,
    catalogEntries: 170,
    uniqueContests: 128,
    trackedMappings: 10,
    deduplicatedNationalSelections: 36,
    excluded: 6
  });
  assert.equal(report.gaps.length, report.summary.disabled + report.summary['not-configured']);
  assert.ok(report.integrity.schedules.tracks > 0);
  assert.equal(report.integrity.evidence.phasesMissingLocator, 0,
    'every notice phase must keep a source locator');
  assert.ok(report.integrity.sources.secondary >= 1,
    'official institutional sources provide conditional backup entries');
  assert.equal(report.integrity.sources.repost, 0,
    'current approved sources have no configured repost family');
});

test('a dated range does not hide missing fields or unresolved stages in the information audit', () => {
  const report = catalogApi.auditCatalog({
    root,
    contests: [{ id: 'fixture', automation: { coverage: [{
      trackId: 'track', requiredFields: ['examStart', 'examEnd', 'registrationEnd']
    }] } }],
    index: { notices: [], contests: [{ id: 'fixture', tracks: [{ id: 'track', schedule: {
      examStart: '2026-12-01', examEnd: '2026-12-03', events: [
        { phaseId: 'exam', phase: 'competition', start: '2026-12-01', end: '2026-12-03',
          evidence: { locator: 'https://example.test/notice' } },
        { phaseId: 'awards', phase: 'announcement', status: 'needs-review', text: '待公布' }
      ]
    } }] }] }
  });
  assert.equal(report.integrity.schedules.ranged, 1);
  const information = report.integrity.information;
  assert.equal(information.dateRangeIsNotCompleteness, true);
  assert.equal(information.tracksMissingRequiredFields, 1);
  assert.equal(information.tracksWithUnresolvedStages, 1);
  assert.deepEqual(information.tracks[0].missingRequiredFields, ['registrationEnd']);
  assert.equal(information.tracks[0].stages[0].missingDateExcerpt, true);
  assert.equal(information.tracks[0].stages[1].needsReview, true);
});

test('collect workflow always publishes one unified report with 60-day retention', () => {
  const workflow = fs.readFileSync(
    path.join(root, '.github', 'workflows', 'collect-notices-run.yml'),
    'utf8'
  );
  const activeMorning = fs.readFileSync(
    path.join(root, '.github', 'workflows', 'collect-active-morning-notices.yml'),
    'utf8'
  );
  const activeEvening = fs.readFileSync(
    path.join(root, '.github', 'workflows', 'collect-active-evening-notices.yml'),
    'utf8'
  );
  const dormant = fs.readFileSync(
    path.join(root, '.github', 'workflows', 'collect-dormant-notices.yml'),
    'utf8'
  );
  const unknown = fs.readFileSync(
    path.join(root, '.github', 'workflows', 'collect-unknown-notices.yml'),
    'utf8'
  );
  assert.match(workflow, /node assets\/notices\/_build\/catalog-audit\.cjs/);
  assert.match(workflow, /node \.github\/scripts\/contest-report\.cjs/);
  assert.match(workflow, /node \.github\/scripts\/source-schedule\.cjs/);
  assert.match(workflow, /NOTICE_SOURCE_SCHEDULE: \.cache\/notices\/source-schedule\.json/);
  assert.match(activeMorning, /cron: '45 0 \* \* \*'/);
  assert.match(activeMorning, /batch: active-morning/);
  assert.match(activeEvening, /cron: '15 7 \* \* \*'/);
  assert.match(activeEvening, /batch: active-evening/);
  assert.match(dormant, /cron: '0 18 \* \* \*'/);
  assert.match(dormant, /batch: dormant/);
  assert.match(unknown, /workflow_dispatch:/);
  assert.match(unknown, /batch: unknown/);
  assert.match(workflow, /name: contest-sync-report/);
  assert.match(workflow, /retention-days: 60/);
  assert.doesNotMatch(workflow, /name: contest-catalog-gaps/);
  assert.doesNotMatch(workflow, /name: notice-sync-review/);
});

test('school-level and organizer notices never enter the public competition feed', () => {
  assert.equal(collectorApi.isExcludedNoticeTitle('给三创赛校赛负责人及管理员的友情提醒'), true);
  assert.equal(collectorApi.isExcludedNoticeTitle('第十七届三创赛省级赛承办单位公告（第一批）'), true);
  assert.equal(collectorApi.isExcludedNoticeTitle('关于举办2026年第十四届全国大学生数字媒体科技作品及创意竞赛的通知'), false);
  const config = sourceApi.loadSourceConfig();
  for (const sourceId of ['sanchuang-api-2026', 'ncccu-2026']) {
    const source = config.sources.find((item) => item.id === sourceId);
    assert.match(source.noticeFilter.excludeTitleRegex, /校赛|校内/);
  }
});

test('explicit source matches suppress unrelated inferred track matches', () => {
  const capture = collectorApi.normalizeCapture([{
    sourceId: 'cnsoftbei-2026',
    officialId: 'official',
    canonicalUrl: 'https://www.cnsoftbei.com/',
    title: '中国软件杯通知',
    bodyText: '正文提到其他赛事关键词，但来源规则已经绑定主赛道。',
    explicitMatches: [{
      contestId: 'cnsoftbei-2026',
      trackId: 'cnsoftbei-2026-main',
      score: 1000,
      reasons: ['configured-rule']
    }],
    facts: {},
    fieldEvidence: {},
    factRecords: [],
    attachments: [],
    relations: [],
    review: { required: false, reasons: [] }
  }], [], [], [
    {
      contestId: 'cnsoftbei-2026',
      trackId: 'cnsoftbei-2026-main',
      aliases: ['中国软件杯']
    },
    {
      contestId: 'lanqiao',
      trackId: 'lanqiao-special',
      aliases: ['其他赛事关键词']
    }
  ]);
  assert.deepEqual(capture.items[0].matches.map((match) =>
    match.contestId + ':' + match.trackId), ['cnsoftbei-2026:cnsoftbei-2026-main']);
});

test('inferred matches never span unrelated contest families', () => {
  const matches = collectorApi.matchTracks({
    title: '【国赛决赛通知】数字媒体创新设计赛',
    bodyText: ''
  }, [
    {
      contestId: 'computer-challenge',
      trackId: 'computer-challenge-digital-media',
      aliases: ['数字媒体创新设计赛']
    },
    {
      contestId: 'lanqiao',
      trackId: 'lanqiao-visual-design',
      aliases: ['设计赛']
    }
  ]);
  assert.deepEqual(matches.map((match) => match.contestId), ['computer-challenge']);
});

test('dry-run sync does not overwrite the live workflow review report', async () => {
  fs.mkdirSync(path.join(root, '.cache'), { recursive: true });
  const cache = fs.mkdtempSync(path.join(root, '.cache', 'catalog-sync-dry-run-'));
  const report = path.join(cache, '.cache', 'notices', 'review-report.json');
  fs.mkdirSync(path.dirname(report), { recursive: true });
  fs.writeFileSync(report, 'sentinel\n');
  const collector = async () => ({
    source: { id: 'dry-run-source', status: 'ok', pages: 1, items: 1 },
    items: [{ sourceId: 'dry-run-source', officialId: 'dry-run' }],
    failures: []
  });
  collector.sourceId = 'dry-run-source';
  const emptyCollector = async () => ({
    source: { id: 'empty-source', status: 'error', pages: 0, items: 0 },
    items: [],
    failures: [{ sourceId: 'empty-source', scope: 'source', message: 'offline' }]
  });
  emptyCollector.sourceId = 'empty-source';
  try {
    await syncApi.sync({
      root: cache,
      eventName: 'workflow_dispatch',
      persist: false,
      crossCheck: false,
      collectors: [collector],
      sourceConfig: sourceApi.loadSourceConfig()
    });
    await syncApi.sync({
      root: cache,
      eventName: 'workflow_dispatch',
      persist: false,
      crossCheck: false,
      collectors: [emptyCollector],
      sourceConfig: sourceApi.loadSourceConfig()
    });
    assert.equal(fs.readFileSync(report, 'utf8'), 'sentinel\n');
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});
