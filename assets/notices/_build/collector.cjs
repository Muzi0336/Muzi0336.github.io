'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const https = require('node:https');
const net = require('node:net');
const path = require('node:path');
const documents = require('./documents.cjs');
const ai = require('./ai.cjs');
const { loadSourceConfig } = require('./source-config.cjs');

const MAX_SOURCE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 20000;
const MAX_REDIRECTS = 5;
const EXCLUDED_NOTICE_TITLE_RE = /校赛|校内|院赛|学院赛|承办(?:单位|院校|申请)|宣传大使|模拟赛/;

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

function noticeMatchesFilter(item, filter) {
  const options = filter || {};
  const title = String(item && (item.title || item.name) || '').trim();
  if (!title) return true;
  if (EXCLUDED_NOTICE_TITLE_RE.test(title)) return false;
  if (options.includeTitleRegex &&
      !new RegExp(options.includeTitleRegex, 'i').test(title)) {
    return false;
  }
  if (options.excludeTitleRegex &&
      new RegExp(options.excludeTitleRegex, 'i').test(title)) {
    return false;
  }
  return true;
}

function isExcludedNoticeTitle(value) {
  return EXCLUDED_NOTICE_TITLE_RE.test(String(value || '').trim());
}

function documentUrlKey(value) {
  try {
    const url = new URL(value);
    url.hash = '';
    return url.href;
  } catch (error) {
    return String(value || '');
  }
}

function normalizeDocumentDigestCache(value) {
  if (value && value.byUrl instanceof Map && value.digests instanceof Set) {
    return value;
  }
  const cache = {
    byUrl: new Map(),
    digests: new Set()
  };
  if (value instanceof Map) {
    for (const [url, digest] of value) {
      if (url && digest) cache.byUrl.set(documentUrlKey(url), String(digest));
    }
  } else if (value && typeof value === 'object') {
    for (const [url, digest] of Object.entries(value)) {
      if (url && digest) cache.byUrl.set(documentUrlKey(url), String(digest));
    }
  }
  for (const digest of cache.byUrl.values()) cache.digests.add(digest);
  return cache;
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

function htmlTextWithBreaks(value) {
  return decodeEntities(String(value || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6]|section|article|td|th)>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n')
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
  const excerpt = match[0];
  const items = {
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
    fieldEvidence: {
      registrationStart: {
        kind: 'official-structured',
        locator: (opts.url || SOURCE_URLS.lanqiao) + '#registration',
        label: '蓝桥杯官网报名时间',
        excerpt,
        verification: { status: 'single-source', sourceIds: ['lanqiao-individual'] }
      },
      registrationEnd: {
        kind: 'official-structured',
        locator: (opts.url || SOURCE_URLS.lanqiao) + '#registration',
        label: '蓝桥杯官网报名时间',
        excerpt,
        verification: { status: 'single-source', sourceIds: ['lanqiao-individual'] }
      }
    },
    scope: {
      season,
      region: '全国',
      group: '',
      stage: '报名'
    },
    attachments: [],
    relations: [],
    review: { required: false, reasons: [] }
  };
  return items;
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
  const fieldEvidence = {};
  const factRecords = [];
  for (const track of tracks) {
    const trackName = {
      'computer-challenge-digital-media': '数字媒体创新设计赛',
      'computer-challenge-office': 'Office高级应用赛',
      'computer-challenge-programming': '程序设计挑战赛'
    }[track.trackId];
    for (const [field, value] of Object.entries(track.schedule || {})) {
      const dateTokens = [value, value.replace(/-/g, '/')];
      const sentence = text.split(/[。；;\n]/).find((part) =>
        (!trackName || part.includes(trackName)) &&
        dateTokens.some((token) => part.includes(token))) || text;
      fieldEvidence[track.trackId + ':' + field] = {
        kind: 'official-structured',
        locator: (opts.url || SOURCE_URLS.ncccu) + '#structured-schedule',
        label: '官网结构化赛程',
        excerpt: sentence.trim(),
        verification: { status: 'single-source', sourceIds: ['ncccu-2026'] }
      };
      const phase = field === 'registrationEnd' || field === 'registrationStart'
        ? 'registration'
        : field === 'submissionEnd' || field === 'submissionStart'
          ? 'submission'
          : 'competition';
      factRecords.push({
        contestId: 'computer-challenge',
        trackId: track.trackId,
        phase,
        field,
        value,
        evidence: fieldEvidence[track.trackId + ':' + field],
        scope: {
          season: String(seriesYear),
          region: '全国',
          group: '',
          stage: '全部阶段'
        }
      });
    }
  }

  const items = {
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
    fieldEvidence,
    factRecords,
    scope: {
      season: String(seriesYear),
      region: '全国',
      group: '',
      stage: '全部阶段'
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
  return items;
}

function parseGenericHtml(html, options) {
  const opts = options || {};
  const source = opts.sourceDefinition || {};
  const extract = source.extract || {};
  const targets = opts.targets || DEFAULT_TRACK_TARGETS;
  const wholeText = htmlTextWithBreaks(html);
  let bodyText = wholeText;
  if (extract.contentStartRegex) {
    const start = wholeText.search(new RegExp(extract.contentStartRegex, 'i'));
    assert(start >= 0, 'Generic source content start marker was not found.');
    bodyText = wholeText.slice(start);
  }
  if (extract.contentEndRegex) {
    const end = bodyText.search(new RegExp(extract.contentEndRegex, 'i'));
    if (end >= 0) bodyText = bodyText.slice(0, end);
  }
  bodyText = bodyText.replace(/[ \t\f\v]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();

  let title = source.title || '';
  const titleMatch = extract.titleRegex
    ? wholeText.match(new RegExp(extract.titleRegex, 'i'))
    : String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i) ||
      String(html || '').match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (titleMatch) title = titleMatch.groups && titleMatch.groups.title || titleMatch[1] || title;

  let publishedAt = '';
  const publishedMatch = extract.publishedAtRegex
    ? wholeText.match(new RegExp(extract.publishedAtRegex, 'i'))
    : null;
  if (publishedMatch) {
    publishedAt = publishedMatch.groups && publishedMatch.groups.date ||
      publishedMatch[1] || '';
  }

  const factRecords = [];
  const fieldEvidence = {};
  const matches = new Map();
  const reasons = [];
  const metadataOnly = extract.metadataOnly === true;
  const nonStudent = extract.nonStudent === true;
  if (metadataOnly || nonStudent) reasons.push('metadata-only-not-student-schedule');
  for (const [index, rule] of (metadataOnly || nonStudent ? [] : extract.rules || []).entries()) {
    const match = bodyText.match(new RegExp(rule.regex, rule.flags || 'i'));
    if (!match) {
      if (rule.required !== false) reasons.push('generic-rule-missing:' + index);
      continue;
    }
    if (/暂定|拟定|预计|待定|另行通知/.test(match[0])) {
      reasons.push('tentative-date-needs-review:' + index);
      continue;
    }
    const groups = match.groups || {};
    const year = Number(groups.year || extract.year || publishedAt.slice(0, 4));
    const month = Number(groups.month);
    const day = Number(groups.day);
    let value;
    try {
      value = groups.hour
        ? shanghaiDateTime(year, month, day, Number(groups.hour), Number(groups.minute || 0))
        : pureDate(year, month, day);
    } catch (error) {
      reasons.push('generic-date-invalid:' + index);
      continue;
    }
    if (publishedAt && value.slice(0, 10) < publishedAt) {
      reasons.push('schedule-date-before-publication');
      continue;
    }
    const evidence = {
      kind: 'official-notice',
      locator: opts.url + '#generic-rule-' + (index + 1),
      label: source.title || '官方通知',
      excerpt: match[0],
      verification: {
        status: 'single-source',
        sourceIds: [source.id]
      }
    };
    const record = {
      contestId: rule.contestId,
      trackId: rule.trackId,
      phase: rule.phase,
      field: rule.field,
      value,
      evidence,
      scope: Object.assign({}, clone(extract.scope || {}), clone(rule.scope || {}))
    };
    factRecords.push(record);
    fieldEvidence[rule.contestId + ':' + rule.trackId + ':' +
      rule.phase + ':' + rule.field] = evidence;
    matches.set(rule.contestId + ':' + rule.trackId, {
      contestId: rule.contestId,
      trackId: rule.trackId,
      score: 1000,
      reasons: ['configured-generic-rule']
    });
  }
  for (const match of metadataOnly || nonStudent ? [] : extract.matchTargets || []) {
    matches.set(match.contestId + ':' + match.trackId, {
      contestId: match.contestId,
      trackId: match.trackId,
      score: 900,
      reasons: ['configured-document-target']
    });
  }
  const items = {
    sourceId: source.id,
    officialId: extract.officialId || 'official',
    canonicalUrl: opts.url || source.url,
    title,
    publishedAt,
    recordType: 'notice',
    metadataOnly,
    nonStudent,
    documentOnly: extract.documentOnly === true,
    contestId: extract.contestId || (extract.matchTargets || [])[0]?.contestId || '',
    bodyText,
    bodyHtml: String(html || ''),
    facts: {},
    factRecords,
    fieldEvidence,
    explicitMatches: [...matches.values()],
    matches: [...matches.values()],
    scope: clone(extract.scope || {}),
    attachments: extract.attachments === false
      ? []
      : extractAttachments(String(html || ''), { url: opts.url || source.url })
        .filter((attachment) => !Array.isArray(extract.attachmentKinds) ||
          extract.attachmentKinds.includes(attachment.kind)),
    relations: [],
    review: {
      required: reasons.length > 0 || source.tier === 'repost',
      reasons: [...new Set(reasons.concat(
        source.tier === 'repost' ? ['repost-not-independent'] : []
      ))].sort()
    }
  };
  if (!metadataOnly && !nonStudent && extract.bodySchedule === true) {
    const extracted = extractDocumentFacts({
      ...items,
      documents: [{
        locator: opts.url || source.url,
        filename: '公告正文',
        text: bodyText,
      }],
    }, {
      targets,
      defaultYear: extract.year,
      documentFactRegex: extract.documentFactRegex
    });
    items.facts = extracted.facts || {};
    items.factRecords = extracted.factRecords || [];
    items.fieldEvidence = extracted.fieldEvidence || {};
    items.matches = extracted.matches || items.matches;
    items.explicitMatches = extracted.matches || items.explicitMatches;
    items.documentFactReasons = extracted.documentFactReasons || [];
    items.review = extracted.review || items.review;
  }
  return items;
}

function parseSanchuangNotice(record, options) {
  const opts = options || {};
  const source = opts.sourceDefinition || {};
  const extract = source.extract || {};
  assert(record && typeof record === 'object', 'Sanchuang API record must be an object.');
  const noticeId = Number(record.id);
  assert(Number.isInteger(noticeId) && noticeId > 0,
    'Sanchuang API record id is invalid.');
  assert(typeof record.title === 'string' && record.title.trim(),
    'Sanchuang API record title is missing.');
  const publishedAt = String(record.createTime || '').slice(0, 10);
  assert(/^\d{4}-\d{2}-\d{2}$/.test(publishedAt),
    'Sanchuang API record createTime is invalid.');
  const bodyHtml = String(record.content || '');
  const bodyText = htmlText(bodyHtml);
  const canonicalUrl = 'https://www.3chuang.net/#/news-notice-detail/' + noticeId;
  const scope = clone(extract.scope || {
    season: extract.season || source.season || '',
    region: '全国',
    group: '',
    stage: '全部阶段'
  });
  const rules = Array.isArray(extract.noticeRules) ? extract.noticeRules : [];
  const rule = rules.find((item) => Number(item.noticeId) === noticeId);
  const nonStudent = Boolean(rule && rule.nonStudent);
  let metadataOnly = Boolean(rule && rule.metadataOnly);
  const acceptsDocumentFacts = Boolean(
    rule && (rule.downloadDocuments || rule.attachmentsOnly)
  );
  const matches = new Map();
  const reasons = [];
  const factRecords = [];
  const fieldEvidence = {};

  function addMatch(trackId) {
    if (!trackId) return;
    matches.set('sanchuang:' + trackId, {
      contestId: 'sanchuang',
      trackId,
      score: 1200,
      reasons: ['sanchuang-notice-rule']
    });
  }

  if (rule) {
    addMatch(rule.trackId);
    if (nonStudent || metadataOnly || rule.attachmentsOnly) {
      reasons.push(rule.reviewReason || 'official-notice-metadata-only');
    }
    if (rule.field && !nonStudent && !metadataOnly) {
      const match = bodyText.match(new RegExp(rule.regex, rule.flags || 'i'));
      if (!match) {
        reasons.push('official-rule-missing:' + noticeId);
      } else if (/暂定|拟定|预计|待定|另行通知/.test(match[0])) {
        reasons.push('tentative-date-needs-review:' + noticeId);
      } else {
        const groups = match.groups || {};
        const year = Number(groups.year || rule.year ||
          extract.year || publishedAt.slice(0, 4));
        const month = Number(groups.month);
        const day = Number(groups.day);
        let value;
        try {
          value = groups.hour
            ? shanghaiDateTime(year, month, day,
              Number(groups.hour), Number(groups.minute || 0))
            : pureDate(year, month, day);
        } catch (error) {
          reasons.push('official-date-invalid:' + noticeId);
        }
        if (value) {
          const evidence = {
            kind: 'official-notice',
            locator: canonicalUrl,
            label: source.title || '三创赛官网公告',
            excerpt: match[0],
            verification: {
              status: 'single-source',
              sourceIds: [source.id]
            }
          };
          factRecords.push({
            contestId: 'sanchuang',
            trackId: rule.trackId,
            phase: rule.phase,
            field: rule.field,
            value,
            evidence,
            scope: clone(scope)
          });
          fieldEvidence['sanchuang:' + rule.trackId + ':' +
            rule.phase + ':' + rule.field] = evidence;
        }
      }
    }
  } else {
    const universe = [record.title, bodyText].join(' ');
    const edition = (String(record.title || '').match(/第[一二三四五六七八九十百\d]+届/) ||
      bodyText.match(/第[一二三四五六七八九十百\d]+届/) || [])[0] || '';
    if (edition && edition !== '第十七届') {
      metadataOnly = true;
      reasons.push('official-notice-season-mismatch');
    } else if (/国际赛/.test(universe)) {
      addMatch('sanchuang-international');
      reasons.push('international-no-explicit-date');
    } else if (/第十七届/.test(universe)) {
      addMatch('sanchuang-domestic');
      reasons.push('new-official-notice-needs-review');
    }
  }
  if (!factRecords.length && !reasons.length) {
    reasons.push('official-notice-metadata-only');
  }

  const attachments = extractAttachments(bodyHtml, { url: canonicalUrl })
    .slice(0, Number(source.limits && source.limits.maxAttachmentsPerNotice) || 20);
  return {
    sourceId: source.id,
    officialId: '3chuang-notice-' + noticeId,
    canonicalUrl,
    title: record.title.trim(),
    publishedAt,
    recordType: 'notice',
    bodyText,
    bodyHtml,
    metadataOnly,
    nonStudent,
    downloadDocuments: acceptsDocumentFacts,
    facts: {},
    factRecords,
    fieldEvidence,
    explicitMatches: [...matches.values()],
    matches: [...matches.values()],
    scope,
    attachments,
    relations: [],
    review: {
      required: reasons.length > 0,
      reasons: [...new Set(reasons)].sort()
    }
  };
}

async function collectSanchuangApi(options) {
  const opts = options || {};
  const source = opts.sourceDefinition || {};
  assert(source.parser === 'sanchuang-api',
    'Sanchuang API collector requires a sanchuang-api source config.');
  const recentLimit = Math.max(1, Math.min(
    Number(opts.maxDetails || source.limits && source.limits.maxDetails ||
      source.extract && source.extract.recentLimit || 10),
    50
  ));
  const apiUrl = new URL(opts.url || source.url);
  apiUrl.searchParams.set('pageNum', '1');
  apiUrl.searchParams.set('pageSize', String(recentLimit));
  apiUrl.searchParams.set('status', '1');
  const fetched = await fetchText(apiUrl.href, {
    fetch: opts.fetch,
    allowedHosts: source.hosts || [],
    timeoutMs: opts.timeoutMs || source.limits && source.limits.timeoutMs,
    maxBytes: opts.maxBytes || source.limits && source.limits.maxBytes,
    accept: 'application/json'
  });
  let payload;
  try {
    payload = JSON.parse(fetched.text);
  } catch (error) {
    throw new Error('Sanchuang API returned invalid JSON: ' + error.message);
  }
  assert(payload && payload.code === 200, 'Sanchuang API returned a non-200 status.');
  assert(payload.data && Array.isArray(payload.data.records),
    'Sanchuang API response records are missing.');
  const records = payload.data.records.slice(0, recentLimit);
  const items = [];
  const failures = [];
  for (const record of records) {
    try {
      const parsed = parseSanchuangNotice(record, { sourceDefinition: source });
      if (!noticeMatchesFilter(parsed, source.noticeFilter)) continue;
      items.push(await enrichItem(parsed, Object.assign({}, opts, {
        sourceDefinition: source,
        targets: opts.targets || DEFAULT_TRACK_TARGETS,
        attachmentHosts: source.attachmentHosts || [],
        downloadDocuments: parsed.downloadDocuments === true
      })));
    } catch (error) {
      failures.push({
        sourceId: source.id,
        scope: 'record',
        officialId: record && record.id ? '3chuang-notice-' + record.id : '',
        url: apiUrl.href,
        message: error.message
      });
    }
  }
  assert(items.length, 'Sanchuang API did not return any valid notice records.');
  return {
    source: {
      id: source.id,
      status: failures.length ? 'partial' : 'ok',
      pages: 1,
      items: items.length,
      recordsScanned: records.length,
      sourceStatus: 'approved'
    },
    items,
    failures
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
  if (!text) return { facts: {}, fieldEvidence: {}, reasons };
  if (item.recordType !== 'notice' || (item.relations || []).length) {
    reasons.push('complex-correction-needs-review');
    return { facts: {}, fieldEvidence: {}, reasons };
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
      minute: match[6] === undefined ? null : Number(match[6]),
      excerpt: match[0]
    });
  }
  if (!candidates.length) {
    reasons.push('schedule-date-unknown');
    return { facts: {}, fieldEvidence: {}, reasons };
  }
  if (candidates.length > 1) {
    reasons.push('ambiguous-schedule-text');
    return { facts: {}, fieldEvidence: {}, reasons };
  }
  if (trackMatches.length !== 1) {
    reasons.push(trackMatches.length ? 'ambiguous-track' : 'track-unmatched');
    return { facts: {}, fieldEvidence: {}, reasons };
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
    return { facts: {}, fieldEvidence: {}, reasons };
  }
  if (item.publishedAt && value.slice(0, 10) < item.publishedAt) {
    reasons.push('schedule-date-before-publication');
    return { facts: {}, fieldEvidence: {}, reasons };
  }

  const field = scheduleFieldForLabel(candidate.label);
  const facts = {};
  if (field === 'examDate' && candidate.hour !== null) facts.examStart = value;
  else facts[field] = value;
  const factName = Object.keys(facts)[0];
  const fieldEvidence = {
    [factName]: {
      kind: 'official-notice',
      locator: 'notice:' + (item.officialId || item.canonicalUrl) + '#body',
      label: item.title || '官方公告正文',
      excerpt: candidate.excerpt,
      verification: { status: 'single-source', sourceIds: [item.sourceId] }
    }
  };
  return { facts, fieldEvidence, reasons };
}

const DOCUMENT_DATE_RE = new RegExp(
  '(?<year>\\d{4})\\s*(?:年|-)\\s*(?<month>\\d{1,2})\\s*(?:月|-)\\s*' +
  '(?<day>\\d{1,2})\\s*日?' +
  '(?:\\s*(?:北京时间\\s*)?(?<hour>\\d{1,2})\\s*[:：]\\s*(?<minute>\\d{2}))?',
  'g'
);

function documentDateValue(match) {
  const groups = match.groups;
  if (!groups || !groups.year || !groups.month || !groups.day) return '';
  try {
    return groups.hour
      ? shanghaiDateTime(
        Number(groups.year),
        Number(groups.month),
        Number(groups.day),
        Number(groups.hour),
        Number(groups.minute)
      )
      : pureDate(Number(groups.year), Number(groups.month), Number(groups.day));
  } catch (error) {
    return '';
  }
}

function documentScheduleSemantics(text) {
  const value = String(text || '');
  const semantics = [];
  if (/(?:报名|注册)(?:时间|日期|阶段|通道|系统开放|开始|启动|截止)|(?:截止|截至|结束).{0,12}(?:报名|注册)|(?:报名|注册).{0,12}(?:截止|截至|结束|开始|启动)|提交.{0,12}报名表|报名表.{0,12}(?:截止|截至|结束)|注册.{0,30}报名|报名参赛|报名\\s*\\d{1,2}月/.test(value)) {
    semantics.push('registration');
  }
  if (/(?:作品|材料|方案|参赛作品|成果).{0,30}(?:提交|上传)(?:时间|日期|截止|开始|阶段)?|(?:提交|上传).{0,30}(?:作品|材料|方案|参赛作品|成果)|(?:截止|截至|结束).{0,12}(?:作品|材料|方案|参赛作品|成果).{0,12}(?:提交|上传)/.test(value)) {
    semantics.push('submission');
  }
  if (/(?:考试|比赛|竞赛|决赛|国赛|赛)(?:时间|日期|日程|赛程|安排)|第[一二三四五六七八九十\d]+场(?:时间|日期)?|(?:于|在).{0,30}(?:举行|举办|开赛|进行)|(?:考试|比赛).{0,8}(?:开始|结束)|比赛.{0,16}\d{4}(?:年|-)|开赛/.test(value)) {
    semantics.push('exam');
  }
  return semantics;
}

function documentFieldsForSentence(text) {
  const fields = [];
  const range = /(?:\d{1,2}月\d{1,2}日|\d{4}年\d{1,2}月\d{1,2}日)[^。；\n]{0,40}[至到—–~～-][^。；\n]{0,40}(?:(?:\d{4}年)?(?:\d{1,2}月)?\d{1,2}日)/.test(text);
  for (const semantic of documentScheduleSemantics(text)) {
    if (semantic === 'registration') {
      if (range) fields.push('registrationStart', 'registrationEnd');
      else if (/截止|截至|结束/.test(text)) fields.push('registrationEnd');
      else if (/开始|启动|开放/.test(text)) fields.push('registrationStart');
      else if (/报名时间|报名日期|注册时间|注册日期/.test(text)) fields.push('registrationStart', 'registrationEnd');
    } else if (semantic === 'submission') {
      if (range) fields.push('submissionStart', 'submissionEnd');
      else if (/截止|截至|结束/.test(text)) fields.push('submissionEnd');
      else if (/开始/.test(text)) fields.push('submissionStart');
      else if (/提交时间|提交日期/.test(text)) fields.push('submissionStart', 'submissionEnd');
    } else if (semantic === 'exam') {
      if (range) fields.push('examStart', 'examEnd');
      else if (/开始/.test(text)) fields.push('examStart');
      else if (/结束/.test(text)) fields.push('examEnd');
      else fields.push('examDate');
    }
  }
  return [...new Set(fields)];
}

function documentSentenceSemanticCount(text) {
  return documentScheduleSemantics(text).length;
}

function documentSentenceRejectedByContext(text) {
  return /取消|不(?:再)?(?:在[^，。；]*)?举行|不在[^，。；]*举行|延期|另行通知|未定|待定|原定/.test(text);
}

function normalizeScheduleText(value) {
  return String(value || '')
    .replace(/([\p{Script=Han}])\s+(?=[\p{Script=Han}])/gu, '$1')
    .replace(/(\d)\s+(?=\d)/g, '$1')
    .replace(/(\d)\s*(年|月|日)/g, '$1$2')
    .replace(/(年|月|日)\s*(\d)/g, '$1$2')
    .replace(/(\d)\s*([:：])\s*(\d)/g, '$1$2$3')
    .replace(/竞[骝骜骞赘]/g, '竞赛')
    .replace(/韶赛/g, '竞赛');
}

function documentPieces(document) {
  function ocrPiece(entry) {
    return {
      text: entry.text,
      image: entry.image,
      locator: entry.locator || document.locator + '#image=' + encodeURIComponent(entry.image),
      extraction: 'ocr'
    };
  }
  if (Array.isArray(document.pages) && document.pages.length) {
    return document.pages.filter((page) => page.text).map((page) => ({
      text: page.text,
      page: Number(page.page),
      locator: document.locator + '#page=' + Number(page.page),
      extraction: page.textSource === 'ocr' ? 'ocr' : 'rule'
    }));
  }
  if (Array.isArray(document.paragraphs) && document.paragraphs.length) {
    const paragraphs = document.paragraphs.filter((paragraph) => paragraph.text).map((paragraph) => ({
      text: paragraph.text,
      paragraph: Number(paragraph.paragraph),
      locator: document.locator + '#paragraph=' + Number(paragraph.paragraph),
      extraction: 'rule'
    }));
    return paragraphs.concat((document.ocr || []).filter((entry) => entry.text).map(ocrPiece));
  }
  if (Array.isArray(document.ocr) && document.ocr.length) {
    return document.ocr.filter((entry) => entry.text).map(ocrPiece);
  }
  return document.text ? [{
    text: document.text,
    locator: document.locator,
    extraction: 'rule'
  }] : [];
}

function extractDocumentFacts(item, options) {
  const opts = options || {};
  const targets = opts.targets || DEFAULT_TRACK_TARGETS;
  const defaultYear = String(opts.defaultYear || '').match(/^(?:19|20)\d{2}$/)
    ? String(opts.defaultYear)
    : '';
  const documentFactRegex = opts.documentFactRegex
    ? new RegExp(opts.documentFactRegex, 'i')
    : null;
  const next = clone(item);
  if (next.nonStudent === true || next.metadataOnly === true) return next;
  const matchedKeys = new Set((next.matches || []).map((match) =>
    match.contestId + ':' + match.trackId));
  const allowedTargets = matchedKeys.size
    ? targets.filter((target) => matchedKeys.has(target.contestId + ':' + target.trackId))
    : targets;
  const records = new Map();
  const fieldEvidence = {};
  const reasons = [];
  for (const document of next.documents || []) {
    for (const piece of documentPieces(document)) {
        const sentences = String(piece.text || '')
        .split(/[。；;\n]+/)
        .map((value) => normalizeScheduleText(value).trim())
        .filter(Boolean);
      for (const sentence of sentences) {
        if (documentFactRegex && !documentFactRegex.test(sentence)) continue;
        if (documentSentenceSemanticCount(sentence) > 1) {
          reasons.push('document-sentence-multiple-semantics');
          continue;
        }
        if (documentSentenceRejectedByContext(sentence)) {
          reasons.push('document-date-invalid-context');
          continue;
        }
        const fields = documentFieldsForSentence(sentence);
        if (!fields.length) continue;
        DOCUMENT_DATE_RE.lastIndex = 0;
        let dateMatches = Array.from(sentence.matchAll(DOCUMENT_DATE_RE));
        if (!dateMatches.length) {
          const monthDays = Array.from(sentence.matchAll(
            /(?<!\d)(?<month>\d{1,2})月(?<day>\d{1,2})日/g
          ));
          const years = Array.from(sentence.matchAll(/(?<!\d)(?<year>\d{4})年/g));
          if (monthDays.length && (years.length || defaultYear)) {
            const firstIndex = monthDays[0].index || 0;
            const nearest = years
              .filter((match) => (match.index || 0) <= firstIndex)
              .sort((left, right) => (right.index || 0) - (left.index || 0))[0] ||
              years[0];
            const year = nearest?.groups?.year || defaultYear;
            dateMatches = monthDays.map((match) => ({
              0: match[0],
              index: match.index,
              groups: {
                year,
                month: match.groups.month,
                day: match.groups.day
              }
            }));
          }
        }
        if (dateMatches.length) {
          const yearMatches = Array.from(sentence.matchAll(/(?<!\d)(?<year>\d{4})年/g));
          const occupied = dateMatches.map((match) => ({
            start: match.index || 0,
            end: (match.index || 0) + match[0].length
          }));
          const extraMonthDays = Array.from(sentence.matchAll(
            /(?<!\d)(?<month>\d{1,2})月(?<day>\d{1,2})日/g
          )).filter((match) => {
            const index = match.index || 0;
            return !occupied.some((range) => index >= range.start && index < range.end);
          });
          for (const match of extraMonthDays) {
            const index = match.index || 0;
            const nearest = yearMatches
              .filter((year) => (year.index || 0) <= index)
              .sort((left, right) => (right.index || 0) - (left.index || 0))[0] ||
              yearMatches[0];
            const year = nearest?.groups?.year || defaultYear;
            if (!year) continue;
            const record = {
              0: match[0],
              index,
              groups: {
                year,
                month: match.groups.month,
                day: match.groups.day
              }
            };
            if (documentDateValue(record)) dateMatches.push(record);
          }
          dateMatches.sort((left, right) => (left.index || 0) - (right.index || 0));
        }
        if (!dateMatches.length) {
          if (/\d{1,2}月\d{1,2}日/.test(sentence) && !/\d{4}/.test(sentence)) {
            reasons.push('document-date-year-missing');
          }
          continue;
        }
        if (dateMatches.length === 1 && /至|到|—|–|~|～|-/.test(sentence)) {
          const first = dateMatches[0];
          const tail = sentence.slice((first.index || 0) + first[0].length);
          const omitted = tail.match(
            /^\s*(?:至|到|—|–|~|～|-)\s*(?:(\d{4})\s*年\s*)?(?:(\d{1,2})\s*月\s*)?(\d{1,2})\s*日?/
          );
          if (omitted) {
            const groups = first.groups || {};
            const year = omitted[1] || groups.year;
            const month = omitted[2] || groups.month;
            const day = omitted[3];
            const synthetic = {
              groups: {
                year,
                month,
                day,
                hour: groups.hour,
                minute: groups.minute
              }
            };
            const value = documentDateValue(synthetic);
            if (value) {
              dateMatches = dateMatches.concat([{
                ...first,
                index: (first.index || 0) + first[0].length,
                groups: synthetic.groups
              }]);
            }
          }
        }
        const values = dateMatches.map(documentDateValue).filter(Boolean);
        if (!values.length) {
          reasons.push('document-date-invalid');
          continue;
        }
        const sentenceTracks = matchTracks({
          title: next.title,
          bodyText: sentence,
          scope: next.scope
        }, allowedTargets);
        const trackMatches = sentenceTracks.length ? sentenceTracks :
          (next.matches || []).length === 1 ? next.matches : [];
        if (trackMatches.length !== 1) {
          reasons.push(trackMatches.length ? 'document-track-ambiguous' : 'document-track-unmatched');
          continue;
        }
        let fieldValues;
        if (values.length === 1) {
          fieldValues = fields.length === 2 ? [] : [[fields[0], values[0]]];
          if (!fieldValues.length) {
            reasons.push('document-range-ambiguous');
            continue;
          }
        } else if (values.length === 2 && fields.length === 2 &&
            /至|到|—|–|~|～|-/.test(sentence)) {
          fieldValues = [[fields[0], values[0]], [fields[1], values[1]]];
        } else {
          reasons.push('document-range-ambiguous');
          continue;
        }
        for (const [field, value] of fieldValues) {
          const phase = field === 'registrationStart' || field === 'registrationEnd'
            ? 'registration'
            : field === 'submissionStart' || field === 'submissionEnd'
              ? 'submission'
              : /国赛|全国决赛|总决赛/.test(sentence) ? 'national' : 'competition';
          const key = trackMatches[0].contestId + ':' + trackMatches[0].trackId +
            ':' + phase + ':' + field;
          const evidence = {
            kind: piece.extraction === 'ocr' ? 'ocr' : 'official-document',
            locator: piece.locator,
            label: document.filename || '官方文档',
            excerpt: sentence.slice(0, 1000),
            extraction: piece.extraction,
            verified: true,
            page: piece.page || undefined,
            paragraph: piece.paragraph || undefined,
            image: piece.image || undefined,
            verification: {
              status: 'single-source',
              sourceIds: [next.sourceId]
            }
          };
          if (!records.has(key)) records.set(key, []);
          records.get(key).push({
            contestId: trackMatches[0].contestId,
            trackId: trackMatches[0].trackId,
            phase,
            field,
            value,
            evidence,
            scope: clone(next.scope || {})
          });
        }
      }
    }
  }
  const factRecords = [];
  for (const [key, entries] of records) {
    const values = new Set(entries.map((entry) => entry.value));
    if (values.size !== 1) {
      reasons.push('document-fact-conflict:' + key);
      continue;
    }
    const record = entries[0];
    factRecords.push(record);
    fieldEvidence[key] = record.evidence;
  }
  const existingByKey = new Map((next.factRecords || []).map((record) => [
    record.contestId + ':' + record.trackId + ':' + record.phase + ':' + record.field,
    record
  ]));
  let mergedRecords = (next.factRecords || []).slice();
  const conflictedKeys = new Set();
  for (const record of factRecords) {
    const key = record.contestId + ':' + record.trackId + ':' + record.phase + ':' + record.field;
    const existing = existingByKey.get(key);
    if (conflictedKeys.has(key)) continue;
    if (existing) {
      if (String(existing.value) === String(record.value)) continue;
      reasons.push('document-fact-conflict:' + key);
      conflictedKeys.add(key);
      mergedRecords = mergedRecords.filter((entry) =>
        entry.contestId + ':' + entry.trackId + ':' + entry.phase + ':' + entry.field !== key);
      delete fieldEvidence[key];
      continue;
    }
    existingByKey.set(key, record);
    mergedRecords.push(record);
  }
  next.factRecords = mergedRecords;
  const matchMap = new Map((next.matches || []).map((match) => [
    match.contestId + ':' + match.trackId,
    match
  ]));
  for (const record of next.factRecords || []) {
    matchMap.set(record.contestId + ':' + record.trackId, {
      contestId: record.contestId,
      trackId: record.trackId,
      score: 1000,
      reasons: ['document-rule-fact']
    });
  }
  next.matches = [...matchMap.values()];
  next.fieldEvidence = Object.assign({}, next.fieldEvidence || {}, fieldEvidence);
  next.documentFactReasons = [...new Set(reasons)].sort();
  if (next.documentFactReasons.length) {
    next.review = next.review || { required: false, reasons: [] };
    next.review.reasons = [...new Set((next.review.reasons || [])
      .concat(next.documentFactReasons))].sort();
    next.review.required = true;
  }
  return next;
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
  for (const match of body.matchAll(
    /<input\b[^>]*\bvalue=["']([^"']+)["'][^>]*>/gi
  )) {
    const url = absoluteHttpUrl(decodeEntities(match[1]), opts.url || 'https://www.ncccu.org.cn/');
    const kind = attachmentKind(url);
    if (!url || !kind) continue;
    let filename = url.split('/').pop() || '';
    try {
      filename = decodeURIComponent(filename);
    } catch (error) {
      filename = url.split('/').pop() || '';
    }
    values.push({
      url,
      filename,
      title: '',
      kind
    });
  }
  for (const image of parseImages(body)) {
    if (/fileTypeImages|static\/index\/images|\/theme\/[^/]+\/image\/|\/(?:tpl|template)\/|footer|header|banner|qrcode|weixin|weibo|xiaohongshu|(?:^|[/_.-])(?:logo|loading|icon|dot|spacer|arrow|beian)(?:[/_.-]|$)/i.test(image.src)) continue;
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
  const targets = opts.targets || DEFAULT_TRACK_TARGETS;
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
    matchTracks(items, targets)
  );
  items.facts = schedule.facts;
  items.fieldEvidence = schedule.fieldEvidence || {};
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

function isLegacyTlsError(error) {
  const cause = error && error.cause;
  const code = error && (error.code || cause && cause.code);
  const message = String(error && (error.message || cause && cause.message) || '');
  return code === 'ERR_SSL_UNSAFE_LEGACY_RENEGOTIATION_DISABLED' ||
    /unsafe legacy renegotiation disabled/i.test(message);
}

function legacyHttpsFetch(url, options) {
  const opts = options || {};
  return new Promise((resolve, reject) => {
    const request = https.get(url, {
      headers: opts.headers || {},
      secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      response.on('error', reject);
      response.on('end', () => {
        const body = Buffer.concat(chunks);
        const status = Number(response.statusCode || 0);
        resolve({
          url,
          status,
          ok: status >= 200 && status < 300,
          headers: {
            get: (name) => String(response.headers[String(name).toLowerCase()] || '')
          },
          text: async () => body.toString('utf8'),
          arrayBuffer: async () => body.buffer.slice(
            body.byteOffset,
            body.byteOffset + body.byteLength
          )
        });
      });
    });
    request.setTimeout(opts.timeoutMs || REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error('legacy TLS request timed out'));
    });
    request.on('error', reject);
  });
}

async function fetchWithLegacyFallback(fetchImpl, url, init, timeoutMs) {
  try {
    return await fetchImpl(url, init);
  } catch (error) {
    if (!isLegacyTlsError(error) || !/^https:/i.test(url)) throw error;
    return legacyHttpsFetch(url, {
      headers: init && init.headers,
      timeoutMs
    });
  }
}

function approvedUrl(value, allowedHosts, options) {
  const opts = options || {};
  let url;
  try {
    url = new URL(value);
  } catch (error) {
    throw new Error('Invalid source URL: ' + value);
  }
  assert(url.protocol === 'https:' || (url.protocol === 'http:' && opts.allowInsecureHttp === true),
    'Source URL must use HTTPS unless allowInsecureHttp is enabled: ' + url.href);
  assert(!url.username && !url.password, 'Source URL must not contain credentials.');
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  assert(allowedHosts.map((host) => String(host).toLowerCase()).includes(hostname),
    'Source URL uses an unapproved host: ' + url.hostname);
  assert(hostname !== 'localhost' && !/\.(?:local|internal)$/i.test(hostname),
    'Source URL must not target a local host.');
  if (net.isIP(hostname)) {
    const privateIpv4 = /^(?:10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;
    const privateIpv6 = /^(?:::1|fc|fd|fe80)/i;
    assert(!privateIpv4.test(hostname) && !privateIpv6.test(hostname),
      'Source URL must not target a private IP address.');
  }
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

async function responseBuffer(response, url, maxBytes) {
  const declaredLength = Number(headerValue(response, 'content-length'));
  assert(!declaredLength || declaredLength <= maxBytes, 'Source response is too large: ' + url);
  if (typeof response.arrayBuffer === 'function') {
    const value = Buffer.from(await response.arrayBuffer());
    assert(value.length <= maxBytes, 'Source response exceeded the byte limit: ' + url);
    return value;
  }
  if (typeof response.text === 'function') {
    const value = Buffer.from(await response.text());
    assert(value.length <= maxBytes, 'Source response exceeded the byte limit: ' + url);
    return value;
  }
  throw new Error('Source response does not expose bytes: ' + url);
}

async function fetchBinary(url, options) {
  const opts = options || {};
  const fetchImpl = opts.fetch || globalThis.fetch;
  assert(typeof fetchImpl === 'function', 'A fetch implementation is required.');
  const allowedHosts = opts.allowedHosts || [];
  assert(allowedHosts.length, 'Allowed hosts are required for source fetching.');
  const maxBytes = opts.maxBytes || MAX_SOURCE_BYTES;
  const timeoutMs = opts.timeoutMs || REQUEST_TIMEOUT_MS;
  const maxAttempts = Math.max(1, Number(opts.fetchAttempts) || 2);
  const retryDelayMs = Math.max(0, Number(opts.retryDelayMs) || 250);
  const allowInsecureHttp = opts.allowInsecureHttp === true ||
    Boolean(opts.sourceDefinition && opts.sourceDefinition.allowInsecureHttp === true);
  let currentUrl = approvedUrl(url, allowedHosts, { allowInsecureHttp });
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchWithLegacyFallback(fetchImpl, currentUrl, {
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': opts.userAgent || 'zyyc-notice-collector/1.0 (+https://git.zyyc.cc/)',
            Accept: opts.accept || 'application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*,*/*',
            ...(opts.referer ? { Referer: opts.referer } : {})
          }
        }, timeoutMs);
        assert(response, 'Empty response for ' + currentUrl);
        const status = Number(response.status || 0);
        if (status >= 300 && status < 400) {
          const location = headerValue(response, 'location');
          assert(location, 'Redirect has no location: ' + currentUrl);
          currentUrl = approvedUrl(new URL(location, currentUrl).href, allowedHosts, { allowInsecureHttp });
          break;
        }
        assert(response.ok !== false && status >= 200 && status < 300,
          'Request failed for ' + currentUrl + ': HTTP ' + status);
        const finalUrl = response.url ? approvedUrl(response.url, allowedHosts, { allowInsecureHttp }) : currentUrl;
        const data = await responseBuffer(response, finalUrl, maxBytes);
        return {
          url: finalUrl,
          status,
          data,
          contentType: headerValue(response, 'content-type').split(';')[0].trim().toLowerCase(),
          headers: response.headers
        };
      } catch (error) {
        if (attempt >= maxAttempts) throw error;
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new Error('Too many redirects for ' + url);
}

function aiImages(documentRecords) {
  const images = [];
  for (const document of documentRecords || []) {
    for (const image of document.embeddedImages || []) {
      if (!image.path || !fs.existsSync(image.path) ||
          images.length >= 8 || image.size > 4 * 1024 * 1024) continue;
      images.push(Object.assign({}, image, {
        id: document.id + ':' + image.id,
        bytes: fs.readFileSync(image.path)
      }));
    }
  }
  return images;
}

async function inspectDownloadedDocument(attachment, buffer, options) {
  const opts = options || {};
  const artifactRoot = opts.artifactRoot || path.join(
    process.cwd(),
    '.cache',
    'notices',
    'raw'
  );
  const kind = documents.contentKind(
    attachment.contentType,
    attachment.filename,
    attachment.url,
    buffer
  );
  let inspection = {
    kind,
    text: '',
    pages: [],
    paragraphs: [],
    embeddedImages: []
  };
  const documentRecord = {
    id: 'attachment-' + documents.sha256(Buffer.from(attachment.url)).slice(0, 12),
    kind,
    locator: attachment.url,
    filename: attachment.filename,
    path: attachment.path || '',
    contentType: attachment.contentType || '',
    digest: attachment.digest,
    size: attachment.size,
    text: '',
    pages: [],
    embeddedImages: []
  };
  try {
    if (kind === 'pdf') {
      assert(attachment.path, 'PDF artifact path is missing.');
      const extracted = await documents.extractPdfWithPoppler(attachment.path, {
        maxPages: opts.maxPdfPages,
        maxOcrPages: opts.maxOcrPages,
        dpi: opts.ocrDpi,
        maxPagePixels: opts.maxOcrPagePixels,
        maxTotalPixels: opts.maxOcrTotalPixels,
        maxBytes: opts.maxAttachmentBytes,
        timeoutMs: opts.timeoutMs,
        pdfinfoCommand: opts.pdfinfoCommand,
        pdftotextCommand: opts.pdftotextCommand,
        pdftoppmCommand: opts.pdftoppmCommand,
        artifactRoot,
        sourceId: opts.sourceId,
        locator: attachment.url,
        ocr: Boolean(opts.ocr),
        runOcr: opts.runOcr,
        ocrOptions: opts.ocrOptions || {
          timeoutMs: opts.timeoutMs,
          maxBytes: opts.maxAttachmentBytes
        }
      });
      documentRecord.text = extracted.text;
      documentRecord.pages = extracted.pages;
      documentRecord.ocr = extracted.ocr || [];
      documentRecord.renderedPages = extracted.renderedPages || [];
      documentRecord.extraction = 'poppler';
      documentRecord.pagination = extracted.pagination;
      documentRecord.pageCount = extracted.pageCount;
      documentRecord.unreadablePages = extracted.unreadablePages || [];
      if (!documents.usefulExtractedText(documentRecord.text)) {
        documentRecord.reviewReason = 'pdf-text-unreadable';
      } else if (documentRecord.unreadablePages.length) {
        documentRecord.reviewReason = 'pdf-page-unreadable';
      }
    } else {
      inspection = documents.inspectDocument(buffer, {
        contentType: attachment.contentType,
        filename: attachment.filename,
        url: attachment.url,
        artifactRoot,
        sourceId: opts.sourceId,
        locator: attachment.url
      });
      documentRecord.text = inspection.text || '';
      documentRecord.pages = inspection.pages || [];
      documentRecord.paragraphs = inspection.paragraphs || [];
      documentRecord.embeddedImages = inspection.embeddedImages || [];
    }
    if (attachment.path) {
      for (const image of documentRecord.embeddedImages || []) {
        if (image.bytes) {
          image.path = documents.writeArtifact(
            artifactRoot,
            path.join('documents', documents.safeName(opts.sourceId || 'source'),
              image.id + '-' + image.filename),
            image.bytes
          );
          delete image.bytes;
        }
      }
    }
    if (kind === 'image' && attachment.path) {
      documentRecord.embeddedImages.push({
        id: 'official-image',
        filename: attachment.filename,
        kind: 'image',
        contentType: attachment.contentType,
        digest: attachment.digest,
        size: attachment.size,
        path: attachment.path
      });
    }
    if (opts.ocr && kind !== 'pdf') {
      const imageInputs = documentRecord.embeddedImages
        .filter((image) => image.path)
        .slice(0, opts.maxOcrImages || 8);
      const ocr = [];
      for (const image of imageInputs) {
        const text = await (opts.runOcr || documents.runOcr)(image.path, opts.ocrOptions);
        if (documents.usefulExtractedText(text)) {
          ocr.push({
            image: image.id + ':' + image.filename,
            text,
            locator: attachment.url + '#image=' + encodeURIComponent(image.id)
          });
        }
      }
      if (ocr.length) {
        documentRecord.ocr = ocr;
        documentRecord.extraction = documentRecord.text ? 'mixed' : 'ocr';
        documentRecord.text = [documentRecord.text]
          .concat(ocr.map((entry) => entry.text))
          .filter(Boolean)
          .join('\n\n');
      }
    }
    if (!documentRecord.reviewReason && !documents.usefulExtractedText(documentRecord.text)) {
      documentRecord.reviewReason = kind === 'image' ? 'image-text-unreadable' : 'document-text-unreadable';
    }
  } catch (error) {
    documentRecord.extractionError = ai.safeMessage(error.message);
    documentRecord.reviewReason = 'document-parse-failed';
  }
  return documentRecord;
}

async function hydrateItemDocuments(item, options) {
  const opts = options || {};
  if (!opts.downloadDocuments || opts.preserveExisting) return item;
  const digestCache = normalizeDocumentDigestCache(opts.documentDigests);
  const attachments = (item.attachments || []).slice(
    0,
    opts.maxAttachmentsPerNotice || 20
  );
  const documentRecords = [];
  let downloadAttempts = 0;
  let downloadFailures = 0;
  for (const attachment of attachments) {
    if (!['pdf', 'docx', 'image', 'file'].includes(attachment.kind)) continue;
    if (attachment.safe === false) continue;
    downloadAttempts += 1;
    try {
      const binaryOptions = {
        fetch: opts.fetch,
        allowedHosts: opts.attachmentHosts || [],
        allowInsecureHttp: opts.allowInsecureHttp === true ||
          opts.sourceDefinition?.allowInsecureHttp === true,
        maxBytes: opts.maxAttachmentBytes || 20 * 1024 * 1024,
        timeoutMs: opts.timeoutMs
      };
      let fetched;
      try {
        fetched = await fetchBinary(attachment.url, binaryOptions);
      } catch (error) {
        if (binaryOptions.allowInsecureHttp && /^https:\/\//i.test(attachment.url)) {
          fetched = await fetchBinary(
            attachment.url.replace(/^https:\/\//i, 'http://'),
            binaryOptions
          );
        } else {
          throw error;
        }
      }
      const parsed = path.posix.parse(attachment.filename || '');
      const kind = documents.contentKind(
        fetched.contentType,
        parsed.ext || '',
        fetched.url,
        fetched.data
      );
      const artifactRoot = opts.artifactRoot || path.join(
        process.cwd(),
        '.cache',
        'notices',
        'raw'
      );
      const target = documents.artifactPath(
        artifactRoot,
        item.sourceId,
        fetched.url,
        attachment.filename || path.posix.basename(new URL(fetched.url).pathname),
        kind
      );
      documents.writeArtifact(artifactRoot, target, fetched.data);
      const stored = Object.assign({}, attachment, {
        safe: true,
        downloaded: true,
        contentType: fetched.contentType,
        digest: documents.sha256(fetched.data),
        size: fetched.data.length,
        path: target
      });
      Object.assign(attachment, stored);
      if (['pdf', 'docx', 'image', 'text'].includes(kind)) {
        const urlKey = documentUrlKey(attachment.url);
        const cachedDigest = digestCache.byUrl.get(urlKey);
        const unchangedDocument = ['pdf', 'docx', 'image', 'text'].includes(kind) &&
          (cachedDigest === attachment.digest ||
            digestCache.digests.has(attachment.digest));
        if (unchangedDocument) {
          attachment.extraction = 'unchanged';
          documentRecords.push({
            id: 'attachment-' + attachment.digest.slice(0, 12),
            kind,
            locator: attachment.url,
            filename: attachment.filename,
            path: attachment.path || '',
            contentType: attachment.contentType || '',
            digest: attachment.digest,
            size: attachment.size,
            text: '',
            pages: [],
            embeddedImages: [],
            extraction: 'unchanged',
            skipped: true
          });
          digestCache.byUrl.set(urlKey, attachment.digest);
          digestCache.digests.add(attachment.digest);
          continue;
        }
        const inspected = await inspectDownloadedDocument(attachment, fetched.data, {
          artifactRoot,
          sourceId: item.sourceId,
          ocr: Boolean(opts.ocr),
          maxPdfPages: opts.maxPdfPages,
          maxOcrPages: opts.maxOcrPages,
          maxOcrImages: opts.maxOcrImages,
          ocrDpi: opts.ocrDpi,
          maxOcrPagePixels: opts.maxOcrPagePixels,
          maxOcrTotalPixels: opts.maxOcrTotalPixels,
          maxAttachmentBytes: opts.maxAttachmentBytes,
          timeoutMs: opts.timeoutMs,
          pdfinfoCommand: opts.pdfinfoCommand,
          pdftotextCommand: opts.pdftotextCommand,
          pdftoppmCommand: opts.pdftoppmCommand,
          runOcr: opts.runOcr,
          ocrOptions: opts.ocrOptions || {
            timeoutMs: opts.timeoutMs,
            maxBytes: opts.maxAttachmentBytes
          }
        });
        const parsedSuccessfully = !inspected.extractionError && !inspected.reviewReason;
        attachment.extraction = parsedSuccessfully ? inspected.extraction || kind : 'failed';
        documentRecords.push(inspected);
        if (parsedSuccessfully) {
          digestCache.byUrl.set(urlKey, attachment.digest);
          digestCache.digests.add(attachment.digest);
        }
      }
    } catch (error) {
      attachment.downloadError = ai.safeMessage(error.message);
      downloadFailures += 1;
    }
  }
  const next = clone(item);
  next.documents = documentRecords;
  const parseFailures = documentRecords.filter((document) =>
    document.extractionError).length;
  const documentReviewReasons = documentRecords
    .map((document) => document.reviewReason)
    .filter(Boolean);
  if (downloadAttempts > 0 && downloadFailures === downloadAttempts) {
    next.review = next.review || { required: false, reasons: [] };
    next.review.reasons = [...new Set((next.review.reasons || [])
      .concat('document-download-failed'))].sort();
    next.review.required = true;
  }
  if (parseFailures || documentReviewReasons.length) {
    next.review = next.review || { required: false, reasons: [] };
    next.review.reasons = [...new Set((next.review.reasons || [])
      .concat('document-parse-failed')
      .concat(documentReviewReasons))].sort();
    next.review.required = true;
  }
  return next;
}

async function enrichItem(item, options) {
  const opts = options || {};
  let next = clone(item);
  if (opts.extractDocuments !== false) {
    next = await hydrateItemDocuments(next, opts);
  }
  const extractOptions = opts.sourceDefinition?.extract || {};
  if (extractOptions.bodySchedule !== false) {
    next = extractDocumentFacts(next, {
      targets: opts.targets || DEFAULT_TRACK_TARGETS,
      defaultYear: extractOptions.year,
      documentFactRegex: extractOptions.documentFactRegex
    });
  }
  const hasStructuredFacts = (next.factRecords || []).length ||
    Object.keys(next.facts || {}).some((field) =>
      /^(?:registration|submission|exam)(?:Start|End|Date)?$/.test(field));
  const acceptsStudentFacts = next.metadataOnly !== true && next.nonStudent !== true;
  if (opts.aiExtractor && !hasStructuredFacts && acceptsStudentFacts) {
    const result = await opts.aiExtractor(next, {
      images: aiImages(next.documents || [])
    });
    if (result && result.item) next = result.item;
  } else if (opts.aiEnabled && !hasStructuredFacts && acceptsStudentFacts) {
    const result = await ai.enrichItemWithAi(next, {
      endpoint: opts.aiEndpoint,
      apiKey: opts.aiApiKey,
      model: opts.aiModel,
      allowedHosts: opts.aiAllowedHosts,
      targets: opts.targets || DEFAULT_TRACK_TARGETS,
      scopes: opts.sourceConfig && opts.sourceConfig.scopes
    });
    if (result && result.item) next = result.item;
  }
  if (next.documentOnly === true && !(next.factRecords || []).length &&
      !Object.keys(next.facts || {}).some((field) =>
        /^(?:registration|submission|exam)(?:Start|End|Date)?$/.test(field))) {
    next.metadataOnly = true;
    next.facts = {};
    next.fieldEvidence = {};
    next.matches = [];
    next.explicitMatches = [];
    next.review = next.review || { required: false, reasons: [] };
    next.review.required = true;
    next.review.reasons = [...new Set((next.review.reasons || [])
      .concat('official-document-without-confirmed-schedule'))].sort();
  }
  return next;
}

async function fetchText(url, options) {
  const opts = options || {};
  const fetchImpl = opts.fetch || globalThis.fetch;
  assert(typeof fetchImpl === 'function', 'A fetch implementation is required.');
  const allowedHosts = opts.allowedHosts || [];
  assert(allowedHosts.length, 'Allowed hosts are required for source fetching.');
  const maxBytes = opts.maxBytes || MAX_SOURCE_BYTES;
  const timeoutMs = opts.timeoutMs || REQUEST_TIMEOUT_MS;
  const maxAttempts = Math.max(1, Number(opts.fetchAttempts) || 2);
  const retryDelayMs = Math.max(0, Number(opts.retryDelayMs) || 250);
  const allowInsecureHttp = opts.allowInsecureHttp === true ||
    Boolean(opts.sourceDefinition && opts.sourceDefinition.allowInsecureHttp === true);
  let currentUrl = approvedUrl(url, allowedHosts, { allowInsecureHttp });

  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchWithLegacyFallback(fetchImpl, currentUrl, {
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': opts.userAgent || 'zyyc-notice-collector/1.0 (+https://git.zyyc.cc/)',
            Accept: opts.accept || 'text/html,application/xhtml+xml',
            ...(opts.referer ? { Referer: opts.referer } : {})
          }
        }, timeoutMs);
        assert(response, 'Empty response for ' + currentUrl);
        const status = Number(response.status || 0);
        if (status >= 300 && status < 400) {
          const location = headerValue(response, 'location');
          assert(location, 'Redirect has no location: ' + currentUrl);
          currentUrl = approvedUrl(new URL(location, currentUrl).href, allowedHosts, { allowInsecureHttp });
          break;
        }
        assert(response.ok !== false && status >= 200 && status < 300,
          'Request failed for ' + currentUrl + ': HTTP ' + status);
        const finalUrl = response.url ? approvedUrl(response.url, allowedHosts, { allowInsecureHttp }) : currentUrl;
        const text = await responseText(response, finalUrl, maxBytes);
        return { url: finalUrl, status, text, headers: response.headers };
      } catch (error) {
        if (attempt >= maxAttempts) throw error;
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
      } finally {
        clearTimeout(timer);
      }
    }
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
    if (target.season && item.scope && item.scope.season &&
        !String(item.scope.season).includes(String(target.season))) continue;
    if (target.region && item.scope && item.scope.region &&
        item.scope.region !== target.region) continue;
    if (target.group && item.scope && item.scope.group &&
        item.scope.group !== target.group) continue;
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
  const sorted = matches.sort((left, right) =>
    right.score - left.score ||
    left.contestId.localeCompare(right.contestId) ||
    left.trackId.localeCompare(right.trackId));
  if (!sorted.length) return sorted;
  const bestContestId = sorted[0].contestId;
  return sorted.filter((match) => match.contestId === bestContestId);
}

function applyMatches(item, targets) {
  const next = clone(item);
  if (next.nonStudent === true || next.metadataOnly === true) {
    next.matches = [];
    next.factRecords = [];
    next.facts = {};
    next.fieldEvidence = {};
    delete next.explicitMatches;
    return next;
  }
  const explicit = Array.isArray(next.explicitMatches) ? next.explicitMatches : [];
  const merged = new Map();
  const existing = Array.isArray(next.matches) ? next.matches : [];
  const inferred = explicit.length || next.nonStudent === true || next.metadataOnly === true
    ? []
    : matchTracks(next, targets);
  for (const match of explicit.concat(existing, inferred)) {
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
    metadataOnly: item.metadataOnly === true,
    nonStudent: item.nonStudent === true,
    bodyText: item.bodyText,
    facts: item.facts || {},
    factRecords: item.factRecords || [],
    fieldEvidence: item.fieldEvidence || {},
    scope: item.scope || {},
    attachments: item.attachments || [],
    documents: (item.documents || []).map((document) => ({
      id: document.id,
      kind: document.kind,
      locator: document.locator,
      digest: document.digest,
      textHash: contentHash(document.text || ''),
      ocr: document.ocr || [],
      embeddedImages: (document.embeddedImages || []).map((image) => ({
        id: image.id,
        digest: image.digest,
        size: image.size
      }))
    })),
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
  next.factRecords = (next.factRecords || []).slice().sort((left, right) =>
    String(left.contestId).localeCompare(String(right.contestId)) ||
    String(left.trackId).localeCompare(String(right.trackId)) ||
    String(left.phase).localeCompare(String(right.phase)) ||
    String(left.field).localeCompare(String(right.field)));
  next.fieldEvidence = next.fieldEvidence || {};
  next.scope = next.scope || {};
  next.documents = next.documents || [];
  next.reposts = next.reposts || [];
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
        contentHash: item.contentHash,
        verification: item.verification || null,
        repostFingerprint: item.repostFingerprint || ''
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
    source: {
      id: 'lanqiao-individual',
      status: 'ok',
      pages: 1,
      items: 1,
      sourceStatus: 'approved'
    },
    items: [item],
    failures: []
  };
}

function lanqiaoApiDateTime(value) {
  const match = String(value || '').trim().match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/
  );
  assert(match, 'Lanqiao API date is invalid: ' + value);
  return pureDate(Number(match[1]), Number(match[2]), Number(match[3])) + 'T' +
    pad(Number(match[4])) + ':' + pad(Number(match[5])) + ':' +
    pad(Number(match[6] || 0)) + '+08:00';
}

function parseLanqiaoMatchApi(payload, options) {
  const opts = options || {};
  const source = opts.sourceDefinition || {};
  const extract = source.extract || {};
  assert(payload && payload.succeed === true && payload.code === 0,
    'Lanqiao match API returned an unsuccessful response.');
  const records = Array.isArray(payload.data) ? payload.data : [payload.data];
  assert(records.length && records.every((record) => record && record.matchId),
    'Lanqiao match API data is missing.');
  const returnedIds = records.map((record) => Number(record.matchId));
  assert(new Set(returnedIds).size === returnedIds.length,
    'Lanqiao match API returned duplicate match ids.');
  if (Array.isArray(extract.matchIds)) {
    assert(returnedIds.length === extract.matchIds.length &&
      extract.matchIds.every((id) => returnedIds.includes(id)),
    'Lanqiao match API response does not match the configured match ids.');
  }
  return records.map((record) => {
    const registrationStart = lanqiaoApiDateTime(record.itemApplyStartDate);
    const registrationEnd = lanqiaoApiDateTime(record.itemApplyEndDate);
    assert(Date.parse(registrationStart) < Date.parse(registrationEnd),
      'Lanqiao match registration window is invalid.');
    const excerpt = record.matchName + '; itemApplyStartDate=' +
      record.itemApplyStartDate + '; itemApplyEndDate=' + record.itemApplyEndDate;
    const evidence = {
      kind: 'official-structured',
      locator: opts.url + '#match-' + record.matchId,
      label: source.title || '蓝桥杯官方报名接口',
      excerpt,
      verification: { status: 'single-source', sourceIds: [source.id] }
    };
    const scope = Object.assign({}, extract.scope || {});
    if (!scope.group) scope.group = record.itemBaseName || '';
    if (!scope.stage) scope.stage = record.matchFlow || '';
    return {
      sourceId: source.id,
      officialId: 'match-' + record.matchId,
      canonicalUrl: opts.url + '&matchId=' + record.matchId,
      title: record.matchName,
      publishedAt: String(record.lastModifiedTime || '').slice(0, 10),
      recordType: 'schedule',
      bodyText: excerpt,
      bodyHtml: '',
      facts: { registrationStart, registrationEnd },
      factRecords: Object.entries({ registrationStart, registrationEnd }).map(([field, value]) => ({
        contestId: extract.contestId,
        trackId: extract.trackId,
        phase: 'registration',
        field,
        value,
        evidence: clone(evidence),
        scope: clone(scope)
      })),
      fieldEvidence: {
        registrationStart: evidence,
        registrationEnd: evidence
      },
      explicitMatches: [{
        contestId: extract.contestId,
        trackId: extract.trackId,
        score: 1000,
        reasons: ['lanqiao-official-api']
      }],
      scope,
      attachments: [],
      relations: [],
      review: { required: false, reasons: [] }
    };
  });
}

async function collectLanqiaoMatchApi(options) {
  const opts = options || {};
  const source = opts.sourceDefinition || {};
  assert(source.parser === 'lanqiao-match-api',
    'Lanqiao match API collector requires a lanqiao-match-api source config.');
  const url = new URL(opts.url || source.url);
  url.searchParams.set('matchIds', source.extract.matchIds.join(','));
  const fetched = await fetchText(url.href, {
    fetch: opts.fetch,
    allowedHosts: source.hosts || [],
    timeoutMs: opts.timeoutMs,
    maxBytes: opts.maxBytes,
    accept: 'application/json'
  });
  let payload;
  try {
    payload = JSON.parse(fetched.text);
  } catch (error) {
    throw new Error('Lanqiao match API returned invalid JSON: ' + error.message);
  }
  const items = parseLanqiaoMatchApi(payload, {
    url: fetched.url,
    sourceDefinition: source
  });
  return {
    source: {
      id: source.id,
      status: 'ok',
      pages: 1,
      items: items.length,
      sourceStatus: 'approved'
    },
    items,
    failures: []
  };
}

function parseLanqiaoDesignTimeline(script) {
  const text = String(script || '');
  assert(/18届赛事日程/.test(text),
    'Lanqiao design schedule marker is missing.');
  const ranges = [];
  for (const match of text.matchAll(
    /class="time time\d+"[^>]*>([^<]+)<\/span>/g
  )) {
    const value = htmlText(match[1]);
    if (value && !ranges.includes(value)) ranges.push(value);
  }
  assert(ranges.length, 'Lanqiao design timeline ranges are missing.');
  return ranges;
}

async function collectLanqiaoDesign(options) {
  const opts = options || {};
  const source = opts.sourceDefinition || {};
  assert(source.parser === 'lanqiao-design',
    'Lanqiao design collector requires a lanqiao-design source config.');
  const page = await fetchText(opts.url || source.url, {
    fetch: opts.fetch,
    allowedHosts: source.hosts || [],
    timeoutMs: opts.timeoutMs,
    maxBytes: opts.maxBytes
  });
  const scriptMatch = page.text.match(
    /<script[^>]+src=["']([^"']*\/lanqiaobei-fe\/assets\/index-[^"']+\.js)["']/i
  );
  assert(scriptMatch, 'Lanqiao design script was not discovered.');
  const scriptUrl = new URL(scriptMatch[1], page.url).href;
  const script = await fetchText(scriptUrl, {
    fetch: opts.fetch,
    allowedHosts: source.hosts || [],
    timeoutMs: opts.timeoutMs,
    maxBytes: source.limits && source.limits.maxBytes || MAX_SOURCE_BYTES
  });
  const ranges = parseLanqiaoDesignTimeline(script.text);
  const bodyText = '18届赛事日程：' + ranges.join('；');
  return {
    source: {
      id: source.id,
      status: 'ok',
      pages: 2,
      items: 1,
      sourceStatus: 'approved'
    },
    items: [{
      sourceId: source.id,
      officialId: 'official-timeline',
      canonicalUrl: scriptUrl,
      title: '第十八届蓝桥杯视觉艺术设计赛赛事日程',
      publishedAt: '',
      recordType: 'notice',
      bodyText,
      bodyHtml: '',
      facts: {},
      factRecords: [],
      fieldEvidence: {},
      explicitMatches: [{
        contestId: source.extract.contestId,
        trackId: source.extract.trackId,
        score: 1000,
        reasons: ['lanqiao-design-official-timeline']
      }],
      scope: clone(source.extract.scope || {}),
      attachments: [],
      relations: [],
      review: {
        required: true,
        reasons: ['official-month-range-needs-review']
      }
    }],
    failures: []
  };
}

async function collectNcccu(options) {
  const opts = options || {};
  const source = opts.sourceDefinition || {};
  const noticeFilter = source.noticeFilter || {};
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
  let aiItems = 0;
  let filteredItems = 0;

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
        if (!noticeMatchesFilter(item, noticeFilter)) {
          filteredItems += 1;
          continue;
        }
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
      const parsed = parseNcccuDetail(fetched.text, stub, {
        url: fetched.url,
        attachmentHosts
      });
      const shouldUseAi = opts.aiExtractor || opts.aiEnabled
        ? !Object.keys(parsed.facts || {}).length &&
          !(parsed.factRecords || []).length &&
          (parsed.attachments || []).length &&
          aiItems < (opts.maxAiItems || 10)
        : false;
      if (shouldUseAi) aiItems += 1;
      return {
        ok: true,
        item: await enrichItem(parsed, Object.assign({}, opts, {
          attachmentHosts,
          aiEnabled: shouldUseAi && !opts.aiExtractor,
          aiExtractor: shouldUseAi ? opts.aiExtractor : undefined
        }))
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
      filtered: filteredItems,
      homepage: homepageItem ? 'ok' : 'error',
      sourceStatus: 'approved'
    },
    items,
    failures
  };
}

async function collectGenericHtml(options) {
  const opts = options || {};
  const source = opts.sourceDefinition || {};
  assert(['html', 'document'].includes(source.parser), 'Official collector requires an html or document source config.');
  const fetched = source.parser === 'document' ? { url: opts.url || source.url, text: '' } : await fetchText(opts.url || source.url, {
    fetch: opts.fetch,
    allowedHosts: source.hosts || [],
    timeoutMs: opts.timeoutMs || source.limits && source.limits.timeoutMs,
    maxBytes: opts.maxBytes || source.limits && source.limits.maxBytes
  });
  let item = parseGenericHtml(fetched.text, {
    url: fetched.url,
    sourceDefinition: source
  });
  if (source.parser === 'document') {
    item.attachments = [{
      url: fetched.url,
      filename: decodeURIComponent(new URL(fetched.url).pathname.split('/').pop()),
      kind: attachmentKind(fetched.url)
    }];
  }
  item = await enrichItem(item, Object.assign({}, opts, {
    sourceDefinition: source,
    targets: opts.targets || DEFAULT_TRACK_TARGETS,
    attachmentHosts: source.attachmentHosts || [],
    downloadDocuments: source.documentAttachments === true
  }));
  if (source.parser === 'document' && !(item.attachments || []).some((entry) => entry.downloaded)) {
    return {
      source: { id: source.id, status: 'error', pages: 0, items: 0, sourceStatus: 'approved' },
      items: [],
      failures: [{ sourceId: source.id, scope: 'document', url: fetched.url,
        message: 'document-download-failed; no notice content collected' }]
    };
  }
  const failures = [];
  if (!(item.factRecords || []).length) {
    failures.push({
      sourceId: source.id,
      scope: 'extract',
      url: fetched.url,
      message: 'no-structured-facts'
    });
  }
  for (const reason of (item.review && item.review.reasons) || []) {
    if (!/^generic-|^document-|^pdf-/.test(reason)) continue;
    failures.push({
      sourceId: source.id,
      scope: 'extract',
      url: fetched.url,
      message: reason
    });
  }
  return {
    source: {
      id: source.id,
      status: failures.length ? 'partial' : 'ok',
      pages: 1,
      items: 1,
      sourceStatus: 'approved'
    },
    items: [item],
    failures
  };
}

collectLanqiao.sourceId = 'lanqiao-individual';
collectNcccu.sourceId = 'ncccu-2026';
collectSanchuangApi.sourceId = 'sanchuang-api-2026';

async function collectAll(options) {
  const opts = options || {};
  const config = opts.sourceConfig || loadSourceConfig();
  const workers = Math.max(1, Math.min(8, opts.sourceConcurrency || 1));
  const sourceTimeoutMs = Number(opts.sourceTimeoutMs) || 30000;
  const budgets = config.sources.filter(source => source.enabled !== false).map(source =>
    Number(source.limits?.sourceTimeoutMs) || (String(source.parser || '').startsWith('official-') ? 90000 : sourceTimeoutMs));
  const maxTotalMs = Number(opts.maxTotalMs) || Math.min(15 * 60000,
    Math.max(120000, ...budgets, Math.ceil(budgets.reduce((sum, budget) => sum + budget, 0) / workers)));
  const deadline = Date.now() + maxTotalMs;
  const parsers = {
    'official-list': require('./official-list.cjs').collectOfficialList,
    'official-json': require('./official-json.cjs').collectOfficialJson,
    'official-embedded': require('./official-embedded.cjs').collectOfficialEmbedded,
    lanqiao: collectLanqiao,
    'lanqiao-match-api': collectLanqiaoMatchApi,
    'lanqiao-design': collectLanqiaoDesign,
    ncccu: collectNcccu,
    html: collectGenericHtml,
    document: collectGenericHtml,
    'sanchuang-api': collectSanchuangApi
  };
  const collectors = opts.collectors || config.sources
    .filter((source) => source.enabled !== false)
    .map((source) => {
      const base = parsers[source.parser];
      assert(base, 'No collector registered for parser: ' + source.parser);
      const collector = async (collectorOptions) => base(Object.assign({}, collectorOptions, {
        sourceDefinition: source
      }));
      collector.sourceId = source.id;
      return collector;
    });
  const sourceById = new Map((config.sources || []).map((source) => [source.id, source]));
  const descriptors = collectors.map((collector) => ({
    collector,
    source: sourceById.get(collector.sourceId) || { id: collector.sourceId }
  }));
  const primary = descriptors.filter((entry) =>
    !entry.source.tier || entry.source.tier === 'primary');
  const supplemental = descriptors.filter((entry) =>
    entry.source.tier === 'secondary' || entry.source.tier === 'repost');
  const items = [];
  const sources = [];
  const failures = [];
  const runById = new Map();

  async function runDescriptor(entry) {
    const collector = entry.collector;
    const source = entry.source;
    const limits = source.limits || {};
    const remainingMs = deadline - Date.now();
    const sourceBudgetMs = Math.min(remainingMs,
      Number(limits.sourceTimeoutMs) || (String(source.parser || '').startsWith('official-') ? 90000 : sourceTimeoutMs));
    const started = Date.now();
    if (opts.onProgress) opts.onProgress({ id: source.id, state: 'started', tier: source.tier });
    if (remainingMs <= 0) {
      const sourceId = collector.sourceId || 'unknown-source';
      sources.push({ id: sourceId, status: 'error', pages: 0, items: 0 });
      failures.push({
        sourceId,
        scope: 'source',
        message: 'collection total time limit reached'
      });
      runById.set(collector.sourceId, { status: 'error', items: 0 });
      return;
    }
    const controller = new AbortController();
    const completedItems = [];
    const completedFailures = [];
    try {
      const sourceOptions = Object.assign({}, {
        fetch: globalThis.fetch,
        sourceConfig: config,
        url: source.url,
        homepageUrl: source.url,
        noticeIndexUrl: source.noticeIndexUrl,
        allowedHosts: source.hosts,
        attachmentHosts: source.attachmentHosts,
        allowInsecureHttp: source.allowInsecureHttp,
        season: opts.season || source.season,
        maxPages: limits.maxPages,
        maxDetails: limits.maxDetails,
        maxBytes: limits.maxBytes,
        timeoutMs: Math.min(Number(limits.timeoutMs) || 20000, sourceBudgetMs),
        maxAttachmentsPerNotice: limits.maxAttachmentsPerNotice,
        maxAttachmentBytes: limits.maxAttachmentBytes,
        maxPdfPages: limits.maxPdfPages,
        maxOcrPages: limits.maxOcrPages,
        maxOcrImages: limits.maxOcrImages,
        ocrDpi: limits.ocrDpi,
        maxOcrPagePixels: limits.maxOcrPagePixels,
        maxOcrTotalPixels: limits.maxOcrTotalPixels,
        targets: opts.targets || config.trackTargets
      });
      for (const [key, value] of Object.entries(opts)) {
        if (value !== undefined) sourceOptions[key] = value;
      }
      const request = opts.fetch || globalThis.fetch;
      sourceOptions.fetch = (url, init) => {
        controller.signal.throwIfAborted();
        return request(url, Object.assign({}, init, {
          signal: init && init.signal
            ? AbortSignal.any([controller.signal, init.signal]) : controller.signal
        }));
      };
      sourceOptions.sourceConfig = config;
      sourceOptions.targets = opts.targets || config.trackTargets;
      sourceOptions.signal = controller.signal;
      sourceOptions.onCollectedItem = item => {
        if (controller.signal.aborted) return;
        completedItems.push(item);
        if (opts.onCollectedItem) opts.onCollectedItem(item);
      };
      sourceOptions.onCollectedFailure = failure => {
        if (controller.signal.aborted) return;
        completedFailures.push(failure);
        if (opts.onCollectedFailure) opts.onCollectedFailure(failure);
      };
      let timeoutHandle;
      const result = await Promise.race([
        collector(sourceOptions),
        new Promise((resolve, reject) => {
          timeoutHandle = setTimeout(() => {
            controller.abort();
            reject(new Error('collection source time limit reached'));
          }, sourceBudgetMs);
        })
      ]).finally(() => clearTimeout(timeoutHandle));
      result.source.family = result.source.family || source.family || '';
      result.source.tier = result.source.tier || source.tier || 'primary';
      sources.push(result.source);
      items.push(...(result.items || []));
      failures.push(...(result.failures || []));
      runById.set(collector.sourceId, result.source);
    } catch (error) {
      const sourceId = collector.sourceId || 'unknown-source';
      const state = { id: sourceId, status: completedItems.length ? 'partial' : 'error',
        pages: 0, items: completedItems.length, family: source.family || '', tier: source.tier || 'primary' };
      sources.push(state);
      items.push(...completedItems);
      failures.push(...completedFailures);
      failures.push({
        sourceId,
        scope: 'source',
        url: source.url || '',
        message: error.message
      });
      runById.set(sourceId, state);
    } finally {
      if (opts.onProgress) opts.onProgress({ id: source.id, state: 'finished',
        elapsedMs: Date.now() - started, result: runById.get(source.id) });
    }
  }

  function coverageSatisfiedByPrimary(entry) {
    const coveredIds = new Set(entry.sourceIds || []);
    const primaryIds = new Set(primary
      .map((candidate) => candidate.source.id)
      .filter((id) => coveredIds.has(id)));
    if (!primaryIds.size) return false;
    for (const sourceId of primaryIds) {
      const run = runById.get(sourceId);
      if (!run || run.status === 'error' || Number(run.items || 0) === 0) return false;
    }
    const records = items
      .filter((item) => primaryIds.has(item.sourceId))
      .flatMap((item) => item.factRecords || [])
      .filter((record) =>
        record.contestId === entry.contestId && record.trackId === entry.trackId);
    if (!records.length) return false;
    const requiredFields = Array.isArray(entry.requiredFields)
      ? entry.requiredFields
      : [];
    if (requiredFields.some((field) =>
      !records.some((record) => record.field === field))) return false;
    const values = new Map();
    for (const record of records) {
      const key = record.phase + ':' + record.field;
      if (!values.has(key)) values.set(key, new Set());
      values.get(key).add(String(record.value));
    }
    return [...values.values()].every((set) => set.size <= 1);
  }

  function sourceNeeded(entry) {
    if (opts.verifyAll === true || opts.verifySecondary === true) return true;
    const rows = (config.coverage || []).filter((coverage) =>
      coverage.status === 'enabled' &&
      Array.isArray(coverage.sourceIds) &&
      coverage.sourceIds.includes(entry.source.id));
    if (!rows.length) return false;
    return rows.some((coverage) => !coverageSatisfiedByPrimary(coverage));
  }

  await mapLimit(primary, Math.max(1, Math.min(8, opts.sourceConcurrency || 1)), runDescriptor);
  for (const entry of supplemental) {
    if (sourceNeeded(entry)) {
      await runDescriptor(entry);
    } else {
      sources.push({
        id: entry.source.id,
        status: 'skipped',
        pages: 0,
        items: 0,
        reason: 'official-primary-sufficient'
      });
    }
  }
  const visibleItems = items.filter((item) => !isExcludedNoticeTitle(item.title));
  return normalizeCapture(
    visibleItems,
    sources,
    failures,
    opts.targets || config.trackTargets
  );
}

module.exports = {
  MAX_SOURCE_BYTES,
  EXCLUDED_NOTICE_TITLE_RE,
  SOURCE_URLS,
  DEFAULT_TRACK_TARGETS,
  decodeEntities,
  htmlText,
  parseAnchors,
  parseImages,
  officialNcccuId,
  parseLanqiaoPage,
  parseLanqiaoMatchApi,
  parseLanqiaoDesignTimeline,
  parseNcccuHomepage,
  parseNcccuIndex,
  parseNcccuDetail,
  parseGenericHtml,
  parseSanchuangNotice,
  collectSanchuangApi,
  extractDocumentFacts,
  hydrateItemDocuments,
  inspectDownloadedDocument,
  enrichItem,
  findNextPage,
  classifyRecord,
  scheduleFieldForLabel,
  extractBodySchedule,
  extractAttachments,
  extractRelations,
  approvedUrl,
  fetchText,
  fetchBinary,
  matchTracks,
  applyMatches,
  normalizeCapture,
  normalizeItem,
  captureFingerprint,
  collectLanqiao,
  collectLanqiaoMatchApi,
  collectLanqiaoDesign,
  collectNcccu,
  collectGenericHtml,
  collectAll,
  stableStringify,
  contentHash,
  noticeMatchesFilter,
  isExcludedNoticeTitle,
  documentUrlKey,
  normalizeDocumentDigestCache
};
