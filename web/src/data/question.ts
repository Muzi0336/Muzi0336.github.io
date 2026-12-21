import { bankOrder, matchingTracks } from './bank';
import { languages, type Language } from '../records/practice';
import { buildLqInfo } from './lq';
export interface Question {
  id: string;
  title: string;
  year?: string;
  kind?: string;
  track?: string;
  tracks?: string[];
  stages?: string[];
  diff?: string;
  diffRaw?: string;
  diffFrom?: string;
  pct?: number | null;
  pctFrom?: string;
  num?: string;
  no?: number | string;
  label?: string;
  snippet?: string;
  expl?: string;
  answerFixed?: boolean;
  stem?: { t?: string; v: string }[];
  codeBlocks?: { t?: string; v: string }[];
  codeSource?: string;
  difficulty?: string;
  timeLimit?: string;
  memLimit?: string;
  note?: string;
  src?: string;
  samples?: { in?: string; out?: string; input?: string; output?: string; why?: string }[];
  sections?: { h: string; md?: string; p?: string[] }[];
  options?: Record<string, string>;
  answer?: string;
  expl?: string;
  statement?: string;
  input?: string;
  output?: string;
  constraints?: string[];
  url?: string;
  images?: string[];
  refs?: { src: string; num: string; slot?: string }[];
  slot?: string | number;
  paperRefs?: { p: string; s: number | string }[];
  papers?: string[];
  rawTitle?: string;
  trackFrom?: string;
  source?: string | { file?: string; locator?: string; sha?: string };
  idx?: number;
  minutes?: number;
  version?: string;
  excerpt?: string;
  objectives?: string[];
  keyQuestion?: string;
  analysis?: Record<string, unknown>;
  code?: Record<string, string>;
  quizzes?: { question: string; options: string[] }[];
  animation?: { type?: string; [key: string]: unknown };
}
declare global {
  interface Window {
    practiceQuestion?: Question;
    __contestLadder?: { unlock: (options: { expand: boolean }) => void };
    __deriveLadder?: { unlock: (options: { expand: boolean }) => void; reset?: () => void };
    A?: {
      state: { code: Record<string, Record<string, string>> };
      setCode: (id: string, lang: string, code: string) => void;
    };
    LQ?: { renderMath: (e: HTMLElement) => void };
  }
}
// Dotcpp occasionally inserts an extra blank after *every* data line.
// Compact that consistent presentation artifact only, never the copied source.
export function sampleText(raw: string, dotcpp: boolean) {
  const text = raw.replace(/\r\n/g, '\n');
  return dotcpp && /^[^\n]+(?:\n\n[^\n]+){2,}\n?$/.test(text) ? text.replace(/\n\n/g, '\n') : raw;
}

// 蓝桥专项纯函数（输入格式、云课示例兜底、填空识别等）见 ./lq.ts。
export function adapt(q: Question, linksOverride?: { prev?: string; next?: string; back?: string }) {
  const lq = location.pathname.includes('/lanqiao/'),
    algorithm = location.pathname.includes('/algorithm/'),
    // 学院蓝桥课程的练习题也进同一套练习台，记录键独立成 cc::<题号>
    course = location.pathname.includes('/bluebridge-course/');
  const params = new URLSearchParams(location.search),
    id = String(q.id);
  const track = (location.pathname.match(/contest\/(cpp|java|python)\//)?.[1] || 'c') as Language;
  const key = lq ? 'lq::' + id : algorithm ? 'a::' + id : course ? 'cc::' + id : `contest:${track}:${id}`;
  const order = lq ? bankOrder(params, id) : undefined;
  const links = document.querySelectorAll<HTMLAnchorElement>(lq ? '#navPair a' : '.qnav a');
  const source = q.url || (typeof q.source === 'string' ? q.source.match(/https?:\/\/[^\s；]+/)?.[0] : '');
  const requested = params.get('lang'),
    subjects = matchingTracks(q.tracks || [], order?.filters || {}),
    subject = subjects[0] || '';
  const lang =
    requested && Object.hasOwn(languages, requested)
      ? (requested as Language)
      : lq || algorithm
        ? /Java/.test(subject)
          ? 'java'
          : /Python/.test(subject)
            ? 'python'
            : 'cpp'
        : track;
  const single = q.kind === 'single';
  const rawSamples = q.samples || [];
  const lqInfo = lq ? buildLqInfo(q, rawSamples) : undefined;
  const effectiveSamples: NonNullable<Question['samples']> = rawSamples.length
    ? rawSamples
    : lqInfo?.fallbackSamples ?? [];
  const rawTitle = single ? document.querySelector('#title')?.textContent : q.title;
  const title = rawTitle || q.title || id;
  const group = lq ? '蓝桥杯' : algorithm ? '算法练习' : course ? '学院蓝桥课程' : '计挑赛 · ' + languages[track];
  const paper = params.get('p');
  return {
    lq,
    algorithm,
    key,
    id,
    track,
    contestTrack: lq || course ? subjects.filter(Boolean).join('、') : algorithm ? '' : languages[track],
    lang: lang as Language,
    single,
    title,
    group,
    retry: params.get('review') === '1',
    meta: [q.year, q.track, q.stages?.join('/'), q.diff || q.difficulty, q.timeLimit, q.memLimit]
      .filter(Boolean)
      .join('  ·  '),
    back:
      order?.back ||
      linksOverride?.back ||
      (lq
        ? paper
          ? 'paper.html?p=' + encodeURIComponent(paper)
          : 'bank.html?y=' + encodeURIComponent(q.year || '')
        : algorithm
          ? 'bank.html'
          : document.querySelector<HTMLAnchorElement>('#crumbYear')?.href || 'index.html'),
    prev: order?.prev ?? linksOverride?.prev ?? links[0]?.getAttribute('href'),
    next: order?.next ?? linksOverride?.next ?? links[1]?.getAttribute('href'),
    source: source && /^https?:\/\//.test(source) ? source : '',
    samples: effectiveSamples.map((s) => ({
      rawIn: s.in ?? s.input ?? '',
      rawOut: s.out ?? s.output ?? '',
      input: sampleText(s.in ?? s.input ?? '', q.src === 'dotcpp'),
      output: sampleText(s.out ?? s.output ?? '', q.src === 'dotcpp'),
      why: s.why,
    })),
    lqInfo,
  };
}
// Move live lesson nodes, retaining their original copy, reveal and quiz handlers.
export function connectLesson(host: HTMLElement, q: Question, ask: () => void) {
  const el = (name: string) => host.querySelector<HTMLElement>('[data-slot="' + name + '"]')!;
  const move = (selector: string, target: string) =>
    document.querySelectorAll<HTMLElement>(selector).forEach((n) => el(target).append(n));
  if (window.LQ) {
    document.querySelectorAll<HTMLElement>('#body > .prose').forEach((n) => {
      const heading = n.firstElementChild as HTMLElement | null;
      if (heading?.tagName === 'DIV' && n.id) {
        heading.removeAttribute('style');
        heading.className = 'pd-subhead';
      }
      el(/提示|范围|说明|约束/.test(heading?.textContent || '') ? 'tail' : 'stem').append(n);
    });
    // The archived rotation example lost the minus sign and its subscripts.
    // Repair just the known notation, without altering the source or code blocks.
    if (String(q.id) === '3351') {
      for (const paragraph of el('stem').querySelectorAll('p')) {
        if (paragraph.children.length) continue;
        const text = paragraph.textContent || '';
        const parts = text.replace('Bk?1', 'Bk−1').split(/(Ai|B(?:k−1|[12k]))/g);
        if (parts.length === 1) continue;
        paragraph.replaceChildren();
        parts.forEach((part, i) => {
          if (i % 2 === 0) paragraph.append(part);
          else {
            const index = document.createElement('sub');
            index.textContent = part.slice(1);
            paragraph.append(part[0], index);
          }
        });
      }
    }
    move('#ioGrid .io-card', 'io');
    move('#sol', 'solution');
    move('#sideBody,#noteBody', 'details');
    const addCopy = () => {
      el('solution')
        .querySelectorAll('pre')
        .forEach((n) => {
          if (n.dataset.copyReady) return;
          n.dataset.copyReady = 'yes';
          const b = document.createElement('button');
          b.textContent = '复制代码';
          b.onclick = () =>
            navigator.clipboard
              .writeText(n.textContent || '')
              .then(() => (b.textContent = '已复制'))
              .catch(() => (b.textContent = '请手动复制'));
          n.before(b);
        });
    };
    new MutationObserver(addCopy).observe(el('solution'), { childList: true, subtree: true });
    el('solution').addEventListener(
      'click',
      (e) => {
        if ((e.target as Element).closest('[data-ai]')) {
          e.stopPropagation();
          ask();
        }
      },
      true,
    );
    for (const list of host.querySelectorAll('ol + ol')) {
      const previous = list.previousElementSibling as HTMLOListElement;
      previous.append(...list.children);
      list.remove();
    }
    for (const node of host.querySelectorAll<HTMLElement>('.io-card .cap'))
      node.textContent = node.textContent?.includes('输入') ? '输入格式' : '输出格式';
    window.LQ.renderMath(el('stem'));
    window.LQ.renderMath(el('io'));
    window.LQ.renderMath(el('tail'));
  } else if (q.statement !== undefined) {
    move('#main .toolrow', 'details');
    move('#main .sec.first .prose', 'stem');
    move('#main .io-card', 'io');
    move('#main .constraints', 'tail');
    document.querySelectorAll<HTMLElement>('#main > .sec').forEach((n) => {
      if (n.id !== 'editorSec' && !n.querySelector('.samples,.io-grid') && !n.classList.contains('first'))
        el(n.querySelector('#quiz,#demo') || n.innerText.includes('理解自测') ? 'lesson' : 'solution').append(
          n,
        );
    });
    move('#side .card:not(:first-child)', 'details');
  } else {
    move('#stem', 'stem');
    document
      .querySelectorAll('#extraTop .subblock')
      .forEach((n) =>
        el(/输入|输出/.test(n.querySelector('h3')?.textContent || '') ? 'io' : 'tail').append(n),
      );
    move('#hintLadder,#extra > :not(.editor)', 'solution');
    move('#src', 'details');
  }
  return [
    q.title,
    q.sections
      ?.map((section) => section.md)
      .filter(Boolean)
      .join('\n')
      ?.replace('Bk?1', 'Bk−1') || el('stem').textContent,
    window.LQ ? '' : el('io').textContent,
    window.LQ ? '' : el('tail').textContent,
    JSON.stringify(q.options || {}),
  ].join('\n');
}
