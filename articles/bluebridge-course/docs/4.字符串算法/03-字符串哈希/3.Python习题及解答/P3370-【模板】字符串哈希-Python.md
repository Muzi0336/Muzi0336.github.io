# P3370　【模板】字符串哈希

> **知识点**：03-字符串哈希　｜　**难度**：普及-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P3370>

## 题目描述

如题，给定 $N$ 个字符串（第 $i$ 个字符串长度为 $M_i$，字符串内包含数字、大小写字母，大小写敏感），请求出 $N$ 个字符串中共有多少个不同的字符串。

**友情提醒：如果真的想好好练习哈希的话，请自觉。**

## 输入格式

第一行包含一个整数 $N$，为字符串的个数。

接下来 $N$ 行每行包含一个字符串，为所提供的字符串。

## 输出格式

输出包含一行，包含一个整数，为不同的字符串个数。

## 样例

**样例 1 输入**

```text
5
abc
aaaa
abc
abcc
12345
```

**样例 1 输出**

```text
4
```

## 提示

### 数据范围

对于 $30\%$ 的数据：$N\leq 10$，$M_i≈6$，$M_{\max}\leq 15$。

对于 $70\%$ 的数据：$N\leq 1000$，$M_i≈100$，$M_{\max}\leq 150$。

对于 $100\%$ 的数据：$N\leq 10000$，$M_i≈1000$，$M_{\max}\leq 1500$。

### 样例说明

样例中第一个字符串 $\tt{abc}$ 和第三个字符串 $\tt{abc}$ 是一样的，所以所提供字符串的集合为 $\{\tt{aaaa},\tt{abc},\tt{abcc},\tt{12345}\}$，故共计 $4$ 个不同的字符串。

### 拓展阅读

以下的一些试题从不同层面体现出了字符串哈希算法的正确性分析。

- [P12197 Hash Killer I](https://www.luogu.com.cn/problem/P12197)
- [P12198 Hash Killer II](https://www.luogu.com.cn/problem/P12198)
- [P12199 （目前无解）Hash Killer III](https://www.luogu.com.cn/problem/P12199)
- [P12200 Hash Killer Extra](https://www.luogu.com.cn/problem/P12200)
- [P12201 Hash Killer Phantasm](https://www.luogu.com.cn/problem/P12201)
- [P7350 「MCOI-04」Dream and Strings](https://www.luogu.com.cn/problem/P7350)

## 解题思路

**字符串哈希**：把一个字符串映射成一个整数，再用整数去重。

最常用的多项式哈希把字符串看成 `BASE` 进制数：

```
h = (((c₁ × BASE + c₂) × BASE + c₃) × BASE + …)
```

也就是每一步 `h = h * BASE + c`。`BASE` 取 131、13331 这类质数，冲突概率最小。

C 里用 `unsigned long long` 存哈希值，**溢出就等价于自动对 2⁶⁴ 取模**，不用手写取模；Python 的整数不会溢出，所以显式对一个大质数 `2⁶¹ − 1` 取模。

算完哈希值排序，数一下有多少个不同的值即可。

> 当然，Python 里 `len(set(strings))` 一行就能过，这里手写是为了演示哈希原理。

## 参考代码（Python）

```python
import sys

MOD = (1 << 61) - 1
BASE = 131

data = sys.stdin.read().split()
n = int(data[0])
strings = data[1:1 + n]


def h(s):
    v = 0
    for ch in s:
        v = (v * BASE + ord(ch)) % MOD
    return v


# 说明：实际比赛里 len(set(strings)) 就够了，这里手写哈希是为了演示原理
print(len({h(s) for s in strings}))
```

## 复杂度分析

时间 O(总长度 + n log n)，空间 O(n)。

## 易错点

① 哈希函数要**区分顺序**，`h = h*BASE + c` 是对的，`h += c*BASE^i` 也等价，但用和代替乘会丢失顺序信息；② 单哈希理论上可能冲突，要更稳就双哈希或换大模数；③ C 里用 `unsigned long long` 才能享受「自然溢出取模」，用 `long long` 会溢出成负数；④ 排序后统计相邻不等即可，别忘了 `n = 0` 的边界。
