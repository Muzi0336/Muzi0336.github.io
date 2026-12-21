# P1605　迷宫

> **知识点**：03-深度优先搜索　｜　**难度**：普及-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P1605>

## 题目描述

给定一个 $N \times M$ 方格的迷宫，迷宫里有 $T$ 处障碍，障碍处不可通过。

在迷宫中移动有上下左右四种方式，每次只能移动一个方格。数据保证起点上没有障碍。

给定起点坐标和终点坐标，每个方格最多经过一次，问有多少种从起点坐标到终点坐标的方案。

## 输入格式

第一行为三个正整数 $N,M,T$，分别表示迷宫的长宽和障碍总数。

第二行为四个正整数 $SX,SY,FX,FY$。$SX,SY$ 代表起点坐标，$FX,FY$ 代表终点坐标。

接下来 $T$ 行，每行两个正整数，表示障碍点的坐标。

## 输出格式

输出从起点坐标到终点坐标的方案总数。

## 样例

**样例 1 输入**

```text
2 2 1
1 1 2 2
1 2
```

**样例 1 输出**

```text
1
```

## 提示

对于 $100\%$ 的数据，$1 \le N,M \le 5$，$1 \le T \le 10$，$1 \le SX,FX \le N$，$1 \le SY,FY \le M$。

## 解题思路

**网格上的路径计数 DFS**，典型模板：

1. 到达终点 → 方案数 +1，返回；
2. 枚举四个方向；
3. **越界、障碍、已访问**三种情况都跳过；
4. 标记访问 → 递归 → **回溯时撤销标记**。

第 4 步是本题的核心：题目要求「每个方格最多经过一次」，所以路径内部不能重复；但不同路径之间是独立的，所以回溯时必须把标记清掉，否则第一条路径走完全图之后别的路径就都走不了了。

数据极小（`N,M ≤ 5`、障碍 ≤ 10），指数级搜索也完全够。

## 参考代码（Python）

```python
import sys

data = list(map(int, sys.stdin.read().split()))
n, m, t = data[0], data[1], data[2]
sx, sy, fx, fy = data[3], data[4], data[5], data[6]

g = [[False] * (m + 2) for _ in range(n + 2)]
for i in range(t):
    x, y = data[7 + 2 * i], data[8 + 2 * i]
    g[x][y] = True

vis = [[False] * (m + 2) for _ in range(n + 2)]
dx = [-1, 1, 0, 0]
dy = [0, 0, -1, 1]

ans = 0


def dfs(x, y):
    global ans
    if x == fx and y == fy:
        ans += 1
        return
    for k in range(4):
        nx, ny = x + dx[k], y + dy[k]
        if not (1 <= nx <= n and 1 <= ny <= m):
            continue
        if g[nx][ny] or vis[nx][ny]:
            continue
        vis[nx][ny] = True
        dfs(nx, ny)
        vis[nx][ny] = False          # 回溯：别的路径还能经过这里


vis[sx][sy] = True
dfs(sx, sy)
print(ans)
```

## 复杂度分析

时间 O(4^(N·M))（实际远小），空间 O(N·M)。

## 易错点

① 忘记回溯 `vis = 0`，只会得到 1 条路径甚至 0 条；② 起点要**先标记已访问**，否则可能绕回起点；③ 障碍判断要在「越界」之后做，否则越界访问数组；④ 坐标是 1 起，数组边界判断写成 `1 ≤ nx ≤ n`；⑤ 起点终点相同要输出 1。
