# P1598　[USACO03FEB] 垂直柱状图 Vertical Histogram

> **知识点**：03-字符串哈希　｜　**难度**：普及-　｜　**语言**：C 语言
> **原题链接**：<https://www.luogu.com.cn/problem/P1598>

## 题目描述

写一个程序从输入文件中去读取四行大写字母（全都是大写的，每行不超过 $100$ 个字符），然后用柱状图输出每个字符在输入文件中出现的次数。严格地按照输出样例来安排你的输出格式。

## 输入格式

四行字符，由大写字母组成，每行不超过 $100$ 个字符。

## 输出格式

由若干行组成，前几行由空格和星号组成，最后一行则是由空格和字母组成的。在任何一行末尾不要打印不需要的多余空格。不要打印任何空行。

## 样例

**样例 1 输入**

```text
THE QUICK BROWN FOX JUMPED OVER THE LAZY DOG.
THIS IS AN EXAMPLE TO TEST FOR YOUR
HISTOGRAM PROGRAM.
HELLO!
```

**样例 1 输出**

```text
                            *
                            *
        *                   *
        *                   *     *   *
        *                   *     *   *
*       *     *             *     *   *
*       *     * *     * *   *     * * *
*       *   * * *     * *   * *   * * * *
*     * * * * * *     * * * * *   * * * *     * *
* * * * * * * * * * * * * * * * * * * * * * * * * *
A B C D E F G H I J K L M N O P Q R S T U V W X Y Z
```

## 提示

每行输出后面不允许出现多余的空格。

## 解题思路

先统计 26 个字母的出现次数，再**从上到下逐层画**。

第 `level` 层（`level` 从最大值递减到 1）：对每个字母，如果它的次数 `≥ level` 就打 `*`，否则打空格。

格式细节：每个字母占 **2 个字符宽**（`*` 或空格 + 一个分隔空格），所以一行总共 52 个字符。**每行末尾不能有多余空格**——打完 26 列后统一把行尾空格去掉即可。

注意只有字母参与统计：样例里有空格、`.` 和 `!`，都不能计入。

## 参考代码（C 语言）

```c
#include <stdio.h>

int cnt[26];

int main(void) {
    char line[505];
    for (int k = 0; k < 4; k++) {
        if (!fgets(line, sizeof(line), stdin)) break;
        for (int i = 0; line[i]; i++)
            if (line[i] >= 'A' && line[i] <= 'Z') cnt[line[i] - 'A']++;
    }

    int mx = 0;
    for (int i = 0; i < 26; i++) if (cnt[i] > mx) mx = cnt[i];

    for (int level = mx; level >= 1; level--) {
        char row[128];
        int w = 0;
        for (int i = 0; i < 26; i++) {
            row[w++] = (cnt[i] >= level) ? '*' : ' ';
            row[w++] = ' ';
        }
        while (w > 0 && row[w - 1] == ' ') w--;    /* 去掉行尾多余空格 */
        row[w] = '\0';
        puts(row);
    }

    puts("A B C D E F G H I J K L M N O P Q R S T U V W X Y Z");
    return 0;
}
```

## 复杂度分析

时间 O(总字符数 + 26 × 最大次数)，空间 O(26)。

## 易错点

① 行尾多打空格会 PE/WA，必须去掉；② 统计时只认 `A~Z`，别把空格和标点算进去；③ 层数从最大值往下到 1，不能多打空行也不能打 0 层；④ 最后一行是 `A` 到 `Z` 用单个空格分隔，别也写成 2 字符宽；⑤ 输入恰好 4 行，用 `fgets` 循环 4 次，别读到 EOF 才停。
