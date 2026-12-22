# -*- coding: utf-8 -*-
"""P12185 IPv6（蓝桥杯 2025 省 Python A/研究生组）自算核验器。

题面规则：
  地址 = 8 段 16 位十六进制；每段去前导零，全 0 写 "0"；
  可把「相邻的值为 0 的若干段」合并为一个 "::"（只能压缩一段，允许只压 1 段）；
  求所有 2^128 个地址「最短表示长度」之和 mod 1e9+7。

思路：
  最短表示只与「哪些段为 0」的模式有关（非零段的字符长度不影响压缩增益），
  因此枚举 2^8 个零模式；对每个模式求最优压缩增益 g，再按非零段长度分布求长度和。

段取值分布（去前导零后的十六进制位数）：
  0        -> len 1，1 种
  1..15    -> len 1，15 种
  16..255  -> len 2，240 种
  256..4095-> len 3，3840 种
  4096..65535 -> len 4，61440 种
非零取值数 A = 65535，非零段 Σlen = 1*15 + 2*240 + 3*3840 + 4*61440 = 257775
"""
from __future__ import annotations

MOD = 10 ** 9 + 7
SEG = 8
A = 65535
SUM_NONZERO_LEN = 15 * 1 + 240 * 2 + 3840 * 3 + 61440 * 4  # 257775


def strlen_seg(v: int) -> int:
    if v == 0:
        return 1
    return len("%x" % v)


def compress_len(lens: list[int], i: int, j: int) -> int:
    """把段 i..j 压缩成 '::' 后的总长度。"""
    pre = sum(lens[:i]) + max(0, i - 1)
    suf = sum(lens[j + 1:]) + max(0, SEG - j - 2)
    return pre + 2 + suf


def min_len(lens: list[int], zeros: list[bool]) -> int:
    """按实际段长度与零段标记求最短表示长度。"""
    base = sum(lens) + (SEG - 1)
    best = base
    for i in range(SEG):
        for j in range(i, SEG):
            if all(zeros[k] for k in range(i, j + 1)):
                best = min(best, compress_len(lens, i, j))
    return best


def min_len_zero_pattern(zero_mask: int) -> int:
    """零模式下的最短长度（零段 len=1、非零段用 len=1 占位，压缩增益只取决于模式）。"""
    lens = [1] * SEG
    zeros = [bool((zero_mask >> k) & 1) for k in range(SEG)]
    return min_len(lens, zeros)


def solve() -> int:
    total = 0
    for mask in range(1 << SEG):
        k = SEG - bin(mask).count("1")     # 非零段数
        z = bin(mask).count("1")           # 零段数
        T = pow(A, k, MOD)                 # 该模式的地址数
        # 该模式最短长度（相对 len=1 占位）与「不压缩」的 diff
        base = SEG + (SEG - 1)             # 15
        shortest = min_len_zero_pattern(mask)
        gain = base - shortest             # 压缩节省的字符数（对同模式恒定）
        # 长度和 = Σ(Σlen_i) + 7*T - gain*T
        sum_len = (k * SUM_NONZERO_LEN % MOD) * pow(A, k - 1, MOD) % MOD if k else 0
        sum_len = (sum_len + z * T) % MOD
        total = (total + sum_len + (SEG - 1) * T - gain * T) % MOD
    return total % MOD


def check_examples() -> list[tuple[str, int, int]]:
    cases = [
        ("0000:0000:0000:0000:0000:0000:0000:0000", 2),
        ("0000:0001:0000:0000:0000:0001:0000:0000", 10),
        ("0000:0001:00ab:0000:0023:0000:0a00:0e00", 20),
        ("0000:0000:00ab:0000:000a:0001:0a00:0e00", 18),
        ("0000:0000:00ab:0000:0000:0001:0a00:0e00", 17),
    ]
    out = []
    for s, expect in cases:
        vals = [int(x, 16) for x in s.split(":")]
        lens = [strlen_seg(v) for v in vals]
        zeros = [v == 0 for v in vals]
        out.append((s, min_len(lens, zeros), expect))
    return out


if __name__ == "__main__":
    print("=== 题面样例校验 ===")
    ok = True
    for s, got, expect in check_examples():
        flag = "OK" if got == expect else "MISMATCH"
        if got != expect:
            ok = False
        print(f"  {flag:9s} {s}  got={got} expect={expect}")
    print("\n样例全部通过:", ok)
    print("P12185 =", solve())
