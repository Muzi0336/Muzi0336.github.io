'use strict';
// 将 automation 中指向已移除占位赛道（*-status）的 trackId 迁移到当前真实赛道，并对 trackTargets/coverage 去重。
// 先复制到仓库 .cache/scripts 再运行：node .cache/scripts/migrate-automation.cjs [--check]；最后手工检查 coverage.sourceIds 存在且无错误第三方来源。
const fs = require('node:fs'); const path = require('node:path');
const ROOT = path.resolve(__dirname, '..', '..');
const DIR = path.join(ROOT, 'assets', 'contests');
const check = process.argv.includes('--check');
const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
function migrateContest(contest) {
  const automation = contest.automation; if (!isObject(automation)) return false;
  const allTracks = Array.isArray(contest.tracks) ? contest.tracks : [];
  const realTracks = allTracks.filter((track) => track && track.id && track.placeholder !== true);
  if (!realTracks.length) return false;
  const oldIds = new Set(allTracks.filter((t) => t.placeholder === true).map((t) => t.id));
  (function collect(node) {
    if (Array.isArray(node)) { node.forEach(collect); return; }
    if (!isObject(node)) return;
    for (const [key, value] of Object.entries(node)) {
      if (key === 'trackId' && typeof value === 'string' && !allTracks.some((t) => t.id === value) && value.endsWith('-status')) oldIds.add(value);
      else collect(value);
    }
  })(automation);
  if (!oldIds.size) return false;
  let changed = false;
  function transform(node, contextKey) {
    if (Array.isArray(node)) {
      const out = [];
      for (const item of node) {
        if (isObject(item) && typeof item.trackId === 'string' && oldIds.has(item.trackId)) {
          changed = true;
          for (const track of realTracks) {
            const copy = JSON.parse(JSON.stringify(item)); copy.trackId = track.id;
            if (contextKey === 'trackTargets' && Array.isArray(copy.aliases)) {
              copy.aliases = Array.from(new Set([track.name, track.id, ...copy.aliases.filter((alias) => alias && alias !== track.id && !/赛事信息$/.test(alias))]));
            }
            out.push(copy);
          }
        } else if (isObject(item) || Array.isArray(item)) out.push(transform(item, contextKey)); else out.push(item);
      }
      return out;
    }
    if (isObject(node)) {
      const out = {};
      for (const [key, value] of Object.entries(node)) {
        if (key === 'trackId' && typeof value === 'string' && oldIds.has(value)) { changed = true; out[key] = realTracks[0].id; }
        else if (Array.isArray(value) || isObject(value)) out[key] = transform(value, key);
        else out[key] = value;
      }
      return out;
    }
    return node;
  }
  contest.automation = transform(automation, '');
  for (const field of ['trackTargets', 'coverage']) {
    const arr = contest.automation && contest.automation[field]; if (!Array.isArray(arr)) continue;
    const seen = new Set(); contest.automation[field] = arr.filter((item) => { const key = item && (item.contestId + '|' + item.trackId); if (seen.has(key)) return false; seen.add(key); return true; });
  }
  return changed;
}
const results = [];
for (const name of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const file = path.join(DIR, name); const contest = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!migrateContest(contest)) continue; results.push(contest.id); if (!check) fs.writeFileSync(file, JSON.stringify(contest, null, 2) + '\n');
}
console.log(JSON.stringify({ check, migrated: results.length, contests: results }, null, 2));
