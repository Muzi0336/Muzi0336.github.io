'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const root = path.resolve(__dirname, '..');
fs.mkdirSync(path.join(root, '.cache'), { recursive: true });
const collector = require(path.join(root, 'assets', 'notices', '_build', 'collector.cjs'));
const sources = require(path.join(root, 'assets', 'notices', '_build', 'source-config.cjs'));
const archive = require(path.join(root, 'assets', 'notices', '_build', 'archive.cjs'));
const persist = require(path.join(root, 'assets', 'notices', '_build', 'persist.cjs'));
const sync = require(path.join(root, 'assets', 'notices', '_build', 'sync.cjs'));

test('opaque official download URLs use verified PNG and PDF signatures', () => {
  const documents = require('../assets/notices/_build/documents.cjs');
  assert.equal(documents.contentKind('application/octet-stream', 'notice.blob', '',
    Buffer.from('89504e470d0a1a0a00000000', 'hex')), 'image');
  assert.equal(documents.contentKind('application/octet-stream', 'rules.blob', '',
    Buffer.from('%PDF-1.7')), 'pdf');
  assert.equal(documents.contentKind('application/octet-stream', 'archive.blob', '',
    Buffer.from('not a document')), 'file');
});

test('new official source ids are configured and enabled for their tracks', () => {
  const config = sources.loadSourceConfig();
  for (const id of [
    'lanqiao-ai-api',
    'lanqiao-design-source',
    'lanqiao-digital-api',
    'challenge-cup-notice',
    'cmit-2026-special-spec',
    'huawei-ict-manual'
  ]) {
    assert.ok(config.sources.some((source) => source.id === id), id);
  }
  for (const key of [
    'lanqiao:lanqiao-ai',
    'lanqiao:lanqiao-visual-design',
    'lanqiao:lanqiao-digital-tech',
    'challenge-cup:challenge-cup-20',
    'cmit-2026:cmit-2026-opc',
    'cmit-2026:cmit-2026-international',
    'huawei-ict-2026:huawei-ict-2026-practice',
    'huawei-ict-2026:huawei-ict-2026-teaching'
  ]) {
    const [contestId, trackId] = key.split(':');
    assert.ok(config.coverage.some((entry) =>
      entry.contestId === contestId && entry.trackId === trackId &&
      entry.status === 'enabled'), key);
  }
});

test('Lanqiao match API parser keeps official registration windows and track identity', () => {
  const items = collector.parseLanqiaoMatchApi({
    succeed: true,
    code: 0,
    data: [{
      matchId: 1874,
      matchName: '第十八届人工智能赛-智能体开发省赛',
      itemBaseName: '智能体开发',
      matchFlow: '省赛',
      itemApplyStartDate: '2026-10-08 10:00:08',
      itemApplyEndDate: '2026-12-18 14:00:00',
      lastModifiedTime: '2026-10-08 10:00:09'
    }]
  }, {
    url: 'https://dasai.lanqiao.cn/core/apply/web/findIsOpenMatchByMatchId',
    sourceDefinition: {
      id: 'lanqiao-ai-api',
      title: '蓝桥杯官网 · 人工智能赛报名接口',
      extract: {
        contestId: 'lanqiao',
        trackId: 'lanqiao-ai',
        scope: { season: '2026–2027', region: '全国', group: '', stage: '省赛' }
      }
    }
  });
  assert.equal(items.length, 1);
  assert.equal(items[0].facts.registrationStart, '2026-10-08T10:00:08+08:00');
  assert.equal(items[0].facts.registrationEnd, '2026-12-18T14:00:00+08:00');
  assert.deepEqual(items[0].explicitMatches, [{
    contestId: 'lanqiao',
    trackId: 'lanqiao-ai',
    score: 1000,
    reasons: ['lanqiao-official-api']
  }]);
});

test('Lanqiao design timeline parser extracts the published month ranges', () => {
  const ranges = collector.parseLanqiaoDesignTimeline(
    'const x="18届赛事日程";' +
    '<span class="time time1">2026年10月-2027年4月</span>' +
    '<span class="time time2">2027年5月</span>' +
    '<span class="time time3">2027年5月-6月</span>' +
    '<span class="time time4">2027年6月</span>'
  );
  assert.deepEqual(ranges, [
    '2026年10月-2027年4月',
    '2027年5月',
    '2027年5月-6月',
    '2027年6月'
  ]);
});

test('hidden input PDF attachments are discovered without treating page images as documents', () => {
  const attachments = collector.extractAttachments(
    '<input type="text" hidden value="https://e-file.huawei.com/file/华为ICT大赛手册.pdf">' +
    '<img src="/images/loading.gif">',
    { url: 'https://e.huawei.com/manual' }
  );
  assert.ok(attachments.some((attachment) =>
    attachment.kind === 'pdf' && attachment.url.endsWith('.pdf')));
  assert.equal(attachments.length, 1);
  const notice = collector.extractAttachments(
    '<img src="/theme/mcm/image/article.jpg"><img src="/theme/mcm/image/attachment.jpg">' +
    '<img src="/theme/mcm/image/DNS_bei_an.jpg"><img src="/theme/mcm/image/dot.jpg">' +
    '<a href="/uploads/notice.pdf">Notice PDF</a><img src="/uploads/schedule.png">',
    { url: 'https://www.mcm.edu.cn/notice' }
  );
  assert.deepEqual(notice.map((item) => item.kind), ['pdf', 'image']);
});

test('legacy unchanged attachments require a verified successful extraction in their history', () => {
  const revision = (extraction, reviewReason = '') => ({
    attachments: [{ href: 'https://example.test/notice.pdf', digest: 'digest', extraction }],
    reviewReason
  });
  const indexFor = (revisions) => sync.documentDigestIndex({
    loadNoticeRecords: () => [{ currentRevision: revisions.length, revisions }]
  }, root);
  assert.equal(indexFor([revision('pdf'), revision('unchanged')]).digests.size, 0);
  assert.equal(indexFor([
    revision('poppler', 'pdf-page-unreadable'), revision('unchanged')
  ]).digests.size, 0);
  assert.equal(indexFor([revision('poppler'), revision('unchanged')]).digests.size, 1);
  assert.equal(indexFor([revision('poppler'), revision('failed')]).digests.size, 0);
});

test('metadata notices cannot acquire student dates or inferred tracks, even through AI', async () => {
  const parsed = collector.parseGenericHtml('<p>Registration 2026-12-18</p>', {
    url: 'https://example.test/notice',
    sourceDefinition: {
      id: 'metadata-source',
      title: 'Materials specification',
      extract: {
        documentOnly: true,
        metadataOnly: true,
        matchTargets: [{ contestId: 'contest', trackId: 'track' }],
        rules: [{ regex: '(?<year>2026)-(?<month>12)-(?<day>18)', field: 'registrationEnd' }]
      }
    }
  });
  const enriched = await collector.enrichItem(parsed, {
    extractDocuments: false,
    aiExtractor() { assert.fail('metadata must not enter student AI extraction'); }
  });
  const normalized = collector.applyMatches(enriched, [{
    contestId: 'wrong', trackId: 'wrong-track', aliases: ['Materials']
  }]);
  assert.deepEqual(normalized.factRecords, []);
  assert.deepEqual(normalized.matches, []);
  assert.equal(normalized.review.required, true);
  assert.deepEqual(persist.buildPhases('metadata-notice', normalized, {
    phases: [{ id: 'old-fake-phase', text: 'Download PDF' }]
  }), []);
});

test('document-only capture without confirmed dates archives one pending document with no fake phases', async () => {
  const parsed = collector.parseGenericHtml('<p>Download PDF</p>', {
    url: 'https://example.test/manual',
    sourceDefinition: {
      id: 'manual-source', title: 'Official manual',
      extract: {
        documentOnly: true,
        attachments: false,
        matchTargets: [
          { contestId: 'contest', trackId: 'practice' },
          { contestId: 'contest', trackId: 'innovation' }
        ],
        rules: []
      }
    }
  });
  const enriched = await collector.enrichItem(parsed, { extractDocuments: false });
  const capture = collector.normalizeCapture([enriched], [], []);
  const cache = fs.mkdtempSync(path.join(root, '.cache', 'metadata-persist-'));
  try {
    const first = persist.persistCapture(capture, { root: cache, archive });
    assert.equal(first.written, 1);
    const records = archive.loadNoticeRecords({ root: cache });
    assert.equal(records.length, 1);
    const current = records[0].revisions.at(-1);
    assert.equal(current.metadataOnly, true);
    assert.equal(current.status, 'needs-review');
    assert.equal(current.contestId, 'contest');
    assert.deepEqual(current.phases, []);
    assert.equal(persist.persistCapture(capture, { root: cache, archive }).changed, false);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('document-only sources with confirmed facts still produce proper date phases', async () => {
  const parsed = collector.parseGenericHtml('<p>Registration ends 2026-12-18</p>', {
    url: 'https://example.test/notice',
    sourceDefinition: {
      id: 'dated-source', title: 'Official schedule',
      extract: {
        documentOnly: true, attachments: false,
        rules: [{
          contestId: 'contest', trackId: 'track', phase: 'registration',
          field: 'registrationEnd', regex: '(?<year>2026)-(?<month>12)-(?<day>18)'
        }]
      }
    }
  });
  const enriched = await collector.enrichItem(parsed, { extractDocuments: false });
  assert.notEqual(enriched.metadataOnly, true);
  const capture = collector.normalizeCapture([enriched], [], []);
  const phases = persist.buildPhases('dated-notice', capture.items[0]);
  assert.equal(phases.length, 1);
  assert.equal(phases[0].end, '2026-12-18');
});

test('a failed attachment is retried and never cached as a successful document', async () => {
  const cache = fs.mkdtempSync(path.join(root, '.cache', 'attachment-retry-'));
  const digests = { byUrl: new Map(), digests: new Set() };
  const bytes = Buffer.from('not a valid PDF');
  const item = {
    sourceId: 'broken-manual', title: 'Official manual',
    attachments: [{
      url: 'https://example.test/manual.pdf', filename: 'manual.pdf', kind: 'pdf', safe: true
    }]
  };
  try {
    const options = {
      downloadDocuments: true, artifactRoot: cache,
      attachmentHosts: ['example.test'], documentDigests: digests,
      pdfinfoCommand: path.join(cache, 'nonexistent-pdfinfo'),
      fetch: async (url) => new Response(bytes, {
        status: 200, headers: { 'content-type': 'application/pdf' }
      })
    };
    const first = await collector.hydrateItemDocuments(item, options);
    const second = await collector.hydrateItemDocuments(item, options);
    assert.equal(first.attachments[0].extraction, 'failed');
    assert.equal(second.attachments[0].extraction, 'failed');
    assert.notEqual(second.documents[0].skipped, true);
    assert.equal(digests.digests.size, 0);
    assert.equal(digests.byUrl.size, 0);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test('image OCR results are forwarded and cached only after useful text is extracted', async () => {
  const cache = fs.mkdtempSync(path.join(root, '.cache', 'image-ocr-retry-'));
  const digests = { byUrl: new Map(), digests: new Set() };
  const item = { sourceId: 'image-source', title: 'Official image notice', attachments: [{
    url: 'https://example.test/notice.png', filename: 'notice.png', kind: 'image', safe: true
  }] };
  let ocrCalls = 0;
  try {
    const options = { downloadDocuments: true, artifactRoot: cache,
      attachmentHosts: ['example.test'], documentDigests: digests, ocr: true,
      fetch: async () => new Response(Buffer.from([137, 80, 78, 71]), {
        status: 200, headers: { 'content-type': 'image/png' }
      }),
      runOcr: async () => { ocrCalls += 1; return ocrCalls === 1 ? '' :
        '官方竞赛完整通知：参赛资格、赛项规程和作品要求，请参赛学生认真阅读。'; }
    };
    const failed = await collector.hydrateItemDocuments(structuredClone(item), options);
    assert.equal(failed.attachments[0].extraction, 'failed');
    assert.equal(failed.documents[0].reviewReason, 'image-text-unreadable');
    assert.equal(digests.digests.size, 0);
    const retried = await collector.hydrateItemDocuments(structuredClone(item), options);
    assert.equal(retried.attachments[0].extraction, 'ocr');
    assert.match(retried.documents[0].ocr[0].locator, /#image=official-image/);
    assert.equal(digests.digests.size, 1);
    const unchanged = await collector.hydrateItemDocuments(structuredClone(item), options);
    assert.equal(unchanged.attachments[0].extraction, 'unchanged');
    assert.equal(ocrCalls, 2);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});
