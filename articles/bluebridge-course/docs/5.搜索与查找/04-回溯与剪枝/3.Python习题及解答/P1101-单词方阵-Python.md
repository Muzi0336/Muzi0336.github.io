# P1101　单词方阵

> **知识点**：04-回溯与剪枝　｜　**难度**：普及-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P1101>

## 题目描述

给一 $n \times n$ 的字母方阵，内可能蕴含多个 `yizhong` 单词。单词在方阵中是沿着同一方向连续摆放的。摆放可沿着 $8$ 个方向的任一方向，同一单词摆放时不再改变方向，单词与单词之间可以交叉，因此有可能共用字母。输出时，将不是单词的字母用 `*` 代替，以突出显示单词。

## 输入格式

第一行输入一个数 $n$。$(7 \le n \le 100)$。

第二行开始输入 $n \times n$ 的字母矩阵。

## 输出格式

突出显示单词的 $n \times n$ 矩阵。

## 样例

**样例 1 输入**

```text
7
aaaaaaa
aaaaaaa
aaaaaaa
aaaaaaa
aaaaaaa
aaaaaaa
aaaaaaa
```

**样例 1 输出**

```text
*******
*******
*******
*******
*******
*******
*******
```

**样例 2 输入**

```text
8
qyizhong
gydthkjy
nwidghji
orbzsfgz
hhgrhwth
zzzzzozo
iwdfrgng
yyyygggg
```

**样例 2 输出**

```text
*yizhong
gy******
n*i*****
o**z****
h***h***
z****o**
i*****n*
y******g
```

## 解题思路

**八个方向的方向数组 + 定长匹配**。

找到每个 `y` 作为起点，然后对 8 个方向分别试着走 7 步（`yizhong` 共 7 个字母），沿途检查字符是否依次等于 `y`、`i`、`z`、`h`、`o`、`n`、`g`，以及是否越界。全部对上就说明这个方向有一个单词，把沿途 7 格标记下来。

最后输出时，被标记的格子保留原字母，其余一律输出 `*`。

多词交叉共用字母也没问题——因为标记是「置位」而不是「覆盖」，共用的格子照样保留。

总复杂度 `n² × 8 × 7 = 100² × 56 ≈ 5.6×10⁵`，非常快。

## 参考代码（Python）

```python
import sys

data = sys.stdin.read().split()
n = int(data[0])
g = data[1:1 + n]

W = "yizhong"
dx = [-1, -1, -1, 0, 0, 1, 1, 1]
dy = [-1, 0, 1, -1, 1, -1, 0, 1]

mark = [[False] * n for _ in range(n)]

for i in range(n):
    for j in range(n):
        if g[i][j] != 'y':
            continue
        for d in range(8):
            ok = True
            for k in range(7):
                x, y = i + dx[d] * k, j + dy[d] * k
                if not (0 <= x < n and 0 <= y < n) or g[x][y] != W[k]:
                    ok = False
                    break
            if ok:
                for k in range(7):
                    mark[i + dx[d] * k][j + dy[d] * k] = True

for i in range(n):
    print("".join(g[i][j] if mark[i][j] else '*' for j in range(n)))
```

## 复杂度分析

时间 O(n² × 8 × 7)，空间 O(n²)。

## 易错点

① 方向数组要包含 8 个方向（含对角线）；② 每走一步都要判越界，7 步内部越界就立刻失败；③ 单词长度是 7，循环写 `k < 7`，别写成 8 或 6；④ 只是「标记」而不是「替换」，共用字母要保留；⑤ 用 `dx[d] * k` 一次算到第 `k` 步，比逐步移动更简洁、也不容易写错。
