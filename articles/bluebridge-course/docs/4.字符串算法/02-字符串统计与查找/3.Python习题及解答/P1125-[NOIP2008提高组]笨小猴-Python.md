# P1125　[NOIP 2008 提高组] 笨小猴

> **知识点**：02-字符串统计与查找　｜　**难度**：普及-　｜　**语言**：Python
> **原题链接**：<https://www.luogu.com.cn/problem/P1125>

## 题目描述

笨小猴的词汇量很小，所以每次做英语选择题的时候都很头疼。但是他找到了一种方法，经试验证明，用这种方法去选择选项的时候选对的几率非常大！

这种方法的具体描述如下：假设 $\text{maxn}$ 是单词中出现次数最多的字母的出现次数，$\text{minn}$ 是单词中出现次数最少的字母的出现次数，如果 $\text{maxn}-\text{minn}$ 是一个质数，那么笨小猴就认为这是个 Lucky Word，这样的单词很可能就是正确的答案。

## 输入格式

一个单词，其中只可能出现小写字母，并且长度小于 $100$。

## 输出格式

共两行，第一行是一个字符串，假设输入的单词是 Lucky Word，那么输出 `Lucky Word`，否则输出 `No Answer`；

第二行是一个整数，如果输入的单词是 Lucky Word，输出 $\text{maxn}-\text{minn}$ 的值，否则输出 $0$。

## 样例

**样例 1 输入**

```text
error
```

**样例 1 输出**

```text
Lucky Word
2
```

**样例 2 输入**

```text
olympic
```

**样例 2 输出**

```text
No Answer
0
```

## 提示

【输入输出样例 1 解释】

单词 `error` 中出现最多的字母 $\texttt r$ 出现了 $3$ 次，出现次数最少的字母出现了 $1$ 次，$3-1=2$，$2$ 是质数。

【输入输出样例 2 解释】

单词 `olympic` 中出现最多的字母 $\texttt i$ 出现了 $1$ 次，出现次数最少的字母出现了 $1$ 次，$1-1=0$，$0$ 不是质数。

（本处原题面错误已经修正）

noip2008 提高第一题

## 解题思路

三步走：**统计频率 → 求最大值和最小值 → 判断差值是不是质数**。

最容易错的是「最小值」的含义：**只统计出现过的字母**，没出现过的字母（次数为 0）不能参与求最小值。比如 `error` 里 `r` 出现 3 次、`e` 和 `o` 各 1 次，最小值是 1 而不是 0，差值 2 是质数，输出 `Lucky Word`。

质数判定注意 `0` 和 `1` 都不是质数——`olympic` 里所有字母都只出现 1 次，差值为 0，输出 `No Answer`。

## 参考代码（Python）

```python
s = input().strip()

cnt = {}
for ch in s:
    cnt[ch] = cnt.get(ch, 0) + 1

mx = max(cnt.values())
mn = min(cnt.values())          # 只统计出现过的字母
d = mx - mn


def is_prime(x):
    if x < 2:
        return False
    i = 2
    while i * i <= x:
        if x % i == 0:
            return False
        i += 1
    return True


if is_prime(d):
    print("Lucky Word")
    print(d)
else:
    print("No Answer")
    print(0)
```

## 复杂度分析

时间 O(|s| + 26 + √n)，空间 O(26)。

## 易错点

① 最小值把「没出现的字母」算进去，永远得到 0，全部判成 `No Answer`；② `0`、`1` 不是质数，判断函数要先特判；③ 不是 Lucky Word 时第二行要输出 `0`，不是输出差值；④ 输出字符串严格是 `Lucky Word` 和 `No Answer`（大小写、空格）。
