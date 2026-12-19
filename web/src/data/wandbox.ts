// Compiles and runs code through Wandbox's public JSON API. The request is made
// directly from the browser, so the static site needs no server of its own.
// Python stays local (Pyodide); this module covers the compiled languages.
export type WandboxLanguage = 'cpp' | 'c' | 'java' | 'csharp';
export type CompilerEntry = { name: string; version: string; language: string };
export type RunOutcome = { output: string; error: string; stopped?: boolean };

const endpoint = 'https://wandbox.org/api/compile.json';
const listEndpoint = 'https://wandbox.org/api/list.json';
const MAX_OUTPUT = 65536;
const MAX_ERROR = 4000;

// C# goes through Mono: the .NET Core entry on Wandbox rejects this site's
// small programs with a file-size error. The patterns also skip head builds.
const compilers: Record<WandboxLanguage, { language: string; stable: RegExp }> = {
  cpp: { language: 'C++', stable: /^gcc-\d/ },
  c: { language: 'C', stable: /^gcc-\d+(?:\.\d+)*-c$/ },
  java: { language: 'Java', stable: /^openjdk-jdk-\d/ },
  csharp: { language: 'C#', stable: /^mono-\d/ },
};

function numbers(name: string) {
  return (name.match(/\d+/g) || []).map(Number);
}

export function pickCompiler(list: readonly CompilerEntry[], lang: WandboxLanguage): string | undefined {
  const { language, stable } = compilers[lang];
  const candidates = list.filter(
    (c) => c && c.language === language && !/head|experimental/i.test(c.name + ' ' + c.version),
  );
  const pool = candidates.filter((c) => stable.test(c.name));
  const ranked = (pool.length ? pool : candidates).sort((a, b) => {
    const x = numbers(a.name);
    const y = numbers(b.name);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const d = (y[i] || 0) - (x[i] || 0);
      if (d) return d;
    }
    return 0;
  });
  return ranked[0]?.name;
}

// Wandbox compiles Java from a file named prog.java. The editor template (and
// most online judges) use `public class Main`, so drop only that modifier.
export function prepareSource(lang: WandboxLanguage, code: string) {
  return lang === 'java' ? code.replace(/\bpublic\s+((?:final\s+|abstract\s+)?class\s+Main\b)/g, '$1') : code;
}

export function parseWandbox(raw: unknown): { output: string; error: string } {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  const output = text(data.program_output);
  const status = data.status == null ? '' : String(data.status);
  const compilerError = [text(data.compiler_error), text(data.compiler_output)]
    .filter((s) => s.trim())
    .join('\n')
    .trim();
  const runtimeError = text(data.program_error).trim();
  let error = '';
  if (status !== '0') {
    error = [compilerError, runtimeError].filter(Boolean).join('\n').trim();
    if (!error)
      error = `程序异常退出（状态码 ${status || '未知'}${text(data.signal) ? '，信号 ' + text(data.signal) : ''}）`;
  }
  if (output.length > MAX_OUTPUT) {
    error = [error, '输出超过 64 KiB，已截断'].filter(Boolean).join('\n');
    return { output: output.slice(0, MAX_OUTPUT), error: error.slice(0, MAX_ERROR) };
  }
  return { output, error: error.slice(0, MAX_ERROR) };
}

let listPromise: Promise<CompilerEntry[]> | undefined;
function compilerList() {
  listPromise ??= fetch(listEndpoint)
    .then((r) => {
      if (!r.ok) throw Error(`在线编译服务暂时不可用（${r.status}）`);
      return r.json();
    })
    .then((data) => {
      if (!Array.isArray(data)) throw Error('在线编译服务返回格式异常，请稍后重试。');
      return data as CompilerEntry[];
    })
    .catch((e) => {
      listPromise = undefined;
      throw e;
    });
  return listPromise;
}

export async function runWandbox(
  lang: WandboxLanguage,
  code: string,
  input: string,
  signal: AbortSignal,
): Promise<RunOutcome> {
  const stopped = { output: '', error: '', stopped: true };
  if (signal.aborted) return stopped;
  try {
    const compiler = pickCompiler(await compilerList(), lang);
    if (!compiler) throw Error('在线编译服务暂时没有可用的编译器。');
    if (signal.aborted) return stopped;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        compiler,
        code: prepareSource(lang, code),
        stdin: input || '',
        'compiler-option-raw': '',
        'runtime-option-raw': '',
      }),
      signal,
    });
    if (!response.ok) throw Error(`在线编译服务暂时不可用（${response.status}），请稍后重试。`);
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      if (signal.aborted) return stopped;
      throw Error('在线编译服务返回格式异常，请稍后重试。');
    }
    if (signal.aborted) return stopped;
    return parseWandbox(data);
  } catch (e) {
    if (signal.aborted) return stopped;
    if (e instanceof TypeError) throw Error('无法连接在线编译服务，请检查网络后重试。');
    throw e instanceof Error ? e : Error(String(e));
  }
}
