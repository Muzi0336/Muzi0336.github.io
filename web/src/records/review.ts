export type ReviewState = { stage: number; due: number; last: number; mastered: boolean; updatedAt?: number };
export type ReviewRow = { key: string; label: string; href: string; category: string; progress: ReviewState; state: 'due' | 'later' | 'mastered' };
type Entries = Record<string, string>;
function read(entries: Entries, key: string): Record<string, unknown> {
  const value: unknown = JSON.parse(entries[key] ?? '{}');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('记录格式无效：' + key);
  return value as Record<string, unknown>;
}
function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function number(value: unknown) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0; }
export function normalizeReview(value: unknown): ReviewState {
  const row = object(value);
  return { stage: Math.min(3, Math.floor(number(row.stage))), due: number(row.due), last: number(row.last), mastered: row.mastered === true, ...(number(row.updatedAt) ? { updatedAt: number(row.updatedAt) } : {}) };
}
export function advanceReview(value: unknown, action: 'master' | 'again', now: number): ReviewState {
  const row = normalizeReview(value);
  if (action === 'again') return { ...row, mastered: false, stage: 0, due: now, updatedAt: now };
  if (row.mastered) return row;
  return row.stage >= 3
    ? { ...row, mastered: true, due: 0, updatedAt: now }
    : { ...row, stage: row.stage + 1, due: now + [1, 3, 7][row.stage] * 86400000, updatedAt: now };
}
export function reviewRows(entries: Entries, now = Date.now()): ReviewRow[] {
  const rows: ReviewRow[] = [];
  const progress = read(entries, 'mistakes.review.v1');
  const add = (key: string, label: string, path: string, id: string, category: string) => {
    const saved = normalizeReview(progress[key]);
    rows.push({ key, label, href: path + '?id=' + encodeURIComponent(id) + '&review=1', category, progress: saved, state: saved.mastered ? 'mastered' : saved.due > now ? 'later' : 'due' });
  };
  for (const [bank, tag, language] of [
    ['c', 'cquiz.ans.v1', 'C'], ['cpp', 'contest.ans.cpp.v1', 'C++'],
    ['java', 'contest.ans.java.v1', 'Java'], ['python', 'contest.ans.python.v1', 'Python'],
  ]) {
    for (const [id, answer] of Object.entries(read(entries, tag)))
      if (object(answer).ok === false) add(`contest:${bank}:${id}`, `${language} · ${id}`, `/problems/contest/${bank === 'c' ? '' : bank + '/'}q.html`, id, language);
  }
  for (const [id, wrong] of Object.entries(read(entries, 'lq.wrong'))) {
    const title = object(wrong).title;
    add(`lq::${id}`, typeof title === 'string' ? title : `蓝桥杯 · ${id}`, '/problems/lanqiao/problem.html', id, '蓝桥杯');
  }
  for (const [id, wrong] of Object.entries(object(read(entries, 'arena.v1').wrong)))
    if (wrong) add(`a::${id}`, `算法题 · ${id}`, '/problems/algorithm/q.html', id, '算法');
  const order = { due: 0, later: 1, mastered: 2 };
  return rows.sort((a, b) => order[a.state] - order[b.state] || a.progress.due - b.progress.due || a.key.localeCompare(b.key));
}
