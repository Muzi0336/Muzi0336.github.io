'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const gate = require('../.github/scripts/content-gate.cjs');

function archive(options) {
  const revision = {
    title: options.title || '通知',
    publishedAt: options.publishedAt || null,
    scope: { season: options.season || '' }
  };
  return '```json notice-archive\n' + JSON.stringify({
    schemaVersion: 1, id: options.id || 'notice', currentRevision: 1, revisions: [revision]
  }) + '\n```\n';
}

test('content gate rejects historical awards, media reports and journal calls', () => {
  const report = gate.evaluateRecords([
    { path: 'a.md', source: archive({ title: '2019年大赛获奖作品', season: '2019' }) },
    { path: 'b.md', source: archive({ title: '【南京晨报】大赛开赛', season: '2023' }) },
    { path: 'c.md', source: archive({ title: 'CCF 2023专刊征稿通知', season: '2023' }) }
  ], { currentYear: 2026 });
  assert.equal(report.passed, false);
  assert.deepEqual(report.violations.map((item) => item.reason), [
    'irrelevant-title-pattern', 'historical-year-2019',
    'irrelevant-title-pattern', 'historical-year-2023',
    'irrelevant-title-pattern', 'historical-year-2023'
  ]);
});

test('content gate allows current-year organizer notices and cleanup-only changes', () => {
  const report = gate.evaluateRecords([
    { path: 'current.md', source: archive({ title: '关于举办2026睿抗机器人开发者大赛的通知', season: '2026' }) }
  ], { currentYear: 2026 });
  assert.equal(report.passed, true);
  assert.equal(gate.evaluateRecords([], { currentYear: 2026 }).passed, true);
});

test('content gate rejects an undated historical-looking notice', () => {
  const report = gate.evaluateRecords([
    { path: 'unknown.md', source: archive({ title: '关于举办全国大学生大赛的通知' }) }
  ], { currentYear: 2026 });
  assert.equal(report.passed, false);
  assert.equal(report.violations[0].reason, 'missing-current-year-evidence');
});
