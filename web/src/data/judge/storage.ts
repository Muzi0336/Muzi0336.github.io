// 评测提交记录的序列化与存储抽象。
// 阶段 2 只提供纯函数 + 内存/localStorage 实现，不改动 records/runtime.ts 白名单；
// 阶段 3 接入 PracticeDesk 时优先把 SubmissionResult 挂到 practice.attempt.<uuid> 的新可选字段，
// 若改用独立 practice.judge.* 前缀，则需在 runtime.ts allowed() 加白名单并补测试。
import type { SubmissionResult } from './types.ts';

export const JUDGE_RECORD_PREFIX = 'practice.judge.';
export const JUDGE_RECORD_VERSION = 1;

export function judgeRecordKey(problemId: string, id: string): string {
  return `${JUDGE_RECORD_PREFIX}${problemId}.${id}`;
}

export function serializeSubmission(result: SubmissionResult): string {
  return JSON.stringify({ v: JUDGE_RECORD_VERSION, ...result });
}

export function parseSubmission(raw: string): SubmissionResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('评测记录不是合法 JSON');
  }
  if (!data || typeof data !== 'object') throw new Error('评测记录格式无效');
  const r = data as Record<string, unknown>;
  const nonEmptyString = (k: string) => typeof r[k] === 'string' && (r[k] as string).length > 0;
  if (!nonEmptyString('id') || !nonEmptyString('problemId') || !nonEmptyString('language') || !nonEmptyString('status')) {
    throw new Error('评测记录缺少必填字段');
  }
  if (!Array.isArray(r.cases)) throw new Error('评测记录缺少用例结果');
  if (typeof r.totalScore !== 'number' || typeof r.maxScore !== 'number') {
    throw new Error('评测记录分值无效');
  }
  return r as unknown as SubmissionResult;
}

export interface JudgeRecordStore {
  save(result: SubmissionResult): string;
  get(id: string): SubmissionResult | undefined;
  list(problemId?: string): SubmissionResult[];
  clear(): void;
}

// 测试与无 localStorage 环境（Node）使用。
export class MemoryJudgeStore implements JudgeRecordStore {
  private map = new Map<string, string>();

  save(result: SubmissionResult): string {
    const key = judgeRecordKey(result.problemId, result.id);
    this.map.set(key, serializeSubmission(result));
    return key;
  }

  get(id: string): SubmissionResult | undefined {
    for (const raw of this.map.values()) {
      const parsed = parseSubmission(raw);
      if (parsed.id === id) return parsed;
    }
    return undefined;
  }

  list(problemId?: string): SubmissionResult[] {
    return [...this.map.values()]
      .map(parseSubmission)
      .filter((r) => !problemId || r.problemId === problemId)
      .sort((a, b) => b.submittedAt - a.submittedAt);
  }

  clear(): void {
    this.map.clear();
  }
}

// 浏览器直写 localStorage（不经过 StudyRecords 同步/冲突管理）；阶段 3 再决定是否并入 Attempt。
export class LocalJudgeStore implements JudgeRecordStore {
  private storage: Storage;

  constructor(storage?: Storage) {
    this.storage = storage ?? (globalThis as { localStorage?: Storage }).localStorage!;
  }

  private keys(problemId?: string): string[] {
    const prefix = JUDGE_RECORD_PREFIX + (problemId ? `${problemId}.` : '');
    const out: string[] = [];
    for (let i = 0; i < this.storage.length; i += 1) {
      const k = this.storage.key(i);
      if (k && k.startsWith(prefix)) out.push(k);
    }
    return out;
  }

  save(result: SubmissionResult): string {
    const key = judgeRecordKey(result.problemId, result.id);
    try {
      this.storage.setItem(key, serializeSubmission(result));
    } catch (e) {
      throw new Error(`评测记录保存失败（本地存储可能已满）：${e instanceof Error ? e.message : String(e)}`);
    }
    return key;
  }

  get(id: string): SubmissionResult | undefined {
    for (const k of this.keys()) {
      const parsed = parseSubmission(this.storage.getItem(k) ?? '');
      if (parsed.id === id) return parsed;
    }
    return undefined;
  }

  list(problemId?: string): SubmissionResult[] {
    return this.keys(problemId)
      .map((k) => parseSubmission(this.storage.getItem(k) ?? ''))
      .sort((a, b) => b.submittedAt - a.submittedAt);
  }

  clear(): void {
    for (const k of this.keys()) this.storage.removeItem(k);
  }
}
