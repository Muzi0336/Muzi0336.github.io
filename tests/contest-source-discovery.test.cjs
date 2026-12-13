'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const discovery = require('../assets/notices/_build/source-discovery.cjs');

const contest = {
  documentId: 'analysis-2023-main', no: 6, name: '全国大学生电子设计竞赛',
  contestId: '', domain: '全国赛事', category: 'national'
};

function searchPage(results) {
  return '<ol id="b_results">' + results.map((result, index) =>
    '<li class="b_algo"><h2><a href="' + result.url + '">' + result.title + '</a></h2>' +
    '<div class="b_caption"><p>' + (result.snippet || '') + '</p></div></li>').join('') + '</ol>';
}

test('exact-name discovery accepts an official page and generates a small contest config', async () => {
  const fetched = [];
  const fetchText = async (url) => {
    fetched.push(url);
    if (url.startsWith('https://www.bing.com/search')) return {
      url,
      text: searchPage([
        { url: 'https://baike.baidu.com/item/test', title: '全国大学生电子设计竞赛_百度百科', snippet: '百科' },
        { url: 'https://nuedc.example.edu.cn/', title: '全国大学生电子设计竞赛官方网站', snippet: '竞赛组委会通知公告' }
      ])
    };
    return { url, text: '<title>全国大学生电子设计竞赛官方网站</title><main>竞赛组委会 通知公告 报名 赛程</main>' };
  };
  const result = await discovery.discoverContestSource(contest, { fetchText, threshold: 60, searchEngine: 'bing' });
  assert.equal(result.status, 'candidate');
  assert.equal(result.config.source.href, 'https://nuedc.example.edu.cn/');
  assert.equal(result.config.automation.sources[0].parser, 'official-list');
  assert.equal(result.config.automation.sources[0].extract.metadataOnly, true);
  assert.deepEqual(result.config.automation.sources[0].extract.attachmentKinds, ['pdf', 'file']);
  assert.equal(result.config.automation.sources[0].tier, 'secondary');
  assert.deepEqual(result.config.automation.sources[0].hosts, ['nuedc.example.edu.cn']);
  assert.ok(fetched.length >= 2);
});

test('discovery rejects aggregators and mismatched page content', async () => {
  const fetchText = async (url) => {
    if (url.startsWith('https://www.bing.com/search')) return {
      url,
      text: searchPage([
        { url: 'https://baike.baidu.com/item/test', title: '全国大学生电子设计竞赛培训课程', snippet: '培训班 推荐' },
        { url: 'https://contest.example.test/', title: '欢迎访问', snippet: '另一项活动' }
      ])
    };
    return { url, text: '<title>欢迎访问</title><main>另一项活动</main>' };
  };
  const result = await discovery.discoverContestSource(contest, { fetchText, threshold: 30, searchEngine: 'bing' });
  assert.equal(result.status, 'unresolved');
  assert.equal(result.candidates.find((item) => item.url.includes('baike')).rejected,
    'non-official-host');
});

test('official domains still require a verified page and reject award-news titles', async () => {
  const fetchText = async (url) => {
    if (url.startsWith('https://www.bing.com/search')) return {
      url,
      text: searchPage([
        { url: 'https://school.example.edu.cn/award', title: '我校荣获全国大学生电子设计竞赛佳绩', snippet: '获奖新闻' },
        { url: 'https://offline.example.edu.cn/', title: '全国大学生电子设计竞赛', snippet: '竞赛官网' }
      ])
    };
    if (url.includes('offline.example.edu.cn')) throw new Error('offline');
    return { url, text: '<title>我校荣获竞赛佳绩</title><main>获奖新闻</main>' };
  };
  const result = await discovery.discoverContestSource(contest, {
    fetchText, threshold: 30, searchEngine: 'bing'
  });
  assert.equal(result.status, 'unresolved');
  assert.ok(result.candidates.every((item) => !item.url || item.rejected));
});

test('search result parsing decodes direct links and markup safely', () => {
  const results = discovery.parseSearchResults(searchPage([
    { url: 'https://example.edu.cn/a?x=1&amp;y=2', title: '<strong>赛事</strong>官网', snippet: '通知公告' }
  ]));
  assert.equal(results.length, 1);
  assert.equal(results[0].url, 'https://example.edu.cn/a?x=1&y=2');
  assert.equal(results[0].title, '赛事官网');
});

test('360 result parsing uses the direct published URL and rejects school-level pages', async () => {
  const fetchText = async (url) => {
    if (url.startsWith('https://m.so.com/s')) return {
      url,
      text: '<li class="res-list"><h3><a data-mdurl="https://structure.example.edu.cn/" href="/link">全国大学生结构设计竞赛</a></h3><p class="res-desc">竞赛通知与赛题</p></li>'
    };
    return { url, text: '<title>全国大学生结构设计竞赛</title><main>竞赛通知 赛题</main>' };
  };
  const result = await discovery.discoverContestSource({ ...contest, name: '全国大学生结构设计竞赛' },
    { fetchText, threshold: 60, searchEngine: '360' });
  assert.equal(result.status, 'candidate');
  assert.equal(result.config.source.href, 'https://structure.example.edu.cn/');
  const school = await discovery.discoverContestSource(contest, {
    searchEngine: 'bing', threshold: 30,
    fetchText: async (url) => url.includes('bing.com/search') ? { url, text: searchPage([
      { url: 'https://school.example.edu.cn/notice', title: '全国大学生电子设计竞赛校赛通知', snippet: '校内选拔' }
    ]) } : { url, text: '<title>全国大学生电子设计竞赛校赛通知</title><main>校内选拔</main>' }
  });
  assert.equal(school.status, 'unresolved');
});

test('mobile 360 parsing uses data-pcurl instead of redirect links', () => {
  const results = discovery.parseSearchResults360(
    '<div class="g-card res-list og" data-pcurl="https://structure.example.edu.cn/">' +
    '<a><h3 class="res-title">全国大学生结构设计竞赛</h3></a>' +
    '<p class="g-main summary">赛事通知与赛题</p><div class="res-supplement"></div></div>'
  );
  assert.deepEqual(results, [{
    url: 'https://structure.example.edu.cn/', title: '全国大学生结构设计竞赛', snippet: '赛事通知与赛题'
  }]);
});

test('sogou parsing uses the direct linkurl published by the result page', () => {
  const results = discovery.parseSearchResultsSogou(
    '<h3 class="vr-title"><a linkurl="https://structure.example.edu.cn/" href="/link">' +
    '<em>全国大学生结构设计竞赛</em></a></h3><div class="str_info">竞赛通知与赛题</div>'
  );
  assert.deepEqual(results, [{
    url: 'https://structure.example.edu.cn/', title: '全国大学生结构设计竞赛', snippet: '竞赛通知与赛题'
  }]);
});

test('lead list parsing preserves article titles, summaries and absolute links', () => {
  const articles = discovery.parseLeadList(
    '<dl class="bbda list_bbda cl"><dt class="xs2_tit">' +
    '<a href="article-100-1.html">2026全国大学生示例竞赛报名通知</a></dt>' +
    '<dd class="xs2 cl">主办单位：示例协会 || 报名截止：2026年12月31日' +
    '<div class="list_info">分类</div></dd></dl>'
  );
  assert.deepEqual(articles, [{
    url: 'https://www.52jingsai.com/article-100-1.html',
    title: '2026全国大学生示例竞赛报名通知',
    snippet: '主办单位：示例协会 || 报名截止：2026年12月31日'
  }]);
});

test('lead article parsing selects an official site instead of social or attachment links', () => {
  const official = discovery.parseLeadOfficialUrl(
    '<p>大赛官网：<a href="https://official.example.edu.cn/notice">https://official.example.edu.cn</a></p>' +
    '<p>咨询 QQ：<a href="https://wpa.qq.com/msgrd?v=3">联系我们</a></p>' +
    '<p>资料：<a href="https://cdn1.52jingsai.com/file.pdf">下载附件</a></p>',
    'https://www.52jingsai.com/bisai/article-100-1.html'
  );
  assert.equal(official.url, 'https://official.example.edu.cn/notice');
  const rejected = discovery.parseLeadOfficialUrl(
    '<p>官网：<a href="https://beian.miit.gov.cn/">备案信息</a></p>',
    'https://www.52jingsai.com/article-100-1.html'
  );
  assert.equal(rejected, null);
});

test('stale-year detection rejects historical source candidates', () => {
  assert.equal(discovery.staleYearText('2022年全国大学生竞赛获奖新闻'), true);
  assert.equal(discovery.staleYearText('2026年全国大学生竞赛官网'), false);
  assert.equal(discovery.staleYearText('全国大学生竞赛官网'), false);
});
