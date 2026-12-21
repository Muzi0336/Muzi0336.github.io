# P3916　图的遍历

> **知识点**：06-图的基本概念与存储　｜　**难度**：普及/提高-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P3916>

## 题目描述

给出 $N$ 个点，$M$ 条边的有向图，对于每个点 $v$，令 $A(v)$ 表示从点 $v$ 出发，能到达的编号最大的点。现在请求出 $A(1),A(2),\dots,A(N)$ 的值。

## 输入格式

第 $1$ 行 $2$ 个整数 $N,M$，表示点数和边数。

接下来 $M$ 行，每行 $2$ 个整数 $U_i,V_i$，表示边 $(U_i,V_i)$。点用 $1,2,\dots,N$ 编号。

## 输出格式

一行 $N$ 个整数 $A(1),A(2),\dots,A(N)$。

## 样例

**样例 1 输入**

```text
4 3
1 2
2 4
4 3
```

**样例 1 输出**

```text
4 4 3 4
```

## 提示

- 对于 $60\%$ 的数据，$1 \leq N,M \leq 10^3$。
- 对于 $100\%$ 的数据，$1 \leq N,M \leq 10^5$。

## 解题思路

**反向建图 + 从大到小染色**，这是这题的经典做法。

直接对每个点 DFS 求「能到达的最大编号」是 O(nm)，太慢。换个角度：

> `A(v) = x` 等价于「在原图中 `v` 能到达 `x`」，也就是「在**反向图**中 `x` 能到达 `v`」。

于是从 `n` 开始**从大到小**枚举 `x`，在反向图上 BFS，把所有能到达 `x` 的点都标上答案 `x`。因为是从大到小枚举，**第一次被标上的值一定是最大值**，之后再也不用改。

每个点只会被访问一次，总复杂度 O(n + m)。

## 参考代码（Python）

```python
import sys
from collections import deque

data = list(map(int, sys.stdin.buffer.read().split()))
n, m = data[0], data[1]

rev = [[] for _ in range(n + 1)]       # 反向图
p = 2
for _ in range(m):
    u, v = data[p], data[p + 1]
    p += 2
    rev[v].append(u)

ans = [0] * (n + 1)

# 从大到小枚举，第一次被遍历到的点，答案就是当前起点
for v in range(n, 0, -1):
    if ans[v]:
        continue
    ans[v] = v
    q = deque([v])
    while q:
        u = q.popleft()
        for w in rev[u]:
            if not ans[w]:
                ans[w] = v
                q.append(w)

print(" ".join(map(str, ans[1:])))
```

## 复杂度分析

时间 O(n + m)，空间 O(n + m)。

## 易错点

① 建图方向搞反——要建的是**反向边** `v → u`；② 必须从大到小枚举，从小到大第一次染上的不是最大值；③ 已经染过色的点直接跳过（`if (ans[v]) continue`），保证每个点只被搜一次；④ 输出 `n` 个整数，末尾别多空格。
