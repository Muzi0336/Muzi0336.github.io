# P1303　A*B Problem

> **知识点**：04-高精度　｜　**难度**：普及-　｜　**语言**：C 语言
> **原题链接**：<https://www.luogu.com.cn/problem/P1303>

## 题目描述

给出两个非负整数，求它们的乘积。

## 输入格式

输入共两行，每行一个非负整数。

## 输出格式

输出一个非负整数表示乘积。

## 样例

**样例 1 输入**

```text
1 
2
```

**样例 1 输出**

```text
2
```

## 提示

每个非负整数不超过 $10^{2000}$。

## 解题思路

**竖式乘法**：结果就是「错位相加」。

核心公式一句话：**`A` 的第 `i` 位乘 `B` 的第 `j` 位，贡献到结果的第 `i+j` 位**。先把所有乘积累加到 `C[i+j]` 上（此时每一位可能远大于 10），最后再从低位到高位统一进位。

为什么是 `i+j`？因为第 `i` 位代表 `10^i`，第 `j` 位代表 `10^j`，乘起来是 `10^(i+j)`。

复杂度 O(len(a)·len(b))，`2000 × 2000 = 4×10⁶`，完全可以接受。

> Python 里 `int` 无限精度，实际直接 `int(a) * int(b)` 就行；这里手写是为了和 C 对照。

## 参考代码（C 语言）

```c
#include <stdio.h>
#include <string.h>

char a[2005], b[2005];
int A[2005], B[2005];
long long C[4005];

int main(void) {
    scanf("%s %s", a, b);

    int la = strlen(a), lb = strlen(b);
    for (int i = 0; i < la; i++) A[i] = a[la - 1 - i] - '0';
    for (int i = 0; i < lb; i++) B[i] = b[lb - 1 - i] - '0';

    /* 第 i 位乘第 j 位，结果落在第 i+j 位 */
    for (int i = 0; i < la; i++)
        for (int j = 0; j < lb; j++)
            C[i + j] += (long long)A[i] * B[j];

    /* 统一处理进位 */
    for (int i = 0; i < la + lb; i++) {
        C[i + 1] += C[i] / 10;
        C[i] %= 10;
    }

    int L = la + lb;
    while (L > 1 && C[L - 1] == 0) L--;
    for (int i = L - 1; i >= 0; i--) putchar('0' + (int)C[i]);
    putchar('\n');
    return 0;
}
```

## 复杂度分析

时间 O(len(a)·len(b))，空间 O(len(a) + len(b))。

## 易错点

① 累加阶段**不要**边加边进位，先全部累加完再统一进位，否则下标逻辑会很乱；② 结果数组要开到 `la + lb + 1`——最高位进位可能让长度正好等于 `la + lb`；③ 某一方是 `0` 时，结果必须是 `0` 而不是空行；④ 累加单元的值最大可达 `2000 × 81`，C 里用 `long long` 最稳。
