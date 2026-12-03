'use strict';

const { collectDetails, valueAt, publishedDate, rowUrl } = require('./official-detail.cjs');

async function collectOfficialJson(options) {
  const opts = options || {};
  const api = require('./collector.cjs');
  const source = opts.sourceDefinition;
  const mapping = source.listing.json;
  const candidates = new Map();
  const failures = [];
  const maxPages = Math.max(1, Math.min(20, opts.maxPages || 3));
  const maxDetails = Math.max(1, Math.min(100, opts.maxDetails || 20));
  let pages = 0;
  let more = true;
  let externalTotal;
  if (mapping.countUrl) {
    const fetched = await api.fetchText(mapping.countUrl, { fetch: opts.fetch, allowedHosts: source.hosts,
      timeoutMs: opts.timeoutMs, maxBytes: opts.maxBytes, fetchAttempts: 1, accept: 'application/json' });
    const payload = JSON.parse(fetched.text);
    if (mapping.successPath && valueAt(payload, mapping.successPath) !== mapping.successValue) {
      throw new Error('official-json-unsuccessful-count-response');
    }
    externalTotal = valueAt(payload, mapping.countPath);
    if (externalTotal === null || externalTotal === '' || !Number.isSafeInteger(Number(externalTotal)) || Number(externalTotal) < 0) {
      throw new Error('official-json-invalid-count');
    }
  }
  while (more && pages < maxPages) {
    const url = new URL(source.url);
    url.searchParams.set(mapping.pageParam, String(pages + 1));
    try {
      const fetched = await api.fetchText(url.href, { fetch: opts.fetch, allowedHosts: source.hosts,
        timeoutMs: opts.timeoutMs, maxBytes: opts.maxBytes, fetchAttempts: 1, accept: 'application/json' });
      const payload = JSON.parse(fetched.text);
      if (mapping.successPath && valueAt(payload, mapping.successPath) !== mapping.successValue) {
        throw new Error('official-json-unsuccessful-response');
      }
      const rows = valueAt(payload, mapping.itemsPath);
      const rawTotal = externalTotal ?? valueAt(payload, mapping.pageCountPath || mapping.totalPath);
      const total = Number(rawTotal);
      if (rawTotal == null || rawTotal === '' || !Number.isSafeInteger(total) || total < 0) {
        throw new Error('official-json-invalid-total');
      }
      const totalPages = mapping.pageCountPath ? total : Math.ceil(total / mapping.pageSize);
      if (!Array.isArray(rows) || !Number.isInteger(totalPages) || totalPages < 0 || totalPages > 10000) {
        throw new Error('official-json-invalid-pagination-or-items');
      }
      pages += 1;
      for (const row of rows) {
        const title = api.htmlText(valueAt(row, mapping.titlePath));
        if (!title || !api.noticeMatchesFilter({ title }, source.noticeFilter)) continue;
        if (source.listing.titleRegex && !new RegExp(source.listing.titleRegex, 'i').test(title)) continue;
        try {
          const link = api.approvedUrl(new URL(rowUrl(row, mapping), fetched.url).href, source.hosts);
          const publishedAt = publishedDate(valueAt(row, mapping.datePath));
          if (!candidates.has(link)) candidates.set(link, { title, url: link, publishedAt });
        } catch (error) {
          failures.push({ sourceId: source.id, scope: 'index', url: fetched.url,
            message: error.message + ':' + title });
        }
      }
      if (rows.length && totalPages === 0) throw new Error('official-json-inconsistent-total');
      more = pages < totalPages;
      if (more && !rows.length) throw new Error('official-json-empty-intermediate-page');
    } catch (error) {
      failures.push({ sourceId: source.id, scope: 'index', url: url.href, message: error.message });
      break;
    }
  }
  const items = await collectDetails([...candidates.values()].slice(0, maxDetails), opts, failures);
  if (more || candidates.size > maxDetails) failures.push({ sourceId: source.id, scope: 'coverage',
    url: source.url, message: 'official-json-limit-reached; additional notices remain unaudited' });
  if (!items.length) failures.push({ sourceId: source.id, scope: 'index', url: source.url,
    message: 'official-json-no-notice-details' });
  return { source: { id: source.id, status: items.length ? failures.length ? 'partial' : 'ok' : 'error',
    pages, items: items.length, indexed: candidates.size, sourceStatus: 'approved' }, items, failures };
}

module.exports = { collectOfficialJson };
