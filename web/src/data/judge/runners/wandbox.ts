// C++/C/Java 走 Wandbox 公共 API。复用 ../wandbox.ts 的 runWandbox（含编译器选择、
// Java 去 public、输出截断、网络错误归一），本层只补：题目级软超时、CE/RE 归类、统一返回。
import { runWandbox, type WandboxLanguage } from '../../wandbox.ts';
import type { RunnerOutcome, RunCaseRequest } from './types.ts';

// 编译器错误特征（g++/gcc/clang/javac）。wandbox.parseWandbox 已把 compiler_error 与
// program_error 合并为 error，且其返回结构被既有测试深相等断言，故在此用纯函数分类。
const COMPILE_ERROR_RE =
  /(?:^|\n)\s*(?:[A-Za-z]:\\[^\n:]+|\/[^\n:]+|[\w.-]+\.(?:cpp|cc|cxx|c|java)):\d+(?::\d+)?\s*:\s*error:|(?:g\+\+|gcc|clang|javac)[^\n]*\berror:|error:\s*.+?\b(?:expected|undeclared|cannot find symbol|incompatible types|invalid|syntax|redefinition|was not declared)\b/i;
const RUNTIME_MARK_RE =
  /Traceback \(most recent call last\)|Exception in thread|Segmentation fault|core dumped|runtime error:|Aborted|java\.lang\.\w+Exception|at [\w.$]+\([\w.]+\.java:\d+\)/;

// 纯函数：把 Wandbox 合并后的 error 归类为 CE（编译错误）/ RE（运行时错误）/ UNKNOWN。
export function classifyWandboxFailure(error: string, output: string): 'CE' | 'RE' | 'UNKNOWN' {
  const e = error || '';
  if (!e.trim()) return 'UNKNOWN';
  // 运行时栈特征优先（Java 运行时异常也可能含 .java:行，但不是 javac 的 “: error:” 格式）。
  if (RUNTIME_MARK_RE.test(e) && !/:\s*error:/.test(e)) return 'RE';
  if (COMPILE_ERROR_RE.test(e)) return 'CE';
  // 无任何标准输出且错误含编译器/语法关键词，倾向编译失败。
  if (!output.trim() && /\b(error|错误|编译失败|cannot find symbol|expected)\b/i.test(e)) return 'CE';
  return 'RE';
}

export async function runWandboxCase(req: RunCaseRequest): Promise<RunnerOutcome> {
  const { lang, code, input, timeLimitMs, signal } = req;
  if (lang !== 'cpp' && lang !== 'c' && lang !== 'java') {
    return { status: 'SE', output: '', error: `Wandbox runner 不支持语言 ${lang}`, timedOut: false };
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
    const r = await runWandbox(lang as WandboxLanguage, code, input, ctrl.signal);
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
      const kind = classifyWandboxFailure(r.error, r.output);
      if (kind === 'CE') {
        return { status: 'CE', output: r.output, error: r.error, compilerError: r.error, timeMs };
      }
      return { status: 'RE', output: r.output, error: r.error, timeMs };
    }
    return { status: 'OK', output: r.output, error: '', timeMs };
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
