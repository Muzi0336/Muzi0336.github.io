// 评测 runner 的统一接口：Wandbox（cpp/c/java）与 Pyodide（python）实现同一契约，
// engine 只依赖 CaseRunner，便于注入 mock 做无网络单测，也为阶段 7 可选 Judge0/Piston 留口。
import type { JudgeLanguage, JudgeStatus } from '../types.ts';

export interface RunCaseRequest {
  lang: JudgeLanguage;
  code: string;
  input: string;
  /** 该用例软超时（毫秒），缺省由 engine 传 config.timeLimitMs */
  timeLimitMs: number;
  signal?: AbortSignal;
}

export interface RunnerOutcome {
  /** OK=进程正常结束、待 checker 比对；其余为终态（CE/TLE/MLE/RE/SE） */
  status: 'OK' | JudgeStatus;
  output: string;
  error: string;
  /** 墙钟耗时（毫秒，含网络/排队，练习级参考；非精确 CPU 时间） */
  timeMs?: number;
  /** Wandbox/Pyodide 无可靠内存数据时留空，不编造 */
  memoryKb?: number;
  timedOut?: boolean;
  aborted?: boolean;
  /** 编译错误原文（CE 时 engine 原样展示，对齐 g++/javac 格式） */
  compilerError?: string;
}

export type CaseRunner = (req: RunCaseRequest) => Promise<RunnerOutcome>;
