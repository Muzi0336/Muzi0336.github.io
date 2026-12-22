# -*- coding: utf-8 -*-
"""P10575 下一次相遇（蓝桥杯 2024 国 A）自算核验器。

2024-06-01 是星期六，求下一次 6 月 1 日也是星期六的年份（四位整数）。
"""
from __future__ import annotations

import datetime


def solve() -> int:
    y = 2024
    while True:
        y += 1
        if datetime.date(y, 6, 1).weekday() == 5:  # 5 = Saturday
            return y


if __name__ == "__main__":
    # 校验起点：2024-06-01 必须是周六
    print("2024-06-01 weekday =", datetime.date(2024, 6, 1).weekday(), "(5=Sat)")
    print("P10575 =", solve())
