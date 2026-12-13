export type Entry = {
  id: string;
  title: string;
  year: string;
  tracks: string[];
  stages: string[];
  diff: string;
  pct: number | null;
  src: string;
};
export const filters = {
  track: ['语言', 'C/C++', 'Java', 'Python', '未标注'],
  group: ['组别', '大学A组', '大学B组', '大学C组', '研究生组', '未标注'],
  stage: ['赛段', '省赛', '国赛', '省赛及国赛', '未标注'],
  diff: ['难度', '入门', '简单', '中等', '困难', '未评定'],
  progress: ['进度', '未开始', '练习中', '未解决', '已解决'],
};
export function match(p: Entry, f: Record<string, string>, status = '未开始') {
  if ((f.y && p.year !== f.y) || (f.diff && p.diff !== f.diff) || (f.progress && f.progress !== status))
    return false;
  if (
    f.q &&
    ![p.title, p.id, ...p.tracks, ...p.stages].join(' ').toLowerCase().includes(f.q.trim().toLowerCase())
  )
    return false;
  if (f.stage) {
    const list = p.stages.map((s) =>
      s === '省赛及国赛' ? s : s.startsWith('省赛') ? '省赛' : /^(国赛|决赛)$/.test(s) ? '国赛' : '未标注',
    );
    if (!(list.length ? list : ['未标注']).includes(f.stage)) return false;
  }
  return matchingTracks(p.tracks, f).length > 0;
}
export function matchingTracks(tracks: string[], f: Record<string, string>) {
  return (tracks.length ? tracks : ['']).filter((t) => {
    const language = t.includes('C++') ? 'C/C++' : t.match(/Java|Python/)?.[0] || '未标注';
    const group = t.match(/大学[ABC]组|研究生组/)?.[0] || '未标注';
    return (!f.track || f.track === language) && (!f.group || f.group === group);
  });
}
export function bankOrder(params: URLSearchParams, id: string) {
  const token = params.get('list');
  if (!token) return;
  try {
    const data = JSON.parse(sessionStorage.getItem('practice.list.' + token) || 'null');
    if (!data || typeof data.query !== 'string' || !Array.isArray(data.ids)) return;
    const i = data.ids.indexOf(id);
    if (i < 0) return;
    const item = (index: number) =>
      data.ids[index]
        ? `problem.html?id=${encodeURIComponent(data.ids[index])}&list=${encodeURIComponent(token)}`
        : '';
    return {
      back: 'bank.html?' + data.query,
      prev: item(i - 1),
      next: item(i + 1),
      filters: Object.fromEntries(new URLSearchParams(data.query)),
    };
  } catch {
    return;
  }
}
