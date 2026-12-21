// runner 路由：cpp/c/java -> Wandbox，python -> Pyodide。
// engine 只依赖 runCase / CaseRunner，测试可注入 mock，阶段 7 可新增 judge0.ts 而不改 engine。
import type { JudgeLanguage } from '../types.ts';
import type { CaseRunner, RunnerOutcome, RunCaseRequest } from './types.ts';
import { runWandboxCase } from './wandbox.ts';
import { runPythonCase } from './pyodide.ts';

export type { CaseRunner, RunnerOutcome, RunCaseRequest } from './types.ts';

export const runCase: CaseRunner = (req: RunCaseRequest): Promise<RunnerOutcome> => {
  if (req.lang === 'python') return runPythonCase(req);
  return runWandboxCase(req);
};

export function runnerEngine(lang: JudgeLanguage): 'wandbox' | 'pyodide' {
  return lang === 'python' ? 'pyodide' : 'wandbox';
}
