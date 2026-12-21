# P5410　【模板】扩展 KMP / exKMP（Z 函数）

> **知识点**：04-KMP 与模式匹配　｜　**难度**：省选/NOI-　｜　**语言**：C 语言
> **原题链接**：<https://www.luogu.com.cn/problem/P5410>

## 题目描述

给定两个字符串 $a,b$，你要求出两个数组：

- $b$ 的 $z$ 函数数组 $z$，即 $b$ 与 $b$ 的每一个后缀的 LCP 长度。
- $b$ 与 $a$ 的每一个后缀的 LCP 长度数组 $p$。

对于一个长度为 $n$ 的数组 $a$，设其权值为 $\operatorname{xor}_{i=1}^n i \times (a_i + 1)$。

## 输入格式

两行两个字符串 $a,b$。

## 输出格式

第一行一个整数，表示 $z$ 的权值。

第二行一个整数，表示 $p$ 的权值。

## 样例

**样例 1 输入**

```text
aaaabaa
aaaaa
```

**样例 1 输出**

```text
6
21
```

## 提示

**样例解释：**

$z = \{5\ 4\ 3\ 2\ 1\}$，$p = \{4\ 3\ 2\ 1\ 0\ 2\ 1\}$。

---

**数据范围：**

对于第一个测试点，$|a|,|b| \le 2 \times 10^3$。

对于第二个测试点，$|a|,|b| \le 2 \times 10^5$。

对于 $100\%$ 的数据，$1 \le |a|,|b| \le 2 \times 10^7$，所有字符均为小写字母。

## 解题思路

**扩展 KMP（Z 算法）**：`z[i]` 表示「字符串 `b` 与它自己第 `i` 个后缀的最长公共前缀长度」。

关键思想是**复用已经算出的区间 `[l, r]`**（`[l, r]` 是当前已知最靠右的、与 `b` 前缀匹配的区间）：

- 若 `i ≤ r`，说明位置 `i` 落在已知区间内，可以直接借用 `z[i-l]` 的答案，但**不能超过 `r - i + 1`**，所以取 `min(z[i-l], r-i+1)`；
- 若 `i > r`，只能从 0 开始暴力匹配。

然后再从 `z[i]` 出发继续往后扩展，并更新 `[l, r]`。因为 `r` 只增不减，总复杂度是 O(n)。

求 `b` 与 `a` 的 LCP 数组 `p` 时换汤不换药：匹配对象从 `b` 自己变成 `a`，借用答案时的 `z` 仍然是 `b` 自己的 z 函数。

**优化点**：题目只要求异或权值，不要求输出数组，所以 `p` 可以边算边累计，不用存。

## 参考代码（C 语言）

```c
#include <stdio.h>
#include <string.h>

#define MAXN 20000005
char a[MAXN], b[MAXN];
int z[MAXN];                      /* z[i] = LCP(b, b[i..])，1 起下标 */

int main(void) {
    scanf("%s %s", a, b);
    int n = (int)strlen(a), m = (int)strlen(b);

    /* ---- 1. 求 b 的 z 函数 ---- */
    z[1] = m;
    int l = 1, r = 1;
    for (int i = 2; i <= m; i++) {
        if (i <= r) {
            int cand = z[i - l + 1];
            int lim = r - i + 1;
            z[i] = cand < lim ? cand : lim;
        } else {
            z[i] = 0;
        }
        while (i + z[i] <= m && b[i + z[i] - 1] == b[z[i]]) z[i]++;
        if (i + z[i] - 1 > r) { l = i; r = i + z[i] - 1; }
    }

    long long x1 = 0;
    for (int i = 1; i <= m; i++) x1 ^= (long long)i * (z[i] + 1);
    printf("%lld\n", x1);

    /* ---- 2. 求 b 与 a 每个后缀的 LCP，直接算权值，不存数组 ---- */
    long long x2 = 0;
    l = 1; r = 0;
    for (int i = 1; i <= n; i++) {
        int cur;
        if (i <= r) {
            int cand = z[i - l + 1];
            int lim = r - i + 1;
            cur = cand < lim ? cand : lim;
        } else {
            cur = 0;
        }
        while (i + cur <= n && cur < m && a[i + cur - 1] == b[cur]) cur++;
        if (i + cur - 1 > r) { l = i; r = i + cur - 1; }
        x2 ^= (long long)i * (cur + 1);
    }
    printf("%lld\n", x2);

    return 0;
}
```

## 复杂度分析

时间 O(|a| + |b|)，空间 O(|b|)。

## 易错点

① 借用答案时必须取 `min(z[i-l], r-i+1)`，只写 `z[i-l]` 会越过已知区间导致错误；② 更新区间用 `i + z[i] - 1 > r` 判断，不是 `≥`；③ 求 `p` 时数组下标要对应到 `a`，但借用的 `z` 是 `b` 的；④ 权值 `i × (aᵢ + 1)` 可能到 `2×10⁷ × 2×10⁷ = 4×10¹⁴`，C 里必须用 `long long`；⑤ 长度 2×10⁷，`z` 数组要开全局，`int z[2e7]` 约 80MB。
