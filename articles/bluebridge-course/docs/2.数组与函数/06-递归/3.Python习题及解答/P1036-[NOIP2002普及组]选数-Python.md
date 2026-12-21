# P1036　[NOIP 2002 普及组] 选数

> **知识点**：06-递归　｜　**难度**：普及-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P1036>

## 题目描述

已知 $n$ 个整数 $x_1,x_2,\cdots,x_n$，以及 $1$ 个整数 $k$（$k<n$）。从 $n$ 个整数中任选 $k$ 个整数相加，可分别得到一系列的和。例如当 $n=4$，$k=3$，$4$ 个整数分别为 $3,7,12,19$ 时，可得全部的组合与它们的和为：

$3+7+12=22$

$3+7+19=29$

$7+12+19=38$

$3+12+19=34$

现在，要求你计算出和为素数共有多少种。

例如上例，只有一种的和为素数：$3+7+19=29$。

## 输入格式

第一行两个空格隔开的整数 $n,k$（$1 \le n \le 20$，$k<n$）。

第二行 $n$ 个整数，分别为 $x_1,x_2,\cdots,x_n$（$1 \le x_i \le 5\times 10^6$）。

## 输出格式

输出一个整数，表示种类数。

## 样例

**样例 1 输入**

```text
4 3
3 7 12 19
```

**样例 1 输出**

```text
1
```

## 提示

**【题目来源】**

NOIP 2002 普及组第二题

## 解题思路

从 n 个数里选 k 个，枚举所有组合并判断和是否为质数。

C 用 DFS：`dfs(start, cnt, sum)` 表示「从下标 start 开始继续选，已经选了 cnt 个，当前和是 sum」。选满 k 个就判断质数。

`i` 从 `start` 开始、递归时传 `i+1`，保证每个组合只枚举一次、不重复、不逆序。

Python 直接用 `itertools.combinations` 一行枚举。

## 参考代码（Python）

```python
from itertools import combinations

def is_prime(x):
    if x < 2:
        return False
    i = 2
    while i * i <= x:
        if x % i == 0:
            return False
        i += 1
    return True

n, k = map(int, input().split())
a = list(map(int, input().split()))
print(sum(1 for comb in combinations(a, k) if is_prime(sum(comb))))
```

## 复杂度分析

时间 O(C(n,k) × √sum)，C(20,10) = 184756，可接受；空间 O(k) 递归深度。

## 易错点

① DFS 里循环从 0 开始，同一组合被反复枚举；② 递归传 `i` 而不是 `i+1`，会重复选同一个数；③ 质数判定漏掉 1（1 不是质数）；④ `sum` 最大 20×5×10⁶ = 10⁸，用 `int` 够但判质数时 `i*i` 可能溢出，用 `1LL*i*i` 保险。
