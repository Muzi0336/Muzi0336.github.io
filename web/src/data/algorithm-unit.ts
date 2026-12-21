// 算法题目页的新数据入口：按顺序加载 ARENA 索引、本地状态工具、单题分片与演示资源，
// 不再依赖旧 q.html 内联脚本的 document.write 与 window.practiceQuestion 交接。
import type { Question } from './question';
import { escapeHtml } from './site-markdown.ts';

export interface ArenaData {
  problems: Question[];
  tracks?: string[];
}

export interface ArenaState {
  quiz: Record<string, Record<string, number>>;
  [key: string]: unknown;
}

export interface ArenaApi {
  data: ArenaData;
  state: ArenaState;
  save(): void;
  highlight(code: string, lang: string): string;
}

declare global {
  interface Window {
    ARENA?: ArenaData;
    ARENA_PROBLEM?: Question;
    renderArenaDemo?: (element: HTMLElement, problem: Question, options?: { compact?: boolean }) => void;
  }
}

// 课程练习页也声明了 window.A（另一套状态接口）；这里只取算法 arena.js 的 API。
function arenaApi(): ArenaApi | undefined {
  return (window as unknown as { A?: ArenaApi }).A;
}

const scriptLoads = new Map<string, Promise<void>>();

function loadScript(src: string) {
  const cached = scriptLoads.get(src);
  if (cached) return cached;
  const pending = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.algorithmLoader = '1';
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoads.delete(src);
      script.remove();
      reject(new Error('算法题目资源加载失败：' + src));
    };
    document.head.appendChild(script);
  });
  scriptLoads.set(src, pending);
  return pending;
}

const ROOT = '/problems/algorithm/assets';

export function algorithmHref(id: string, review: boolean) {
  return 'q.html?id=' + encodeURIComponent(id) + (review ? '&review=1' : '');
}

export function algorithmNavigation(arena: ArenaData, p: Question, review: boolean) {
  const idx = Number(p.idx || 1) - 1;
  const prev = arena.problems[idx - 1];
  const next = arena.problems[idx + 1];
  return {
    prev: prev ? algorithmHref(String(prev.id), review) : undefined,
    next: next ? algorithmHref(String(next.id), review) : undefined,
    back: 'bank.html',
  };
}

export function algorithmSameTrack(arena: ArenaData, p: Question) {
  return arena.problems.filter((item) => item.track === p.track && item.id !== p.id).slice(0, 6);
}

// 旧页的 fmt：先整体转义，再把 $...$ 变成行内公式 span；不执行任何原始 HTML。
export function formatAlgorithmText(value: unknown) {
  let html = escapeHtml(value == null ? '' : value);
  html = html.replace(
    /\$([^$]+)\$/g,
    (_match, expression: string) =>
      '<span class="mx">' + expression.replace(/\\mathrm\{([^}]*)\}/g, '$1').replace(/\\/g, '') + '</span>',
  );
  return html;
}

export function algorithmSourceInfo(p: Question) {
  const raw = typeof p.source === 'string' ? p.source : '';
  const url = raw.match(/https?:\/\/[^\s；]+/)?.[0] || '';
  const text = raw.split('；').slice(0, 2).join(' · ') || '—';
  return { url, text };
}

export function algorithmInfoRows(p: Question): [string, string][] {
  return [
    ['分类', p.track || '—'],
    ['难度', p.difficulty || '—'],
    ['建议时长', `${p.minutes ?? '—'} 分钟`],
    ['题号', String(p.id)],
    ['版本', 'v' + (p.version || '—')],
  ];
}

export function algorithmCodeLangs() {
  return [
    { key: 'cpp', label: 'C++ 11' },
    { key: 'c', label: 'C 11' },
    { key: 'python', label: 'Python 3.11' },
  ];
}

export function algorithmCodeText(p: Question, lang: string) {
  return (p.code || {})[lang] || '';
}

export function algorithmHighlight(p: Question, lang: string) {
  const code = algorithmCodeText(p, lang);
  const api = arenaApi();
  return api && typeof api.highlight === 'function' ? api.highlight(code, lang) : escapeHtml(code);
}

export function algorithmQuizState(p: Question): Record<string, number> {
  const api = arenaApi();
  if (api?.state?.quiz) return { ...(api.state.quiz[String(p.id)] || {}) };
  try {
    const all = JSON.parse(localStorage.getItem('arena.v1') || '{}') || {};
    return { ...(all.quiz?.[String(p.id)] || {}) };
  } catch {
    return {};
  }
}

export function saveAlgorithmQuiz(p: Question, questionIndex: number, optionIndex: number) {
  const api = arenaApi();
  if (api?.state) {
    api.state.quiz[String(p.id)] = api.state.quiz[String(p.id)] || {};
    api.state.quiz[String(p.id)][String(questionIndex)] = optionIndex;
    api.save();
    return;
  }
  try {
    const all = JSON.parse(localStorage.getItem('arena.v1') || '{}') || {};
    all.quiz = all.quiz || {};
    all.quiz[String(p.id)] = all.quiz[String(p.id)] || {};
    all.quiz[String(p.id)][String(questionIndex)] = optionIndex;
    localStorage.setItem('arena.v1', JSON.stringify(all));
  } catch {}
}

export interface AlgorithmUnit {
  problem: Question;
  arena: ArenaData;
  prev?: string;
  next?: string;
  back: string;
}

let unitLoad: Promise<AlgorithmUnit> | undefined;
let unitRequestedId: string | undefined;

export function loadAlgorithmUnit(requestedId?: string): Promise<AlgorithmUnit> {
  const id = requestedId || '';
  if (unitLoad && unitRequestedId === id) return unitLoad;
  unitRequestedId = id;
  unitLoad = (async () => {
    await loadScript(`${ROOT}/app_data.js`);
    await loadScript(`${ROOT}/arena.js`);
    const arena = window.ARENA;
    if (!arena || !Array.isArray(arena.problems) || !arena.problems.length) throw new Error('算法题库索引为空');
    const item = (id && arena.problems.find((problem) => String(problem.id) === id)) || arena.problems[0];
    window.ARENA_PROBLEM = undefined;
    await loadScript(`${ROOT}/problems/${encodeURIComponent(String(item.id))}.js`);
    const problem = window.ARENA_PROBLEM || window.ARENA?.problems.find((x) => String(x.id) === String(item.id));
    if (!problem) throw new Error('没有找到这道题：' + (id || item.id));
    if (problem.animation && problem.animation.type !== 'none' && problem.animation.type) {
      await loadScript(`${ROOT}/demo_captions.js`);
      await loadScript(`${ROOT}/lab.js`);
    }
    const links = algorithmNavigation(arena, problem, new URLSearchParams(location.search).get('review') === '1');
    return { problem, arena, ...links };
  })().catch((error) => {
    unitLoad = undefined;
    throw error;
  });
  return unitLoad;
}
