// 分点评测引擎：校验配置 → 逐测试点串行运行 → checker 判定 → 逐点计分 → 汇总。
// 纯前端练习级：runner 可注入（测试 mock / 阶段 7 Judge0）；默认串行以保证公共 API 稳定。
import type { CaseResult, JudgeConfig, JudgeLanguage, SubmissionResult } from './types.ts';
import { validateJudgeConfig } from './schema.ts';
import { compareOutput } from './normalize.ts';
import { aggregate } from './score.ts';
import { runCase, runnerEngine, type CaseRunner } from './runners/index.ts';

export interface ProgressEvent {
  index: number;
  total: number;
  caseId: string;
  status: CaseResult['status'];
  /** 本点得分 */
  earned: number;
  /** 截至本点累计得分 */
  totalEarned: number;
}

export interface RunJudgeOptions {
  signal?: AbortSignal;
  onProgress?: (event: ProgressEvent) => void;
  /** 依赖注入 runner，默认走 Wandbox/Pyodide；单测传 mock */
  runner?: CaseRunner;
  now?: () => number;
  idFactory?: () => string;
}

function makeId(): string {
  const cryptoObj = globalThis.crypto as Crypto | undefined;
  if (cryptoObj?.randomUUID) return cryptoObj.randomUUID();
  return `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function runJudge(
  config: JudgeConfig,
  code: string,
  lang: JudgeLanguage,
  options: RunJudgeOptions = {},
): Promise<SubmissionResult> {
  const checked = validateJudgeConfig(config);
  if (!checked.ok || !checked.config) {
    throw new Error(`评测配置无效：${checked.errors.join('；')}`);
  }
  const cfg = checked.config;
  if (!cfg.languages.includes(lang)) {
    throw new Error(`当前题目不支持语言 ${lang}（支持：${cfg.languages.join('/')}）`);
  }

  const runner = options.runner ?? runCase;
  const now = options.now ?? (() => Date.now());
  const startedAt = now();
  const cases: CaseResult[] = [];
  let compilerError: string | undefined;
  let aborted = false;

  for (let i = 0; i < cfg.testCases.length; i += 1) {
    const tc = cfg.testCases[i];
    if (options.signal?.aborted) {
      aborted = true;
      break;
    }

    const outcome = await runner({
      lang,
      code,
      input: tc.input,
      timeLimitMs: tc.timeLimitMs ?? cfg.timeLimitMs,
      signal: options.signal,
    });

    let status: CaseResult['status'];
    let score = 0;

    if (outcome.status === 'CE') {
      status = 'CE';
      compilerError = outcome.compilerError ?? outcome.error;
    } else if (outcome.status === 'TLE') {
      status = 'TLE';
    } else if (outcome.status === 'MLE') {
      status = 'MLE';
    } else if (outcome.status === 'RE') {
      status = 'RE';
    } else if (outcome.status === 'SE') {
      status = 'SE';
    } else {
      const checker = tc.checker ?? cfg.checker;
      const matched = compareOutput(outcome.output, tc.expected, checker, tc.tolerance);
      status = matched ? 'AC' : 'WA';
      if (matched) score = tc.score;
    }

    const result: CaseResult = {
      caseId: tc.id,
      status,
      score,
      timeMs: outcome.timeMs,
      memoryKb: outcome.memoryKb,
      output: outcome.output,
      error: outcome.error,
    };
    cases.push(result);

    const totalEarned = cases.reduce((sum, c) => sum + c.score, 0);
    options.onProgress?.({
      index: i,
      total: cfg.testCases.length,
      caseId: tc.id,
      status,
      earned: score,
      totalEarned,
    });

    if (status === 'CE') {
      // 编译错误：后续用例不再执行，全部补 CE（0 分），compilerError 原样回传。
      for (let j = i + 1; j < cfg.testCases.length; j += 1) {
        cases.push({ caseId: cfg.testCases[j].id, status: 'CE', score: 0 });
      }
      break;
    }
  }

  if (aborted) {
    // 用户中止：已完成点保留得分，未执行点标记 SE（引擎/中止状态，不计用户失分，可重试）。
    for (let i = cases.length; i < cfg.testCases.length; i += 1) {
      cases.push({ caseId: cfg.testCases[i].id, status: 'SE', score: 0 });
    }
  }

  const summary = aggregate(cases, cfg);

  return {
    id: options.idFactory?.() ?? makeId(),
    problemId: cfg.problemId,
    language: lang,
    code,
    totalScore: summary.earned,
    maxScore: summary.maxScore,
    status: aborted ? 'SE' : summary.status,
    cases,
    compilerError,
    submittedAt: startedAt,
    engine: runnerEngine(lang),
    configVersion: cfg.version,
  };
}
