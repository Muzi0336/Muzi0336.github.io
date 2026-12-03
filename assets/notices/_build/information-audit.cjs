'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { MATERIAL_RE } = require('./materials.cjs');
const { digest } = require('./index-files.cjs');

const SECTIONS = {
  eligibility: /参赛(?:对象|资格|条件)|报名(?:对象|条件)|全日制.*(?:学生|本科|研究生)/,
  tracksAndGroups: /赛道|赛项|竞赛类别|参赛类别|组别|本科组|高职组|研究生组/,
  registration: /报名(?:时间|流程|方式|费用|截止)|注册|报名及/,
  submission: /提交(?:作品|材料)|作品(?:提交|要求|规格)|报送|上传|截稿/,
  rulesAndJudging: /章程|评(?:审|分)(?:标准|规则|办法)|竞赛规则|评分|赛制/,
  schedule: /赛程|时间安排|竞赛时间|决赛时间|初赛|复赛|比赛时间/,
  awards: /奖项|奖励|设奖|获奖|颁奖/,
  contact: /联系方式|联系人|联系电话|咨询电话|电子邮箱|E-?mail|咨询邮箱/i
};

function auditInformation(root, index, options) {
  const season = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Shanghai' })
    .format(options && options.now || new Date());
  const cache = new Map();
  function materialText(ref) {
    if (!MATERIAL_RE.test(ref.path || '') || ref.path !== 'materials/' + ref.sha256 + '.json') {
      throw new Error('Invalid audit material path');
    }
    if (!cache.has(ref.path)) {
      const text = fs.readFileSync(path.join(root, 'assets/notices', ref.path), 'utf8');
      if (digest(text) !== ref.sha256) throw new Error('Corrupt audit material: ' + ref.path);
      const payload = JSON.parse(text);
      cache.set(ref.path, payload.blocks.map(block => String(block.text || '')).join('\n'));
    }
    return cache.get(ref.path);
  }
  const contests = (index && index.contests || []).map(contest => {
    const notices = (index.notices || []).filter(notice => notice.status !== 'withdrawn' &&
      (notice.contestId === contest.id || (notice.phases || []).some(phase => phase.contestId === contest.id)));
    const refs = notices.flatMap(notice => notice.materials || []);
    const text = refs.map(materialText).join('\n');
    const attachments = notices.flatMap(notice => (notice.attachments || []).map(attachment => ({
      noticeId: notice.id, url: attachment.href || attachment.url || '',
      extraction: attachment.extraction || 'not-parsed', digest: attachment.digest || '',
      parsed: refs.some(ref => ref.documentDigest && ref.documentDigest === attachment.digest)
    })));
    const failedAttachments = attachments.filter(attachment => !attachment.parsed);
    const missingSections = Object.entries(SECTIONS).filter(([, pattern]) => !pattern.test(text)).map(([key]) => key);
    const seasons = new Map();
    for (const notice of notices) {
      const declared = notice.scope && notice.scope.season;
      const years = [...new Set(String(declared || notice.title || '').match(/(?:19|20)\d{2}/g) || [])];
      const key = years.length === 1 ? years[0] : 'unassigned';
      if (!seasons.has(key)) seasons.set(key, []);
      seasons.get(key).push(notice);
    }
    const bySeason = [...seasons].map(([key, entries]) => {
      const materials = entries.flatMap(notice => notice.materials || []);
      const body = materials.map(materialText).join('\n');
      return { season: key, notices: entries.length,
        materialFiles: new Set(materials.map(ref => ref.path)).size,
        missingSections: Object.entries(SECTIONS).filter(([, pattern]) => !pattern.test(body)).map(([key]) => key) };
    }).sort((a, b) => b.season.localeCompare(a.season));
    const currentSeason = bySeason.find(row => row.season === season) || {
      season, notices: 0, materialFiles: 0, missingSections: Object.keys(SECTIONS)
    };
    const placeholderTracks = (contest.tracks || []).filter(track => track.placeholder === true).map(track => track.id);
    const missing = [];
    if (!notices.length) missing.push('no-notice-content');
    else if (!refs.length) missing.push('full-text-not-archived');
    if (failedAttachments.length) missing.push('attachments-not-fully-parsed');
    if (placeholderTracks.length || !(contest.tracks || []).length) missing.push('tracks-not-defined');
    if (notices.some(notice => notice.metadataOnly || notice.status === 'needs-review')) missing.push('notice-review-pending');
    if (missingSections.length) missing.push('information-sections-not-evidenced');
    if (!currentSeason.materialFiles) missing.push('current-season-materials-missing');
    else if (currentSeason.missingSections.length) missing.push('current-season-information-incomplete');
    return { contestId: contest.id, notices: notices.length, materialFiles: new Set(refs.map(ref => ref.path)).size,
      materialStatus: !refs.length ? 'missing' : failedAttachments.length ? 'partial' : 'collected',
      informationStatus: missing.length ? 'incomplete' : 'requires-review',
      mentionsAreNotVerifiedFacts: true, missingSections, placeholderTracks, missing, currentSeason, bySeason,
      failedAttachments: failedAttachments.filter((entry, i, all) => all.findIndex(other =>
        other.url === entry.url && other.noticeId === entry.noticeId) === i) };
  });
  return { season, materialFiles: cache.size, contests,
    summary: { contests: contests.length, withoutMaterials: contests.filter(row => row.materialStatus === 'missing').length,
      withUnparsedAttachments: contests.filter(row => row.failedAttachments.length).length,
      withUndefinedTracks: contests.filter(row => row.placeholderTracks.length).length,
      withMissingSections: contests.filter(row => row.missingSections.length).length,
      withoutCurrentSeasonMaterials: contests.filter(row => !row.currentSeason.materialFiles).length,
      requiresInformationReview: contests.filter(row => row.informationStatus !== 'verified').length } };
}

module.exports = { auditInformation, SECTIONS };
