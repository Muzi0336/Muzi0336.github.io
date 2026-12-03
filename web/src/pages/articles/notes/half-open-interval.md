---
layout: ../../../layouts/Note.astro
title: 二分查找中的半开区间
type: 笔记
topic: 算法基础
course: 算法竞赛教程
chapter: 二分查找
---

在有序数组中查找第一个大于等于目标值的位置，可以一直维护半开区间 `[lo, hi)`。`hi` 可以等于数组长度，因为它从不参与取值。

```python
def lower_bound(values, target):
    lo, hi = 0, len(values)
    while lo < hi:
        mid = (lo + hi) // 2
        if values[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo
```

循环中，`lo` 左边都小于目标；`hi` 及其右边都大于等于目标。当 `lo == hi` 时，两个边界相遇，就是插入位置。

用 `[2, 4, 4, 9]` 验证：目标为 `4` 时返回 `1`，为 `10` 时返回 `4`。空数组返回 `0`，不会访问任何元素。
