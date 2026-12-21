# P2580　于是他错误的点名开始了

> **知识点**：05-Trie 字典树　｜　**难度**：普及/提高-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P2580>

## 题目描述

这之后校长任命你为特派探员，每天记录他的点名。校长会提供化学竞赛学生的人数和名单，而你需要告诉校长他有没有点错名。（为什么不直接不让他玩炉石。）

## 输入格式

第一行一个整数 $n$，表示班上人数。

接下来 $n$ 行，每行一个字符串表示其名字（互不相同，且只含小写字母，长度不超过 $50$）。

第 $n+2$ 行一个整数 $m$，表示教练报的名字个数。

接下来 $m$ 行，每行一个字符串表示教练报的名字（只含小写字母，且长度不超过 $50$）。

## 输出格式

对于每个教练报的名字，输出一行。

如果该名字正确且是第一次出现，输出 `OK`，如果该名字错误，输出 `WRONG`，如果该名字正确但不是第一次出现，输出 `REPEAT`。

## 样例

**样例 1 输入**

```text
5  
a
b
c
ad
acd
3
a
a
e
```

**样例 1 输出**

```text
OK
REPEAT
WRONG
```

## 提示

- 对于 $40\%$ 的数据，$n\le 1000$，$m\le 2000$。
- 对于 $70\%$ 的数据，$n\le 10^4$，$m\le 2\times 10^4$。
- 对于 $100\%$ 的数据，$n\le 10^4$，$m≤10^5$。

---

$\text{upd 2022.7.30}$：新增加一组 Hack 数据。

## 解题思路

**Trie（字典树）** 的入门题。

每个节点代表一个前缀，从根到某个节点的一条路径就是一个字符串。节点上需要存两类标记：

- `tail[u]`：是否有名字**恰好**在这里结束（用来区分「名字不存在」和「只是更长名字的前缀」）；
- `vis[u]`：这个名字是否已经被点到过（用来区分 `OK` 和 `REPEAT`）。

插入和查询都是沿着字符走，每步 O(1)，总复杂度只和字符串长度有关，和名字数量无关——这正是 Trie 相对「逐个字符串比较」的优势。

`n ≤ 10⁴`、每个名字 ≤ 50 字符，节点数最多 5×10⁵，用 `ch[500005][26]` 的数组式 Trie 约 52MB，可以接受。

## 参考代码（Python）

```python
import sys

data = sys.stdin.buffer.read().split()
n = int(data[0])
idx = 1

nxt = [{}]        # 每个节点的孩子表
tail = [False]    # 是否是某个名字的结尾
vis = [False]     # 是否已被点到过

for _ in range(n):
    u = 0
    for c in data[idx]:
        v = nxt[u].get(c)
        if v is None:
            v = len(nxt)
            nxt[u][c] = v
            nxt.append({})
            tail.append(False)
            vis.append(False)
        u = v
    tail[u] = True
    idx += 1

m = int(data[idx]); idx += 1
out = []
for _ in range(m):
    u = 0
    ok = True
    for c in data[idx]:
        v = nxt[u].get(c)
        if v is None:
            ok = False
            break
        u = v
    idx += 1

    if not ok or not tail[u]:
        out.append("WRONG")
    elif vis[u]:
        out.append("REPEAT")
    else:
        vis[u] = True
        out.append("OK")

sys.stdout.write("\n".join(out))
```

## 复杂度分析

时间 O(总字符数)，空间 O(总字符数 × 26)。

## 易错点

① 只用 `tail` 判断存在性，忘了 `tail[u]`，会出现「名字是别人的前缀」也被判成 `OK`；② `WRONG` 和 `REPEAT` 的优先级：先判是否存在，再判是否重复；③ 下标 0 要留作「空指针」，根节点从 1 开始，否则 `!ch[u][c]` 的判断会出错；④ 名字互不相同，所以不用处理重复插入。
