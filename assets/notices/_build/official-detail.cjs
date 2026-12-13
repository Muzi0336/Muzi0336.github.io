'use strict';

const crypto = require('node:crypto');

const NON_STUDENT_RE = /承办|申办|征集.*(?:承办|专家)|教师|师资|教练|裁判|评委|志愿者|培训班|优秀.*组织奖|杰出贡献奖/;

function valueAt(value, key) {
  return String(key || '').split('.').filter(Boolean).reduce((entry, part) =>
    entry && Object.prototype.hasOwnProperty.call(entry, part) ? entry[part] : undefined, value);
}

function publishedDate(value) {
  const raw = String(value || '').replace(/\./g, '-');
  const date = raw.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}(?:$|[ T]\d{2}:\d{2})/.test(raw)) return '';
  const parsed = new Date(date + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : '';
}

function unwrapJsonp(text) {
  const value = String(text || '').trim();
  const match = value.match(/^[^(]*\(([\s\S]*)\)\s*;?$/);
  return match ? match[1] : value;
}

function rowUrl(row, mapping) {
  if (mapping.urlPath) {
    const url = valueAt(row, mapping.urlPath);
    if (typeof url !== 'string' || !url.trim()) throw new Error('official-notice-url-missing');
    return url;
  }
  const id = valueAt(row, mapping.idPath);
  if ((typeof id !== 'string' && typeof id !== 'number') || String(id).trim() === '') {
    throw new Error('official-notice-id-missing');
  }
  return mapping.urlTemplate.replace('{id}', encodeURIComponent(String(id)));
}

async function collectDetail(stub, options) {
  const opts = options || {};
  const api = require('./collector.cjs');
  const source = opts.sourceDefinition;
  const listing = source.listing || {};
  const directDocument = /\.(?:pdf|docx)(?:$|\?)/i.test(stub.url);
  const extract = Object.assign({}, source.extract, {
    officialId: crypto.createHash('sha256').update(stub.url).digest('hex').slice(0, 20),
    metadataOnly: source.extract.metadataOnly !== false,
    nonStudent: NON_STUDENT_RE.test(stub.title),
    scope: Object.assign({}, source.extract.scope, {
      season: (stub.title.match(/(?:19|20)\d{2}/) || [''])[0] || source.extract.scope?.season || ''
    })
  });
  const definition = Object.assign({}, source, { title: stub.title, extract });
  let url = stub.url;
  let bodyHtml = '';
  let pageHtml = '';
  let title = stub.title;
  let publishedAt = stub.publishedAt || '';
  let attachmentUrls = [];
  if (!directDocument) {
    const fetched = await api.fetchText(url, { fetch: opts.fetch, allowedHosts: source.hosts,
      allowInsecureHttp: source.allowInsecureHttp,
      timeoutMs: opts.timeoutMs, maxBytes: opts.maxBytes, fetchAttempts: 1,
      referer: source.referer,
      userAgent: source.userAgent,
      accept: source.accept || (listing.contentJsonPath && !listing.contentPattern
        ? 'application/json' : undefined) });
    url = fetched.url;
    pageHtml = fetched.text;
    const match = listing.contentPattern && fetched.text.match(new RegExp(listing.contentPattern, 'i'));
    if (listing.contentPattern && !match) throw new Error('official-list-content-marker-missing');
    bodyHtml = match ? match[1] : fetched.text;
    if (listing.contentTitlePattern) {
      const titleMatch = fetched.text.match(new RegExp(listing.contentTitlePattern, 'i'));
      if (!titleMatch) throw new Error('official-list-content-title-marker-missing');
      title = api.htmlText(titleMatch.groups && titleMatch.groups.title || titleMatch[1] || '');
      if (!title) throw new Error('official-list-content-title-empty');
    }
    if (listing.contentJsonPath) {
      const payload = JSON.parse(listing.contentJsonp ? unwrapJsonp(bodyHtml) : bodyHtml);
      bodyHtml = valueAt(payload, listing.contentJsonPath);
      if (typeof bodyHtml !== 'string') throw new Error('official-list-content-json-missing');
      if (listing.contentTitleJsonPath) {
        title = valueAt(payload, listing.contentTitleJsonPath);
        if (typeof title !== 'string' || !title.trim()) throw new Error('official-list-title-json-missing');
      }
      if (listing.contentDateJsonPath) publishedAt = String(valueAt(payload, listing.contentDateJsonPath) || '');
      attachmentUrls = (listing.contentAttachmentJsonPaths || []).flatMap(key => {
        const value = valueAt(payload, key);
        if (value == null || value === '') return [];
        if (typeof value !== 'string') throw new Error('official-list-attachment-json-invalid');
        const base = listing.contentAttachmentBaseUrl;
        const relative = base && value.startsWith('/') && !value.startsWith('//') ? value.slice(1) : value;
        return [new URL(relative, base || url).href];
      });
    }
  }
  if (!api.noticeMatchesFilter({ title }, source.noticeFilter) ||
      !api.noticeMatchesFilter({ title }, listing) || api.isExcludedNoticeTitle(title)) return null;
  extract.nonStudent = NON_STUDENT_RE.test(title);
  extract.scope.season = (title.match(/(?:19|20)\d{2}/) || [''])[0] || source.extract.scope?.season || '';
  definition.title = title;
  let item = api.parseGenericHtml(bodyHtml, {
    url,
    sourceDefinition: definition,
    targets: opts.targets,
  });
  item.title = title;
  if (pageHtml) {
    for (const attachment of api.extractAttachments(pageHtml, { url })) {
      if (Array.isArray(extract.attachmentKinds) &&
          !extract.attachmentKinds.includes(attachment.kind)) continue;
      if (!(item.attachments || []).some((existing) => existing.url === attachment.url)) {
        item.attachments.push(attachment);
      }
    }
  }
  item.recordType = api.classifyRecord(title, '');
  item.contestId = extract.contestId;
  for (const href of attachmentUrls) {
    if (!(item.attachments || []).some(attachment => attachment.url === href)) item.attachments.push({
      url: href, filename: decodeURIComponent(new URL(href).pathname.split('/').pop()),
      kind: /\.pdf(?:$|\?)/i.test(href) ? 'pdf' : 'file'
    });
  }
  if (publishedDate(publishedAt)) item.publishedAt = publishedDate(publishedAt);
  if (directDocument) {
    item.attachments = [{ url, filename: decodeURIComponent(new URL(url).pathname.split('/').pop()),
      kind: /\.pdf(?:$|\?)/i.test(url) ? 'pdf' : 'file' }];
  } else if (!item.bodyText || item.bodyText.length < 40) {
    if (!item.attachments.length) throw new Error('official-list-empty-notice-content');
  }
  item = await api.enrichItem(item, Object.assign({}, opts, {
    sourceDefinition: definition,
    attachmentHosts: source.attachmentHosts,
    downloadDocuments: source.documentAttachments !== false
  }));
  item.scope = Object.assign({}, item.scope, extract.scope);
  if (directDocument && !(item.attachments || []).some((entry) => entry.downloaded)) {
    throw new Error('official-list-document-download-failed');
  }
  item.review = item.review || { required: true, reasons: [] };
  item.review.required = true;
  item.review.reasons = [...new Set((item.review.reasons || []).concat(extract.nonStudent
    ? 'non-student-notice' : 'track-and-information-review-required'))].sort();
  return item;
}

async function collectDetails(candidates, options, failures) {
  const items = [];
  if (options.onCollectedFailure) failures.forEach(options.onCollectedFailure);
  function fail(failure) {
    failures.push(failure);
    if (options.onCollectedFailure) options.onCollectedFailure(failure);
  }
  for (const stub of candidates) {
    if (options.signal && options.signal.aborted) break;
    try {
      const item = await collectDetail(stub, options);
      if (!item) continue;
      items.push(item);
      for (const attachment of item.attachments || []) {
        if (!attachment.downloaded || !attachment.extraction || attachment.extraction === 'failed') {
          const document = (item.documents || []).find(entry => entry.locator === attachment.url);
          fail({ sourceId: options.sourceDefinition.id, scope: 'attachment',
            url: attachment.url, officialId: item.officialId,
            message: attachment.downloadError || document && (document.extractionError || document.reviewReason) ||
              (!attachment.downloaded ? 'attachment-not-downloaded' :
              attachment.extraction === 'failed' ? 'attachment-parse-failed' : 'attachment-format-not-parsed') });
        }
      }
      if (options.onCollectedItem) options.onCollectedItem(item);
    }
    catch (error) { fail({ sourceId: options.sourceDefinition.id,
      scope: 'detail', url: stub.url, message: error.message }); }
  }
  return items;
}

module.exports = { collectDetail, collectDetails, valueAt, publishedDate, rowUrl };
