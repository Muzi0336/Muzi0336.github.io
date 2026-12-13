'use strict';

const { collectDetails, valueAt, rowUrl } = require('./official-detail.cjs');

async function collectOfficialEmbedded(options) {
  const opts = options || {};
  const api = require('./collector.cjs');
  const source = opts.sourceDefinition;
  const mapping = source.listing.embedded;
  const failures = [];
  const candidates = new Map();
  const page = await api.fetchText(source.url, { fetch: opts.fetch, allowedHosts: source.hosts,
    timeoutMs: opts.timeoutMs, maxBytes: opts.maxBytes, fetchAttempts: 1,
    referer: source.referer, userAgent: source.userAgent, accept: source.accept });
  const match = page.text.match(new RegExp(mapping.pattern, 'i'));
  if (!match) throw new Error('official-embedded-data-marker-missing');
  const payload = JSON.parse(match[1]);
  for (const group of mapping.arrays) {
    const rows = valueAt(payload, group.path);
    if (!Array.isArray(rows)) throw new Error('official-embedded-list-missing:' + group.path);
    for (const row of rows) {
      const title = api.htmlText(valueAt(row, group.titlePath));
      if (!title || !api.noticeMatchesFilter({ title }, source.noticeFilter)) continue;
      if (source.listing.titleRegex && !new RegExp(source.listing.titleRegex, 'i').test(title)) continue;
      try {
        const url = api.approvedUrl(new URL(rowUrl(row, group), page.url).href, source.hosts);
        if (!candidates.has(url)) candidates.set(url, { title, url,
          publishedAt: String(valueAt(row, group.datePath) || '') });
      } catch (error) {
        failures.push({ sourceId: source.id, scope: 'index', url: source.url,
          message: error.message + ':' + title });
      }
    }
  }
  const maxDetails = Math.max(1, Math.min(100, opts.maxDetails || 20));
  const items = await collectDetails([...candidates.values()].slice(0, maxDetails), opts, failures);
  if (candidates.size > maxDetails) failures.push({ sourceId: source.id, scope: 'coverage', url: source.url,
    message: 'official-embedded-limit-reached; additional notices remain unaudited' });
  if (!items.length) failures.push({ sourceId: source.id, scope: 'index', url: source.url,
    message: 'official-embedded-no-notice-details' });
  return { source: { id: source.id, status: !items.length ? 'error' : failures.length ? 'partial' : 'ok',
    pages: 1, items: items.length, indexed: candidates.size, sourceStatus: 'approved' }, items, failures };
}

module.exports = { collectOfficialEmbedded };
