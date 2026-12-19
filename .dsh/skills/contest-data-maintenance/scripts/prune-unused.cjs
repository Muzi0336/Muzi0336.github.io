'use strict';
// 仅保留至少有一个 active 阶段的公告；其余整条删除。保留的记录若混有非 active 阶段，追加一个只含 active 阶段的新 revision。
// 先复制到仓库 .cache/scripts 再运行：node .cache/scripts/prune-unused.cjs；随后 node assets/notices/_build/archive.cjs。
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..', '..');
const archive = require(path.join(ROOT, 'assets', 'notices', '_build', 'archive.cjs'));
const dir = path.join(ROOT, 'assets', 'notices', 'archive');
const files = fs.readdirSync(dir).filter((name) => name.endsWith('.md')).sort();
const removed = []; const stripped = [];
for (const name of files) {
  const file = path.join(dir, name);
  if (path.dirname(path.resolve(file)) !== dir) throw new Error('Unexpected path ' + file);
  const record = archive.readNoticeArchive(file);
  const latest = record.revisions[record.currentRevision - 1];
  const phases = latest.phases || [];
  const active = phases.filter((phase) => phase.status === 'active');
  if (!active.length) { fs.unlinkSync(file); removed.push(record.id); continue; }
  if (active.length !== phases.length) {
    const next = JSON.parse(JSON.stringify(latest));
    next.revision = record.currentRevision + 1;
    next.recordedAt = new Date().toISOString();
    next.phases = JSON.parse(JSON.stringify(active));
    next.contentHash = archive.contentHashForRevision(next);
    record.revisions.push(next); record.currentRevision = next.revision;
    archive.writeNoticeArchive(ROOT, record);
    stripped.push({ id: record.id, dropped: phases.length - active.length, revision: next.revision });
  }
}
fs.mkdirSync(path.join(ROOT, '.cache', 'reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, '.cache', 'reports', 'removed-notices.json'), JSON.stringify(removed, null, 2) + '\n');
console.log(JSON.stringify({ before: files.length, kept: files.length - removed.length, removed: removed.length, stripped: stripped.length, strippedTotalPhases: stripped.reduce((sum, item) => sum + item.dropped, 0) }, null, 2));
