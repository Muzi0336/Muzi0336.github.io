'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { storeMaterials } = require('../assets/notices/_build/materials.cjs');
const { auditInformation } = require('../assets/notices/_build/information-audit.cjs');
fs.mkdirSync(path.resolve(__dirname, '../.cache'), { recursive: true });

test('material audits distinguish missing bodies, unparsed attachments, undefined tracks and section mentions', t => {
  const cache = path.resolve(__dirname, '../.cache');
  const root = fs.mkdtempSync(path.join(cache, 'information-audit-'));
  t.after(() => fs.rmSync(root, { force: true, recursive: true }));
  const materials = storeMaterials(root, { bodyText: '参赛资格、赛道、报名时间、作品提交、竞赛规则、赛程、奖项、联系方式均待确认。' });
  const report = auditInformation(root, { contests: [{ id: 'empty', tracks: [{ id: 'placeholder', placeholder: true }] },
    { id: 'collected', tracks: [{ id: 'main' }] }], notices: [{ id: 'notice', contestId: 'collected',
    metadataOnly: true, materials, attachments: [{ href: 'https://official.test/rules.pdf' }] }] });
  assert.equal(report.summary.withoutMaterials, 1);
  assert.equal(report.summary.withUndefinedTracks, 1);
  assert.equal(report.summary.withUnparsedAttachments, 1);
  assert.equal(report.summary.requiresInformationReview, 2);
  assert.equal(report.contests[1].materialStatus, 'partial');
  assert.equal(report.contests[1].informationStatus, 'incomplete');
  assert.deepEqual(report.contests[1].missingSections, []);
  assert.ok(report.contests[1].missing.includes('notice-review-pending'));
  assert.ok(report.contests[0].missing.includes('no-notice-content'));
});

test('historical material cannot satisfy current-season coverage and ambiguous years stay unassigned', t => {
  const cache = path.resolve(__dirname, '../.cache');
  const root = fs.mkdtempSync(path.join(cache, 'information-season-'));
  t.after(() => fs.rmSync(root, { force: true, recursive: true }));
  const materials = storeMaterials(root, { bodyText: '参赛资格、赛道、报名时间、作品提交、竞赛规则、赛程、奖项、联系方式。' });
  const report = auditInformation(root, { contests: [{ id: 'contest', tracks: [{ id: 'main' }] }],
    notices: [{ id: 'old', contestId: 'contest', scope: { season: '2025' }, materials },
      { id: 'new', contestId: 'contest', title: '2026年通知', materials: [] },
      { id: 'ambiguous', contestId: 'contest', title: '2025和2026年历史汇编', materials }] },
    { now: new Date('2026-12-03T08:00:00+08:00') });
  assert.equal(report.summary.withoutCurrentSeasonMaterials, 1);
  assert.deepEqual(report.contests[0].missingSections, []);
  assert.equal(report.contests[0].currentSeason.materialFiles, 0);
  assert.ok(report.contests[0].missing.includes('current-season-materials-missing'));
  assert.equal(report.contests[0].bySeason.find(row => row.season === 'unassigned').notices, 1);
});
