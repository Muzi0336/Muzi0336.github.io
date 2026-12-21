export const languages = { cpp: 'C++17', c: 'C11', python: 'Python 3', java: 'Java', csharp: 'C# (Mono)' };
export type Language = keyof typeof languages;
export const reasons = [
  '题意理解',
  '算法思路',
  '边界条件',
  '数据溢出',
  '语法错误',
  '时间复杂度',
  '输入输出',
  '其他',
];
export const outcomes = {
  wrong: '未解决',
  solved: '自主确认已解决',
  external: '外站通过（自行记录）',
  correct: '回答正确',
  mismatch: '输出不一致',
  error: '运行错误',
  sample: '样例通过',
  match: '自定义输出一致',
  run: '运行完成',
  stopped: '已中止',
};
export type Outcome = keyof typeof outcomes;
export const solved = (v: Outcome) => ['solved', 'external', 'correct'].includes(v);
export const failed = (v: Outcome) => ['wrong', 'error', 'mismatch'].includes(v);
// 分点评测的逐点结果（与 data/judge/types.ts 的 CaseResult 结构兼容，records 层不反向依赖 data 层）。
export interface AttemptCaseResult {
  caseId: string;
  status: string;
  score: number;
  timeMs?: number;
  memoryKb?: number;
  output?: string;
  error?: string;
}
export type Attempt = {
  id: string;
  key: string;
  title: string;
  at: number;
  updated: number;
  seconds: number;
  lang: Language;
  contestTrack?: string;
  code: string;
  outcome: Outcome;
  method: string;
  input: string;
  expected: string;
  output: string;
  error: string;
  tags: string[];
  note: string;
  aids: string[];
  diagnosis: string;
  /** 分点评测：实际得分 / 满分 / 逐点结果 / 配置版本 / 引擎；旧记录缺省，保持可读 */
  score?: number;
  maxScore?: number;
  caseResults?: AttemptCaseResult[];
  judgeConfigVersion?: number;
  judgeEngine?: string;
};
export function validAttempt(key: string, a: Attempt) {
  return (
    a &&
    key === 'practice.attempt.' + a.id &&
    /^(?:lq:|a:|contest:(?:cpp|java|python|c)):[\w.-]+$/.test(a.key) &&
    Object.hasOwn(languages, a.lang) &&
    Object.hasOwn(outcomes, a.outcome) &&
    (a.contestTrack === undefined || typeof a.contestTrack === 'string') &&
    [a.at, a.updated, a.seconds].every((n) => Number.isFinite(n) && n >= 0) &&
    [a.title, a.key, a.method, a.code, a.input, a.expected, a.output, a.error, a.note, a.diagnosis].every(
      (v) => typeof v === 'string',
    ) &&
    [a.tags, a.aids].every((v) => Array.isArray(v) && v.every((s) => typeof s === 'string')) &&
    (a.score === undefined || (Number.isFinite(a.score) && a.score >= 0)) &&
    (a.maxScore === undefined || (Number.isFinite(a.maxScore) && a.maxScore >= 0)) &&
    (a.judgeConfigVersion === undefined ||
      (Number.isInteger(a.judgeConfigVersion) && a.judgeConfigVersion > 0)) &&
    (a.judgeEngine === undefined || typeof a.judgeEngine === 'string') &&
    (a.caseResults === undefined ||
      (Array.isArray(a.caseResults) &&
        a.caseResults.every(
          (c) =>
            c &&
            typeof c.caseId === 'string' &&
            typeof c.status === 'string' &&
            Number.isFinite(c.score) &&
            c.score >= 0,
        )))
  );
}
export function attempts(entries: Record<string, string>, key?: string): Attempt[] {
  return Object.entries(entries)
    .filter(([k]) => k.startsWith('practice.attempt.'))
    .map(([k, v]) => {
      const a = JSON.parse(v);
      if (!validAttempt(k, a)) throw Error('练习记录格式无效');
      return a as Attempt;
    })
    .filter((a) => !key || a.key === key)
    .sort((a, b) => b.at - a.at);
}
export function link(key: string) {
  const [bank, track, id] = key.split(':');
  const path =
    bank === 'lq'
      ? 'lanqiao/problem'
      : bank === 'a'
        ? 'algorithm/q'
        : 'contest/' + (track === 'c' ? '' : track + '/') + 'q';
  return `/problems/${path}.html?id=${encodeURIComponent(id)}`;
}
export function draftKey(key: string, lang: Language, retry: boolean) {
  const [bank, track, id] = key.split(':');
  if (retry || (bank === 'contest' && lang !== track))
    return `practice.code.${key}.${lang}.${retry ? 'retry' : 'main'}`;
  if (bank === 'lq') return `lq.code.${id}.${lang === 'python' ? 'py' : lang}`;
  if (bank === 'a') return 'arena.v1';
  return track === 'c' ? `cquiz.code.${id}` : `contest.code.${track}.${id}`;
}
export function validDraft(
  name: string,
  d: { key: string; at: number; lang: Language; retry: boolean; title: string; storage: string },
) {
  return (
    d &&
    name === 'practice.draft.' + d.key &&
    /^(?:lq:|a:|contest:(?:cpp|java|python|c)):[\w.-]+$/.test(d.key) &&
    Number.isFinite(d.at) &&
    d.at >= 0 &&
    typeof d.title === 'string' &&
    typeof d.retry === 'boolean' &&
    Object.hasOwn(languages, d.lang) &&
    d.storage === draftKey(d.key, d.lang, d.retry)
  );
}
// 错题本收录范围：整题失败（wrong），或分点评测拿到部分分但未满分（mismatch + 逐点结果 + 0<score<max）。
// 旧单样例 mismatch（无 caseResults/score）维持原行为不进错题本；CE/SE 不自动收录。
export function isMistakeAttempt(a: Attempt): boolean {
  if (a.outcome === 'wrong') return true;
  return (
    a.outcome === 'mismatch' &&
    Array.isArray(a.caseResults) &&
    a.caseResults.length > 0 &&
    typeof a.score === 'number' &&
    typeof a.maxScore === 'number' &&
    a.score > 0 &&
    a.score < a.maxScore
  );
}
export function saveAttempt(a: Attempt) {
  const name = 'practice.attempt.' + a.id,
    value = JSON.stringify(a);
  if (!validAttempt(name, a)) throw Error('尝试格式无效');
  return window.StudyRecords.merge((entries) => {
    const next = { ...entries, [name]: value };
    if (!entries[name] && isMistakeAttempt(a)) {
      const progress = JSON.parse(entries['mistakes.review.v1'] || '{}');
      progress[a.key] = { stage: 0, due: a.at, last: a.at, mastered: false, updatedAt: a.at };
      next['mistakes.review.v1'] = JSON.stringify(progress);
    }
    return { entries: next, result: true };
  });
}
export type PracticeSummary = {
  key: string;
  title: string;
  at: number;
  lang: Language;
  langs: Language[];
  tags: string[];
  count: number;
  status: string;
  wrong: boolean;
  retry: boolean;
  note: string;
};
export function summaries(entries: Record<string, string>) {
  const rows = new Map<string, PracticeSummary>();
  function get(key: string, lang: Language) {
    if (!rows.has(key))
      rows.set(key, {
        key,
        title: '',
        lang,
        langs: [],
        at: 0,
        tags: [],
        count: 0,
        status: '练习中',
        wrong: false,
        retry: false,
        note: '',
      });
    const row = rows.get(key)!;
    if (!row.langs.includes(lang)) row.langs.push(lang);
    return row;
  }
  const arena = JSON.parse(entries['arena.v1'] || '{}');
  for (const [id, v] of Object.entries(arena.code || {}))
    for (const [l, code] of Object.entries(v || {}))
      if (code && Object.hasOwn(languages, l)) get('a::' + id, l as Language);
  for (const [k, v] of Object.entries(entries)) {
    if (!v) continue;
    const lq = k.match(/^lq\.code\.(.+)\.(py|java|cpp|c)$/),
      c = k.match(/^(?:cquiz\.code|contest\.code\.(cpp|java|python))\.(.+)$/);
    if (lq) get('lq::' + lq[1], lq[2] === 'py' ? 'python' : (lq[2] as Language));
    if (c) get(`contest:${c[1] || 'c'}:${c[2]}`, (c[1] || 'c') as Language);
    const ans = k.match(/^(?:cquiz\.ans|contest\.ans\.(cpp|java|python))\.v1$/);
    if (ans)
      for (const [id, data] of Object.entries(JSON.parse(v))) {
        const a = data as { ok: boolean; at: number };
        if (typeof a?.ok !== 'boolean') continue;
        const row = get(`contest:${ans[1] || 'c'}:${id}`, (ans[1] || 'c') as Language);
        row.wrong = !a.ok;
        row.status = a.ok ? '已解决' : '未解决';
        row.at = Number(a.at) || 0;
      }
    if (k.startsWith('practice.draft.')) {
      const d = JSON.parse(v);
      if (!validDraft(k, d) || !entries[d.storage]) continue;
      const row = get(d.key, d.lang);
      if (d.at >= row.at) Object.assign(row, { title: d.title, at: d.at, lang: d.lang, retry: d.retry });
    }
  }
  for (const a of attempts(entries).reverse()) {
    const r = get(a.key, a.lang);
    r.title = a.title;
    r.count++;
    if (a.at >= r.at) {
      r.lang = a.lang;
      r.at = a.at;
      r.retry = a.aids.includes('重做');
    }
    if (a.outcome === 'wrong') {
      r.wrong = true;
      r.status = '未解决';
    } else if (solved(a.outcome)) r.status = '已解决';
    r.tags = [...new Set([...r.tags, ...a.tags])];
    if (a.note) r.note = a.note;
  }
  return rows;
}
