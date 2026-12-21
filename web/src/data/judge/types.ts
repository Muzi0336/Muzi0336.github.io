// 蓝桥真题分点评测的统一数据模型。
// 前端评测引擎（web/src/data/judge）与磁盘分片（problems/lanqiao/data/judge/*.js）共用。
// 注意：本站用例为练习用例（公开样例 / 自造 / 授权来源），不是蓝桥官方隐藏评测数据，
// 分值为本站练习口径，不声称等同正式赛分数。

export const JUDGE_LANGUAGES = ['cpp', 'c', 'java', 'python'] as const;
export type JudgeLanguage = (typeof JUDGE_LANGUAGES)[number];

export const JUDGE_STATUSES = ['AC', 'WA', 'TLE', 'MLE', 'RE', 'CE', 'SE'] as const;
export type JudgeStatus = (typeof JUDGE_STATUSES)[number];

export const CHECKER_KINDS = ['exact', 'whitespace', 'numeric', 'tokenset'] as const;
export type CheckerKind = (typeof CHECKER_KINDS)[number];

export const JUDGE_KINDS = ['program', 'result-fill', 'code-fill'] as const;
export type JudgeKind = (typeof JUDGE_KINDS)[number];

export const CASE_KINDS = ['sample', 'normal', 'boundary', 'stress'] as const;
export type CaseKind = (typeof CASE_KINDS)[number];

export const CASE_SOURCES = ['sample', 'generated', 'authorized', 'manual'] as const;
export type CaseSource = (typeof CASE_SOURCES)[number];

export const SCORING_MODES = ['sum', 'partition'] as const;
export type ScoringMode = (typeof SCORING_MODES)[number];

export interface TestCase {
  /** 题内唯一 id，如 sample-1 / boundary-n1 */
  id: string;
  /** 标准输入（多行用 \n） */
  input: string;
  /** 期望标准输出 */
  expected: string;
  /** 该测试点分值（非负；sum 模式下合计等于 totalScore） */
  score: number;
  /** 公开样例=true；自造/隐藏点=false（练习台对 false 只展示状态，不展示输入） */
  visible: boolean;
  kind: CaseKind;
  source: CaseSource;
  /** 用例级覆盖（可选，缺省继承 JudgeConfig） */
  timeLimitMs?: number;
  memLimitMb?: number;
  checker?: CheckerKind;
  tolerance?: number;
}

export interface JudgeConfig {
  /** 对应 problems/lanqiao/data/q/<problemId>.js 的题目 id */
  problemId: string;
  kind: JudgeKind;
  languages: JudgeLanguage[];
  /** 题目总分，默认 100 */
  totalScore: number;
  scoring: ScoringMode;
  /** 运行时限（毫秒），对齐题面 */
  timeLimitMs: number;
  /** 内存限制（MB），对齐题面 */
  memLimitMb: number;
  checker: CheckerKind;
  testCases: TestCase[];
  /** 用例来源 / 可信度 / 非官方声明 */
  note?: string;
  /** 配置 schema 版本，变更结构时递增 */
  version: number;
}

export interface CaseResult {
  caseId: string;
  status: JudgeStatus;
  score: number;
  timeMs?: number;
  memoryKb?: number;
  output?: string;
  error?: string;
}

export interface SubmissionResult {
  id: string;
  problemId: string;
  language: JudgeLanguage;
  code: string;
  totalScore: number;
  maxScore: number;
  status: JudgeStatus;
  cases: CaseResult[];
  compilerError?: string;
  submittedAt: number;
  engine: 'wandbox' | 'pyodide' | 'judge0';
  configVersion: number;
}

export interface JudgeCatalogEntry {
  id: string;
  title?: string;
  src?: string;
  kind: JudgeKind;
  cases: number;
  totalScore: number;
  source: string;
  updatedAt: string;
}

export interface JudgeCatalog {
  generated: string;
  problems: JudgeCatalogEntry[];
}
