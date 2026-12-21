// 蓝桥杯练习台专项适配：输入输出格式提取、云课示例兜底、结果填空识别、
// Dotcpp 空行/多组提示。纯函数、无 DOM 依赖，便于 node:test 直接覆盖。
import type { Question } from './question';

export type FillKind = '' | 'result' | 'code';
export type StarterLang = 'c' | 'cpp' | 'java' | 'py';

export interface FillInfo {
  kind: FillKind;
  label: string;
  reason: string;
  starters: Partial<Record<StarterLang, string>>;
  langs: StarterLang[];
}

export interface LqInfo {
  inputFormat: string;
  outputFormat: string;
  fallbackSamples: { in: string; out: string }[];
  noStdin: boolean;
  noStdinReason: string;
  multiGroup: boolean;
  fill: FillInfo;
}

const IO_INPUT_RE = /^输入(格式|描述|说明|要求|信息)?\s*$/;
const IO_OUTPUT_RE = /^输出(格式|描述|说明|要求|信息)?\s*$/;
const EXAMPLE_HEAD_RE = /^(示例|样例)\s*\d*/;
// 洛谷/云课结果填空题会在输入或输出格式里明确说明“只填结果/直接输出”。
const FILL_BLANK_RE =
  /结果填空|只需要算出结果|提交答案时只填写|编写一个程序输出这个|无需(标准)?输入|没有输入/;
const LANG_TAG_RE = /^(txt|text|c|cpp|cc|c\+\+|java|python|py|go|js|json|xml|html)\s*$/i;

function plainText(md: string): string {
  return String(md || '')
    .replace(/```[^\n]*\n?/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*`~_$]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractIoFormat(sections: Question['sections'], kind: 'input' | 'output'): string {
  const re = kind === 'input' ? IO_INPUT_RE : IO_OUTPUT_RE;
  const sec = (sections || []).find((s) => re.test((s.h || '').trim()));
  if (!sec) return '';
  return plainText(sec.md || '').slice(0, 600);
}

// 云课把「示例 N」小节转成 “输入 txt … 输出 txt …” 的文本。仅在结构化 samples
// 缺失时保守切分：输入/输出都能切出非空内容才收录，切不出来就放弃，绝不臆造。
export function parseLanqiaoExamples(sections: Question['sections']): { in: string; out: string }[] {
  const out: { in: string; out: string }[] = [];
  const seen = new Set<string>();
  for (const sec of sections || []) {
    if (!EXAMPLE_HEAD_RE.test((sec.h || '').trim())) continue;
    const md = String(sec.md || '');
    const m = md.match(
      /输入\s*[:：]?\s*(?:txt|text|c|cpp|cc|c\+\+|java|python|py)?\s*([\s\S]*?)\s*输出\s*[:：]?\s*(?:txt|text|c|cpp|cc|c\+\+|java|python|py)?\s*([\s\S]*?)$/i,
    );
    if (!m) continue;
    const clean = (s: string) =>
      s
        .replace(/```[^\n]*\n?/g, '')
        .replace(/```/g, '')
        .replace(/^[ \t]*>[ \t]?/gm, '')
        .replace(/\r/g, '')
        .replace(/[ \t]+$/gm, '')
        .trim();
    const input = clean(m[1]);
    const output = clean(m[2]);
    if (!input || !output || input.length > 4000 || output.length > 4000) continue;
    if (LANG_TAG_RE.test(input) || LANG_TAG_RE.test(output)) continue;
    const key = input + '\u0000' + output;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ in: input, out: output });
  }
  return out;
}

export function detectNoStdin(inputFormat: string, outputFormat: string): { likely: boolean; reason: string } {
  const hit = FILL_BLANK_RE.test(inputFormat) || FILL_BLANK_RE.test(outputFormat);
  return hit
    ? { likely: true, reason: '题面标注为结果填空，通常无需标准输入；可勾选「无输入直接运行」。' }
    : { likely: false, reason: '' };
}

export function detectMultiGroup(src: string | undefined, samples: { in?: string; input?: string }[]): boolean {
  if (src !== 'dotcpp') return false;
  return samples.some((s) => /\n\s*\n/.test(s.in ?? s.input ?? ''));
}

// 代码补全填空：题面「源代码」小节给出带下划线的程序，按语言各存一份。
const STARTER_LABEL: Record<string, StarterLang> = {
  c: 'c',
  'c++': 'cpp',
  cpp: 'cpp',
  java: 'java',
  py: 'py',
  python: 'py',
};
const STARTER_FENCE_RE =
  /(?:\*\*)?\s*(C\+\+|C|Java|Python|Py)\s*(?:\*\*)?\s*\n+\s*```([\w+#]*)\n([\s\S]*?)```/g;

export function parseCodeStarters(sections: Question['sections']): FillInfo['starters'] {
  const starters: FillInfo['starters'] = {};
  const labeled = (md: string, taggedOnly: boolean) => {
    for (const m of md.matchAll(STARTER_FENCE_RE)) {
      const tag = (m[2] || '').toLowerCase();
      if (taggedOnly && !['c', 'cpp', 'cc', 'java', 'py', 'python'].includes(tag)) continue;
      const lang = STARTER_LABEL[m[1].toLowerCase()] || STARTER_LABEL[tag];
      if (!lang || starters[lang]) continue;
      const code = m[3].replace(/^\n+|\s+$/g, '');
      if (code) starters[lang] = code;
    }
  };
  const sec = (sections || []).find((s) => /源代码|源程序/.test((s.h || '').trim()));
  if (sec) labeled(String(sec.md || ''), false);
  // 少数云课题目把「**C** + 代码围栏」直接写在题目描述里，没有单独源代码小节。
  // 只在源代码小节缺失且围栏标了编程语言时兜底，避免把样例 text 块当源码。
  if (!Object.keys(starters).length)
    for (const s of sections || []) labeled(String(s.md || ''), true);
  // 兜底：没有加粗语言名，只有代码围栏的语言标记。
  if (!Object.keys(starters).length && sec)
    for (const m of String(sec.md || '').matchAll(/```([\w+#]+)\n([\s\S]*?)```/g)) {
      const lang = STARTER_LABEL[(m[1] || '').toLowerCase()];
      const code = m[2].replace(/^\n+|\s+$/g, '');
      if (lang && code && !starters[lang]) starters[lang] = code;
    }
  return starters;
}

const CODE_FILL_RE = /代码补全填空|代码填空|补全[^。\n]{0,8}(源代码|代码)|填写代码|填入代码/;
const RESULT_FILL_RE = /本题为填空题|结果填空|只需要算出结果|算出结果后|在提交答案时只填写|只填写这个/;

export function buildFill(q: Question): FillInfo {
  const sections = q.sections || [];
  const starters = parseCodeStarters(sections);
  const langs = Object.keys(starters) as StarterLang[];
  const text = [q.title, ...sections.map((s) => s.h + '\n' + (s.md || ''))].join('\n');
  if (langs.length || CODE_FILL_RE.test(text))
    return {
      kind: 'code',
      label: '代码补全填空',
      reason:
        '题干已给出源代码，把划线处补全后按题目要求运行；部分题目需标准输入，以题面样例为准。',
      starters,
      langs,
    };
  if (RESULT_FILL_RE.test(text))
    return {
      kind: 'result',
      label: '结果填空',
      reason:
        '本题没有标准输入和样例；算出结果后用输出语句打印，输出就是答案。',
      starters,
      langs,
    };
  return { kind: '', label: '', reason: '', starters: {}, langs: [] };
}

export function buildLqInfo(q: Question, rawSamples: NonNullable<Question['samples']>): LqInfo {
  const sections = q.sections || [];
  const inputFormat = extractIoFormat(sections, 'input');
  const outputFormat = extractIoFormat(sections, 'output');
  const fallbackSamples = rawSamples.length ? [] : parseLanqiaoExamples(sections);
  const fill = buildFill(q);
  const detected = detectNoStdin(inputFormat, outputFormat);
  const multiGroup = detectMultiGroup(typeof q.src === 'string' ? q.src : undefined, rawSamples);
  return {
    inputFormat,
    outputFormat,
    fallbackSamples,
    noStdin: fill.kind ? true : detected.likely,
    noStdinReason: fill.kind ? fill.reason : detected.reason,
    multiGroup,
    fill,
  };
}
