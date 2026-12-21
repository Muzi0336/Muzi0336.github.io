# P8306　【模板】字典树 / Trie

> **知识点**：05-Trie 字典树　｜　**难度**：普及/提高-　｜　**语言**：C 语言
> **原题链接**：<https://www.luogu.com.cn/problem/P8306>

## 题目描述

给定 $n$ 个模式串 $s_1, s_2, \dots, s_n$ 和 $q$ 次询问，每次询问给定一个文本串 $t_i$，请回答 $s_1 \sim s_n$ 中有多少个字符串 $s_j$ 满足 $t_i$ 是 $s_j$ 的**前缀**。

一个字符串 $t$ 是 $s$ 的前缀当且仅当从 $s$ 的末尾删去若干个（可以为 $0$ 个）连续的字符后与 $t$ 相同。

输入的字符串大小写敏感。例如，字符串 `Fusu` 和字符串 `fusu` 不同。

## 输入格式

**本题单测试点内有多组测试数据**。  

输入的第一行是一个整数，表示数据组数 $T$。

对于每组数据，格式如下：  
第一行是两个整数，分别表示模式串的个数 $n$ 和询问的个数 $q$。  
接下来 $n$ 行，每行一个字符串，表示一个模式串。  
接下来 $q$ 行，每行一个字符串，表示一次询问。

## 输出格式

按照输入的顺序依次输出各测试数据的答案。  
对于每次询问，输出一行一个整数表示答案。

## 样例

**样例 1 输入**

```text
3
3 3
fusufusu
fusu
anguei
fusu
anguei
kkksc
5 2
fusu
Fusu
AFakeFusu
afakefusu
fusuisnotfake
Fusu
fusu
1 1
998244353
9
```

**样例 1 输出**

```text
2
1
0
1
2
1
```

## 提示

### 数据规模与约定

对于全部的测试点，保证 $1 \leq T, n, q\leq 10^5$，且输入字符串的总长度不超过 $3 \times 10^6$。输入的字符串只含大小写字母和数字，且不含空串。

### 说明
std 的 IO 使用的是关闭同步后的 cin/cout，本题不卡常。

## 解题思路

Trie 的经典应用：**每个节点记录「有多少个字符串经过它」**，查询时走到最后一个字符所在节点，读这个计数就是「以 `t` 为前缀的字符串个数」。

插串时沿途每个节点 `cnt++`；查询时沿字符走，中途缺失就返回 0，走完返回 `cnt[u]`。

**内存是这个题的坎**：字符串总长 3×10⁶，节点数也接近 3×10⁶。若按 `int ch[3e6][62]` 存，需要 `3e6 × 62 × 4 ≈ 744MB`，容易 MLE。

这里改用**「孩子—兄弟」邻接表**：每个节点只存一个 `head`，每条边存 `(字符, 指向的孩子, 下一条兄弟边)`。边的总数等于节点数，总内存约 50MB，代价是找孩子在兄弟链上线性扫描（字母表只有 62 个，实际很快）。

> 多组数据时记得每组重置 `nodes / ecnt`，但**不要** `memset` 整个数组，否则光清空就要跑 3×10⁶ 次。

## 参考代码（C 语言）

```c
#include <stdio.h>

#define MAXN 3000005

/* 用「孩子—兄弟」链表存边，避免 ch[3e6][62] 的 700MB 内存开销 */
static int head[MAXN], nxt[MAXN], to[MAXN], cnt[MAXN];
static char edgeCh[MAXN];
static int nodes, ecnt;
static char buf[MAXN];

void reset(void) {
    nodes = 1;
    ecnt = 0;
    head[1] = 0;
    cnt[1] = 0;
}

int insert(const char *s) {
    int u = 1;
    for (int i = 0; s[i]; i++) {
        char c = s[i];
        int v = 0;
        for (int e = head[u]; e; e = nxt[e])
            if (edgeCh[e] == c) { v = to[e]; break; }
        if (!v) {
            v = ++nodes;
            head[v] = 0;
            cnt[v] = 0;
            ecnt++;
            edgeCh[ecnt] = c;
            to[ecnt] = v;
            nxt[ecnt] = head[u];
            head[u] = ecnt;
        }
        u = v;
        cnt[u]++;              /* 有多少个字符串经过这个节点 */
    }
    return u;
}

int main(void) {
    int T;
    scanf("%d", &T);
    while (T--) {
        int n, q;
        scanf("%d %d", &n, &q);
        reset();

        for (int i = 0; i < n; i++) {
            scanf("%s", buf);
            insert(buf);
        }

        while (q--) {
            scanf("%s", buf);
            int u = 1, ok = 1;
            for (int i = 0; buf[i]; i++) {
                int v = 0;
                for (int e = head[u]; e; e = nxt[e])
                    if (edgeCh[e] == buf[i]) { v = to[e]; break; }
                if (!v) { ok = 0; break; }
                u = v;
            }
            printf("%d\n", ok ? cnt[u] : 0);
        }
    }
    return 0;
}
```

## 复杂度分析

时间 O(总字符数 × 62) 最坏，实际接近 O(总字符数)；空间 O(总字符数)。

## 易错点

① 用 `ch[3e6][62]` 会 MLE，必须换邻接表或压缩；② 多组数据要重置根节点和孩子表，但别整体 `memset`（会 TLE）；③ 输入含**大小写字母和数字**，映射要覆盖 62 个字符，只写 26 个会错；④ 查询中途缺失时返回 0，不是返回当前计数；⑤ 空串不存在，不用特判。
