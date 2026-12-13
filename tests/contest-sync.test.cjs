'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const testCacheRoot = path.join(root, '.cache', 'contest-sync-tests');
const collector = require(path.join(root, 'assets', 'notices', '_build', 'collector.cjs'));
const sync = require(path.join(root, 'assets', 'notices', '_build', 'sync.cjs'));
const archive = require(path.join(root, 'assets', 'notices', '_build', 'archive.cjs'));
const persist = require(path.join(root, 'assets', 'notices', '_build', 'persist.cjs'));
const scheduleApi = require(path.join(root, 'assets', 'notices', 'contest-schedule.js'));
const sources = require(path.join(root, 'assets', 'notices', '_build', 'source-config.cjs'));

function createTestCache(prefix) {
  fs.mkdirSync(testCacheRoot, { recursive: true });
  return fs.mkdtempSync(path.join(testCacheRoot, prefix));
}

const lanqiaoHtml = `
  <html><head><title>蓝桥杯大赛</title></head><body>
    <div class="name"><span>软件赛</span></div>
    <div class="name"><span>电子赛</span></div>
    <div class="name"><span>鸿蒙应用开发</span></div>
    <div class="section"><span>报名时间：2026年10月8日10:00—2026年12月18日14:00</span></div>
  </body></html>
`;

const ncccuHomepageHtml = `
  <html><body>
    <h1>2026年第八届全国高校计算机能力挑战赛官网</h1>
    <div>数字媒体创新设计赛 <span>报名&amp;作品提交截止：11月19日</span></div>
    <div>Office高级应用赛 &amp; 程序设计挑战赛 <span>报名截止：11月25日</span></div>
    <div>Office高级应用赛 <span>区域赛/省赛考试时间：2026年11月28日</span></div>
    <div>程序设计挑战赛 <span>区域赛/省赛考试时间：2026年11月29日</span></div>
    <nav>Office高级应用赛 程序设计挑战赛 人工智能挑战赛 大数据挑战赛 数字媒体创新设计赛</nav>
  </body></html>
`;

const ncccuIndexOne = `
  <html><body>
    <a href="/index/Cms/content.html?id=434">【区域赛（省赛）通知】Office高级应用赛 2026-11-20</a>
    <a href="/index/Cms/content.html?id=435">【区域赛（省赛）通知】程序设计挑战赛 2026-11-20</a>
    <a href="/index/Cms/content.html?id=434">【区域赛（省赛）通知】Office高级应用赛 2026-11-20</a>
    <a href="/index/Cms/content.html?id=500">关于更正《【区域赛（省赛）通知】Office高级应用赛》的公告 2026-11-25</a>
    <a rel="next" href="/index/Cms/category.html?page=2">下一页</a>
  </body></html>
`;

const ncccuIndexTwo = `
  <html><body>
    <a href="/index/Cms/content.html?id=501">关于撤回《【区域赛（省赛）通知】程序设计挑战赛》的公告 2026-11-26</a>
  </body></html>
`;

function detailPage(title, publishedAt, body) {
  return `
    <html><body>
      <div class="news_details_content">
        <div class="newstitle">${title}</div>
        <div class="newsdate"><span>时间：${publishedAt}</span><span>浏览：1</span></div>
        <div class="news_details">${body}</div>
      </div>
      <!-- footer -->
    </body></html>
  `;
}

const detailPages = {
  'https://www.ncccu.org.cn/index/Cms/content.html?id=434': detailPage(
    '【区域赛（省赛）通知】Office高级应用赛',
    '2026-11-20',
    '<p>通知正文</p><p><img src="http://www.ncccu.org.cn/static/common/ueditor-master/Src/dialogs/attachment/fileTypeImages/icon_pdf.gif"><a href="https://ncccu2026.oss-cn-zhangjiakou.aliyuncs.com/ueditor/20261121/office.pdf">office.pdf</a></p><p><img src="https://ncccu2026.oss-cn-zhangjiakou.aliyuncs.com/ueditor/20261121/office.png" alt="office.png"></p>'
  ),
  'https://www.ncccu.org.cn/index/Cms/content.html?id=435': detailPage(
    '【区域赛（省赛）通知】程序设计挑战赛',
    '2026-11-20',
    '<p>程序设计通知正文</p><a href="https://ncccu2026.oss-cn-zhangjiakou.aliyuncs.com/ueditor/20261121/programming.pdf">programming.pdf</a>'
  ),
  'https://www.ncccu.org.cn/index/Cms/content.html?id=500': detailPage(
    '关于更正《【区域赛（省赛）通知】Office高级应用赛》的公告',
    '2026-11-25',
    '<p>现更正原通知：<a href="/index/Cms/content.html?id=434">原公告</a>。</p>'
  ),
  'https://www.ncccu.org.cn/index/Cms/content.html?id=501': detailPage(
    '关于撤回《【区域赛（省赛）通知】程序设计挑战赛》的公告',
    '2026-11-26',
    '<p>现撤回原通知：<a href="/index/Cms/content.html?id=435">原公告</a>。</p>'
  )
};

function response(url, text, overrides) {
  return Object.assign({
    ok: true,
    status: 200,
    url,
    headers: { get: () => null },
    text: () => Promise.resolve(text)
  }, overrides || {});
}

function ncccuFetch(options) {
  const opts = options || {};
  return async (url) => {
    if (opts.failDetail && String(url).endsWith('id=' + opts.failDetail)) {
      throw new Error('detail unavailable');
    }
    if (url === collector.SOURCE_URLS.ncccu) return response(url, ncccuHomepageHtml);
    if (url === collector.SOURCE_URLS.ncccuNotices) return response(url, ncccuIndexOne);
    if (url === collector.SOURCE_URLS.ncccuNotices + '?page=2') return response(url, ncccuIndexTwo);
    if (detailPages[url]) return response(url, detailPages[url]);
    return response(url, '', { ok: false, status: 404 });
  };
}

function fullFetch(options) {
  const noticeFetch = ncccuFetch(options);
  return async (url) => {
    if (url === collector.SOURCE_URLS.lanqiao) return response(url, lanqiaoHtml);
    return noticeFetch(url);
  };
}

function detailedSourceConfig() {
  const config = sources.loadSourceConfig();
  const source = config.sources.find((item) => item.id === 'ncccu-2026');
  delete source.noticeFilter;
  return config;
}

async function collectDetailed(options) {
  return collector.collectAll(Object.assign({
    fetch: fullFetch(),
    sourceConfig: detailedSourceConfig()
  }, options || {}));
}

test('Lanqiao parser normalizes the official registration window and keeps season checks', () => {
  const parsed = collector.parseLanqiaoPage(lanqiaoHtml, {
    season: '2026–2027',
    url: collector.SOURCE_URLS.lanqiao
  });
  assert.equal(parsed.officialId, 'official');
  assert.deepEqual(parsed.facts, {
    registrationStart: '2026-10-08T10:00:00+08:00',
    registrationEnd: '2026-12-18T14:00:00+08:00',
    season: '2026–2027'
  });
  assert.equal(collector.parseLanqiaoPage(lanqiaoHtml).facts.season, '2026–2027');
  assert.throws(
    () => collector.parseLanqiaoPage(lanqiaoHtml, { season: '2027–2028' }),
    /does not fit/
  );
});

test('NCCCu homepage parser preserves registration, submission and regional exam dates', () => {
  const parsed = collector.parseNcccuHomepage(ncccuHomepageHtml, {
    url: collector.SOURCE_URLS.ncccu
  });
  const byTrack = Object.fromEntries(parsed.facts.tracks.map((item) => [item.trackId, item.schedule]));

  assert.equal(parsed.facts.season, '2026');
  assert.deepEqual(byTrack['computer-challenge-digital-media'], {
    registrationEnd: '2026-11-19',
    submissionEnd: '2026-11-19'
  });
  assert.deepEqual(byTrack['computer-challenge-office'], {
    registrationEnd: '2026-11-25',
    examDate: '2026-11-28'
  });
  assert.deepEqual(byTrack['computer-challenge-programming'], {
    registrationEnd: '2026-11-25',
    examDate: '2026-11-29'
  });
  assert.deepEqual(byTrack['computer-challenge-ai'], {});
  assert.deepEqual(byTrack['computer-challenge-big-data'], {});
  assert.throws(
    () => collector.parseNcccuHomepage(
      ncccuHomepageHtml.replace('2026年11月28日', '2027年11月28日'),
      { url: collector.SOURCE_URLS.ncccu }
    ),
    /does not match the published season/
  );
});

test('NCCCu index keeps official numeric ids, deduplicates entries and follows pagination', async () => {
  const page = collector.parseNcccuIndex(ncccuIndexOne, {
    url: collector.SOURCE_URLS.ncccuNotices
  });
  assert.deepEqual(page.map((item) => item.officialId), ['500', '435', '434']);
  assert.equal(page.find((item) => item.officialId === '434').canonicalUrl,
    'https://www.ncccu.org.cn/index/Cms/content.html?id=434');
  assert.equal(page.find((item) => item.officialId === '500').recordType, 'correction');
  assert.equal(collector.findNextPage(ncccuIndexOne, collector.SOURCE_URLS.ncccuNotices),
    'https://www.ncccu.org.cn/index/Cms/category.html?page=2');

  const result = await collector.collectNcccu({
    fetch: ncccuFetch(),
    maxPages: 5,
    concurrency: 2
  });
  assert.equal(result.source.status, 'ok');
  assert.equal(result.source.pages, 2);
  assert.equal(result.source.indexed, 4);
  assert.deepEqual(
    result.items.map((item) => item.officialId).sort(),
    ['434', '435', '500', '501', 'official']
  );
});

test('NCCCu detail extracts PDF/image attachments, unknown text and linked corrections', async () => {
  const office = collector.parseNcccuDetail(
    detailPages['https://www.ncccu.org.cn/index/Cms/content.html?id=434'],
    {
      sourceId: 'ncccu-2026',
      officialId: '434',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=434',
      title: 'fallback',
      publishedAt: '2026-11-20'
    },
    { attachmentHosts: ['ncccu2026.oss-cn-zhangjiakou.aliyuncs.com'] }
  );
  assert.deepEqual(office.attachments.map((item) => item.kind).sort(), ['image', 'pdf']);
  assert.equal(office.review.reasons.includes('official-attachment'), true);

  const correction = collector.parseNcccuDetail(
    detailPages['https://www.ncccu.org.cn/index/Cms/content.html?id=500'],
    {
      sourceId: 'ncccu-2026',
      officialId: '500',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=500',
      title: 'fallback',
      publishedAt: '2026-11-25'
    }
  );
  assert.equal(correction.recordType, 'correction');
  assert.equal(correction.relations[0].type, 'corrects');
  assert.equal(correction.relations[0].target.officialId, '434');

  const unknown = collector.parseNcccuDetail(
    detailPage('未知公告', '2026-11-27', ''),
    {
      sourceId: 'ncccu-2026',
      officialId: '999',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=999',
      title: '未知公告',
      publishedAt: '2026-11-27'
    }
  );
  assert.equal(unknown.review.reasons.includes('detail-has-no-text'), true);
});

test('NCCCu relation extraction ignores unrelated body links', () => {
  const parsed = collector.parseNcccuDetail(
    detailPage(
      '关于更正《【区域赛（省赛）通知】Office高级应用赛》的公告',
      '2026-11-25',
      '<p>相关赛事动态请查看<a href="/index/Cms/content.html?id=434">赛事首页</a>。</p>'
    ),
    {
      sourceId: 'ncccu-2026',
      officialId: '500',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=500',
      title: 'fallback',
      publishedAt: '2026-11-25'
    }
  );
  assert.equal(parsed.relations.length, 1);
  assert.equal(parsed.relations[0].evidence, 'quoted-title');
  assert.equal(parsed.relations[0].target.officialId, undefined);
  assert.equal(parsed.review.reasons.includes('relation-target-unknown'), true);
});

test('NCCCu official ids ignore external hosts with the same content path', () => {
  assert.equal(
    collector.officialNcccuId('https://www.ncccu.org.cn/index/Cms/content.html?id=434'),
    '434'
  );
  assert.equal(
    collector.officialNcccuId('https://evil.example/index/Cms/content.html?id=434'),
    ''
  );
  const parsed = collector.parseNcccuDetail(
    detailPage(
      '关于更正原公告的公告',
      '2026-11-25',
      '<p>原公告：<a href="https://evil.example/index/Cms/content.html?id=434">点击查看</a>。</p>'
    ),
    {
      sourceId: 'ncccu-2026',
      officialId: '500',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=500',
      title: 'fallback',
      publishedAt: '2026-11-25'
    }
  );
  assert.deepEqual(parsed.relations, []);
  assert.equal(parsed.review.reasons.includes('relation-target-unknown'), true);
});

test('NCCCu detail accepts one explicit track and absolute body date as schedule facts', () => {
  const parsed = collector.parseNcccuDetail(
    detailPage(
      '程序设计挑战赛报名通知',
      '2026-11-20',
      '<p>程序设计挑战赛报名截止：2027年1月10日。</p>'
    ),
    {
      sourceId: 'ncccu-2026',
      officialId: '600',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=600',
      title: 'fallback',
      publishedAt: '2026-11-20'
    }
  );
  assert.deepEqual(parsed.facts, { registrationEnd: '2027-01-10' });
  assert.equal(parsed.review.required, false);

  const normalized = collector.normalizeCapture([parsed], [{
    id: 'ncccu-2026',
    status: 'ok',
    pages: 1,
    items: 1
  }], []).items[0];
  const phases = persist.buildPhases('ncccu-2026-600', normalized, null);
  const registration = phases.find((phase) =>
    phase.trackId === 'computer-challenge-programming' && phase.phase === 'registration');
  assert.equal(registration.end, '2027-01-10');
  assert.equal(registration.at, undefined);
  assert.equal(registration.countdownEligible, true);

  const withTime = collector.parseNcccuDetail(
    detailPage(
      '程序设计挑战赛比赛通知',
      '2026-11-20',
      '<p>程序设计挑战赛比赛时间：北京时间2027年2月20日 9:30。</p>'
    ),
    {
      sourceId: 'ncccu-2026',
      officialId: '601',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=601',
      title: 'fallback',
      publishedAt: '2026-11-20'
    }
  );
  assert.deepEqual(withTime.facts, {
    examStart: '2027-02-20T09:30:00+08:00'
  });
});

test('NCCCu detail keeps ambiguous or missing body dates pending review', () => {
  const ambiguous = collector.parseNcccuDetail(
    detailPage(
      'Office高级应用赛和程序设计挑战赛报名通知',
      '2026-11-20',
      '<p>Office高级应用赛和程序设计挑战赛报名截止：2027年1月10日。</p>'
    ),
    {
      sourceId: 'ncccu-2026',
      officialId: '602',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=602',
      title: 'fallback',
      publishedAt: '2026-11-20'
    }
  );
  assert.deepEqual(ambiguous.facts, {});
  assert.equal(ambiguous.review.required, true);
  assert.equal(ambiguous.review.reasons.includes('ambiguous-track'), true);

  const noDate = collector.parseNcccuDetail(
    detailPage(
      '程序设计挑战赛通知',
      '2026-11-20',
      '<p>具体安排待官网后续通知。</p>'
    ),
    {
      sourceId: 'ncccu-2026',
      officialId: '603',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=603',
      title: 'fallback',
      publishedAt: '2026-11-20'
    }
  );
  assert.deepEqual(noDate.facts, {});
  assert.equal(noDate.review.reasons.includes('schedule-date-unknown'), true);

  const oldDate = collector.parseNcccuDetail(
    detailPage(
      '程序设计挑战赛报名通知',
      '2026-11-20',
      '<p>程序设计挑战赛报名截止：2025年1月10日。</p>'
    ),
    {
      sourceId: 'ncccu-2026',
      officialId: '604',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=604',
      title: 'fallback',
      publishedAt: '2026-11-20'
    }
  );
  assert.deepEqual(oldDate.facts, {});
  assert.equal(oldDate.review.reasons.includes('schedule-date-before-publication'), true);

  const correction = collector.parseNcccuDetail(
    detailPage(
      '关于更正程序设计挑战赛报名时间的公告',
      '2026-11-20',
      '<p>程序设计挑战赛报名截止调整为2027年1月10日。</p>'
    ),
    {
      sourceId: 'ncccu-2026',
      officialId: '605',
      canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=605',
      title: 'fallback',
      publishedAt: '2026-11-20'
    }
  );
  assert.deepEqual(correction.facts, {});
  assert.equal(correction.review.reasons.includes('complex-correction-needs-review'), true);
});

test('safe fetching rejects non-HTTPS, unapproved redirects and oversized responses', async () => {
  assert.throws(
    () => collector.approvedUrl('http://www.ncccu.org.cn/', ['www.ncccu.org.cn']),
    /HTTPS/
  );
  assert.throws(
    () => collector.approvedUrl('https://evil.example/', ['www.ncccu.org.cn']),
    /unapproved host/
  );

  await assert.rejects(collector.fetchText('https://www.ncccu.org.cn/index/Cms/category.html', {
    fetch: async () => response('', '', {
      ok: false,
      status: 302,
      headers: { get: (name) => name.toLowerCase() === 'location' ? 'https://evil.example/' : null }
    }),
    allowedHosts: ['www.ncccu.org.cn']
  }), /unapproved host/);

  await assert.rejects(collector.fetchText('https://www.ncccu.org.cn/index/Cms/category.html', {
    fetch: async (url) => response(url, '0123456789'),
    allowedHosts: ['www.ncccu.org.cn'],
    maxBytes: 5
  }), /byte limit/);
});

test('collection isolates source and detail failures while preserving successful captures', async () => {
  const partial = await collector.collectNcccu({
    fetch: ncccuFetch({ failDetail: '435' }),
    concurrency: 1
  });
  assert.equal(partial.source.status, 'partial');
  assert.equal(partial.failures.some((item) => item.scope === 'detail' && item.officialId === '435'), true);
  assert.equal(partial.items.some((item) => item.officialId === '434'), true);
    assert.equal(partial.items.some((item) => item.officialId === 'official'), true);

  const okCollector = async () => ({
    source: { id: 'ok-source', status: 'ok', pages: 1, items: 1 },
    items: [{
      sourceId: 'ok-source',
      officialId: '1',
      canonicalUrl: 'https://example.com/notice/1',
      title: '软件赛通知',
      publishedAt: '',
      recordType: 'notice',
      bodyText: '软件赛通知',
      facts: {},
      attachments: [],
      relations: []
    }],
    failures: []
  });
  okCollector.sourceId = 'ok-source';
  const badCollector = async () => {
    throw new Error('network unavailable');
  };
  badCollector.sourceId = 'bad-source';
  const capture = await collector.collectAll({ collectors: [badCollector, okCollector] });

  assert.equal(capture.sources.find((item) => item.id === 'bad-source').status, 'error');
  assert.equal(capture.items.length, 1);
  assert.equal(capture.failures[0].scope, 'source');
});

test('matching handles multi-track notices and sends unknown notices to review', () => {
  const matches = collector.matchTracks({
    title: 'Office高级应用赛和程序设计挑战赛模拟赛通知',
    bodyText: ''
  }, collector.DEFAULT_TRACK_TARGETS);
  assert.deepEqual(matches.map((item) => item.trackId).sort(), [
    'computer-challenge-office',
    'computer-challenge-programming'
  ]);

  const capture = collector.normalizeCapture([{
    sourceId: 'ncccu-2026',
    officialId: '999',
    canonicalUrl: 'https://www.ncccu.org.cn/index/Cms/content.html?id=999',
    title: '无法归类的官方公告',
    publishedAt: '2026-11-27',
    recordType: 'notice',
    bodyText: '暂未公开具体赛项',
    facts: {},
    attachments: [],
    relations: [],
    review: { required: false, reasons: [] }
  }], [], []);
  assert.equal(capture.items[0].review.reasons.includes('track-unmatched'), true);
});

test('capture fingerprints are deterministic and repeated collection stays idempotent', async () => {
  const first = await collector.collectAll({ fetch: fullFetch() });
  const second = await collector.collectAll({ fetch: fullFetch() });
  assert.equal(
    collector.captureFingerprint(first),
    collector.captureFingerprint(second)
  );

  const result = await sync.sync({
    fetch: fullFetch(),
    persist: false
  });
  assert.equal(result.changed, false);
  assert.equal(result.archiveResult.skipped, true);
});

test('persist adapter writes one Markdown notice per stable official id', async () => {
  const cache = createTestCache('notice-persist-');
  try {
    const capture = await collectDetailed();
    const first = persist.persistCapture(capture, {
      archive,
      root: cache,
      now: '2026-11-29T08:00:00.000Z',
      writeIndex: false
    });
    assert.equal(first.changed, true);
    assert.equal(first.changedNotices.length, 6);

    const directory = path.join(cache, 'assets', 'notices', 'archive');
    const files = fs.readdirSync(directory).sort();
    assert.equal(files.every((name) => name.endsWith('.md')), true);
    assert.equal(files.includes('ncccu-2026-434.md'), true);
    assert.equal(files.includes('ncccu-2026-official.md'), true);

    const second = persist.persistCapture(capture, {
      archive,
      root: cache,
      now: '2026-11-29T09:00:00.000Z',
      writeIndex: false
    });
    assert.equal(second.changed, false);
    assert.deepEqual(second.changedNotices, []);
    assert.equal(fs.readdirSync(directory).length, files.length);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('notices without official ids normalize tracking and fragment differences before hashing', () => {
  const first = persist.noticeIdFor(
    'custom-source',
    '',
    'https://EXAMPLE.com/notices/schedule/?contest=ncccu&season=2027&utm_source=newsletter#part',
    '2027'
  );
  const second = persist.noticeIdFor(
    'custom-source',
    '',
    'https://example.com/notices/schedule?season=2027&utm_campaign=repeat&contest=ncccu#ignored',
    '2027'
  );
  assert.equal(first, second);
  assert.equal(
    persist.normalizeSourceUrl(
      'https://EXAMPLE.com/notices/schedule/?contest=ncccu&season=2027&utm_source=newsletter#part'
    ),
    'https://example.com/notices/schedule?contest=ncccu&season=2027'
  );
  assert.notEqual(first, persist.noticeIdFor(
    'custom-source',
    '',
    'https://example.com/notices/schedule?contest=ncccu&season=2028',
    '2027'
  ));
  assert.notEqual(first, persist.noticeIdFor(
    'custom-source',
    '',
    'https://example.com/notices/schedule?contest=ncccu&season=2027',
    '2028'
  ));
});

test('sync delegates persistence to the adapter without archive.persistCapture', async () => {
  const cache = createTestCache('notice-sync-');
  try {
    assert.equal(Object.prototype.hasOwnProperty.call(archive, 'persistCapture'), false);
    const result = await sync.sync({
      fetch: fullFetch(),
      archive,
      root: cache,
      sourceConfig: detailedSourceConfig(),
      now: '2026-11-29T08:00:00.000Z'
    });
    assert.equal(result.changed, true);
    assert.equal(result.archiveResult.written, 6);
    assert.equal(fs.existsSync(path.join(
      cache,
      'assets',
      'notices',
      'archive',
      'lanqiao-individual-official.md'
    )), true);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('real capture persists a registration window into archive ranking and keeps the legacy stage id', async () => {
  const cache = createTestCache('notice-ranking-');
  try {
    fs.cpSync(
      path.join(root, 'assets', 'contests'),
      path.join(cache, 'assets', 'contests'),
      { recursive: true }
    );
    const capture = await collector.collectAll({ fetch: fullFetch() });
    const lanqiao = capture.items.find((item) => item.sourceId === 'lanqiao-individual');
    const noticeId = persist.noticeIdForItem(lanqiao);
    const legacy = persist.buildRecord(
      lanqiao,
      capture,
      null,
      new Map([[noticeId, null]]),
      new Map(),
      archive,
      '2026-11-29T08:00:00.000Z'
    );
    const legacyStageId = 'lanqiao-software--registration--legacy-window';
    const legacyPhase = legacy.revisions[0].phases.find((phase) =>
      phase.trackId === 'lanqiao-software' && phase.phase === 'registration');
    legacyPhase.id = legacyStageId;
    legacyPhase.start = '2026-10-08T10:00:00+08:00';
    delete legacyPhase.end;
    legacyPhase.at = '2026-12-18T14:00:00+08:00';
    legacyPhase.noticeHref = persist.detailHref(legacy.id, legacyPhase.id);
    legacy.revisions[0].contentHash = '0'.repeat(64);
    archive.writeNoticeArchive(cache, legacy);

    persist.persistCapture(capture, {
      archive,
      root: cache,
      now: '2026-11-29T09:00:00.000Z'
    });
    const updated = archive.loadNoticeRecords({ root: cache })
      .find((record) => record.id === legacy.id);
    const registration = updated.revisions[1].phases.find((phase) =>
      phase.trackId === 'lanqiao-software' && phase.phase === 'registration');
    assert.equal(registration.id, legacyStageId);
    assert.equal(registration.start, '2026-10-08T10:00:00+08:00');
    assert.equal(registration.end, '2026-12-18T14:00:00+08:00');
    assert.equal(registration.at, undefined);

    const index = archive.writeIndex({ root: cache });
    const findRegistration = (now) => scheduleApi.recentNoticeEntries(
      index.contests,
      now,
      100
    ).all.find((notice) =>
      notice.entry.trackId === 'lanqiao-software' && notice.phase === 'registration');

    const november = findRegistration(new Date('2026-11-30T10:00:00+08:00'));
    assert.ok(november);
    assert.equal(november.state.stageId, legacyStageId);
    const deadline = findRegistration(new Date('2026-12-18T13:59:59+08:00'));
    assert.ok(deadline);
    assert.equal(deadline.state.urgent, true);
    assert.equal(findRegistration(new Date('2026-12-18T14:00:00+08:00')), undefined);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('persist adapter applies structured dates and preserves them on generic reruns', async () => {
  const cache = createTestCache('notice-phases-');
  try {
    const firstCapture = await collector.collectAll({ fetch: fullFetch() });
    persist.persistCapture(firstCapture, {
      archive,
      root: cache,
      now: '2026-11-29T08:00:00.000Z',
      writeIndex: false
    });
    const before = archive.loadNoticeRecords({ root: cache })
      .find((record) => record.id === 'ncccu-2026-official');
    const beforeOffice = before.revisions[0].phases.find((phase) =>
      phase.trackId === 'computer-challenge-office' && phase.phase === 'competition');
    assert.equal(beforeOffice.date, '2026-11-28');
    assert.equal(beforeOffice.countdownEligible, true);

    const generic = JSON.parse(JSON.stringify(firstCapture));
    const homepage = generic.items.find((item) => item.officialId === 'official' && item.sourceId === 'ncccu-2026');
    homepage.bodyText = '官网赛程有新说明，具体日期以旧档案为准。';
    homepage.facts.tracks = homepage.facts.tracks.map((track) => ({
      trackId: track.trackId,
      schedule: {}
    }));
    homepage.contentHash = collector.contentHash(homepage);

    const changed = persist.persistCapture(generic, {
      archive,
      root: cache,
      now: '2026-11-29T10:00:00.000Z',
      writeIndex: false
    });
    assert.equal(changed.changed, true);
    const after = archive.loadNoticeRecords({ root: cache })
      .find((record) => record.id === 'ncccu-2026-official');
    assert.equal(after.currentRevision, 2);
    const afterOffice = after.revisions[1].phases.find((phase) =>
      phase.trackId === 'computer-challenge-office' && phase.phase === 'competition');
    assert.equal(afterOffice.date, '2026-11-28');
    assert.equal(afterOffice.countdownEligible, true);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('reused schedule URL keeps the migrated season id and creates a new next-season document', async () => {
  const cache = createTestCache('notice-season-');
  try {
    const current = await collector.collectAll({ fetch: fullFetch() });
    persist.persistCapture(current, {
      archive,
      root: cache,
      now: '2026-11-29T08:00:00.000Z'
    });
    const nextSeason = JSON.parse(JSON.stringify(current));
    const lanqiao = nextSeason.items.find((item) =>
      item.sourceId === 'lanqiao-individual' && item.officialId === 'official');
    lanqiao.facts.season = '2027–2028';
    lanqiao.bodyText += ' 下一届赛程。';
    lanqiao.contentHash = collector.contentHash(lanqiao);
    persist.persistCapture(nextSeason, {
      archive,
      root: cache,
      now: '2027-09-01T08:00:00.000Z'
    });

    const directory = path.join(cache, 'assets', 'notices', 'archive');
    const files = fs.readdirSync(directory).sort();
    assert.equal(files.includes('lanqiao-individual-official.md'), true);
    assert.equal(files.includes('lanqiao-individual-official-2027-2028.md'), true);
    const records = archive.loadNoticeRecords({ root: cache });
    const currentSeason = records.find((record) => record.id === 'lanqiao-individual-official');
    const next = records.find((record) => record.id === 'lanqiao-individual-official-2027-2028');
    assert.equal(currentSeason.id, 'lanqiao-individual-official');
    assert.equal(currentSeason.revisions[0].phases[0].noticeHref.startsWith(
      'assets/notices/detail.html?id=lanqiao-individual-official#'
    ), true);
    assert.equal(next.id, 'lanqiao-individual-official-2027-2028');
    assert.equal(next.revisions[0].phases[0].noticeHref.startsWith(
      'assets/notices/detail.html?id=lanqiao-individual-official-2027-2028#'
    ), true);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('persist adapter amends revisions by official id and resolves correction relations', async () => {
  const cache = createTestCache('notice-revision-');
  try {
    const capture = await collectDetailed();
    persist.persistCapture(capture, {
      archive,
      root: cache,
      now: '2026-11-29T08:00:00.000Z',
      writeIndex: false
    });
    const amended = JSON.parse(JSON.stringify(capture));
    const office = amended.items.find((item) => item.officialId === '434');
    office.bodyText += ' 补充说明';
    office.contentHash = collector.contentHash(office);
    persist.persistCapture(amended, {
      archive,
      root: cache,
      now: '2026-11-29T10:00:00.000Z',
      writeIndex: false
    });

    const records = archive.loadNoticeRecords({ root: cache });
    const officeRecord = records.find((record) => record.id === 'ncccu-2026-434');
    assert.equal(officeRecord.currentRevision, 2);
    assert.equal(records.filter((record) => record.id === 'ncccu-2026-434').length, 1);

    const correction = records.find((record) => record.id === 'ncccu-2026-500');
    const relation = correction.revisions[0].relations.find((item) =>
      item.noticeId === 'ncccu-2026-434');
    assert.equal(relation.type, 'amends');
    assert.equal(relation.status, 'resolved');
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('explicit relation ids resolve from full history while title-only hints stay pending', async () => {
  const cache = createTestCache('notice-relation-history-');
  try {
    const capture = await collectDetailed();
    const office = capture.items.filter((item) => item.officialId === '434');
    persist.persistCapture({
      schemaVersion: capture.schemaVersion,
      sources: capture.sources,
      failures: [],
      items: office
    }, {
      archive,
      root: cache,
      now: '2026-11-29T08:00:00.000Z'
    });

    const correction = JSON.parse(JSON.stringify(
      capture.items.find((item) => item.officialId === '500')
    ));
    persist.persistCapture({
      schemaVersion: capture.schemaVersion,
      sources: capture.sources,
      failures: [],
      items: [correction]
    }, {
      archive,
      root: cache,
      now: '2026-11-29T09:00:00.000Z'
    });
    let record = archive.loadNoticeRecords({ root: cache })
      .find((item) => item.id === 'ncccu-2026-500');
    const resolved = record.revisions[0].relations.find((item) =>
      item.noticeId === 'ncccu-2026-434');
    assert.equal(resolved.status, 'resolved');

    correction.relations = [{
      type: 'corrects',
      target: {
        sourceId: 'ncccu-2026',
        title: '【区域赛（省赛）通知】Office高级应用赛'
      },
      evidence: 'quoted-title'
    }];
    correction.contentHash = collector.contentHash(correction);
    persist.persistCapture({
      schemaVersion: capture.schemaVersion,
      sources: capture.sources,
      failures: [],
      items: [correction]
    }, {
      archive,
      root: cache,
      now: '2026-11-29T10:00:00.000Z'
    });
    record = archive.loadNoticeRecords({ root: cache })
      .find((item) => item.id === 'ncccu-2026-500');
    const relation = record.revisions[1].relations[0];
    assert.equal(relation.noticeId, 'ncccu-2026-434');
    assert.equal(relation.targetTitle, undefined);
    assert.equal(relation.status, 'resolved');
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('all-source failure on ordinary push skips sync and preserves existing archive', async () => {
  const cache = createTestCache('notice-push-fallback-');
  const previous = process.env.GITHUB_EVENT_NAME;
  try {
    const capture = await collector.collectAll({ fetch: fullFetch() });
    persist.persistCapture(capture, {
      archive,
      root: cache,
      now: '2026-11-29T08:00:00.000Z'
    });
    const file = path.join(
      cache,
      'assets',
      'notices',
      'archive',
      'lanqiao-individual-official.md'
    );
    const before = fs.readFileSync(file, 'utf8');
    process.env.GITHUB_EVENT_NAME = 'push';
    const result = await sync.sync({
      fetch: async () => {
        throw new Error('offline');
      },
      archive,
      root: cache
    });
    assert.equal(result.changed, false);
    assert.equal(result.skipped, true);
    assert.equal(result.archiveResult.reason, 'no-official-notice-collected');
    assert.equal(result.sources.every((source) => source.status === 'error'), true);
    assert.equal(fs.readFileSync(file, 'utf8'), before);
  } finally {
    if (previous === undefined) delete process.env.GITHUB_EVENT_NAME;
    else process.env.GITHUB_EVENT_NAME = previous;
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('scheduled all-source failure writes failure summary before throwing', async () => {
  const outputDir = createTestCache('notice-summary-');
  const summaryPath = path.join(outputDir, 'summary.md');
  const outputPath = path.join(outputDir, 'output.txt');
  const previousEvent = process.env.GITHUB_EVENT_NAME;
  const previousSummary = process.env.GITHUB_STEP_SUMMARY;
  const previousOutput = process.env.GITHUB_OUTPUT;
  try {
    process.env.GITHUB_EVENT_NAME = 'schedule';
    process.env.GITHUB_STEP_SUMMARY = summaryPath;
    process.env.GITHUB_OUTPUT = outputPath;
    await assert.rejects(sync.sync({
      fetch: async () => {
        throw new Error('scheduled source offline');
      },
      persist: false
    }), /scheduled sync has no fallback update/);
    const summary = fs.readFileSync(summaryPath, 'utf8');
    assert.match(summary, /## Notice source sync/);
    assert.match(summary, /### Failures/);
    assert.match(summary, /scheduled source offline/);
    assert.equal(fs.readFileSync(outputPath, 'utf8'), 'changed=false\n');
  } finally {
    if (previousEvent === undefined) delete process.env.GITHUB_EVENT_NAME;
    else process.env.GITHUB_EVENT_NAME = previousEvent;
    if (previousSummary === undefined) delete process.env.GITHUB_STEP_SUMMARY;
    else process.env.GITHUB_STEP_SUMMARY = previousSummary;
    if (previousOutput === undefined) delete process.env.GITHUB_OUTPUT;
    else process.env.GITHUB_OUTPUT = previousOutput;
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
});

test('GitHub output keeps the changed contract and deployment never collects or writes main', () => {
  const outputDir = createTestCache('notice-github-output-');
  const output = path.join(outputDir, 'output.txt');
  const previous = process.env.GITHUB_OUTPUT;
  try {
    process.env.GITHUB_OUTPUT = output;
    sync.writeGithubOutput(true);
    assert.equal(fs.readFileSync(output, 'utf8'), 'changed=true\n');
  } finally {
    if (previous === undefined) delete process.env.GITHUB_OUTPUT;
    else process.env.GITHUB_OUTPUT = previous;
    fs.rmSync(outputDir, { recursive: true, force: true });
  }

  const workflow = fs.readFileSync(
    path.join(root, '.github', 'workflows', 'site.yml'),
    'utf8'
  ).split('\n  collect:')[0];
  assert.doesNotMatch(workflow, /schedule:/);
  assert.doesNotMatch(workflow, /node assets\/notices\/_build\/sync\.cjs/);
  assert.doesNotMatch(workflow, /git push/);
  assert.match(workflow, /contents: read/);
  assert.doesNotMatch(workflow, /problems\/contest\/_build\/contest-sync/);
});

test('package helper resolution supports the coordinated .github/scripts path', () => {
  const preferred = path.join(root, '.github', 'scripts', 'package-site.cjs');
  assert.equal(fs.existsSync(preferred), true);
  const packageSite = require(preferred);
  const files = packageSite.selectSiteFiles([
    'index.html',
    'assets/notices/index.json',
    'tests/contest-sync.test.cjs'
  ], []);
  assert.deepEqual(files, ['assets/notices/index.json', 'index.html']);

  const workflow = fs.readFileSync(
    path.join(root, '.github', 'workflows', 'site.yml'),
    'utf8'
  ).split('\n  collect:')[0];
  assert.doesNotMatch(workflow, /node assets\/notices\/_build\/sync\.cjs/);
  assert.doesNotMatch(workflow, /git push/);
  assert.match(workflow, /node \.github\/scripts\/deploy-state\.cjs/);
  assert.match(workflow, /working-directory: web/);
  assert.match(workflow, /npm run build/);
  assert.match(workflow, /path: \.cache\/web-site/);
});
