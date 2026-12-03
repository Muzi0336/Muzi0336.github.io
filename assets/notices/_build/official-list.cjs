'use strict';

const { collectDetails } = require('./official-detail.cjs');

const NOTICE_RE = /通知|公告|章程|规则|指南|赛程|报名|公示|获奖|结果|题目|赛项|延期|更正|撤回|取消/;
const NAV_RE = /^(?:通知公告|公告通知|赛事通知|竞赛通知|大赛公告|重要通知|国赛通知|赛区通知|赛题通知|获奖公示|新闻动态|新闻中心|通知|公告|更多|查看全部|首页|返回)$/;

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
      url: source.url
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
          api.approvedUrl(link.href, source.hosts);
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
        candidates.set(link.href, { title, url: link.href });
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
  const selected = [...candidates.values()].slice(0, maxDetails);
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
