# P1177　【模板】排序

> **知识点**：01-排序　｜　**难度**：普及-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P1177>

## 题目描述

将读入的 $N$ 个数从小到大排序后输出。

## 输入格式

第一行为一个正整数 $N$。

第二行包含 $N$ 个空格隔开的正整数 $a_i$，为你需要进行排序的数。

## 输出格式

将给定的 $N$ 个数从小到大输出，数之间空格隔开。

## 样例

**样例 1 输入**

```text
5
4 2 4 5 1
```

**样例 1 输出**

```text
1 2 4 4 5
```

## 提示

对于 $20\%$ 的数据，有 $1 \leq N \leq 10^3$；

对于 $100\%$ 的数据，有 $1 \leq N \leq 10^5$，$1 \le a_i \le 10^9$。

## 解题思路

最基础的排序。C 里用 `qsort`，Python 用 `sorted`（Timsort，最坏 O(n log n)）。

比较函数要写成**三向比较**：`p < q ? -1 : (p > q ? 1 : 0)`。

`n ≤ 10⁵`，`a_i ≤ 10⁹`，O(n log n) 完全够。若想更快可以用**归并排序**或**基数排序**。

## 参考代码（Python）

```python
import sys

data = list(map(int, sys.stdin.buffer.read().split()))
n = data[0]
a = sorted(data[1:1 + n])

print(" ".join(map(str, a)))
```

## 复杂度分析

时间 O(n log n)，空间 O(n)。

## 易错点

① 比较函数写成 `return p - q` 在数值接近 `INT_MAX` 时会溢出，导致排序结果错乱；② `qsort` 的比较函数参数是 `const void *`，必须先转换类型；③ 输出用空格分隔、末尾无多余空格；④ 数据量大时用 `scanf`/`buffer.read` 而不是逐个 `input()`。
