'use strict';
// 补录工具：为已知赛事追加带证据的公告阶段；不覆盖已有公告、不改索引。
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..', '..');
const archive = require(path.join(ROOT, 'assets', 'notices', '_build', 'archive.cjs'));

function fail(message) { throw new Error(message); }
function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }
function slug(v) {
  return String(v || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+/, '').replace(/[^a-z0-9]+$/, '').slice(0, 140) || 'item';
}

function main() {
  const input = process.argv[2];
  if (!input) fail('Usage: node .cache/scripts/apply-supplement.cjs <payload.json>');
  const payloadPath = path.resolve(ROOT, input);
  if (!payloadPath.startsWith(path.join(ROOT, '.cache') + path.sep)) fail('Payload must stay under .cache');
  const payload = JSON.parse(fs.readFileSync(payloadPath, 'utf8'));
  if (!isObject(payload) || typeof payload.contestId !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,127}$/.test(payload.contestId)) fail('payload.contestId is invalid.');
  const contestPath = path.join(ROOT, 'assets', 'contests', payload.contestId + '.json');
  if (!fs.existsSync(contestPath)) fail('Unknown contest: ' + payload.contestId);
  const contest = JSON.parse(fs.readFileSync(contestPath, 'utf8'));
  if (contest.id !== payload.contestId) fail('Contest id mismatch.');
  const patch = payload.contestPatch;
  if (patch !== undefined) {
    if (!isObject(patch)) fail('contestPatch must be an object.');
    for (const key of Object.keys(patch)) if (!['status', 'summary', 'stats'].includes(key)) fail('Unsupported contestPatch field: ' + key);
    Object.assign(contest, patch);
    fs.writeFileSync(contestPath, JSON.stringify(contest, null, 2) + '\n');
  }
  const tracks = new Set((contest.tracks || []).map((t) => t.id));
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
  const written = [];
  for (const raw of payload.notices || []) {
    if (!isObject(raw)) fail('notices entries must be objects.');
    const noticeId = raw.id;
    if (typeof noticeId !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,127}$/.test(noticeId)) fail('notice id is invalid.');
    const archivePath = path.join(ROOT, 'assets', 'notices', 'archive', noticeId + '.md');
    if (fs.existsSync(archivePath)) fail('Notice already exists; choose a new unique id: ' + noticeId);
    if (!Array.isArray(raw.phases) || !raw.phases.length) fail('notice ' + noticeId + ' must contain non-empty phases.');
    if (typeof raw.title !== 'string' || !raw.title.trim()) fail('notice ' + noticeId + ' title is missing.');
    if (typeof raw.url !== 'string' || !/^https?:\/\//.test(raw.url)) fail('notice ' + noticeId + ' url must be http(s).');
    if (raw.publishedAt !== null && raw.publishedAt !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(raw.publishedAt)) fail('publishedAt must be YYYY-MM-DD or null.');
    const status = raw.status || 'active';
    if (!['active', 'needs-review'].includes(status)) fail('notice status must be active or needs-review.');
    const sourceUrl = String(raw.sourceUrl || raw.url);
    const sourceTitle = String(raw.sourceTitle || contest.name || noticeId);
    const phaseIds = new Set();
    const phases = raw.phases.map((phase, index) => {
      if (!isObject(phase)) fail('phase must be object.');
      if (!archive.PHASES.includes(phase.phase)) fail('invalid phase: ' + phase.phase);
      const trackId = phase.trackId;
      if (!tracks.has(trackId)) fail('unknown trackId ' + trackId + ' for ' + payload.contestId);
      let id = phase.id;
      if (id === undefined) {
        const base = slug(trackId + '--' + phase.phase);
        id = base; let n = 2;
        while (phaseIds.has(id)) id = base.replace(/-+$/, '') + '-' + (n++);
      }
      if (!/^[a-z0-9][a-z0-9._-]{0,159}$/.test(id) || phaseIds.has(id)) fail('invalid/duplicate phase id ' + id);
      phaseIds.add(id);
      const phaseStatus = phase.status || status;
      if (!['active', 'needs-review'].includes(phaseStatus)) fail('invalid phase status');
      if (typeof phase.label !== 'string' || !phase.label.trim()) fail('phase label missing');
      const evidence = phase.evidence;
      if (!isObject(evidence) || typeof evidence.locator !== 'string' || !evidence.locator.trim() || typeof evidence.label !== 'string' || !evidence.label.trim()) fail('phase evidence locator/label missing');
      if (['ocr', 'ai-assisted'].includes(evidence.kind) || ['ocr', 'ai-assisted'].includes(evidence.extraction)) {
        if (!String(evidence.excerpt || '').trim() || !(evidence.page || evidence.image || evidence.paragraph)) fail('ocr phase needs excerpt and page/image location');
      }
      if (phaseStatus === 'active' && !['at', 'start', 'end', 'date', 'text'].some((k) => phase[k] !== undefined)) fail('active phase must have date/text');
      const next = {
        id, contestId: payload.contestId, trackId, phase: phase.phase, label: phase.label,
        status: phaseStatus, evidence: Object.assign({ kind: 'official-notice' }, evidence),
        noticeHref: 'assets/notices/detail.html?id=' + encodeURIComponent(noticeId) + '#' + encodeURIComponent(id),
        countdownEligible: phase.countdownEligible === undefined ? false : Boolean(phase.countdownEligible)
      };
      for (const k of ['at', 'start', 'end', 'date', 'text']) if (phase[k] !== undefined) next[k] = phase[k];
      if (next.status !== 'active') next.countdownEligible = false;
      return next;
    });
    const record = {
      schemaVersion: archive.SCHEMA_VERSION, id: noticeId, sourceId: noticeId,
      source: { id: noticeId, title: sourceTitle, label: sourceTitle, url: sourceUrl, href: sourceUrl, season: String(raw.scope && raw.scope.season || '') },
      currentRevision: 1,
      revisions: [{
        revision: 1, recordedAt: new Date().toISOString(), archivedAt: today, status, kind: 'official',
        title: raw.title.trim(), url: raw.url, publishedAt: raw.publishedAt || null,
        summary: String(raw.summary || '').trim() || raw.title.trim(), reviewReason: String(raw.reviewReason || '').trim(),
        scope: isObject(raw.scope) ? raw.scope : {}, relations: [], attachments: [], phases
      }]
    };
    record.revisions[0].contentHash = archive.contentHashForRevision(record.revisions[0]);
    const result = archive.writeNoticeArchive(ROOT, record);
    written.push({ noticeId, phases: phases.length, changed: result.changed });
  }
  console.log(JSON.stringify({ contestId: payload.contestId, notices: written }, null, 2));
}
try { main(); } catch (e) { console.error(e.stack || e.message); process.exitCode = 1; }
