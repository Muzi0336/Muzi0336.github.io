// 计挑赛题目页的新数据入口：直接加载各语言题库的 data.js，不再先执行旧 q.html 内联脚本。
import type { Question } from './question';

export type ContestVariant = 'c' | 'cpp' | 'java' | 'python';

export interface ContestConfig {
  variant: ContestVariant;
  dataUrl: string;
  dataGlobal: 'CDATA' | 'CDATA_CPP' | 'CDATA_JAVA' | 'CDATA_PY';
  lang: 'C' | 'C++' | 'Java' | 'Python';
  langLabel: string;
  answerKey: string;
  codePrefix: string;
  pageTitle: string;
}

export const CONTEST_CONFIGS: Record<ContestVariant, ContestConfig> = {
  c: {
    variant: 'c',
    dataUrl: '/problems/contest/data.js',
    dataGlobal: 'CDATA',
    lang: 'C',
    langLabel: 'C11',
    answerKey: 'cquiz.ans.v1',
    codePrefix: 'cquiz.code.',
    pageTitle: '题目详情 · C 语言真题',
  },
  cpp: {
    variant: 'cpp',
    dataUrl: '/problems/contest/cpp/data.js',
    dataGlobal: 'CDATA_CPP',
    lang: 'C++',
    langLabel: 'C++17',
    answerKey: 'contest.ans.cpp.v1',
    codePrefix: 'contest.code.cpp.',
    pageTitle: '题目详情 · C++ 真题',
  },
  java: {
    variant: 'java',
    dataUrl: '/problems/contest/java/data.js',
    dataGlobal: 'CDATA_JAVA',
    lang: 'Java',
    langLabel: 'Java 17',
    answerKey: 'contest.ans.java.v1',
    codePrefix: 'contest.code.java.',
    pageTitle: '题目详情 · Java 真题',
  },
  python: {
    variant: 'python',
    dataUrl: '/problems/contest/python/data.js',
    dataGlobal: 'CDATA_PY',
    lang: 'Python',
    langLabel: 'Python 3',
    answerKey: 'contest.ans.python.v1',
    codePrefix: 'contest.code.python.',
    pageTitle: '题目详情 · Python 真题',
  },
};

export interface ContestData {
  questions: Question[];
  years?: unknown[];
}

export interface LadderStep {
  title: string;
  html: string;
}

export interface LadderHandle {
  unlock: (options: { expand: boolean }) => void;
  reset: () => void;
}

declare global {
  interface Window {
    CDATA?: ContestData;
    CDATA_CPP?: ContestData;
    CDATA_JAVA?: ContestData;
    CDATA_PY?: ContestData;
    ProgressiveAnalysis?: {
      contest: (q: Question, esc: (value: unknown) => string) => LadderStep[];
      algorithm: (p: Question, fmt: (value: unknown) => string) => LadderStep[];
    };
    HintLadder?: {
      mount: (
        root: HTMLElement,
        options: { key: string; steps: LadderStep[]; note?: string; ephemeral?: boolean },
      ) => LadderHandle | null;
    };
  }
}

const dataLoads = new Map<string, Promise<ContestData>>();
const scriptLoads = new Map<string, Promise<void>>();

function loadScript(src: string) {
  const cached = scriptLoads.get(src);
  if (cached) return cached;
  const pending = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.contestLoader = '1';
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoads.delete(src);
      script.remove();
      reject(new Error('题目数据加载失败：' + src));
    };
    document.head.appendChild(script);
  });
  scriptLoads.set(src, pending);
  return pending;
}

export function loadContestData(config = contestConfig()): Promise<ContestData> {
  const cached = dataLoads.get(config.dataUrl);
  if (cached) return cached;
  const pending = loadScript(config.dataUrl)
    .then(() => {
      const data = window[config.dataGlobal];
      if (!data || !Array.isArray(data.questions)) throw new Error('题目索引缺少：' + config.dataUrl);
      return data;
    })
    .catch((error) => {
      dataLoads.delete(config.dataUrl);
      throw error;
    });
  dataLoads.set(config.dataUrl, pending);
  return pending;
}

// 与旧页一致：根目录是 C 语言入口，其它语言位于 /contest/<lang>/。
export function contestConfig(pathname = location.pathname): ContestConfig {
  const match = pathname.match(/\/problems\/contest\/(cpp|java|python)\/q\.html$/);
  return CONTEST_CONFIGS[(match?.[1] as ContestVariant) || 'c'];
}

export function contestHref(id: string, review: boolean) {
  return 'q.html?id=' + encodeURIComponent(id) + (review ? '&review=1' : '');
}

export function contestNavigation(questions: Question[], q: Question, review: boolean) {
  const sequence = questions.filter((item) => item.year === q.year && !item.dup);
  const index = sequence.findIndex((item) => item.id === q.id);
  return {
    prev: index > 0 ? contestHref(String(sequence[index - 1].id), review) : undefined,
    next: index >= 0 && index < sequence.length - 1 ? contestHref(String(sequence[index + 1].id), review) : undefined,
    back: 'index.html?year=' + encodeURIComponent(String(q.year)),
  };
}

export function contestTitle(q: Question, config: ContestConfig) {
  const language = config.lang === 'C' ? 'C 语言' : config.lang;
  return `${q.title} · ${q.year} ${language}真题`;
}

// 旧页 h1 对单选题统一显示“单选题 N”，而不是题库 data.js 里的完整题干（后者用于浏览器标题）。
export function contestDisplayTitle(q: Question) {
  return q.kind === 'single' && q.no != null && q.no !== '' ? '单选题 ' + q.no : q.title;
}

export function contestCodeId(q: Question, config: ContestConfig) {
  const pad = String(q.no ?? '').padStart(2, '0');
  return `${q.year}-${config.lang}-${q.kind === 'single' ? pad : 'P' + pad}`;
}

export function contestStemParagraphs(q: Question) {
  if (q.kind === 'single') return [];
  const first = (q.sections || [])[0];
  const paragraphs = first?.p?.length ? first.p : [q.snippet || ''];
  return paragraphs.filter(Boolean);
}

export function contestSubblocks(q: Question) {
  const rest = (q.sections || []).slice(1).filter((section) => section.h !== '样例');
  const io = rest.filter((section) => /输入|输出/.test(section.h));
  const tail = rest.filter((section) => !/输入|输出/.test(section.h));
  return { io, tail };
}

export function contestCodeInfo(q: Question) {
  const hasCode = !!(q.codeBlocks && q.codeBlocks.length);
  const isAiCode = q.codeSource === 'ai';
  const text = hasCode ? q.codeBlocks!.map((block) => block.v).join('\n') : '';
  const note = hasCode
    ? isAiCode
      ? '以下为 AI 参考代码（非官方），仅供对照思路，不保证评测通过。'
      : '以下为原卷配套参考代码（官方），整理自原始试卷，未经改写，仅供对照思路。'
    : '原始文件未提供参考代码，可依据样例与解析自行实现。';
  return {
    hasCode,
    isAiCode,
    text,
    lines: text ? text.split('\n') : [],
    title: isAiCode ? 'AI 参考代码' : '官方参考代码',
    note,
  };
}
