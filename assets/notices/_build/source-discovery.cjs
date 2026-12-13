'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const catalogApi = require('./catalog.cjs');

const SEARCH_URL = 'https://www.bing.com/search';
const SEARCH_URL_360 = 'https://m.so.com/s';
const SEARCH_URL_SOGOU = 'https://www.sogou.com/web';
const SEARCH_HOST = 'www.bing.com';
const LEAD_LIST_URL = 'https://www.52jingsai.com/bisai/';
const REJECT_HOSTS = new Set([
  'baidu.com', 'www.baidu.com', 'baike.baidu.com', 'zhihu.com', 'www.zhihu.com',
  'weibo.com', 'www.weibo.com', 'douyin.com', 'www.douyin.com', 'bilibili.com',
  'www.bilibili.com', 'sohu.com', 'www.sohu.com', 'sina.com.cn', 'www.sina.com.cn',
  '163.com', 'www.163.com', 'qq.com', 'www.qq.com', 'jingsaitongzhi.com',
  'www.jingsaitongzhi.com', 'dxsbb.com', 'www.dxsbb.com', 'gaokao.com',
  'www.gaokao.com', 'zhihuishu.com', 'www.zhihuishu.com',
  'saikr.com', 'www.saikr.com', 'm.saikr.com', 'shejijingsai.com',
  'www.shejijingsai.com', 'newunivs.com', 'www.newunivs.com', 'zcool.com.cn',
  'www.zcool.com.cn', '51test.net', 'www.51test.net', 'chinacampaign.com'
  , 'competition.design', 'www.competition.design', 'artisticcontests.com',
  'www.artisticcontests.com', 'xiaoeknow.com', 'appg4lnp3lm3301.h5.xiaoeknow.com'
  , 'eol.cn', 'news.eol.cn', '52jingsai.com', 'www.52jingsai.com',
  'doc88.com', 'www.doc88.com', 'zizzs.com', 'www.zizzs.com'
  , 'applysquare.com', 'www.applysquare.com', 'rabbitpre.com',
  'a1.rabbitpre.com', 'kunming.cn', 'www.kunming.cn', 'huanqiu.com',
  'lx.huanqiu.com', 'ynet.com', 'www.ynet.com', 'life.ynet.com',
  'hebtv.com', 'www.hebtv.com', 'centv.cn', 'www.centv.cn',
  'jobxzc.com', 'www.jobxzc.com', 'maomu.com', 'www.maomu.com',
  'chinanews.com.cn', 'www.chinanews.com.cn', 'douban.com', 'www.douban.com',
  'wjx.cn', 'www.wjx.cn', 'cctv.com', 'tv.cctv.com', 'csdn.net',
  'blog.csdn.net', 'stdaily.com', 'www.stdaily.com', 'xinhuanet.com',
  'www.xinhuanet.com', 'he.xinhuanet.com', 'meipian.cn', 'www.meipian.cn',
  'iqiyi.com', 'www.iqiyi.com', 'beian.miit.gov.cn', '720yun.com', 'www.720yun.com'
]);
const REJECT_TITLE_RE = /百度百科|百科|知乎|贴吧|微博|新闻|搜狐|新浪|网易|报名时间.*条件|汇总|排名|攻略|文库|文档下载|赛氪|我爱竞赛网|设计竞赛网|申办|承办|成功举办|圆满|开赛|启动|举行|收官|荣获|喜报|佳绩|我校|我院|获奖|一等奖|二等奖|三等奖|参赛情况|评审结果|结果公示|教务处/;
const SCHOOL_LEVEL_RE = /校赛|校内|院级|校级|院赛|学院赛|校园赛|大学选拔赛|暨.{0,20}大学.{0,10}第/;
const OFFICIAL_CUE_RE = /官方网站|官网|主办|承办|竞赛|大赛|通知公告|赛事通知|组委会|竞赛委员会|竞赛官网/;
const GENERIC_NAME_RE = /全国|中国|大学生|高校|竞赛|大赛|比赛|创新|创业|设计|技术|技能|国际|省级|河北|赛区|挑战杯|活动/g;

function decodeEntities(value) {
  return String(value || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ');
}

function stripMarkup(value) {
  return decodeEntities(String(value || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1')
    .trim();
}

function normalize(value) {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[\s"'“”‘’·•—–\-—_（）()【】[\]：:，,。.、/\\+&]/g, '')
    .toLowerCase();
}

function hostOf(value) {
  try { return new URL(value).hostname.toLowerCase(); } catch { return ''; }
}

function rootDomain(host) {
  const parts = String(host || '').toLowerCase().split('.');
  if (parts.length <= 2) return parts.join('.');
  const suffix = parts.slice(-2).join('.');
  if (/^(?:com|net|org|gov|edu)\.cn$/.test(suffix) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return suffix;
}

function rejectedHost(host) {
  const domain = rootDomain(host);
  return [...REJECT_HOSTS].some((entry) => domain === rootDomain(entry) ||
    host === entry || host.endsWith('.' + entry));
}

function nameAliases(name) {
  const raw = String(name || '');
  const aliases = [raw];
  for (const match of raw.matchAll(/[“"]([^”"]{2,30})[”"]/g)) aliases.push(match[1]);
  for (const part of raw.split(/[、,，;；:：()（）]/)) {
    const value = part.trim();
    if (value.length >= 4) aliases.push(value);
  }
  return [...new Set(aliases.map(normalize).filter(Boolean))];
}

function nameScore(name, text) {
  const haystack = normalize(text);
  const aliases = nameAliases(name);
  let best = 0;
  for (const alias of aliases) {
    if (haystack.includes(alias)) best = Math.max(best, 1);
    const source = alias.replace(GENERIC_NAME_RE, '');
    if (source.length < 2) continue;
    let hits = 0;
    let total = 0;
    for (let index = 0; index < source.length - 1; index += 1) {
      total += 1;
      if (haystack.includes(source.slice(index, index + 2))) hits += 1;
    }
    if (total) best = Math.max(best, hits / total);
  }
  return best;
}

function parseSearchResults(html) {
  const results = [];
  for (const block of String(html || '').matchAll(/<li class="b_algo"[^>]*>([\s\S]*?)<\/li>/gi)) {
    const anchor = block[1].match(/<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    let href = decodeEntities(anchor[1]).replace(/(?:["']|%27)+$/gi, '');
    try { href = new URL(href).href; } catch { continue; }
    const caption = block[1].match(/<div class="b_caption"[^>]*>([\s\S]*?)<\/div>/i);
    results.push({
      url: href,
      title: stripMarkup(anchor[2]),
      snippet: stripMarkup(caption ? caption[1] : '')
    });
  }
  return results;
}

function parseSearchResults360(html) {
  const results = [];
  for (const block of String(html || '').matchAll(/<div[^>]*class="[^"]*\bres-list\b[^"]*"[^>]*data-pcurl="([^"]+)"[^>]*>([\s\S]*?)<div class="res-supplement">/gi)) {
    let href = decodeEntities(block[1]);
    try { href = new URL(href).href; } catch { continue; }
    const title = block[2].match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
    const description = block[2].match(/<p class="g-main summary"[^>]*>([\s\S]*?)<\/p>/i);
    if (title) results.push({ url: href, title: stripMarkup(title[1]),
      snippet: stripMarkup(description ? description[1] : '') });
  }
  if (results.length) return results;
  for (const block of String(html || '').matchAll(/<li class="res-list"[^>]*>([\s\S]*?)<\/li>/gi)) {
    const anchor = block[1].match(/<h3[^>]*>[\s\S]*?<a[^>]*data-mdurl="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    let href = decodeEntities(anchor[1]).replace(/(?:["']|%27)+$/gi, '');
    try { href = new URL(href).href; } catch { continue; }
    const description = block[1].match(/<p class="res-desc"[^>]*>([\s\S]*?)<\/p>/i);
    results.push({ url: href, title: stripMarkup(anchor[2]),
      snippet: stripMarkup(description ? description[1] : '') });
  }
  return results;
}

function parseSearchResultsSogou(html) {
  const results = [];
  const source = String(html || '');
  for (const block of source.matchAll(/<h3[^>]*class="[^"]*vr-title[^"]*"[^>]*>([\s\S]*?)<\/h3>/gi)) {
    const anchor = block[1].match(/<a[^>]*linkurl=(?:"([^"]+)"|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    let href = decodeEntities(anchor[1] || anchor[2]);
    try { href = new URL(href).href; } catch { continue; }
    const after = source.slice(block.index + block[0].length, block.index + block[0].length + 5000);
    const description = after.match(/(?:<div class="str_info[^>]*>|<p class="str_info[^>]*>)([\s\S]*?)<\/(?:div|p)>/i);
    results.push({ url: href, title: stripMarkup(anchor[3]),
      snippet: stripMarkup(description ? description[1] : '') });
  }
  return results;
}

function scoreResult(contest, result, page) {
  const url = new URL(result.url);
  const title = page && page.title || result.title;
  const text = [result.title, result.snippet, title, page && page.text].filter(Boolean).join(' ');
  const resultMatch = Math.max(nameScore(contest.name, result.title),
    nameScore(contest.name, result.snippet));
  const nameMatch = nameScore(contest.name, text);
  let score = Math.round(nameMatch * 60);
  if (url.protocol !== 'https:') score -= 10;
  if (url.protocol === 'https:') score += 5;
  if (/\.edu\.cn$/i.test(url.hostname)) score += 18;
  if (/\.gov\.cn$/i.test(url.hostname)) score += 15;
  if (/\.org\.cn$/i.test(url.hostname)) score += 8;
  if (OFFICIAL_CUE_RE.test(text)) score += 10;
  if (REJECT_TITLE_RE.test(result.title + ' ' + result.snippet)) score -= 35;
  if (rejectedHost(url.hostname)) score -= 80;
  if (/(?:^|\.)bing\.com$/i.test(url.hostname)) score -= 100;
  if (/\.so\.com$/i.test(url.hostname)) score -= 100;
  if (SCHOOL_LEVEL_RE.test(result.title + ' ' + result.snippet + ' ' + text)) score -= 80;
  if (REJECT_TITLE_RE.test(result.title + ' ' + result.snippet + ' ' + title)) score -= 80;
  if (resultMatch < 0.65) score = Math.min(score, 35);
  return score;
}

function staleYearText(value) {
  const currentYear = Number(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric'
  }).format(new Date()));
  const years = String(value || '').match(/(?:19|20)\d{2}/g)?.map(Number) || [];
  return years.length > 0 && Math.max(...years) < currentYear;
}

async function defaultFetchText(url, options) {
  const opts = options || {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 15000);
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': hostOf(url) === 'm.so.com'
        ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
        : 'Mozilla/5.0 (compatible; zyyc-source-discovery/1.0)' },
      signal: controller.signal
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const contentType = String(response.headers.get('content-type') || '');
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      throw new Error('unsupported-content-type:' + contentType.split(';')[0]);
    }
    if (Number(response.headers.get('content-length') || 0) > 2 * 1024 * 1024) {
      throw new Error('response-too-large');
    }
    const text = (await response.text()).slice(0, 2 * 1024 * 1024);
    return { text, url: response.url || url };
  } finally { clearTimeout(timer); }
}

async function defaultFetchBuffer(url, options) {
  const opts = options || {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 15000);
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; zyyc-source-discovery/1.0)' },
      signal: controller.signal
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    if (Number(response.headers.get('content-length') || 0) > 2 * 1024 * 1024) {
      throw new Error('response-too-large');
    }
    return { buffer: Buffer.from(await response.arrayBuffer()), url: response.url || url };
  } finally { clearTimeout(timer); }
}

async function inspectPage(url, fetchText) {
  try {
    const page = await fetchText(url, { timeoutMs: 15000 });
    const title = stripMarkup((page.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const text = stripMarkup(page.text).slice(0, 120000);
    return { title, text, url: page.url || url };
  } catch (error) {
    return { title: '', text: '', url, error: error.message };
  }
}

function sourceConfigFor(contest, candidate) {
  const contestId = contest.contestId || 'catalog-' + contest.documentId + '-' +
    String(contest.no).padStart(3, '0');
  const trackId = contestId + '-status';
  const sourceId = contestId + '-official';
  const host = hostOf(candidate.url);
  const domain = candidate.host;
  const label = candidate.title || contest.name + '官网';
  const parsed = new URL(candidate.url);
  const includeSourceUrl = parsed.pathname !== '/' || parsed.search || parsed.hash;
  const listing = includeSourceUrl ? { includeSourceUrl: true, sourceTitle: label } : {};
  const tier = /\.edu\.cn$/i.test(host) ? 'secondary' : 'primary';
  const allowInsecureHttp = parsed.protocol === 'http:';
  return {
    id: contestId,
    catalogRef: { documentId: contest.documentId, no: contest.no },
    status: '官网公告已配置，赛道与赛程待审核',
    summary: '由 GitHub 工作流按赛事全名发现候选官网，并验证页面包含赛事名称。采集网页公告及附件后仍需人工审核赛道、年度和阶段日期。',
    entry: { href: candidate.url, label: '官方公告' },
    source: { label, href: candidate.url },
    automation: {
      sources: [{
        id: sourceId,
        parser: 'official-list',
        title: contest.name + '官方公告',
        url: candidate.url,
        hosts: [host],
        attachmentHosts: [host],
        family: sourceId,
        tier,
        allowInsecureHttp,
        enabled: true,
        listing,
        extract: {
          documentOnly: true,
          metadataOnly: true,
          contestId,
          attachmentKinds: ['pdf', 'file']
        },
        limits: {
          maxPages: 2,
          maxDetails: 8,
          timeoutMs: 20000,
          sourceTimeoutMs: 90000,
          maxAttachmentsPerNotice: 3,
          maxPdfPages: 20,
          maxOcrPages: 6
        }
      }],
      trackTargets: [],
      coverage: [{
        contestId,
        trackId,
        status: 'enabled',
        sourceIds: [sourceId],
        urls: [candidate.url],
        reason: (tier === 'secondary'
          ? 'Official institutional notice used as a backup source while an organizer primary source is pending; '
          : 'Official organizer source discovered from an exact-name search and verified by page title/content; ') +
          'dates and tracks remain under review.'
      }]
    },
    domain
  };
}

function parseLeadList(html) {
  const articles = [];
  for (const block of String(html || '').matchAll(
    /<dl[^>]*class="[^"]*\blist_bbda\b[^"]*"[^>]*>([\s\S]*?)<\/dl>/gi
  )) {
    const title = block[1].match(
      /<dt[^>]*class="[^"]*\bxs2_tit\b[^"]*"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i
    );
    if (!title) continue;
    const description = block[1].match(/<dd[^>]*class="[^"]*\bxs2\b[^"]*"[^>]*>([\s\S]*?)<div class="list_info"/i);
    articles.push({
      url: new URL(decodeEntities(title[1]), 'https://www.52jingsai.com/').href,
      title: stripMarkup(title[2]),
      snippet: stripMarkup(description ? description[1] : '')
    });
  }
  return articles;
}

function parseLeadOfficialUrl(html, articleUrl) {
  const source = String(html || '');
  const candidates = [];
  for (const anchor of source.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const attributes = anchor[1].match(/\bhref\s*=\s*(["'])([\s\S]*?)\1/i);
    if (!attributes) continue;
    let url;
    try { url = new URL(decodeEntities(attributes[2]), articleUrl); } catch { continue; }
    if (!/^https?:$/.test(url.protocol) || rejectedHost(url.hostname)) continue;
    if (/(?:^|\.)52jingsai\.com$/i.test(url.hostname)) continue;
    const context = stripMarkup(source.slice(Math.max(0, anchor.index - 240),
      anchor.index + anchor[0].length + 240));
    const text = stripMarkup(anchor[2]);
    let score = 0;
    if (/大赛官网|官方网站|赛事官网|报名入口/.test(context)) score += 8;
    if (/官网|报名系统/.test(context)) score += 4;
    if (/官网|报名/.test(text)) score += 3;
    if (url.protocol === 'https:') score += 1;
    if (score) candidates.push({ url: url.href, text, score });
  }
  return candidates.sort((left, right) => right.score - left.score)[0] || null;
}

async function verifyOfficialCandidate(contest, candidate, options) {
  const opts = options || {};
  const fetchText = opts.fetchText || defaultFetchText;
  const page = await inspectPage(candidate.url, fetchText);
  const score = scoreResult(contest, candidate, page);
  const pageTitleMatch = Math.max(nameScore(contest.name, candidate.title),
    nameScore(contest.name, page.title));
  const pageVerified = !page.error && nameScore(contest.name,
    [page.title, page.text].join(' ')) >= 0.5;
  const accepted = score >= Number(opts.threshold || 64) &&
    pageTitleMatch >= 0.72 &&
    pageVerified &&
    !SCHOOL_LEVEL_RE.test(candidate.title + ' ' + candidate.snippet + ' ' + page.title) &&
    !REJECT_TITLE_RE.test(candidate.title + ' ' + candidate.snippet + ' ' + page.title) &&
    !staleYearText(candidate.title + ' ' + candidate.snippet + ' ' + page.title + ' ' + candidate.url);
  return {
    ...candidate,
    pageTitle: page.title,
    pageUrl: page.url,
    score,
    error: page.error || '',
    rejected: accepted ? '' : 'low-confidence-or-name-mismatch',
    config: accepted ? sourceConfigFor(contest, {
      url: page.url || candidate.url,
      title: page.title || candidate.title,
      host: hostOf(page.url || candidate.url),
      score
    }) : undefined
  };
}

async function discoverContestLeads(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || path.resolve(__dirname, '..', '..', '..'));
  const report = catalogApi.auditCatalog({ root });
  const contestDirectory = path.join(root, 'assets', 'contests');
  const configured = fs.readdirSync(contestDirectory).filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(fs.readFileSync(path.join(contestDirectory, name), 'utf8')));
  const usedUrls = new Set(configured.flatMap((contest) => contest.automation?.sources || [])
    .map((source) => { try { return new URL(source.url).href.replace(/\/$/, ''); } catch { return ''; } })
    .filter(Boolean));
  const missing = report.gaps.filter((gap) => gap.gap === 'official-source-not-configured');
  const fetchBuffer = opts.fetchBuffer || defaultFetchBuffer;
  const fetchText = opts.fetchText || defaultFetchText;
  const maxPages = Math.max(1, Math.min(30, Number(opts.maxPages || 12)));
  const articles = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const url = page === 1 ? LEAD_LIST_URL : LEAD_LIST_URL + 'index.php?page=' + page;
    try {
      const fetched = await fetchBuffer(url, { timeoutMs: opts.timeoutMs || 15000 });
      articles.push(...parseLeadList(new TextDecoder('gbk').decode(fetched.buffer)));
    } catch (error) {
      if (!articles.length && page === 1) throw error;
      break;
    }
  }
  const results = [];
  for (const contest of missing) {
    const matches = articles.map((article) => ({
      article,
      score: Math.max(nameScore(contest.name, article.title),
        nameScore(contest.name, article.snippet))
    })).filter((entry) => entry.score >= Number(opts.leadThreshold || 0.62))
      .sort((left, right) => right.score - left.score);
    const lead = matches[0];
    if (!lead) {
      results.push({ contest, status: 'unresolved', error: 'lead-article-not-found', candidates: [] });
      continue;
    }
    try {
      const fetched = await fetchBuffer(lead.article.url, { timeoutMs: opts.timeoutMs || 15000 });
      const articleHtml = new TextDecoder('gbk').decode(fetched.buffer);
      const official = parseLeadOfficialUrl(articleHtml, fetched.url || lead.article.url);
      if (!official) {
        results.push({ contest, status: 'unresolved', error: 'lead-official-link-not-found',
          lead: lead.article, candidates: [] });
        continue;
      }
      const verified = await verifyOfficialCandidate(contest, {
        url: official.url,
        title: lead.article.title,
        snippet: lead.article.snippet
      }, { fetchText, threshold: opts.threshold });
      if (verified.config) {
        const key = new URL(verified.config.source.href).href.replace(/\/$/, '');
        if (usedUrls.has(key)) {
          results.push({ contest, status: 'duplicate-source', duplicateOf: key,
            lead: lead.article, selected: verified, candidates: [verified] });
          continue;
        }
        usedUrls.add(key);
      }
      results.push({ contest, status: verified.config ? 'candidate' : 'unresolved',
        lead: lead.article, selected: verified, config: verified.config, candidates: [verified] });
    } catch (error) {
      results.push({ contest, status: 'error', error: error.message,
        lead: lead.article, candidates: [] });
    }
    if (opts.delayMs) await new Promise((resolve) => setTimeout(resolve, opts.delayMs));
  }
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: '52jingsai-leads',
    totalMissing: missing.length,
    attempted: results.length,
    discovered: results.filter((item) => item.config).length,
    unresolved: results.filter((item) => !item.config).length,
    results
  };
}

function validateGeneratedConfig(config) {
  const sourceConfig = require('./source-config.cjs');
  sourceConfig.validateContestAutomation(config, config.id + '.json');
  const source = config.automation.sources[0];
  new URL(source.url);
  if (!source.hosts.includes(hostOf(source.url))) throw new Error('source-host-mismatch');
  if (!source.extract.metadataOnly || !source.extract.contestId) throw new Error('metadata-only-required');
  return config;
}

async function discoverContestSource(contest, options) {
  const opts = options || {};
  const fetchText = opts.fetchText || defaultFetchText;
  const query = contest.name + ' 官网';
  const engine = opts.searchEngine || '360';
  const url = new URL(engine === 'bing' ? SEARCH_URL : engine === 'sogou' ? SEARCH_URL_SOGOU : SEARCH_URL_360);
  url.searchParams.set('q', query);
  if (engine === 'sogou') url.searchParams.set('query', query);
  if (engine === 'bing') url.searchParams.set('setlang', 'zh-hans');
  let results;
  let searchError = '';
  const cacheDir = opts.cacheDir || '';
  const cacheFile = cacheDir ? path.join(cacheDir,
    crypto.createHash('sha256').update(engine + '\n' + query).digest('hex') + '.html') : '';
  if (cacheFile && fs.existsSync(cacheFile) &&
      Date.now() - fs.statSync(cacheFile).mtimeMs <= 6 * 60 * 60 * 1000) {
    const cached = fs.readFileSync(cacheFile, 'utf8');
    results = engine === 'bing' ? parseSearchResults(cached) : parseSearchResults360(cached);
  }
  for (let attempt = 0; !results && attempt < (opts.searchAttempts || 2); attempt += 1) {
    try {
      const searched = await fetchText(url.href, { timeoutMs: opts.timeoutMs || 20000 });
      const searchHost = hostOf(searched.url);
      if (engine === 'bing' && searchHost !== SEARCH_HOST && !/\.bing\.com$/i.test(searchHost)) {
        throw new Error('search-host-mismatch');
      }
      if (engine === '360' && !/^(?:www|m)\.so\.com$/i.test(searchHost)) {
        throw new Error('search-host-mismatch');
      }
      if (engine === 'sogou' && !/(?:^|\.)sogou\.com$/i.test(searchHost)) {
        throw new Error('search-host-mismatch');
      }
      results = engine === 'bing' ? parseSearchResults(searched.text) :
        engine === 'sogou' ? parseSearchResultsSogou(searched.text) : parseSearchResults360(searched.text);
      if (!results.length) throw new Error('search-no-results-or-rate-limited');
      if (cacheFile) {
        fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
        fs.writeFileSync(cacheFile, searched.text);
      }
    } catch (error) {
      searchError = error.message;
      results = null;
      if (attempt + 1 < (opts.searchAttempts || 2)) {
        await new Promise((resolve) => setTimeout(resolve, opts.searchRetryMs || 3000));
      }
    }
  }
  if (!results) return { contest, status: 'error', error: searchError, candidates: [] };
  const candidates = [];
  for (const result of results.slice(0, 8)) {
    const host = hostOf(result.url);
    const protocol = new URL(result.url).protocol;
    const resultTitleMatch = Math.max(nameScore(contest.name, result.title),
      nameScore(contest.name, result.snippet));
    if (!host || rejectedHost(host) || (protocol !== 'https:' && resultTitleMatch < 0.65)) {
      candidates.push({ ...result, score: 0, rejected: rejectedHost(host) ? 'non-official-host' : 'non-https-host' });
      continue;
    }
    let page = await inspectPage(result.url, fetchText);
    if (page.error && protocol === 'https:') {
      const alternate = new URL(result.url);
      alternate.protocol = 'http:';
      const insecurePage = await inspectPage(alternate.href, fetchText);
      if (!insecurePage.error) page = insecurePage;
    }
    const score = scoreResult(contest, result, page);
    const threshold = Number(opts.threshold || 64);
    const pageTitleMatch = Math.max(nameScore(contest.name, result.title), nameScore(contest.name, page.title));
    const pageVerified = !page.error && nameScore(contest.name, [page.title, page.text].join(' ')) >= 0.5;
    const accepted = score >= threshold &&
      pageTitleMatch >= 0.72 &&
      pageVerified &&
      !SCHOOL_LEVEL_RE.test(result.title + ' ' + result.snippet + ' ' + page.title) &&
      !REJECT_TITLE_RE.test(result.title + ' ' + result.snippet + ' ' + page.title) &&
      !staleYearText(result.title + ' ' + result.snippet + ' ' + page.title + ' ' + result.url);
    candidates.push({ ...result, pageTitle: page.title, pageUrl: page.url, score,
      error: page.error || '', rejected: accepted ? '' : 'low-confidence-or-name-mismatch' });
    if (accepted) {
      const config = sourceConfigFor(contest, {
        url: page.url || result.url,
        title: page.title || result.title,
        host,
        score
      });
      return { contest, status: 'candidate', selected: candidates[candidates.length - 1], config: validateGeneratedConfig(config), candidates };
    }
  }
  return { contest, status: 'unresolved', candidates: candidates.sort((left, right) => right.score - left.score) };
}

async function discoverMissingSources(options) {
  const opts = options || {};
  const root = path.resolve(opts.root || path.resolve(__dirname, '..', '..', '..'));
  const report = catalogApi.auditCatalog({ root });
  const contestDirectory = path.join(root, 'assets', 'contests');
  const configured = fs.readdirSync(contestDirectory).filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(fs.readFileSync(path.join(contestDirectory, name), 'utf8')));
  const usedUrls = new Set(configured.flatMap((contest) => contest.automation?.sources || [])
    .map((source) => { try { return new URL(source.url).href.replace(/\/$/, ''); } catch { return ''; } })
    .filter(Boolean));
  const missing = report.gaps.filter((gap) => gap.gap === 'official-source-not-configured');
  const offset = opts.offset ? Math.max(0, Number(opts.offset)) : 0;
  const limit = opts.limit ? Math.max(1, Number(opts.limit)) : missing.length;
  const cacheDir = path.join(root, '.cache', 'notices', 'discovery', 'search');
  const results = [];
  for (const contest of missing.slice(offset, offset + limit)) {
    if (opts.signal && opts.signal.aborted) break;
    const result = await discoverContestSource(contest, Object.assign({ cacheDir }, opts));
    if (result.config) {
      const key = new URL(result.config.source.href).href.replace(/\/$/, '');
      if (usedUrls.has(key)) {
        result.status = 'duplicate-source';
        result.duplicateOf = key;
        delete result.config;
      } else {
        usedUrls.add(key);
      }
    }
    results.push(result);
    if (opts.delayMs && results.length < limit) {
      await new Promise((resolve) => setTimeout(resolve, opts.delayMs));
    }
  }
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    totalMissing: missing.length,
    attempted: results.length,
    discovered: results.filter((item) => item.config).length,
    unresolved: results.filter((item) => !item.config).length,
    results
  };
}

function writeDiscoveredConfigs(report, root) {
  const directory = path.join(root, 'assets', 'contests');
  const written = [];
  for (const result of report.results) {
    if (!result.config) continue;
    const file = path.join(directory, result.config.id + '.json');
    if (fs.existsSync(file)) continue;
    fs.writeFileSync(file, JSON.stringify(result.config, null, 2) + '\n');
    written.push(file);
  }
  return written;
}

module.exports = {
  SEARCH_URL,
  decodeEntities,
  parseSearchResults,
  parseSearchResults360,
  parseSearchResultsSogou,
  parseLeadList,
  parseLeadOfficialUrl,
  nameScore,
  scoreResult,
  staleYearText,
  rejectedHost,
  discoverContestSource,
  discoverMissingSources,
  verifyOfficialCandidate,
  discoverContestLeads,
  writeDiscoveredConfigs
};
