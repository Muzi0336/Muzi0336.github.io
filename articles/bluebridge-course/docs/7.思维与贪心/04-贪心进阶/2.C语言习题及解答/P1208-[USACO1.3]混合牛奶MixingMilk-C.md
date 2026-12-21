# P1208　[USACO1.3] 混合牛奶 Mixing Milk

> **知识点**：04-贪心进阶　｜　**难度**：普及-　｜　**语言**：C 语言
> **原题链接**：<https://www.luogu.com.cn/problem/P1208>

## 题目描述

由于乳制品产业利润很低，所以降低原材料（牛奶）价格就变得十分重要。帮助 Marry 乳业找到最优的牛奶采购方案。

Marry 乳业从一些奶农手中采购牛奶，并且每一位奶农为乳制品加工企业提供的价格可能相同。此外，就像每头奶牛每天只能挤出固定数量的奶，每位奶农每天能提供的牛奶数量是一定的。每天 Marry 乳业可以从奶农手中采购到小于或者等于奶农最大产量的整数数量的牛奶。

给出 Marry 乳业每天对牛奶的需求量，还有每位奶农提供的牛奶单价和产量。计算采购足够数量的牛奶所需的最小花费。

注：每天所有奶农的总产量不少于 Marry 乳业的需求量。

## 输入格式

第一行二个整数 $n,m$，表示需要牛奶的总量，和提供牛奶的农民个数。

接下来 $m$ 行，每行两个整数 $p_i,a_i$，表示第 $i$ 个农民牛奶的单价，和农民 $i$ 一天最多能卖出的牛奶量。

## 输出格式

单独的一行包含单独的一个整数，表示 Marry 的牛奶制造公司拿到所需的牛奶所要的最小费用。

## 样例

**样例 1 输入**

```text
100 5
5 20
9 40
3 10
8 80
6 30
```

**样例 1 输出**

```text
630
```

## 提示

【数据范围】  
对于 $100\%$ 的数据：  
$0 \le n,a_i \le 2 \times 10^6$，$0\le m \le 5000$，$0 \le p_i \le 1000$。

题目翻译来自 NOCOW。

USACO Training Section 1.3

## 解题思路

**买牛奶 = 选最便宜的货源**。按**单价从低到高**排序，依次把每家的产量全部买下，直到凑够需求量。

正确性很直观：所有货源同质，价格越低越应该优先买，这就是「**单价贪心**」。

复杂度 O(m log m)，`m ≤ 5000`。

注意最后一家的量可能超过还缺的部分，只买缺的那部分即可。

## 参考代码（C 语言）

```c
#include <stdio.h>
#include <stdlib.h>

typedef struct { int p, a; } Farmer;
Farmer f[5005];

int cmp(const void *x, const void *y) {
    const Farmer *a = (const Farmer *)x, *b = (const Farmer *)y;
    return a->p - b->p;                 /* 单价升序 */
}

int main(void) {
    int n, m;
    scanf("%d %d", &n, &m);
    for (int i = 0; i < m; i++) scanf("%d %d", &f[i].p, &f[i].a);

    qsort(f, m, sizeof(Farmer), cmp);

    long long cost = 0;
    int need = n;
    for (int i = 0; i < m && need > 0; i++) {
        int take = f[i].a < need ? f[i].a : need;   /* 能拿多少拿多少 */
        cost += (long long)take * f[i].p;
        need -= take;
    }

    printf("%lld\n", cost);
    return 0;
}
```

## 复杂度分析

时间 O(m log m)，空间 O(m)。

## 易错点

① 必须按**单价**排序，不是按产量；② 每家最多买 `a_i`，但也不该超过还需要的量，要取 `min`；③ 总花费可达 `2×10⁶ × 1000 = 2×10⁹`，用 `long long`；④ 题目保证总产量够用，所以循环结束时 `need` 一定为 0；⑤ 单价可以为 0（免费奶），排序和累加都要正常处理。
