// 逐点计分与整题汇总。
// 沐子已确认：蓝桥练习平台逐测试用例独立运行、通过即得该点分（7 个用例过 3 个也得分），
// 因此本站练习引擎统一「逐点累加」；scoring='partition' 字段保留给未来官方分区权重，
// 当前与 sum 等价（每点 score 已在 JudgeConfig 中给出权重）。
import type { CaseResult, JudgeConfig, JudgeStatus } from './types.ts';

export interface ScoreSummary {
  /** 实际得分（AC 点 score 之和；CE 时强制 0） */
  earned: number;
  /** 满分（Σ 用例 score，回退 config.totalScore） */
  maxScore: number;
  passed: number;
  total: number;
  status: JudgeStatus;
  /** earned / maxScore，0~1 */
  ratio: number;
}

// 整题状态优先级：编译错误 > 超时/内存 > 运行时错误 > 答案错误 > 引擎异常。
const STATUS_SEVERITY: JudgeStatus[] = ['CE', 'TLE', 'MLE', 'RE', 'WA', 'SE'];

export function aggregate(
  cases: CaseResult[],
  config: Pick<JudgeConfig, 'totalScore' | 'scoring' | 'testCases'>,
): ScoreSummary {
  const maxScore =
    config.testCases.reduce((sum, tc) => sum + (Number(tc.score) || 0), 0) || config.totalScore;
  const rawEarned = cases.reduce((sum, c) => sum + (c.status === 'AC' ? c.score : 0), 0);
  const passed = cases.filter((c) => c.status === 'AC').length;
  const total = config.testCases.length;

  let status: JudgeStatus;
  if (cases.length === 0) {
    status = 'SE';
  } else if (cases.every((c) => c.status === 'AC')) {
    status = 'AC';
  } else {
    const found = STATUS_SEVERITY.filter((s) => cases.some((c) => c.status === s));
    status = found[0] ?? 'WA';
  }

  // 编译错误整题 0 分（对齐官方：CE 不进入用例评分）。
  const earned = status === 'CE' ? 0 : rawEarned;
  return {
    earned,
    maxScore,
    passed,
    total,
    status,
    ratio: maxScore > 0 ? earned / maxScore : 0,
  };
}
