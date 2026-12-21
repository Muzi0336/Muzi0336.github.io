// Python 走本地 Pyodide（复用 ../../python.ts 的 runPython：opaque iframe + 一次性 worker）。
// 注意：Pyodide 把编译与运行合一，SyntaxError 也以异常返回，本层统一归 RE（错误原文保留）；
// 真实硬超时/内存沙箱需阶段 7 可选后端，前端仅软超时（AbortController + 移除 iframe）。
import { runPython } from '../../python.ts';
import type { RunnerOutcome, RunCaseRequest } from './types.ts';

export async function runPythonCase(req: RunCaseRequest): Promise<RunnerOutcome> {
  const { lang, code, input, timeLimitMs, signal } = req;
  if (lang !== 'python') {
    return { status: 'SE', output: '', error: 'Pyodide runner 仅支持 python', timedOut: false };
  }

  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) return { status: 'SE', output: '', error: '已中止', aborted: true, timedOut: false };
    signal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), Math.max(50, timeLimitMs));
  const t0 = performance.now();

  try {
    // runPython 内部已有 45s 加载超时与 ready 后 5s 运行保护；ready 回调当前仅占位。
    const r = await runPython(code, input, ctrl.signal, () => {});
    const timeMs = Math.round(performance.now() - t0);

    if (ctrl.signal.aborted || r.stopped) {
      return {
        status: 'TLE',
        output: r.output || '',
        error: r.error || `运行超过 ${timeLimitMs}ms，已停止（前端练习级软超时）`,
        timedOut: true,
        timeMs,
      };
    }
    if (r.error) {
      return { status: 'RE', output: r.output || '', error: r.error, timeMs };
    }
    return { status: 'OK', output: r.output || '', error: '', timeMs };
  } catch (e) {
    if (ctrl.signal.aborted) {
      return { status: 'TLE', output: '', error: `运行超过 ${timeLimitMs}ms，已停止`, timedOut: true };
    }
    return {
      status: 'SE',
      output: '',
      error: e instanceof Error ? e.message : String(e),
      timedOut: false,
    };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
