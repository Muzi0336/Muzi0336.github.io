// JudgeConfig 运行时校验：前端引擎、node:test 与（可选）构建脚本共用。
// 磁盘分片 problems/lanqiao/data/judge/*.js 由 check_judge.py 做跨语言校验，
// 本模块负责浏览器/Node 侧的结构与分值一致性。
import {
  JUDGE_LANGUAGES,
  JUDGE_STATUSES,
  CHECKER_KINDS,
  JUDGE_KINDS,
  CASE_KINDS,
  CASE_SOURCES,
  SCORING_MODES,
  type JudgeConfig,
} from './types.ts';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  config?: JudgeConfig;
}

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0;
const isPositiveInt = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v > 0;
const isNonNegativeNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0;
const inList = <T extends readonly string[]>(v: unknown, list: T): v is T[number] =>
  typeof v === 'string' && (list as readonly string[]).includes(v);

export function sumCaseScores(config: Pick<JudgeConfig, 'testCases'>): number {
  return config.testCases.reduce((sum, c) => sum + (Number(c.score) || 0), 0);
}

export function validateJudgeConfig(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['配置必须是对象'] };
  }
  const c = raw as Record<string, unknown>;

  if (!isNonEmptyString(c.problemId)) errors.push('problemId 必须是非空字符串');
  if (!inList(c.kind, JUDGE_KINDS)) errors.push(`kind 必须是 ${JUDGE_KINDS.join('/')}`);

  if (!Array.isArray(c.languages) || c.languages.length === 0) {
    errors.push('languages 必须是非空数组');
  } else {
    const bad = c.languages.filter((l) => !inList(l, JUDGE_LANGUAGES));
    if (bad.length) errors.push(`languages 含非法值：${bad.join(', ')}`);
  }

  if (!isPositiveInt(c.totalScore)) errors.push('totalScore 必须是正整数');
  if (!inList(c.scoring, SCORING_MODES)) errors.push(`scoring 必须是 ${SCORING_MODES.join('/')}`);
  if (!isPositiveInt(c.timeLimitMs)) errors.push('timeLimitMs 必须是正整数（毫秒）');
  if (!isPositiveInt(c.memLimitMb)) errors.push('memLimitMb 必须是正整数（MB）');
  if (!inList(c.checker, CHECKER_KINDS)) errors.push(`checker 必须是 ${CHECKER_KINDS.join('/')}`);
  if (!isPositiveInt(c.version)) errors.push('version 必须是正整数');

  if (!Array.isArray(c.testCases) || c.testCases.length === 0) {
    errors.push('testCases 必须是非空数组');
  } else {
    const ids = new Set<string>();
    let scoreSum = 0;
    c.testCases.forEach((tcRaw, i) => {
      const where = `testCases[${i}]`;
      if (!tcRaw || typeof tcRaw !== 'object') {
        errors.push(`${where} 必须是对象`);
        return;
      }
      const tc = tcRaw as Record<string, unknown>;
      if (!isNonEmptyString(tc.id)) {
        errors.push(`${where}.id 必须是非空字符串`);
      } else if (ids.has(tc.id)) {
        errors.push(`${where}.id 重复：${tc.id}`);
      } else {
        ids.add(tc.id);
      }
      if (typeof tc.input !== 'string') errors.push(`${where}.input 必须是字符串`);
      if (typeof tc.expected !== 'string') errors.push(`${where}.expected 必须是字符串`);
      if (!isNonNegativeNumber(tc.score)) {
        errors.push(`${where}.score 必须是非负数字`);
      } else {
        scoreSum += tc.score;
      }
      if (typeof tc.visible !== 'boolean') errors.push(`${where}.visible 必须是布尔值`);
      if (!inList(tc.kind, CASE_KINDS)) errors.push(`${where}.kind 非法`);
      if (!inList(tc.source, CASE_SOURCES)) errors.push(`${where}.source 非法`);
      if (tc.checker !== undefined && !inList(tc.checker, CHECKER_KINDS)) {
        errors.push(`${where}.checker 非法`);
      }
      if (tc.tolerance !== undefined && !isNonNegativeNumber(tc.tolerance)) {
        errors.push(`${where}.tolerance 必须是非负数字`);
      }
      if (tc.timeLimitMs !== undefined && !isPositiveInt(tc.timeLimitMs)) {
        errors.push(`${where}.timeLimitMs 必须是正整数`);
      }
      if (tc.memLimitMb !== undefined && !isPositiveInt(tc.memLimitMb)) {
        errors.push(`${where}.memLimitMb 必须是正整数`);
      }
    });
    if (isPositiveInt(c.totalScore) && Math.abs(scoreSum - c.totalScore) > 1e-9) {
      errors.push(`用例分值合计 ${scoreSum} 与 totalScore ${c.totalScore} 不一致`);
    }
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, errors: [], config: raw as JudgeConfig };
}

// 供阶段 2 引擎复用的状态常量再导出，避免调用方重复 import types。
export { JUDGE_STATUSES };
