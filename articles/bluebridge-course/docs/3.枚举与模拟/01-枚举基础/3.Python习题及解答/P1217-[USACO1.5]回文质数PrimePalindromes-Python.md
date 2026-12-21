# P1217　[USACO1.5] 回文质数 Prime Palindromes

> **知识点**：01-枚举基础　｜　**难度**：普及-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P1217>

## 题目描述

因为 $151$ 既是一个质数又是一个回文数（从左到右和从右到左是看一样的），所以 $151$ 是回文质数。

写一个程序来找出范围 $[a,b] (5 \le a < b \le 100,000,000)$（一亿）间的所有回文质数。

## 输入格式

第一行输入两个正整数 $a$ 和 $b$。

## 输出格式

输出一个回文质数的列表，一行一个。

## 样例

**样例 1 输入**

```text
5 500
```

**样例 1 输出**

```text
5
7
11
101
131
151
181
191
313
353
373
383
```

## 提示

提示 1: 找出所有的回文数再判断它们是不是质数（素数）.

提示 2: 要产生正确的回文数，你可能需要几个像下面这样的循环。

产生长度为 $5$ 的回文数：

```cpp
for (d1 = 1; d1 <= 9; d1+=2) {    // 只有奇数才会是素数
    for (d2 = 0; d2 <= 9; d2++) {
        for (d3 = 0; d3 <= 9; d3++) {
            palindrome = 10000*d1 + 1000*d2 + 100*d3 + 10*d2 + d1;//(处理回文数...)
        }
    }
}
```

题目翻译来自NOCOW。

USACO Training Section 1.5

## 解题思路

范围到 10⁸，直接把每个数都判一遍质数必然超时。要**先造回文，再判质数**。

两个关键结论：

1. **偶数位数的回文数一定能被 11 整除**。例如 `abba = 1001a + 110b = 11(91a + 10b)`。所以除了 11 自己，偶数位回文数都不是质数，只需枚举 1、3、5、7 位。
2. 7 位以内的回文数总共只有 `9 + 90 + 900 + 9000 = 9999` 个，规模极小。

生成方法：枚举前一半 `half`，把它翻转后拼在后面。长度为 `d`（奇数）时前一半有 `h = (d+1)/2` 位，`p = half × 10^(h-1) + reverse(half / 10)`（去掉中间那位再翻转，避免中间数字重复）。

优化：先用筛法求出 10000 以内的素数表，判质数时只试除这些素数，单个数的判断量从约 3000 次降到约 1229 次。

## 参考代码（Python）

```python
import sys

a, b = map(int, sys.stdin.read().split())

# ---- 先筛出 10000 以内的素数，用于试除 ----
LIM = 10001
sieve = bytearray(b'\x01') * LIM
sieve[0] = sieve[1] = 0
i = 2
while i * i < LIM:
    if sieve[i]:
        sieve[i * i::i] = bytearray(len(sieve[i * i::i]))
    i += 1
primes = [x for x in range(2, LIM) if sieve[x]]


def is_prime(x):
    if x < 2:
        return False
    for q in primes:
        if q * q > x:
            return True
        if x % q == 0:
            return x == q
    return True


out = []

# 只枚举奇数位长度的回文：生成前一半，镜像出后半
for d in (1, 3, 5, 7):
    h = (d + 1) // 2
    for half in range(10 ** (h - 1), 10 ** h):
        s = str(half)
        p = int(s + s[-2::-1])
        if p < a:
            continue
        if p > b:
            break
        if is_prime(p):
            out.append(p)

    if d == 1 and a <= 11 <= b:
        out.append(11)       # 唯一的偶数位回文质数，插在 1 位数之后

print("\n".join(map(str, out)))
```

## 复杂度分析

时间 O(回文数个数 × π(√n))，约 10⁷ 次运算；空间 O(n^(1/2))。

## 易错点

① 忘了单独加入 11——它是唯一的偶数位回文质数；② 镜像时把中间那位也翻过去，导致位数变长（如 `151` 变成 `1515`）；③ 生成 `half` 后先判断 `p > b` 就直接 `break`，因为同一长度内 `p` 是递增的；④ C 里 `i * i <= x` 用 `int` 会在 `x` 接近 10⁸ 时溢出，要用 `long long`。
