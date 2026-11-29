'use strict';

const crypto = require('node:crypto');

const MAX_SOURCE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 20000;
const MAX_REDIRECTS = 5;

const SOURCE_URLS = {
  lanqiao: 'https://dasai.lanqiao.cn/pages/v7/dasai/competition/individual_competition.html',
  ncccu: 'https://www.ncccu.org.cn/',
  ncccuNotices: 'https://www.ncccu.org.cn/index/Cms/category.html'
};
const NCCCU_OFFICIAL_HOSTS = new Set(['www.ncccu.org.cn', 'ncccu.org.cn']);

const DEFAULT_TRACK_TARGETS = [
  {
    contestId: 'lanqiao',
    trackId: 'lanqiao-software',
    aliases: ['软件赛', '软件和信息技术专业人才大赛', '个人赛']
  },
  {
    contestId: 'lanqiao',
    trackId: 'lanqiao-electronics',
    aliases: ['电子赛', '单片机', '嵌入式', 'EDA', 'FPGA', '物联网', '5G']
  },
  {
    contestId: 'lanqiao',
    trackId: 'lanqiao-ai',
    aliases: ['人工智能赛', '智能体开发', 'AI 模型应用开发']
  },
  {
    contestId: 'lanqiao',
    trackId: 'lanqiao-special',
    aliases: ['专项赛', '鸿蒙应用开发']
  },
  {
    contestId: 'lanqiao',
    trackId: 'lanqiao-visual-design',
    aliases: ['视觉艺术设计赛', '设计赛']
  },
  {
    contestId: 'lanqiao',
    trackId: 'lanqiao-digital-tech',
    aliases: ['数字科技创新赛', '数字科技应用创新']
  },
  {
    contestId: 'computer-challenge',
    trackId: 'computer-challenge-office',
    aliases: ['Office高级应用赛', 'office高级应用赛', 'Office 高级应用赛']
  },
  {
    contestId: 'computer-challenge',
    trackId: 'computer-challenge-programming',
    aliases: ['程序设计挑战赛']
  },
  {
    contestId: 'computer-challenge',
    trackId: 'computer-challenge-ai',
    aliases: ['人工智能挑战赛']
  },
  {
    contestId: 'computer-challenge',
    trackId: 'computer-challenge-big-data',
    aliases: ['大数据挑战赛']
  },
  {
    contestId: 'computer-challenge',
    trackId: 'computer-challenge-digital-media',
    aliases: ['数字媒体创新设计赛']
  }
];

const ATTACHMENT_EXTENSIONS = new Set([
  '7z',
  'doc',
  'docx',
  'pdf',
  'ppt',
  'pptx',
  'rar',
  'xls',
  'xlsx',
  'zip'
]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return '[' + value.map(stableStringify).join(',') + ']';
  }
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

function contentHash(value) {
  return crypto.createHash('sha256').update(stableStringify(value)).digest('hex');
}

function decodeEntities(value) {
  return String(value || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

function htmlText(value) {
  return decodeEntities(String(value || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function parseAttributes(source) {
  const attributes = {};
  const attributeRe = /([:\w-]+)\s*=\s*(["'])([\s\S]*?)\2/g;
  let match;
  while ((match = attributeRe.exec(String(source || '')))) {
    attributes[match[1].toLowerCase()] = decodeEntities(match[3]);
  }
  return attributes;
}

function parseAnchors(html) {
  const anchors = [];
  const anchorRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorRe.exec(String(html || '')))) {
    const attributes = parseAttributes(match[1]);
    if (!attributes.href) continue;
    anchors.push({
      attributes,
      href: attributes.href,
      text: htmlText(match[2]),
      html: match[0],
      index: match.index
    });
  }
  return anchors;
}

function parseImages(html) {
  const images = [];
  const imageRe = /<img\b([^>]*)>/gi;
  let match;
  while ((match = imageRe.exec(String(html || '')))) {
    const attributes = parseAttributes(match[1]);
    if (!attributes.src) continue;
    images.push({ attributes, src: attributes.src, html: match[0] });
  }
  return images;
}

function absoluteHttpUrl(value, baseUrl) {
  try {
    const url = new URL(value, baseUrl);
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.href;
  } catch (error) {
    return '';
  }
}

function officialNcccuId(value, baseUrl) {
  try {
    const url = new URL(value, baseUrl);
    if (!/^https?:$/.test(url.protocol) || !NCCCU_OFFICIAL_HOSTS.has(url.hostname)) return '';
    if (!/\/index\/Cms\/content\.html$/i.test(url.pathname)) return '';
    const id = url.searchParams.get('id') || '';
    return /^\d+$/.test(id) ? id : '';
  } catch (error) {
    return '';
  }
}

function parseLanqiaoPage(html, options) {
  const opts = options || {};
  const text = htmlText(html);
  assert(/蓝桥杯/.test(text), 'Lanqiao page is missing the competition title.');
  for (const marker of ['软件赛', '电子赛', '鸿蒙应用开发']) {
    assert(text.includes(marker), 'Lanqiao page is missing roster marker: ' + marker);
  }

  const match = text.match(
    /报名时间[：:]\s*(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})\s*[—–-]\s*(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})/
  );
  assert(match, 'Lanqiao page does not expose a complete registration window.');

  const startYear = Number(match[1]);
  const startMonth = Number(match[2]);
  const startDay = Number(match[3]);
  const startHour = Number(match[4]);
  const startMinute = Number(match[5]);
  const endYear = Number(match[6]);
  const endMonth = Number(match[7]);
  const endDay = Number(match[8]);
  const endHour = Number(match[9]);
  const endMinute = Number(match[10]);
  const registrationStart = shanghaiDateTime(startYear, startMonth, startDay, startHour, startMinute);
  const registrationEnd = shanghaiDateTime(endYear, endMonth, endDay, endHour, endMinute);
  assert(Date.parse(registrationStart) < Date.parse(registrationEnd),
    'Lanqiao registration start must be earlier than its deadline.');

  const season = opts.season ||
    (startYear === endYear ? startYear + '–' + (startYear + 1) : startYear + '–' + endYear);
  if (opts.season) {
    const seasonYears = season.match(/\d{4}/g) || [];
    assert(seasonYears.includes(String(startYear)) && seasonYears.includes(String(endYear)),
      'Lanqiao registration window does not fit the configured season.');
  }

  const titleMatch = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? htmlText(titleMatch[1]) : '蓝桥杯全国大学生软件和信息技术大赛个人赛';
  return {
    sourceId: 'lanqiao-individual',
    officialId: 'official',
    canonicalUrl: opts.url || SOURCE_URLS.lanqiao,
    title,
    publishedAt: '',
    recordType: 'schedule',
    bodyText: text,
    bodyHtml: String(html || ''),
    facts: {
      registrationStart,
      registrationEnd,
      season
    },
    attachments: [],
    relations: [],
    review: { required: false, reasons: [] }
  };
}

function parseNcccuHomepage(html, options) {
  const opts = options || {};
  const text = htmlText(html);
  const seriesMatch = text.match(/(\d{4})年第[一二三四五六七八九十]+届全国高校计算机能力挑战赛/);
  assert(seriesMatch, 'NCCCu page is missing the competition title.');
  const seriesYear = Number(seriesMatch[1]);
  for (const marker of [
    'Office高级应用赛',
    '程序设计挑战赛',
    '人工智能挑战赛',
    '大数据挑战赛',
    '数字媒体创新设计赛'
  ]) {
    assert(text.includes(marker), 'NCCCu page is missing track marker: ' + marker);
  }

  function dayMatch(pattern, label) {
    const match = text.match(pattern);
    assert(match, 'NCCCu page is missing structured field: ' + label);
    const year = match[1] ? Number(match[1]) : seriesYear;
    return pureDate(year, Number(match[2]), Number(match[3]));
  }

  const digitalMediaDeadline = dayMatch(
    /数字媒体创新设计赛\s*报名\s*&\s*作品提交截止[：:]\s*(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/,
    '数字媒体报名及作品提交截止'
  );
  const registrationDeadline = dayMatch(
    /Office高级应用赛\s*&\s*程序设计挑战赛\s*报名截止[：:]\s*(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/,
    'Office 与程序设计报名截止'
  );
  const officeExamDay = dayMatch(
    /Office高级应用赛\s*区域赛\s*\/\s*省赛考试时间[：:]\s*(\d{4})年(\d{1,2})月(\d{1,2})日/,
    'Office 区域赛日期'
  );
  const programmingExamDay = dayMatch(
    /程序设计挑战赛\s*区域赛\s*\/\s*省赛考试时间[：:]\s*(\d{4})年(\d{1,2})月(\d{1,2})日/,
    '程序设计区域赛日期'
  );

  for (const value of [
    digitalMediaDeadline,
    registrationDeadline,
    officeExamDay,
    programmingExamDay
  ]) {
    assert(Number(value.slice(0, 4)) === seriesYear,
      'NCCCu structured date does not match the published season: ' + value);
  }
  assert(registrationDeadline <= officeExamDay && registrationDeadline <= programmingExamDay,
    'NCCCu registration deadline is after a regional exam.');

  const tracks = [
    {
      trackId: 'computer-challenge-big-data',
      schedule: {}
    },
    {
      trackId: 'computer-challenge-ai',
      schedule: {}
    },
    {
      trackId: 'computer-challenge-digital-media',
      schedule: {
        registrationEnd: digitalMediaDeadline,
        submissionEnd: digitalMediaDeadline
      }
    },
    {
      trackId: 'computer-challenge-office',
      schedule: {
        registrationEnd: registrationDeadline,
        examDate: officeExamDay
      }
    },
    {
      trackId: 'computer-challenge-programming',
      schedule: {
        registrationEnd: registrationDeadline,
        examDate: programmingExamDay
      }
    }
  ].sort((left, right) => left.trackId.localeCompare(right.trackId));

  return {
    sourceId: 'ncccu-2026',
    officialId: 'official',
    canonicalUrl: opts.url || SOURCE_URLS.ncccu,
    title: seriesYear + '年全国高校计算机能力挑战赛官网赛程',
    publishedAt: '',
    recordType: 'schedule',
    bodyText: [
      '数字媒体创新设计赛报名及作品提交截止 ' + digitalMediaDeadline,
      'Office高级应用赛及程序设计挑战赛报名截止 ' + registrationDeadline,
      'Office高级应用赛区域赛省赛 ' + officeExamDay,
      '程序设计挑战赛区域赛省赛 ' + programmingExamDay
    ].join('；'),
    bodyHtml: '',
    facts: {
      season: String(seriesYear),
      tracks
    },
    explicitMatches: tracks.map((track) => ({
      contestId: 'computer-challenge',
      trackId: track.trackId,
      score: 1000,
      reasons: ['homepage-structured-schedule']
    })),
    attachments: [],
    relations: [],
    review: { required: false, reasons: [] }
  };
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function validCalendarDate(year, month, day) {
  const value = new Date(Date.UTC(year, month - 1, day));
  return value.getUTCFullYear() === year &&
    value.getUTCMonth() === month - 1 &&
    value.getUTCDate() === day;
}

function pureDate(year, month, day) {
  assert(validCalendarDate(year, month, day),
    'Invalid calendar date: ' + year + '-' + month + '-' + day);
  return year + '-' + pad(month) + '-' + pad(day);
}

function shanghaiDateTime(year, month, day, hour, minute) {
  assert(validCalendarDate(year, month, day),
    'Invalid calendar date: ' + year + '-' + month + '-' + day);
  assert(hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59,
    'Invalid time: ' + hour + ':' + minute);
  return pureDate(year, month, day) + 'T' + pad(hour) + ':' + pad(minute) + ':00+08:00';
}

function parseNcccuIndex(html, options) {
  const opts = options || {};
  const baseUrl = opts.url || SOURCE_URLS.ncccuNotices;
  const notices = [];
  for (const anchor of parseAnchors(html)) {
    const officialId = officialNcccuId(anchor.href, baseUrl);
    if (!officialId) continue;
    const published = anchor.text.match(/(\d{4}-\d{2}-\d{2})\s*$/);
    if (!published) continue;
    const title = anchor.text.replace(/\s*\d{4}-\d{2}-\d{2}\s*$/, '').trim();
    if (!title) continue;
    notices.push({
      sourceId: 'ncccu-2026',
      officialId,
      canonicalUrl: absoluteHttpUrl(anchor.href, baseUrl),
      title,
      publishedAt: published[1],
      recordType: classifyRecord(title, ''),
      review: { required: false, reasons: [] }
    });
  }

  const unique = new Map();
  for (const notice of notices) {
    if (!unique.has(notice.officialId)) unique.set(notice.officialId, notice);
  }
  return [...unique.values()].sort((left, right) =>
    right.publishedAt.localeCompare(left.publishedAt) ||
    Number(right.officialId) - Number(left.officialId));
}

function findNextPage(html, currentUrl) {
  for (const anchor of parseAnchors(html)) {
    const rel = String(anchor.attributes.rel || '').toLowerCase();
    const label = anchor.text.trim().toLowerCase();
    if (rel !== 'next' && label !== '下一页' && label !== '下页' && label !== 'next' && label !== '>') {
      continue;
    }
    const next = absoluteHttpUrl(anchor.href, currentUrl);
    if (next) return next;
  }
  return '';
}

function classifyRecord(title, bodyText) {
  const value = [title, bodyText].filter(Boolean).join(' ');
  if (/撤回|撤销|作废|废止|取消.*(?:公告|通知|发布)/.test(value)) return 'withdrawal';
  if (/更正|修正|更改|补充公告|调整公告/.test(value)) return 'correction';
  return 'notice';
}

function scheduleFieldForLabel(label) {
  if (/报名/.test(label)) return 'registrationEnd';
  if (/提交/.test(label)) return 'submissionEnd';
  return 'examDate';
}

function extractBodySchedule(item, trackMatches) {
  const text = String(item.bodyText || '');
  const reasons = [];
  if (!text) return { facts: {}, reasons };
  if (item.recordType !== 'notice' || (item.relations || []).length) {
    reasons.push('complex-correction-needs-review');
    return { facts: {}, reasons };
  }

  const datePattern = '(\\d{4})年(\\d{1,2})月(\\d{1,2})日' +
    '(?:\\s*(?:北京时间\\s*)?(\\d{1,2})[:：](\\d{2}))?';
  const labelPattern = '报名截止(?:时间|日期)?|(?:作品|方案|参赛作品)?提交截止(?:时间|日期)?|' +
    '比赛日(?:期)?|考试日(?:期)?|比赛时间|考试时间';
  const scheduleRe = new RegExp(
    '(' + labelPattern + ')\\s*[：:]?\\s*(?:北京时间\\s*)?' + datePattern,
    'g'
  );
  const candidates = [];
  let match;
  while ((match = scheduleRe.exec(text))) {
    candidates.push({
      label: match[1],
      year: Number(match[2]),
      month: Number(match[3]),
      day: Number(match[4]),
      hour: match[5] === undefined ? null : Number(match[5]),
      minute: match[6] === undefined ? null : Number(match[6])
    });
  }
  if (!candidates.length) {
    reasons.push('schedule-date-unknown');
    return { facts: {}, reasons };
  }
  if (candidates.length > 1) {
    reasons.push('ambiguous-schedule-text');
    return { facts: {}, reasons };
  }
  if (trackMatches.length !== 1) {
    reasons.push(trackMatches.length ? 'ambiguous-track' : 'track-unmatched');
    return { facts: {}, reasons };
  }

  const candidate = candidates[0];
  let value;
  try {
    value = candidate.hour === null
      ? pureDate(candidate.year, candidate.month, candidate.day)
      : shanghaiDateTime(
        candidate.year,
        candidate.month,
        candidate.day,
        candidate.hour,
        candidate.minute
      );
  } catch (error) {
    reasons.push('schedule-date-invalid');
    return { facts: {}, reasons };
  }
  if (item.publishedAt && value.slice(0, 10) < item.publishedAt) {
    reasons.push('schedule-date-before-publication');
    return { facts: {}, reasons };
  }

  const field = scheduleFieldForLabel(candidate.label);
  const facts = {};
  if (field === 'examDate' && candidate.hour !== null) facts.examStart = value;
  else facts[field] = value;
  return { facts, reasons };
}

function attachmentKind(url) {
  const match = String(url || '').match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  const extension = match ? match[1].toLowerCase() : '';
  if (extension === 'pdf') return 'pdf';
  if (/^(?:png|jpe?g|gif|webp|bmp|svg)$/i.test(extension)) return 'image';
  if (ATTACHMENT_EXTENSIONS.has(extension)) return 'file';
  return '';
}

function extractAttachments(bodyHtml, options) {
  const opts = options || {};
  const body = String(bodyHtml || '');
  const values = [];
  for (const anchor of parseAnchors(body)) {
    const url = absoluteHttpUrl(anchor.href, opts.url || 'https://www.ncccu.org.cn/');
    const kind = attachmentKind(url);
    if (!url || !kind) continue;
    values.push({
      url,
      filename: anchor.text || anchor.attributes.title || url.split('/').pop(),
      title: anchor.attributes.title || '',
      kind
    });
  }
  for (const image of parseImages(body)) {
    if (/fileTypeImages|static\/index\/images|logo/i.test(image.src)) continue;
    const url = absoluteHttpUrl(image.src, opts.url || 'https://www.ncccu.org.cn/');
    if (!url) continue;
    values.push({
      url,
      filename: image.attributes.alt || image.attributes.title || url.split('/').pop(),
      title: image.attributes.title || '',
      kind: 'image'
    });
  }

  const unique = new Map();
  for (const item of values) {
    if (!unique.has(item.url)) unique.set(item.url, item);
  }
  return [...unique.values()].sort((left, right) => left.url.localeCompare(right.url));
}

function extractRelations(item, bodyHtml) {
  const relations = new Map();
  const relationType = item.recordType === 'correction'
    ? 'corrects'
    : item.recordType === 'withdrawal'
      ? 'withdraws'
      : '';
  if (!relationType) return [];

  for (const anchor of parseAnchors(bodyHtml)) {
    const targetId = officialNcccuId(anchor.href, item.canonicalUrl);
    if (!targetId || targetId === item.officialId) continue;
    const before = htmlText(String(bodyHtml || '').slice(
      Math.max(0, anchor.index - 120),
      anchor.index
    ));
    const anchorText = htmlText(anchor.text);
    const explicitTarget = /原公告|原通知|上述通知|前述通知|该通知|此通知|对应通知/.test(anchorText)
      || /(?:更正|修正|撤回|撤销|作废)\s*(?:原|上述|前述|该|此|以下)?(?:公告|通知)?[：:，,\s]*$/.test(before);
    if (!explicitTarget) continue;
    const key = relationType + ':' + targetId;
    relations.set(key, {
      type: relationType,
      target: {
        sourceId: item.sourceId,
        officialId: targetId,
        canonicalUrl: absoluteHttpUrl(anchor.href, item.canonicalUrl)
      },
      evidence: 'linked-notice'
    });
  }

  const titleHints = [];
  const quotedTitleRe = /《([^》]{2,})》/g;
  let match;
  while ((match = quotedTitleRe.exec(item.title || ''))) {
    titleHints.push(match[1].trim());
  }
  for (const title of titleHints) {
    const key = relationType + ':title:' + title;
    if (!relations.has(key)) {
      relations.set(key, {
        type: relationType,
        target: { sourceId: item.sourceId, title },
        evidence: 'quoted-title'
      });
    }
  }
  return [...relations.values()].sort((left, right) =>
    stableStringify(left).localeCompare(stableStringify(right)));
}

function parseNcccuDetail(html, stub, options) {
  const opts = options || {};
  const source = String(html || '');
  assert(source.trim(), 'NCCCu detail page is empty.');
  const titleMatch = source.match(/<div\b[^>]*class=["'][^"']*\bnewstitle\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
  const dateMatch = source.match(/<span>\s*时间[：:]\s*(\d{4}-\d{2}-\d{2})/i);
  const bodyMatch = source.match(
    /<div\b[^>]*class=["'][^"']*\bnews_details\b[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*(?:<!--|<\/div>\s*<div\b[^>]*class=["'][^"']*\bfooter\b)/i
  ) || source.match(
    /<div\b[^>]*class=["'][^"']*\bnews_details\b[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<!--/i
  );
  const bodyHtml = bodyMatch ? bodyMatch[1] : '';
  const title = titleMatch ? htmlText(titleMatch[1]) : stub.title;
  const publishedAt = dateMatch ? dateMatch[1] : stub.publishedAt;
  const bodyText = htmlText(bodyHtml);
  const items = {
    sourceId: stub.sourceId || 'ncccu-2026',
    officialId: stub.officialId,
    canonicalUrl: opts.url || stub.canonicalUrl,
    title,
    publishedAt,
    recordType: classifyRecord(title, bodyText),
    bodyText,
    bodyHtml,
    facts: {},
    attachments: extractAttachments(bodyHtml, { url: opts.url || stub.canonicalUrl }),
    relations: [],
    review: { required: false, reasons: [] }
  };
  items.relations = extractRelations(items, bodyHtml);
  const schedule = extractBodySchedule(
    items,
    matchTracks(items, DEFAULT_TRACK_TARGETS)
  );
  items.facts = schedule.facts;
  items.review.reasons.push(...schedule.reasons);

  if (!bodyText) items.review.reasons.push('detail-has-no-text');
  if (items.attachments.length) items.review.reasons.push('official-attachment');
  for (const attachment of items.attachments) {
    if (!/^https:\/\//.test(attachment.url)) {
      attachment.safe = false;
      items.review.reasons.push('unapproved-attachment-protocol');
    } else {
      const host = new URL(attachment.url).hostname;
      const attachmentHosts = opts.attachmentHosts || ['ncccu2026.oss-cn-zhangjiakou.aliyuncs.com'];
      if (!attachmentHosts.includes(host)) {
        attachment.safe = false;
        items.review.reasons.push('external-attachment-host');
      }
    }
  }
  if (items.recordType === 'correction' || items.recordType === 'withdrawal') {
    if (!items.relations.length ||
        items.relations.some((relation) => !(relation.target && relation.target.officialId))) {
      items.review.reasons.push('relation-target-unknown');
    }
  }
  items.review.reasons = [...new Set(items.review.reasons)].sort();
  items.review.required = items.review.reasons.length > 0;
  return items;
}

function headerValue(response, name) {
  const headers = response && response.headers;
  if (!headers) return '';
  if (typeof headers.get === 'function') return headers.get(name) || '';
  return headers[name] || headers[name.toLowerCase()] || '';
}

function approvedUrl(value, allowedHosts) {
  let url;
  try {
    url = new URL(value);
  } catch (error) {
    throw new Error('Invalid source URL: ' + value);
  }
  assert(url.protocol === 'https:', 'Source URL must use HTTPS: ' + url.href);
  assert(!url.username && !url.password, 'Source URL must not contain credentials.');
  assert(allowedHosts.includes(url.hostname),
    'Source URL uses an unapproved host: ' + url.hostname);
  return url.href;
}

async function responseText(response, url, maxBytes) {
  const declaredLength = Number(headerValue(response, 'content-length'));
  assert(!declaredLength || declaredLength <= maxBytes, 'Source response is too large: ' + url);
  const reader = response && response.body && typeof response.body.getReader === 'function'
    ? response.body.getReader()
    : null;
  if (!reader) {
    const text = typeof response.text === 'function' ? await response.text() : '';
    assert(Buffer.byteLength(text, 'utf8') <= maxBytes, 'Source response exceeded the byte limit: ' + url);
    return String(text || '').replace(/^\uFEFF/, '');
  }

  const chunks = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    const value = part.value instanceof Uint8Array ? part.value : new Uint8Array(part.value);
    total += value.byteLength;
    assert(total <= maxBytes, 'Source response exceeded the byte limit: ' + url);
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged).replace(/^\uFEFF/, '');
}

async function fetchText(url, options) {
  const opts = options || {};
  const fetchImpl = opts.fetch || globalThis.fetch;
  assert(typeof fetchImpl === 'function', 'A fetch implementation is required.');
  const allowedHosts = opts.allowedHosts || [];
  assert(allowedHosts.length, 'Allowed hosts are required for source fetching.');
  const maxBytes = opts.maxBytes || MAX_SOURCE_BYTES;
  const timeoutMs = opts.timeoutMs || REQUEST_TIMEOUT_MS;
  let currentUrl = approvedUrl(url, allowedHosts);

  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetchImpl(currentUrl, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'zyyc-notice-collector/1.0 (+https://git.zyyc.cc/)',
          Accept: opts.accept || 'text/html,application/xhtml+xml'
        }
      });
    } finally {
      clearTimeout(timer);
    }
    assert(response, 'Empty response for ' + currentUrl);
    const status = Number(response.status || 0);
    if (status >= 300 && status < 400) {
      const location = headerValue(response, 'location');
      assert(location, 'Redirect has no location: ' + currentUrl);
      currentUrl = approvedUrl(new URL(location, currentUrl).href, allowedHosts);
      continue;
    }
    assert(response.ok !== false && status >= 200 && status < 300,
      'Request failed for ' + currentUrl + ': HTTP ' + status);
    const finalUrl = response.url ? approvedUrl(response.url, allowedHosts) : currentUrl;
    const text = await responseText(response, finalUrl, maxBytes);
    return { url: finalUrl, status, text, headers: response.headers };
  }
  throw new Error('Too many redirects for ' + url);
}

function normalizeMatchText(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function matchTracks(item, targets) {
  const universe = normalizeMatchText([item.title, item.bodyText].filter(Boolean).join(' '));
  if (!universe) return [];
  const matches = [];
  for (const target of targets || DEFAULT_TRACK_TARGETS) {
    const aliases = target.aliases && target.aliases.length
      ? target.aliases
      : [target.name].filter(Boolean);
    let score = 0;
    const reasons = [];
    for (const alias of aliases) {
      const normalized = normalizeMatchText(alias);
      if (normalized && universe.includes(normalized)) {
        score += normalized.length;
        reasons.push(alias);
      }
    }
    if (score) {
      matches.push({
        contestId: target.contestId,
        trackId: target.trackId,
        score,
        reasons: [...new Set(reasons)].sort()
      });
    }
  }
  return matches.sort((left, right) =>
    right.score - left.score ||
    left.contestId.localeCompare(right.contestId) ||
    left.trackId.localeCompare(right.trackId));
}

function applyMatches(item, targets) {
  const next = clone(item);
  const explicit = Array.isArray(next.explicitMatches) ? next.explicitMatches : [];
  const merged = new Map();
  for (const match of explicit.concat(matchTracks(next, targets))) {
    const key = match.contestId + ':' + match.trackId;
    const previous = merged.get(key);
    if (!previous || match.score > previous.score) merged.set(key, match);
  }
  next.matches = [...merged.values()];
  delete next.explicitMatches;
  if (!next.matches.length) {
    next.review = next.review || { required: false, reasons: [] };
    next.review.reasons = [...new Set((next.review.reasons || []).concat('track-unmatched'))].sort();
    next.review.required = true;
  }
  return next;
}

function itemComparable(item) {
  return {
    sourceId: item.sourceId,
    officialId: item.officialId,
    canonicalUrl: item.canonicalUrl,
    title: item.title,
    publishedAt: item.publishedAt,
    recordType: item.recordType,
    bodyText: item.bodyText,
    facts: item.facts || {},
    attachments: item.attachments || [],
    relations: item.relations || [],
    matches: (item.matches || []).map((match) => ({
      contestId: match.contestId,
      trackId: match.trackId
    })),
    reviewReasons: (item.review && item.review.reasons) || []
  };
}

function normalizeItem(item) {
  const next = clone(item);
  next.attachments = (next.attachments || []).slice().sort((left, right) =>
    left.url.localeCompare(right.url));
  next.facts = next.facts || {};
  next.relations = (next.relations || []).slice().sort((left, right) =>
    stableStringify(left).localeCompare(stableStringify(right)));
  next.matches = (next.matches || []).slice().sort((left, right) =>
    left.contestId.localeCompare(right.contestId) ||
    left.trackId.localeCompare(right.trackId));
  next.review = next.review || { required: false, reasons: [] };
  next.review.reasons = [...new Set(next.review.reasons || [])].sort();
  next.review.required = next.review.required || next.review.reasons.length > 0;
  next.contentHash = contentHash(itemComparable(next));
  return next;
}

function normalizeCapture(items, sources, failures, targets) {
  const normalizedItems = (items || [])
    .map((item) => applyMatches(item, targets || DEFAULT_TRACK_TARGETS))
    .map(normalizeItem)
    .sort((left, right) =>
      left.sourceId.localeCompare(right.sourceId) ||
      left.officialId.localeCompare(right.officialId));
  const normalizedFailures = (failures || []).map((failure) => clone(failure)).sort((left, right) =>
    String(left.sourceId || '').localeCompare(String(right.sourceId || '')) ||
    String(left.scope || '').localeCompare(String(right.scope || '')) ||
    String(left.url || left.officialId || '').localeCompare(String(right.url || right.officialId || '')));
  const normalizedSources = (sources || []).map((source) => clone(source)).sort((left, right) =>
    left.id.localeCompare(right.id));
  return {
    schemaVersion: 1,
    items: normalizedItems,
    sources: normalizedSources,
    failures: normalizedFailures
  };
}

function captureFingerprint(capture) {
  return contentHash({
    sources: (capture.sources || []).map((source) => ({
      id: source.id,
      status: source.status
    })),
    items: (capture.items || []).map((item) => ({
      sourceId: item.sourceId,
      officialId: item.officialId,
      contentHash: item.contentHash
    })),
    failures: (capture.failures || []).map((failure) => ({
      sourceId: failure.sourceId,
      scope: failure.scope,
      url: failure.url || '',
      officialId: failure.officialId || ''
    }))
  });
}

async function mapLimit(values, limit, mapper) {
  const results = new Array(values.length);
  let cursor = 0;
  async function worker() {
    while (cursor < values.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(values[index], index);
    }
  }
  const workers = [];
  const count = Math.max(1, Math.min(limit || 1, values.length || 1));
  for (let index = 0; index < count; index += 1) workers.push(worker());
  await Promise.all(workers);
  return results;
}

async function collectLanqiao(options) {
  const opts = options || {};
  const fetched = await fetchText(opts.url || SOURCE_URLS.lanqiao, {
    fetch: opts.fetch,
    allowedHosts: ['dasai.lanqiao.cn'],
    timeoutMs: opts.timeoutMs,
    maxBytes: opts.maxBytes
  });
  const item = parseLanqiaoPage(fetched.text, {
    url: fetched.url,
    season: opts.season
  });
  return {
    source: { id: 'lanqiao-individual', status: 'ok', pages: 1, items: 1 },
    items: [item],
    failures: []
  };
}

async function collectNcccu(options) {
  const opts = options || {};
  const allowedHosts = ['www.ncccu.org.cn', 'ncccu.org.cn'];
  const attachmentHosts = opts.attachmentHosts || [
    'ncccu2026.oss-cn-zhangjiakou.aliyuncs.com'
  ];
  const maxPages = Math.max(1, opts.maxPages || 20);
  const maxDetails = Math.max(1, opts.maxDetails || 500);
  const queue = [opts.noticeIndexUrl || SOURCE_URLS.ncccuNotices];
  const visitedPages = new Set();
  const seenIds = new Set();
  const stubs = [];
  const failures = [];
  let pageCount = 0;
  let homepageItem = null;

  try {
    const homepage = await fetchText(opts.homepageUrl || SOURCE_URLS.ncccu, {
      fetch: opts.fetch,
      allowedHosts,
      timeoutMs: opts.timeoutMs,
      maxBytes: opts.maxBytes
    });
    homepageItem = parseNcccuHomepage(homepage.text, { url: homepage.url });
  } catch (error) {
    failures.push({
      sourceId: 'ncccu-2026',
      scope: 'homepage',
      url: opts.homepageUrl || SOURCE_URLS.ncccu,
      message: error.message
    });
  }

  while (queue.length && pageCount < maxPages) {
    const pageUrl = queue.shift();
    if (visitedPages.has(pageUrl)) continue;
    visitedPages.add(pageUrl);
    pageCount += 1;
    try {
      const fetched = await fetchText(pageUrl, {
        fetch: opts.fetch,
        allowedHosts,
        timeoutMs: opts.timeoutMs,
        maxBytes: opts.maxBytes
      });
      const pageItems = parseNcccuIndex(fetched.text, { url: fetched.url });
      for (const item of pageItems) {
        if (seenIds.has(item.officialId)) continue;
        seenIds.add(item.officialId);
        if (stubs.length < maxDetails) stubs.push(item);
      }
      const nextUrl = findNextPage(fetched.text, fetched.url);
      if (nextUrl && !visitedPages.has(nextUrl)) {
        try {
          approvedUrl(nextUrl, allowedHosts);
          queue.push(nextUrl);
        } catch (error) {
          failures.push({
            sourceId: 'ncccu-2026',
            scope: 'pagination',
            url: nextUrl,
            message: error.message
          });
        }
      }
    } catch (error) {
      failures.push({
        sourceId: 'ncccu-2026',
        scope: 'index',
        url: pageUrl,
        message: error.message
      });
    }
  }

  const detailResults = await mapLimit(stubs, Math.max(1, opts.concurrency || 4), async (stub) => {
    try {
      const fetched = await fetchText(stub.canonicalUrl, {
        fetch: opts.fetch,
        allowedHosts,
        timeoutMs: opts.timeoutMs,
        maxBytes: opts.maxBytes
      });
      return {
        ok: true,
        item: parseNcccuDetail(fetched.text, stub, {
          url: fetched.url,
          attachmentHosts
        })
      };
    } catch (error) {
      return {
        ok: false,
        failure: {
          sourceId: 'ncccu-2026',
          scope: 'detail',
          officialId: stub.officialId,
          url: stub.canonicalUrl,
          message: error.message
        }
      };
    }
  });

  const items = homepageItem ? [homepageItem] : [];
  for (const result of detailResults) {
    if (result.ok) items.push(result.item);
    else failures.push(result.failure);
  }
  const status = failures.length
    ? (items.length ? 'partial' : 'error')
    : 'ok';
  return {
    source: {
      id: 'ncccu-2026',
      status,
      pages: pageCount,
      items: items.length,
      indexed: stubs.length,
      homepage: homepageItem ? 'ok' : 'error'
    },
    items,
    failures
  };
}

collectLanqiao.sourceId = 'lanqiao-individual';
collectNcccu.sourceId = 'ncccu-2026';

async function collectAll(options) {
  const opts = options || {};
  const collectors = opts.collectors || [collectLanqiao, collectNcccu];
  const items = [];
  const sources = [];
  const failures = [];
  for (const collector of collectors) {
    try {
      const result = await collector(Object.assign({}, opts, {
        fetch: opts.fetch || globalThis.fetch
      }));
      sources.push(result.source);
      items.push(...(result.items || []));
      failures.push(...(result.failures || []));
    } catch (error) {
      const sourceId = collector.sourceId || 'unknown-source';
      sources.push({ id: sourceId, status: 'error', pages: 0, items: 0 });
      failures.push({
        sourceId,
        scope: 'source',
        message: error.message
      });
    }
  }
  return normalizeCapture(items, sources, failures, opts.targets);
}

module.exports = {
  MAX_SOURCE_BYTES,
  SOURCE_URLS,
  DEFAULT_TRACK_TARGETS,
  decodeEntities,
  htmlText,
  parseAnchors,
  parseImages,
  officialNcccuId,
  parseLanqiaoPage,
  parseNcccuHomepage,
  parseNcccuIndex,
  parseNcccuDetail,
  findNextPage,
  classifyRecord,
  scheduleFieldForLabel,
  extractBodySchedule,
  extractAttachments,
  extractRelations,
  approvedUrl,
  fetchText,
  matchTracks,
  applyMatches,
  normalizeCapture,
  normalizeItem,
  captureFingerprint,
  collectLanqiao,
  collectNcccu,
  collectAll,
  stableStringify,
  contentHash
};
