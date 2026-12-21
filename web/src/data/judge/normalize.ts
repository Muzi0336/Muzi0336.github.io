// 输出比对：二元判定（AC / 非 AC），不做相似度给分。
// 蓝桥多数题用 whitespace（仅规范化行尾空白/CRLF/末尾空行）；
// 浮点题用 numeric（容差），多解题用 tokenset（无序 token 多重集合），严格题用 exact。
import type { CheckerKind } from './types.ts';

// CRLF/CR -> LF；去除每行尾部空白；去除首尾空行。
// 注意：不压缩行内空格——蓝桥严格输出格式下，行内多余空格仍判 WA。
export function normalizeWhitespace(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '');
}

function tokenize(input: string): string[] {
  return input.replace(/\r\n?/g, '\n').split(/\s+/).filter((t) => t.length > 0);
}

// 数值容差：相对 + 绝对，tolerance 默认 1e-6；非数字 token 退化为精确比较。
export function compareNumeric(actual: string, expected: string, tolerance = 1e-6): boolean {
  const a = tokenize(actual);
  const e = tokenize(expected);
  if (a.length !== e.length) return false;
  return a.every((tok, i) => {
    const x = Number(tok);
    const y = Number(e[i]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      const scale = Math.max(1, Math.abs(y));
      return Math.abs(x - y) <= tolerance * scale;
    }
    return tok === e[i];
  });
}

// 无序 token 多重集合：排序后逐 token 比较，保留重复（兼容多解/顺序无关输出）。
export function compareTokenset(actual: string, expected: string): boolean {
  const a = tokenize(actual).sort();
  const e = tokenize(expected).sort();
  if (a.length !== e.length) return false;
  return a.every((t, i) => t === e[i]);
}

export function compareOutput(
  actual: string,
  expected: string,
  checker: CheckerKind = 'whitespace',
  tolerance?: number,
): boolean {
  switch (checker) {
    case 'exact':
      return actual === expected;
    case 'numeric':
      return compareNumeric(actual, expected, tolerance ?? 1e-6);
    case 'tokenset':
      return compareTokenset(actual, expected);
    case 'whitespace':
    default:
      return normalizeWhitespace(actual) === normalizeWhitespace(expected);
  }
}
