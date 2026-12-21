# P1433　吃奶酪

> **知识点**：04-回溯与剪枝　｜　**难度**：普及+/提高　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P1433>

## 题目描述

房间里放着 $n$ 块奶酪。一只小老鼠要把它们都吃掉，问至少要跑多少距离？老鼠一开始在 $(0,0)$ 点处。

## 输入格式

第一行有一个整数，表示奶酪的数量 $n$。

第 $2$ 到第 $(n + 1)$ 行，每行两个实数，第 $(i + 1)$ 行的实数分别表示第 $i$ 块奶酪的横纵坐标 $x_i, y_i$。

## 输出格式

输出一行一个实数，表示要跑的最少距离，保留 $2$ 位小数。

## 样例

**样例 1 输入**

```text
4
1 1
1 -1
-1 1
-1 -1
```

**样例 1 输出**

```text
7.41
```

## 提示

#### 数据规模与约定

对于全部的测试点，保证 $1\leq n\leq 15$，$|x_i|, |y_i| \leq 200$，小数点后最多有 $3$ 位数字。

#### 提示

对于两个点 $(x_1,y_1)$，$(x_2, y_2)$，两点之间的距离公式为 $\sqrt{(x_1-x_2)^2+(y_1-y_2)^2}$。

---

$2022.7.13$：新增加一组 $\text{Hack}$ 数据。

## 解题思路

把问题看成 **TSP（旅行商问题）**：从起点 `(0,0)` 出发，走遍所有奶酪各一次，求最短总路程。`n ≤ 15`，`n!` 太大，但 **`2ⁿ × n` 的状态压缩 DP** 完全可行。

状态定义：

> `dp[mask][i]` = 已经访问过的点集为 `mask`、当前停在点 `i` 时的最小路程

转移：从 `(mask, i)` 出发，去一个还没访问过的 `j`：

```
dp[mask | (1<<j)][j] = min(dp[mask|1<<j][j], dp[mask][i] + dist(i, j))
```

初始化：`dp[1<<i][i] = dist(起点, i)`。答案：`min(dp[全集][i])`。

复杂度 O(2ⁿ × n²) = `32768 × 225 ≈ 7×10⁶`，很快。

## 参考代码（Python）

```python
import sys
import math

data = sys.stdin.read().split()
n = int(data[0])

xs = [0.0] * (n + 1)
ys = [0.0] * (n + 1)
for i in range(1, n + 1):
    xs[i] = float(data[2 * i - 1])
    ys[i] = float(data[2 * i])

pts = [(xs[i], ys[i]) for i in range(n + 1)]


def dist(i, j):
    dx = pts[i][0] - pts[j][0]
    dy = pts[i][1] - pts[j][1]
    return math.hypot(dx, dy)


full = 1 << n
INF = float('inf')
dp = [[INF] * n for _ in range(full)]

for i in range(n):
    dp[1 << i][i] = dist(0, i + 1)

for mask in range(1, full):
    for i in range(n):
        cur = dp[mask][i]
        if cur == INF or not (mask >> i & 1):
            continue
        for j in range(n):
            if mask >> j & 1:
                continue
            nm = mask | (1 << j)
            v = cur + dist(i + 1, j + 1)
            if v < dp[nm][j]:
                dp[nm][j] = v

print(f"{min(dp[full - 1]):.2f}")
```

## 复杂度分析

时间 O(2ⁿ × n²)，空间 O(2ⁿ × n)。

## 易错点

① 起点 `(0,0)` 要作为 0 号点单独存，别和奶酪混在一起；② `dp` 初始化为无穷大，转移时先判 `dp[mask][i]` 是否被更新过；③ `mask` 要检查第 `i` 位确实为 1，否则是非法状态；④ 输出保留 2 位小数；⑤ `n = 1` 时答案是起点到唯一奶酪的距离，不要漏掉。
