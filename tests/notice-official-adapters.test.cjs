'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const collector = require('../assets/notices/_build/collector.cjs');
const configApi = require('../assets/notices/_build/source-config.cjs');

const body = '<p>官方竞赛完整正文，包含参赛资格、作品要求、组别、赛项规则以及报名安排，具体时间等待官方确认。</p>';
const response = (url, text) => ({ url, status: 200, ok: true,
  headers: { get: () => 'text/html' }, text: async () => text });
function source(parser, listing) {
  return { id: 'fixture-official', parser, title: '竞赛通知', url: 'https://official.test/notices',
    hosts: ['official.test'], attachmentHosts: ['official.test'], family: 'fixture', tier: 'primary',
    extract: { documentOnly: true, metadataOnly: true, contestId: 'fixture' }, listing,
    limits: { maxPages: 3, maxDetails: 10, timeoutMs: 100, sourceTimeoutMs: 1000 } };
}
const run = (definition, fetch, overrides) => collector.collectAll({ sourceConfig: {
  sources: [definition], trackTargets: [], coverage: [] }, fetch, ...overrides });

test('JSON official lists paginate, deduplicate URLs and preserve dates without inferring student schedules', async () => {
  const definition = source('official-json', { json: { pageParam: 'page', itemsPath: 'data.list',
    pageCountPath: 'data.pages', titlePath: 'title', urlPath: 'link', datePath: 'date' } });
  const urls = [];
  const result = await run(definition, async url => {
    urls.push(url);
    return response(url, url.includes('page=') ? JSON.stringify({ data: { pages: 2, list: [
      { title: '2026全国竞赛通知', link: '/detail/1', date: '2026.12.03' }
    ] } }) : body);
  });
  assert.equal(result.items.length, 1);
  assert.equal(urls.length, 3);
  assert.equal(result.items[0].publishedAt, '2026-12-03');
  assert.equal(result.items[0].metadataOnly, true);
  assert.deepEqual(result.items[0].factRecords, []);
  assert.deepEqual(result.items[0].matches, []);
  assert.equal(result.failures.length, 0);
});

test('HTML official details replace list labels with the real page title', async () => {
  const definition = source('official-list', {
    detailUrlRegex: '/detail/1',
    contentPattern: '<article>([\\s\\S]*?)</article>',
    contentTitlePattern: '<div class="title tCenter">([\\s\\S]*?)</div>'
  });
  const result = await run(definition, async url => response(url,
    url.endsWith('/notices')
      ? '<a href="/detail/1">11-24 2026 关于举办全国总决赛的通知 正文摘要</a>'
      : '<div class="title tCenter">关于举办2026年全国总决赛的通知</div><article>' + body + '</article>'
  ));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].title, '关于举办2026年全国总决赛的通知');
  assert.equal(result.items[0].bodyText.includes('参赛资格'), true);
});

test('official lists prioritize schedule notices over awards when detail capacity is bounded', async () => {
  const definition = source('official-list', { detailUrlRegex: '/detail/\\d+' });
  definition.limits.maxDetails = 1;
  const result = await run(definition, async url => response(url,
    url.endsWith('/notices')
      ? '<a href="/detail/1">2026全国竞赛获奖名单公示</a>' +
        '<a href="/detail/2">关于举办2026全国竞赛的报名通知</a>'
      : body
  ));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].canonicalUrl, 'https://official.test/detail/2');
});

test('configured link targets allow generic detail-body schedule extraction', async () => {
  const definition = source('official-list', {
    detailUrlRegex: '/detail/1',
    contentPattern: '<article>([\\s\\S]*?)</article>',
    contentTitlePattern: '<div class="title tCenter">([\\s\\S]*?)</div>'
  });
  definition.extract.documentOnly = false;
  definition.extract.metadataOnly = false;
  definition.extract.bodySchedule = true;
  const sourceConfig = {
    sources: [definition],
    trackTargets: [{ contestId: 'fixture', trackId: 'fixture-status', aliases: ['全国测试竞赛'] }],
    coverage: []
  };
  const result = await run(definition, async url => response(url,
    url.endsWith('/notices')
      ? '<a href="/detail/1">全国测试竞赛报名通知</a>'
      : '<div class="title tCenter">全国测试竞赛报名通知</div><article>' +
        '<p>全国测试竞赛报名截止时间：2026年12月31日。</p>' +
        '<p>全国测试竞赛面向全国高校学生开展，参赛团队须按竞赛规则提交完整材料，具体参赛资格与评审安排另行公布。</p></article>'
  ), { sourceConfig });
  assert.equal(result.items.length, 1);
  assert.ok(result.items[0].factRecords.some((record) =>
    record.field === 'registrationEnd' && record.value === '2026-12-31'));
  assert.deepEqual(result.items[0].matches.map((match) => match.trackId), ['fixture-status']);
});

test('HTML block boundaries keep separate registration and submission schedules', async () => {
  const definition = source('official-list', { detailUrlRegex: '/detail/1' });
  definition.extract.documentOnly = false;
  definition.extract.metadataOnly = false;
  definition.extract.bodySchedule = true;
  const sourceConfig = {
    sources: [definition],
    trackTargets: [{ contestId: 'fixture', trackId: 'fixture-status', aliases: ['全国测试竞赛'] }],
    coverage: []
  };
  const result = await run(definition, async url => response(url,
    url.endsWith('/notices')
      ? '<a href="/detail/1">全国测试竞赛通知</a>'
      : '<article><p>全国测试竞赛日程</p><p>报名截止时间：202 6 年 11 月 2 7 日中午 12 点</p>' +
        '<p>作品提交时间：202 6 年 11 月 2 7 日下午 5 点截止</p></article>'
  ), { sourceConfig });
  const fields = new Set(result.items[0].factRecords.map((record) => record.field));
  assert.equal(fields.has('registrationEnd'), true);
  assert.equal(fields.has('submissionEnd'), true);
});

test('detail titles apply configured exclusion rules after list collection', async () => {
  const definition = source('official-list', {
    detailUrlRegex: '/detail/1',
    contentPattern: '<article>([\\s\\S]*?)</article>',
    contentTitlePattern: '<div class="title tCenter">([\\s\\S]*?)</div>',
    excludeTitleRegex: '获奖名单'
  });
  const result = await run(definition, async url => response(url,
    url.endsWith('/notices')
      ? '<a href="/detail/1">2026全国竞赛通知</a>'
      : '<div class="title tCenter">2026全国竞赛获奖名单</div><article>' + body + '</article>'
  ));
  assert.equal(result.items.length, 0);
  assert.ok(result.sources[0].status === 'error' || result.sources[0].status === 'partial');
});

test('empty failed lists and failed direct PDF downloads produce errors and no empty notices', async () => {
  const definition = source('official-list', { detailUrlRegex: '/notice\\.pdf' });
  const result = await run(definition, async url => {
    if (url.endsWith('.pdf')) throw new Error('offline');
    return response(url, '<a href="/notice.pdf">2026竞赛报名通知</a>');
  });
  assert.equal(result.items.length, 0);
  assert.equal(result.sources[0].status, 'error');
  assert.ok(result.failures.some(entry => /download-failed/.test(entry.message)));
});

test('embedded official page JSON uses the real detail title and excludes teacher competitions', async () => {
  const definition = source('official-embedded', {
    embedded: { pattern: '<script>([\\s\\S]*?)</script>', arrays: [
      { path: 'list', titlePath: 'title', urlPath: 'url' }
    ] }, contentPattern: '<script>([\\s\\S]*?)</script>', contentJsonPath: 'article.body',
    contentTitleJsonPath: 'article.title', contentDateJsonPath: 'article.date'
  });
  definition.noticeFilter = { excludeTitleRegex: '教师' };
  const result = await run(definition, async url => response(url, '<script>' + JSON.stringify(
    url.endsWith('/notices') ? { list: [{ title: '竞赛通知', url: '/one' }, { title: '其他通知', url: '/two' }] }
      : { article: { title: url.endsWith('/two') ? '教师竞赛通知' : '学生竞赛完整通知',
        date: '2026-12-03', body } }) + '</script>'));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].title, '学生竞赛完整通知');
  assert.equal(result.items[0].publishedAt, '2026-12-03');
  assert.equal(result.items[0].bodyText.includes('参赛资格'), true);
});

test('HTML official lists normalize only explicitly configured identity query parameters', async () => {
  const definition = source('official-list', { detailUrlRegex: '/details\\?id=', identityQueryParams: ['id'] });
  const urls = [];
  const result = await run(definition, async url => {
    urls.push(url);
    return response(url, url.endsWith('/notices') ? '<a href="/details?id=1">竞赛报名通知</a>' +
      '<a href="/details?id=1&value=2">竞赛报名通知</a>' : body);
  });
  assert.equal(result.items.length, 1);
  assert.equal(urls.length, 2);
});

test('source deadlines abort actual fetch requests before starting conditional backups', async () => {
  const primary = source('official-list', {});
  primary.limits.sourceTimeoutMs = 30;
  let aborted = false;
  const result = await run(primary, (url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => { aborted = true; reject(new Error('aborted')); });
  }));
  assert.equal(aborted, true);
  assert.equal(result.sources[0].status, 'error');
  assert.equal(result.items.length, 0);
});

test('a source timeout retains completed notices and ignores late callbacks', async () => {
  const definition = source('official-list', {});
  definition.limits.sourceTimeoutMs = 30;
  const collect = Object.assign(async options => {
    options.onCollectedFailure({ sourceId: definition.id, scope: 'attachment', url: 'https://official.test/bad.pdf', message: 'unreadable' });
    options.onCollectedItem({ sourceId: definition.id, officialId: 'complete' });
    await new Promise(resolve => options.signal.addEventListener('abort', resolve, { once: true }));
    options.onCollectedItem({ sourceId: definition.id, officialId: 'late' });
    return new Promise(() => {});
  }, { sourceId: definition.id });
  const seen = [];
  const result = await run(definition, undefined, { collectors: [collect],
    onCollectedItem: item => seen.push(item.officialId) });
  assert.deepEqual(result.items.map(item => item.officialId), ['complete']);
  assert.deepEqual(seen, ['complete']);
  assert.ok(result.failures.some(failure => failure.url === 'https://official.test/bad.pdf'));
  assert.equal(result.sources[0].status, 'partial');
  assert.equal(result.sources[0].items, 1);
  assert.ok(result.failures.some(failure => /time limit/.test(failure.message)));
});

test('JSON attachment fields on placeholder notices enter the real download path', async () => {
  const definition = source('official-json', { json: { pageParam: 'page', itemsPath: 'rows',
    pageCountPath: 'pages', titlePath: 'title', urlPath: 'url' }, contentJsonPath: 'article.body',
    contentAttachmentJsonPaths: ['article.file'], contentAttachmentBaseUrl: 'https://official.test/website/' });
  definition.extract.scope = { season: '2026', region: '全国' };
  const requests = [];
  const result = await run(definition, async (url, init) => {
    requests.push(url);
    if (url.endsWith('.pdf')) throw new Error('fixture PDF unavailable');
    assert.match(JSON.stringify(init.headers), /application\/json/);
    return response(url, JSON.stringify(url.includes('page=') ? { pages: 1,
      rows: [{ title: '全国竞赛通知', url: '/detail/one' }] } : {
      article: { body: '<p>详见附件。</p>', file: '/materials/rules.pdf' }
    }));
  });
  assert.ok(requests.includes('https://official.test/website/materials/rules.pdf'));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].scope.season, '2026');
  assert.equal(result.sources[0].status, 'partial');
  assert.ok(result.failures.some(failure => failure.scope === 'attachment'));
  assert.deepEqual(result.items[0].factRecords, []);
});

test('source schema rejects incomplete JSON and embedded mappings', () => {
  const validate = entry => configApi.validateConfig({ schemaVersion: 1, sources: [entry],
    trackTargets: [{ contestId: 'fixture', trackId: 'main', aliases: ['竞赛'] }], coverage: [] });
  assert.throws(() => validate(source('official-json', {})), /listing.json/);
  assert.throws(() => validate(source('official-embedded', { embedded: { pattern: '(', arrays: [] } })), /embedded/);
});

test('JSON total counts and ID templates paginate public APIs and preserve timestamp dates', async () => {
  const definition = source('official-json', { json: { pageParam: 'page', itemsPath: 'rows',
    totalPath: 'total', pageSize: 1, titlePath: 'title', idPath: 'id',
    urlTemplate: '/detail/{id}', datePath: 'date' }, contentJsonPath: 'data.body',
    contentTitleJsonPath: 'data.title', contentDateJsonPath: 'data.date' });
  const result = await run(definition, async url => response(url, JSON.stringify(url.includes('page=') ?
    { total: 2, rows: [{ id: new URL(url).searchParams.get('page'), title: '全国竞赛通知' }] } :
    { data: { title: '2027全国竞赛通知', date: '2026-12-03 14:30:00', body } })));
  assert.equal(result.items.length, 2);
  assert.ok(result.items.every(item => item.publishedAt === '2026-12-03'));
  assert.ok(result.items.every(item => item.scope.season === '2027'));
  assert.ok(result.items.every(item => !item.factRecords.length));
});

test('public separate count endpoints prevent a broken list count from truncating pagination', async () => {
  const definition = source('official-json', { json: { pageParam: 'page', itemsPath: 'rows',
    totalPath: 'total', pageSize: 1, titlePath: 'title', idPath: 'id', datePath: 'date',
    urlTemplate: '/detail/{id}', countUrl: 'https://official.test/count', countPath: 'data' } });
  const urls = [];
  const result = await run(definition, async url => {
    urls.push(url);
    return response(url, url.endsWith('/count') ? JSON.stringify({ data: 2 }) :
      url.includes('page=') ? JSON.stringify({ total: 0, rows: [
        { id: new URL(url).searchParams.get('page'), title: '2026全国竞赛通知' }
      ] }) : body);
  });
  assert.equal(result.items.length, 2);
  assert.equal(result.failures.length, 0);
  assert.equal(urls.filter(url => url.endsWith('/count')).length, 1);
  assert.ok(urls.some(url => url.endsWith('page=2')));
  const invalid = structuredClone(definition);
  invalid.listing.json.countUrl = 'https://unapproved.test/count';
  assert.throws(() => configApi.validateConfig({ schemaVersion: 1, sources: [invalid],
    trackTargets: [{ contestId: 'fixture', trackId: 'main', aliases: ['竞赛'] }], coverage: [] }), /count endpoint/);
});

test('inconsistent zero totals preserve valid material but cannot report successful coverage', async () => {
  const definition = source('official-json', { json: { pageParam: 'page', itemsPath: 'rows',
    totalPath: 'total', pageSize: 10, titlePath: 'title', urlPath: 'url', datePath: 'date' } });
  const result = await run(definition, async url => response(url, url.includes('page=') ?
    JSON.stringify({ total: 0, rows: [{ title: '2026全国竞赛通知', url: '/detail/1' }] }) : body));
  assert.equal(result.items.length, 1);
  assert.equal(result.sources[0].status, 'partial');
  assert.ok(result.failures.some(failure => failure.message === 'official-json-inconsistent-total'));
});

test('embedded arrays filter, deduplicate and isolate invalid rows without losing valid notices', async () => {
  const definition = source('official-embedded', { titleRegex: '延期', embedded: {
    pattern: '<script>([\\s\\S]*?)</script>', arrays: [
      { path: 'intro', titlePath: 'title', idPath: 'id', urlTemplate: '/detail/{id}' },
      { path: 'other', titlePath: 'title', urlPath: 'url' }
    ] } });
  const result = await run(definition, async url => response(url, url.endsWith('/notices') ?
    '<script>' + JSON.stringify({ intro: [{ title: '延期通知', id: 1 }, { title: '延期公告' },
      { title: '宣传新闻', id: 3 }], other: [{ title: '延期通知', url: '/detail/1' },
      { title: '延期通知', url: 'https://unapproved.test/notice' }] }) + '</script>' : body));
  assert.equal(result.items.length, 1);
  assert.equal(result.sources[0].status, 'partial');
  assert.equal(result.failures.length, 2);
  assert.ok(result.failures.some(entry => /id-missing/.test(entry.message)));
});

test('attachment failures make discovery partial and retain the failing URL', async () => {
  const definition = source('official-list', { detailUrlRegex: '/detail/1' });
  const result = await run(definition, async url => {
    if (url.endsWith('.pdf')) throw new Error('offline');
    return response(url, url.endsWith('/notices') ? '<a href="/detail/1">竞赛报名通知</a>' :
      body + '<a href="/rules.pdf">参赛规则</a>');
  });
  assert.equal(result.items.length, 1);
  assert.equal(result.sources[0].status, 'partial');
  assert.ok(result.failures.some(entry => entry.scope === 'attachment' && entry.url.endsWith('/rules.pdf')));
});

test('publication dates reject impossible calendar dates', () => {
  const { publishedDate } = require('../assets/notices/_build/official-detail.cjs');
  assert.equal(publishedDate('2026.02.28'), '2026-02-28');
  assert.equal(publishedDate('2026-02-30 12:00:00'), '');
  assert.equal(publishedDate('2026-12-03T08:30:00+08:00'), '2026-12-03');
});

test('all primary collectors finish before any conditional backup starts under concurrency', async () => {
  const events = [];
  const definitions = ['first', 'second', 'backup'].map(id => ({ ...source('official-list', {}),
    id, tier: id === 'backup' ? 'secondary' : 'primary' }));
  const collectors = definitions.map(definition => Object.assign(async () => {
    events.push('start:' + definition.id);
    await new Promise(resolve => setTimeout(resolve, definition.id === 'first' ? 20 : 2));
    events.push('end:' + definition.id);
    return { source: { id: definition.id, status: 'error', items: 0 }, items: [], failures: [] };
  }, { sourceId: definition.id }));
  await collector.collectAll({ sourceConfig: { sources: definitions, trackTargets: [], coverage: [] },
    collectors, sourceConcurrency: 2, verifyAll: true });
  const start = events.indexOf('start:backup');
  assert.ok(start > events.indexOf('end:first'));
  assert.ok(start > events.indexOf('end:second'));
  assert.ok(events.indexOf('start:second') < events.indexOf('end:first'));
});
