// 参考答案分片的浏览器侧运行时校验与展示元数据。
// 磁盘结构由 problems/lanqiao/source/build/check_answers.py 做跨语言校验，
// 本模块负责练习台懒加载时的防御性校验，失败即静默不展示，绝不阻断做题。
import type { AnswerCatalog, AnswerConfidence, AnswerShard, AnswerSource } from './types.ts';

export const ANSWER_CONFIDENCES: readonly AnswerConfidence[] = [
  'verified-run',
  'single-run',
  'cross',
  'conflict',
  'manual',
  'authorized',
  'fill-verified',
  'fill-cross',
  'fill-single',
  'fill-conflict',
  'verified-cross',
  'cross-run',
  'single-cross',
];

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  answer?: AnswerShard;
  catalog?: AnswerCatalog;
}

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0;
const inList = <T extends readonly string[]>(v: unknown, list: T): v is T[number] =>
  typeof v === 'string' && (list as readonly string[]).includes(v);

function validateSource(raw: unknown, where: string, errors: string[]): void {
  if (!raw || typeof raw !== 'object') {
    errors.push(`${where} 必须是对象`);
    return;
  }
  const s = raw as Record<string, unknown>;
  if (!isNonEmptyString(s.aid)) errors.push(`${where}.aid 必须是非空字符串`);
  if (s.url !== undefined && typeof s.url !== 'string') errors.push(`${where}.url 必须是字符串`);
  if (s.lang !== undefined && typeof s.lang !== 'string') errors.push(`${where}.lang 必须是字符串`);
  if (s.author !== undefined && typeof s.author !== 'string') errors.push(`${where}.author 必须是字符串`);
}

function validateCodeFills(raw: unknown, errors: string[]): void {
  if (!Array.isArray(raw) || raw.length === 0) {
    errors.push('code-fill 必须含 fills 数组');
    return;
  }
  let hasTop = false;
  raw.forEach((g, gi) => {
    const where = `fills[${gi}]`;
    if (!g || typeof g !== 'object') {
      errors.push(`${where} 必须是对象`);
      return;
    }
    const group = g as Record<string, unknown>;
    if (!isNonEmptyString(group.fam)) errors.push(`${where}.fam 必须是非空字符串`);
    if (!Array.isArray(group.slots)) {
      errors.push(`${where}.slots 必须是数组`);
      return;
    }
    group.slots.forEach((sl, si) => {
      const slotWhere = `${where}.slots[${si}]`;
      if (!sl || typeof sl !== 'object') {
        errors.push(`${slotWhere} 必须是对象`);
        return;
      }
      const slot = sl as Record<string, unknown>;
      if (!Array.isArray(slot.top)) {
        errors.push(`${slotWhere}.top 必须是数组`);
        return;
      }
      const validTop = slot.top.filter(
        (t) => t && typeof t === 'object' && isNonEmptyString((t as Record<string, unknown>).fill),
      );
      if (validTop.length > 0) hasTop = true;
    });
  });
  if (!hasTop) errors.push('code-fill 无有效 top 候选');
}

export function validateAnswerShard(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['答案分片必须是对象'] };
  }
  const c = raw as Record<string, unknown>;

  if (!isNonEmptyString(c.id)) errors.push('id 必须是非空字符串');
  if (!isNonEmptyString(c.answer)) errors.push('answer 必须是非空字符串');
  if (!isNonEmptyString(c.kind)) errors.push('kind 必须是非空字符串');
  if (!inList(c.confidence, ANSWER_CONFIDENCES)) {
    errors.push(`confidence 必须是 ${ANSWER_CONFIDENCES.join('/')}`);
  }

  if (!Array.isArray(c.source)) {
    errors.push('source 必须是数组');
  } else {
    c.source.forEach((s, i) => validateSource(s, `source[${i}]`, errors));
    const sources = c.source as AnswerSource[];
    if (c.confidence === 'verified-run') {
      if (sources.length < 2) errors.push('verified-run 至少需要 2 个独立运行来源');
      const bad = sources.filter((s) => !isNonEmptyString(s.aid) || s.method !== 'run');
      if (bad.length) errors.push('verified-run 每个来源需含 aid 且 method=run');
    } else if (c.confidence === 'single-run' && sources.length < 1) {
      errors.push('single-run 至少需要 1 个来源');
    } else if (c.confidence === 'verified-cross' || c.confidence === 'cross-run') {
      const distinct = new Set(sources.map((s) => `${s.source ?? ''}|${s.aid}`));
      if (c.confidence === 'verified-cross' && distinct.size < 2) {
        errors.push('verified-cross 至少需要 2 个独立来源');
      }
      if (c.confidence === 'cross-run' && !sources.some((s) => s.method === 'run')) {
        errors.push('cross-run 至少需要 1 个本地运行来源');
      }
    } else if (c.confidence === 'single-cross' && sources.length < 1) {
      errors.push('single-cross 至少需要 1 个来源');
    }
  }

  if (c.candidates !== undefined && !Array.isArray(c.candidates)) {
    errors.push('candidates 必须是数组');
  }

  if (c.kind === 'code-fill') {
    validateCodeFills(c.fills, errors);
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, errors: [], answer: raw as AnswerShard };
}

export function validateAnswerCatalog(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['答案目录必须是对象'] };
  }
  const c = raw as Record<string, unknown>;

  if (!isNonEmptyString(c.generated)) errors.push('generated 必须是非空字符串');
  if (typeof c.count !== 'number' || !Number.isInteger(c.count) || c.count < 0) {
    errors.push('count 必须是非负整数');
  }
  if (!Array.isArray(c.items)) {
    errors.push('items 必须是数组');
  } else {
    if (typeof c.count === 'number' && c.items.length !== c.count) {
      errors.push(`count(${c.count}) 与 items.length(${c.items.length}) 不一致`);
    }
    c.items.forEach((it, i) => {
      const where = `items[${i}]`;
      if (!it || typeof it !== 'object') {
        errors.push(`${where} 必须是对象`);
        return;
      }
      const x = it as Record<string, unknown>;
      if (!isNonEmptyString(x.id)) errors.push(`${where}.id 必须是非空字符串`);
      if (!isNonEmptyString(x.answer)) errors.push(`${where}.answer 必须是非空字符串`);
      if (!inList(x.confidence, ANSWER_CONFIDENCES)) errors.push(`${where}.confidence 非法`);
    });
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, errors: [], catalog: raw as AnswerCatalog };
}

export interface ConfidenceMeta {
  label: string;
  tone: 'ok' | 'warn' | 'bad' | 'muted';
  hint: string;
}

export function confidenceMeta(confidence: AnswerConfidence): ConfidenceMeta {
  switch (confidence) {
    case 'verified-run':
      return { label: '多源运行核验', tone: 'ok', hint: '≥2 个独立题解在本地编译/运行，结果一致' };
    case 'single-run':
      return { label: '单源运行参考', tone: 'warn', hint: '仅 1 篇题解运行得到，建议交叉核对' };
    case 'cross':
      return { label: '多源一致', tone: 'ok', hint: '多个来源正文答案一致' };
    case 'conflict':
      return { label: '来源冲突', tone: 'bad', hint: '多个题解结果不一致，暂不作为权威答案' };
    case 'manual':
      return { label: '人工核验', tone: 'ok', hint: '经人工核对的参考答案' };
    case 'authorized':
      return { label: '授权答案', tone: 'ok', hint: '官方/授权来源答案' };
    case 'fill-verified':
      return { label: '回填编译核验', tone: 'ok', hint: '候选片段已回填 starter 编译/运行并与参考输出一致' };
    case 'fill-cross':
      return { label: '多源一致片段', tone: 'ok', hint: '≥2 篇题解对齐提取出相同片段；尚未回填编译运行，仅供参考' };
    case 'fill-single':
      return { label: '单源片段', tone: 'warn', hint: '仅 1 篇题解提取，建议交叉核对' };
    case 'fill-conflict':
      return { label: '候选分散/缺失', tone: 'bad', hint: '多源片段不一致或未提取到，需结合题面与题解判断' };
    case 'verified-cross':
      return { label: '多源交叉核验', tone: 'ok', hint: '题解正文明写答案与本地跑通题解程序输出的结果一致，≥2 个独立来源' };
    case 'cross-run':
      return { label: '运行核对（存文本异议）', tone: 'warn', hint: '以本地跑通题解程序的输出为准，题解正文存在不同说法，已记录异议' };
    case 'single-cross':
      return { label: '单源交叉核验', tone: 'warn', hint: '仅 1 个可追溯来源（题解正文/运行/网页/自算），建议交叉核对' };
    default:
      return { label: '参考答案', tone: 'muted', hint: '公开题解整理，仅供练习参考' };
  }
}
