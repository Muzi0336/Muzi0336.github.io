'use strict';

const { collectDetails } = require('./official-detail.cjs');

const NOTICE_RE = /通知|公告|章程|规则|指南|赛程|报名|公示|获奖|结果|题目|赛项|延期|更正|撤回|取消/;
const NAV_RE = /^(?:通知公告|公告通知|赛事通知|竞赛通知|大赛公告|重要通知|国赛通知|赛区通知|赛题通知|通知动态|大赛动态|赛事动态|赛事资讯|新闻通知|赛事新闻|获奖公示|新闻动态|新闻中心|新闻资讯|通知|公告|更多|查看更多|查看全部|首页|返回)$/;
const SCHEDULE_TITLE_RE = /报名|举办|开始|截止|启动|章程|规程|规则|指南|赛程|日程|赛项|赛道|实施方案|参赛|培训|命题|题目/i;
const LOW_PRIORITY_TITLE_RE = /获奖|公示|名单|结果|证书|回顾|新闻|动态|研讨会|论坛|招聘|征集|志愿者|教师|师资|教练|裁判|评委/i;

function candidateScore(title) {
  const value = String(title || '');
  let score = 0;
  if (SCHEDULE_TITLE_RE.test(value)) score += 100;
  if (LOW_PRIORITY_TITLE_RE.test(value)) score -= 80;
  if (/报名/.test(value)) score += 30;
  if (/赛程|日程|时间|截止|开始|启动/.test(value)) score += 20;
  return score;
}

async function collectOfficialList(options) {
  const opts = options || {};
  const api = require('./collector.cjs');
  const source = opts.sourceDefinition;
  const listing = source.listing || {};
  const queue = [source.url];
  const visited = new Set();
  const candidates = new Map();
  const failures = [];
  const maxPages = Math.max(1, Math.min(10, opts.maxPages || 3));
  const maxDetails = Math.max(1, Math.min(60, opts.maxDetails || 20));
  const request = (url) => api.fetchText(url, {
    fetch: opts.fetch, allowedHosts: source.hosts,
    allowInsecureHttp: source.allowInsecureHttp,
    timeoutMs: opts.timeoutMs, maxBytes: opts.maxBytes, fetchAttempts: 1
  });
  if (listing.includeSourceUrl) {
    candidates.set(source.url, {
      title: listing.sourceTitle || source.title || '官方公告',
      url: source.url,
      order: 0
    });
  }
  while (queue.length && visited.size < maxPages) {
    const url = queue.shift();
    if (visited.has(url)) continue;
    visited.add(url);
    try {
      const fetched = await request(url);
      for (const anchor of api.parseAnchors(fetched.text)) {
        let link;
        try {
          link = new URL(anchor.href, fetched.url);
          link.hash = '';
          api.approvedUrl(link.href, source.hosts, {
            allowInsecureHttp: source.allowInsecureHttp
          });
        } catch { continue; }
        if (/\.(?:png|jpe?g|gif|webp|zip|rar|xls|xlsx)(?:$|\?)/i.test(link.href)) continue;
        const title = anchor.text.trim();
        if (!title || !(listing.titleRegex ? new RegExp(listing.titleRegex, 'i').test(title) : NOTICE_RE.test(title))) continue;
        const detailMatch = listing.detailUrlRegex && new RegExp(listing.detailUrlRegex, 'i').test(link.href);
        const isNavigation = !detailMatch && (NAV_RE.test(title) || title.length < 5);
        if (isNavigation) {
          if (!visited.has(link.href) && !queue.includes(link.href)) queue.push(link.href);
          continue;
        }
        if (listing.detailUrlRegex && !detailMatch) continue;
        if (listing.titleRegex && !new RegExp(listing.titleRegex, 'i').test(title)) continue;
        if (!api.noticeMatchesFilter({ title }, source.noticeFilter)) continue;
        if (listing.identityQueryParams) {
          for (const key of [...link.searchParams.keys()]) {
            if (!listing.identityQueryParams.includes(key)) link.searchParams.delete(key);
          }
          link.searchParams.sort();
        }
        if (link.href === fetched.url || candidates.has(link.href)) continue;
        candidates.set(link.href, { title, url: link.href, order: candidates.size });
      }
      const next = api.findNextPage(fetched.text, fetched.url);
      if (next) {
        try {
          api.approvedUrl(next, source.hosts, { allowInsecureHttp: source.allowInsecureHttp });
          if (!visited.has(next) && !queue.includes(next)) queue.push(next);
        } catch { /* Pagination must stay on the approved official host. */ }
      }
    } catch (error) {
      failures.push({ sourceId: source.id, scope: 'index', url, message: error.message });
    }
  }
  const selected = [...candidates.values()]
    .sort((left, right) =>
      candidateScore(right.title) - candidateScore(left.title) ||
      left.order - right.order)
    .slice(0, maxDetails);
  const items = await collectDetails(selected, opts, failures);
  if (!items.length) failures.push({ sourceId: source.id, scope: 'index', url: source.url,
    message: 'official-list-no-notice-details; homepage availability does not imply content coverage' });
  if (candidates.size > maxDetails || queue.length) failures.push({ sourceId: source.id, scope: 'coverage',
    url: source.url, message: 'official-list-limit-reached; historical or additional pages remain unaudited' });
  return {
    source: { id: source.id, status: !items.length ? 'error' : failures.length ? 'partial' : 'ok',
      pages: visited.size, items: items.length, indexed: candidates.size, sourceStatus: 'approved' },
    items, failures
  };
}

module.exports = { collectOfficialList };
