# P3913　车的攻击

> **知识点**：05-基础数学与组合计数　｜　**难度**：普及-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P3913>

## 题目描述

$N \times N$ 的国际象棋棋盘上有 $K$ 个车，第 $i$ 个车位于第 $R_i$ 行，第 $C_i$ 列。求至少被一个车攻击的格子数量。

车可以攻击所有同一行或者同一列的地方。

## 输入格式

第 $1$ 行，$2$ 个整数 $N,K$。

接下来 $K$ 行，每行 $2$ 个整数 $R_i,C_i$。

## 输出格式

$1$ 个整数，表示被攻击的格子数量。

## 样例

**样例 1 输入**

```text
3 2
1 2
2 2
```

**样例 1 输出**

```text
7
```

## 提示

• 对于 $30\%$ 的数据，$1 \le N \le 10^3$，$1 \le K \le 10^3$；

• 对于 $60\%$ 的数据，$1 \le N \le 10^6$，$1 \le K \le 10^6$；

• 对于 $100\%$ 的数据，$1 \le N \le 10^9$，$1 \le K \le 10^6$，$1 \le R_i , C_i \le N$。

## 解题思路

每个车攻击它所在的整行和整列。直接标记 N×N 个格子不现实（N 到 10⁹），所以**按行、按列去重统计**：

- 被攻击的行有 `nr` 行，每行 N 个格子，共 `nr × N`
- 被攻击的列有 `nc` 列，共 `nc × N`
- 行列交叉的 `nr × nc` 个格子被算了两次，减掉一次

答案 = `nr×N + nc×N − nr×nc`（容斥原理）。

Python 直接用 `set` 去重最省事。

## 参考代码（Python）

```python
import sys

data = sys.stdin.buffer.read().split()
N = int(data[0]); K = int(data[1])
rows = set()
cols = set()
for i in range(K):
    rows.add(int(data[2 + 2 * i]))
    cols.add(int(data[3 + 2 * i]))

nr, nc = len(rows), len(cols)
print(nr * N + nc * N - nr * nc)
```

## 复杂度分析

时间 O(K log K)（排序去重）或 O(K)（哈希去重）；空间 O(K)。

## 易错点

① 直接开 N×N 的数组标记，N=10⁹ 时爆内存；② 忘了减掉行列交叉部分，答案偏大；③ K 到 10⁶，C 的数组要用 `long long` 且开在全局；④ 坐标是 1-indexed，不需要额外转换。
