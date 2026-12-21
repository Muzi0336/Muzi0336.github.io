// 蓝桥题目页的新数据入口：直接加载单题分片（必要时回退到 catalog + 整年分片），
// 不再依赖旧 problem.html 先执行并写入 window.practiceQuestion。
import type { Question } from './question';
import { escapeHtml } from './site-markdown.ts';

export interface LanqiaoNavPos {
  pos?: number;
  total?: number;
  prev: [string, string] | null;
  next: [string, string] | null;
  year?: string;
  title?: string;
}

export interface LanqiaoNav {
  year?: LanqiaoNavPos;
  papers?: Record<string, LanqiaoNavPos>;
}

export interface LanqiaoUnit {
  id: string;
  q: Question;
  nav?: LanqiaoNav;
}

export interface SolutionItem {
  aid: string;
  title?: string;
  date?: string;
  likes?: number;
  views?: number;
  author?: string;
  lang?: string;
  md?: string;
  url?: string;
}

export interface PaperMeta {
  title?: string;
  year?: string;
  stage?: string;
  lang?: string;
  group?: string;
  url?: string;
  count?: number;
}

interface CatalogData {
  generated?: string;
  papers?: { id: string; title?: string }[];
  problems: Question[];
}

declare global {
  interface Window {
    LQ_ONE?: LanqiaoUnit;
    LQ_CATALOG?: CatalogData;
    LQ_PAGES?: Record<string, Record<string, Question>>;
    LQ_SOL?: Record<string, Record<string, SolutionItem[]>>;
    LQ_PAPERS?: { papers?: Record<string, PaperMeta> };
  }
}

const BASE = '/problems/lanqiao/data';
const scriptLoads = new Map<string, Promise<void>>();
const unitLoads = new Map<string, Promise<LanqiaoUnit>>();
const solutionLoads = new Map<string, Promise<Record<string, SolutionItem[]>>>();
let papersLoad: Promise<Record<string, PaperMeta>> | undefined;

function loadScript(src: string) {
  const cached = scriptLoads.get(src);
  if (cached) return cached;
  const pending = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.lanqiaoLoader = '1';
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoads.delete(src);
      script.remove();
      reject(new Error('资源加载失败：' + src));
    };
    document.head.appendChild(script);
  });
  scriptLoads.set(src, pending);
  return pending;
}

async function loadUnitShard(id: string): Promise<LanqiaoUnit> {
  await loadScript(`${BASE}/q/${encodeURIComponent(id)}.js`);
  const unit = window.LQ_ONE;
  if (!unit || unit.id !== id || !unit.q) throw new Error('单题分片缺少：' + id);
  return unit;
}

async function loadUnitFromCatalog(id: string): Promise<LanqiaoUnit> {
  await loadScript(`${BASE}/catalog.js`);
  const catalog = window.LQ_CATALOG;
  if (!catalog?.problems) throw new Error('题目索引加载失败');
  const row = catalog.problems.find((problem) => String(problem.id) === id);
  if (!row) throw new Error('没有这道题：' + id);
  const year = String(row.year || '');
  const generated = (catalog.generated || '').replace(/-/g, '');
  await loadScript(`${BASE}/p-${encodeURIComponent(year)}.js${generated ? `?v=${generated}` : ''}`);
  const full = window.LQ_PAGES?.[year]?.[id];
  if (!full) throw new Error('分片里没有这道题：' + id);
  return { id, q: full };
}

export function loadLanqiaoUnit(id: string): Promise<LanqiaoUnit> {
  const cached = unitLoads.get(id);
  if (cached) return cached;
  const pending = loadUnitShard(id)
    .catch(() => loadUnitFromCatalog(id))
    .catch((error) => {
      unitLoads.delete(id);
      throw error;
    });
  unitLoads.set(id, pending);
  return pending;
}

export function loadLanqiaoSolutions(year: string): Promise<Record<string, SolutionItem[]>> {
  const cached = window.LQ_SOL?.[year];
  if (cached) return Promise.resolve(cached);
  const running = solutionLoads.get(year);
  if (running) return running;
  const pending = loadScript(`${BASE}/sol-${encodeURIComponent(year)}.js`)
    .then(() => window.LQ_SOL?.[year] || {})
    .catch(() => ({}) as Record<string, SolutionItem[]>);
  solutionLoads.set(year, pending);
  return pending;
}

export function loadLanqiaoPapers(): Promise<Record<string, PaperMeta>> {
  const existing = window.LQ_PAPERS?.papers;
  if (existing) return Promise.resolve(existing);
  if (!papersLoad) {
    papersLoad = loadScript(`${BASE}/lq-papers.js`)
      .then(() => window.LQ_PAPERS?.papers || {})
      .catch(() => ({}));
  }
  return papersLoad;
}

// 上下题链接沿用旧页面的口径：list token（题库筛选进入）优先，由 adapt 的 bankOrder 处理；
// 否则取单题分片自带的 nav，优先当前试卷，其次按年份。
export function lanqiaoLinks(unit: LanqiaoUnit, params: URLSearchParams) {
  const nav = unit.nav;
  if (!nav) return {};
  const paperId = params.get('p') || '';
  const entry = paperId && nav.papers ? nav.papers[paperId] : nav.year;
  if (!entry) return {};
  const query =
    (paperId ? '&p=' + encodeURIComponent(paperId) : '') +
    (params.get('review') === '1' ? '&review=1' : '');
  const href = (id: string) => 'problem.html?id=' + encodeURIComponent(id) + query;
  return {
    prev: entry.prev ? href(entry.prev[0]) : undefined,
    next: entry.next ? href(entry.next[0]) : undefined,
  };
}

/* ---------- 展示口径（与旧 problem.html 保持一致） ---------- */

export function numText(q: Question) {
  if (q.src === 'luogu') return String(q.id);
  if (q.src === 'lanqiao') return '#' + (q.num || String(q.id).replace(/^lqt?/, ''));
  return '#' + q.id;
}

export function srcName(src?: string) {
  return src === 'luogu' ? '洛谷题单' : src === 'lanqiao' ? '蓝桥云课' : 'Dotcpp';
}

export function pctName(from?: string) {
  return from === 'luogu' ? '洛谷口径' : from === 'lanqiao' ? '云课口径' : '站点口径';
}

export function pctText(value?: number | null) {
  if (value == null) return '—';
  return value.toFixed(2).replace(/\.?0+$/, '') + '%';
}

export function trackParts(tracks?: string[]) {
  const subs: string[] = [];
  const groups: string[] = [];
  for (const track of tracks || []) {
    const m = String(track).match(/^(C\/C\+\+|C\+\+|Python|Java)\s*(.*)$/);
    if (m) {
      if (m[1]) subs.push(m[1]);
      if (m[2]) groups.push(m[2]);
    } else if (track) {
      subs.push(track);
    }
  }
  const uniq = (list: string[]) => list.filter((item, index) => list.indexOf(item) === index);
  return {
    subject: uniq(subs).join(' / ') || '未标注',
    group: uniq(groups).join(' / ') || '—',
  };
}

export function buildInfoRows(q: Question, fillLabel: string): [string, string][] {
  const parts = trackParts(q.tracks);
  const rows: [string, string][] = [
    ['题号', numText(q)],
    ['来源', srcName(q.src)],
  ];
  if (fillLabel) rows.push(['题型', fillLabel]);
  if (q.slot != null && q.slot !== '') rows.push(['组内题号', '第 ' + q.slot + ' 题']);
  rows.push(
    ['首见年份', q.year || ''],
    ['赛段', (q.stages || []).join(' / ') || '—'],
    ['科目', parts.subject],
    ['组别', parts.group],
    [
      '难度',
      (q.diff || '') +
        (q.diffRaw && q.diffRaw !== q.diff ? ' · ' + q.diffRaw : '') +
        (q.diffFrom === 'luogu'
          ? '（洛谷实判）'
          : q.diffFrom === 'lanqiao'
            ? '（云课通过率推算）'
            : ''),
    ],
    ['通过率', pctText(q.pct) + '（' + pctName(q.pctFrom) + '）'],
    ['时限 / 内存', (q.timeLimit || '—') + ' / ' + (q.memLimit || '—')],
  );
  if (q.tracks && q.tracks.length > 1) rows.splice(6, 0, ['赛道', q.tracks.join('、')]);
  return rows;
}

export function refLinks(q: Question) {
  return (q.refs || []).map((ref) => ({
    label: (ref.src === 'luogu' ? '洛谷 ' : 'Dotcpp ') + ref.num,
    href:
      ref.src === 'luogu'
        ? 'https://www.luogu.com.cn/problem/' + encodeURIComponent(ref.num)
        : 'https://www.dotcpp.com/oj/problem' +
          encodeURIComponent(String(ref.num).replace(/^#/, '')) +
          '.html',
  }));
}

export function paperLinks(q: Question, papers: Record<string, PaperMeta>) {
  return (q.paperRefs || [])
    .map((ref) => ({ ref, meta: papers[ref.p] }))
    .filter((item): item is { ref: NonNullable<Question['paperRefs']>[number]; meta: PaperMeta } =>
      Boolean(item.meta),
    )
    .map(({ ref, meta }) => ({
      href: meta.url || '#',
      title: meta.title || '',
      brief: [String(meta.year || '').replace(/^\d{4}年/, ''), meta.stage, meta.lang, meta.group]
        .filter(Boolean)
        .join(' '),
      slot: ref.s,
    }));
}

export const IO_HEADS = ['输入格式', '输出格式', '输入', '输出'];
export const TAIL_HEAD_RE = /提示|范围|说明|约束/;

export function paperSections(q: Question) {
  const sections = q.sections || [];
  const ioIn = sections.find((s) => /^输入(格式)?$/.test(s.h));
  const ioOut = sections.find((s) => /^输出(格式)?$/.test(s.h));
  const rest = sections.filter((s) => IO_HEADS.indexOf(s.h) < 0);
  const mdAll = rest.map((s) => s.md).join('\n');
  const anchored = rest.map((section, index) => ({ ...section, id: 'sec-' + index }));
  return {
    ioIn,
    ioOut,
    stem: anchored.filter((s) => !TAIL_HEAD_RE.test(s.h)),
    tail: anchored.filter((s) => TAIL_HEAD_RE.test(s.h)),
    extraImages: (q.images || []).filter((src) => mdAll.indexOf(src.split('/').pop() || '') < 0),
  };
}

export function statementText(q: Question) {
  const body = (q.sections || [])
    .map((section) => section.md)
    .filter(Boolean)
    .join('\n')
    .replace('Bk?1', 'Bk−1');
  return [q.title, body || q.title, '', '', JSON.stringify(q.options || {})].join('\n');
}

/* ---------- 题解正文：保留换行的轻量渲染（旧 solText 的迁移副本） ---------- */

export function solutionMarkdown(md?: string) {
  const lines = String(md || '')
    .replace(/\r/g, '')
    .split('\n');
  const out: string[] = [];
  let buf: string[] = [];
  let code: string[] = [];
  let inCode = false;
  const inline = (t: string) =>
    escapeHtml(t)
      .replace(/!\[\]\((https?:\/\/[^)\s]+)\)/g, '<img src="$1" alt="题解配图" loading="lazy">')
      .replace(
        /\[([^\]]{1,80})\]\((https?:\/\/[^)\s]+)(?:\s+&quot;[^&]*&quot;|\s+"[^"]*")?\)/g,
        '<a href="$2" target="_blank" rel="noopener">$1</a>',
      )
      .replace(/`([^`\n]{1,80})`/g, '<code>$1</code>')
      .replace(/\*\*([^*\n]{1,60})\*\*/g, '<b>$1</b>');
  const flushBuf = () => {
    if (!buf.length) return;
    out.push('<p>' + buf.join('<br>') + '</p>');
    buf = [];
  };
  const flushCode = () => {
    if (!code.length) return;
    out.push('<pre class="sol-code">' + escapeHtml(code.join('\n')) + '</pre>');
    code = [];
  };
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        flushBuf();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      code.push(line);
      continue;
    }
    const t = line.trim();
    if (!t) {
      flushBuf();
      continue;
    }
    if (/^#{1,6}\s+/.test(t)) {
      flushBuf();
      out.push('<h5 class="sol-h">' + inline(t.replace(/^#{1,6}\s+/, '')) + '</h5>');
      continue;
    }
    if (/^[*\-_=]{3,}$/.test(t)) {
      flushBuf();
      out.push('<hr class="sol-hr">');
      continue;
    }
    buf.push(inline(line));
  }
  flushBuf();
  flushCode();
  return '<div class="sol-text">' + out.join('') + '</div>';
}

/* ---------- KaTeX：题面与展开的题解按需渲染 ---------- */

let mathLoad: Promise<boolean> | undefined;
function loadMath() {
  if (typeof window.renderMathInElement === 'function') return Promise.resolve(true);
  if (mathLoad) return mathLoad;
  const load = (src: string) =>
    new Promise<boolean>((resolve) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  if (!document.querySelector('link[data-lq-katex]')) {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = '/problems/lanqiao/vendor/katex.min.css';
    style.setAttribute('data-lq-katex', '1');
    document.head.appendChild(style);
  }
  mathLoad = load('/problems/lanqiao/vendor/katex.min.js').then((ok) => {
    if (!ok) return false;
    return load('/problems/lanqiao/vendor/auto-render.min.js');
  });
  return mathLoad;
}

export function renderMath(root: HTMLElement | null) {
  if (!root) return;
  const text = root.innerText || root.textContent || '';
  if (!/\\\(|\\\[|(^|[^\\])\$/.test(text)) return;
  const api = window.renderMathInElement;
  if (typeof api !== 'function') {
    void loadMath().then((ok) => {
      if (ok) renderMath(root);
    });
    return;
  }
  try {
    api(root, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true },
      ],
      throwOnError: false,
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
    });
  } catch {
    /* 题面公式渲染失败不应阻断练习 */
  }
}

declare global {
  interface Window {
    renderMathInElement?: (root: HTMLElement, options: Record<string, unknown>) => void;
  }
}
