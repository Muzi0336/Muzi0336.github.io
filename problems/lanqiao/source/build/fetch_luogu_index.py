# -*- coding: utf-8 -*-
"""抓洛谷「蓝桥杯」题单全量索引，解析题名里的年份/赛段/组别/语言/组内题号。

用法：python fetch_luogu_index.py
输出：source/cloud/luogu-index.json

洛谷题名形如 `[蓝桥杯 2020 省 AB1] 门牌制作`：
  分组串 = 语言前缀（Python/Java，缺省即 C/C++） + 赛段（省/国/省模拟） + 组别字母（A/B/C/研究生） + 组内题号。
"""
import http.cookiejar
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
OUT = BASE / "source" / "cloud" / "luogu-index.json"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36"}
LIST = "https://www.luogu.com.cn/problem/list?keyword=%E8%93%9D%E6%A1%A5%E6%9D%AF&page={page}"
CTX_RE = re.compile(r'<script id="lentille-context" type="application/json">(.*?)</script>', re.S)
NAME_RE = re.compile(r"^\[蓝桥杯\s*(\d{4})\s*([^\]]+)\]\s*(.+)$")
OPENER = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

# 洛谷难度 1–8 → 站点四档（1 入门、2–3 简单、4–5 中等、6–8 困难）
DIFF = {1: "入门", 2: "简单", 3: "简单", 4: "中等", 5: "中等", 6: "困难", 7: "困难", 8: "困难"}
DIFF_RAW = {1: "入门", 2: "普及−", 3: "普及/提高−", 4: "普及+/提高", 5: "提高+/省选−",
            6: "省选/NOI−", 7: "NOI/NOI+", 8: "CTSC"}


def parse_group(token):
    """`省 AB1` / `国 Python A` / `省 AB/Python B 第二场` / `省研究生组`
    → (stage, tracks, 组内题号)

    语言前缀缺省即 C/C++；用 / 并列的语言或组别全部展开（一道题被多个组共用）。
    末尾数字是组内题号（如 `省 AB1` = A、B 组第 1 题）。
    """
    t = re.sub(r"第[一二三四五六七八九十\d]+场", "", token).strip()
    stage = "省赛"
    for k, v in (("省模拟", "省模拟赛"), ("省", "省赛"), ("国", "国赛")):
        if t.startswith(k):
            stage, t = v, t[len(k):].strip()
            break
    tracks, no = [], ""
    for part in [p for p in t.split("/") if p.strip()]:
        p = part.strip().rstrip("组").strip()
        lang = "C/C++"
        for k in ("Python", "Java"):
            if p.startswith(k):
                lang, p = k, p[len(k):].strip()
                break
        m = re.match(r"^(研究生|[ABC]+)\s*(\d*)$", p)
        if not m:
            continue
        group, num = m.group(1), m.group(2)
        if num and not no:
            no = num
        if group == "研究生":
            tracks.append("研究生组" if lang == "C/C++" else "%s 研究生组" % lang)
        else:
            for g in group:
                tracks.append("C/C++ 大学%s组" % g if lang == "C/C++" else "%s 大学%s组" % (lang, g))
    seen, uniq = set(), []
    for x in tracks:
        if x not in seen:
            seen.add(x)
            uniq.append(x)
    return stage, uniq, no


def fetch_page(page):
    # 洛谷对无 Cookie 的请求会 302 循环，用带 CookieJar 的 opener 取页面
    req = urllib.request.Request(LIST.format(page=page), headers=UA)
    with OPENER.open(req, timeout=40) as r:
        html = r.read().decode("utf-8", "replace")
    m = CTX_RE.search(html)
    if not m:
        raise RuntimeError("第 %d 页没有找到 lentille-context" % page)
    data = json.loads(m.group(1))
    return data["data"]["problems"]


rows, page, total = [], 1, None
while True:
    blk = fetch_page(page)
    total = blk.get("count", total)
    for it in blk["result"]:
        name = it["name"]
        m = NAME_RE.match(name)
        if not m:
            continue
        year, token, title = m.group(1), m.group(2), m.group(3).strip()
        stage, tracks, no = parse_group(token)
        rows.append({
            "pid": it["pid"],
            "name": name,
            "year": int(year),
            "token": token.strip(),
            "stage": stage,
            "group": tracks,
            "no": no,
            "title": title,
            "diff": DIFF.get(it.get("difficulty")),
            "diffRaw": DIFF_RAW.get(it.get("difficulty")),
            "submit": it.get("totalSubmit"),
            "pass": it.get("totalAccepted"),
        })
    if total and page * blk.get("perPage", 50) >= total:
        break
    page += 1
    time.sleep(0.6)

OUT.write_text(json.dumps({"source": "https://www.luogu.com.cn/problem/list?keyword=蓝桥杯",
                           "total": len(rows), "problems": rows}, ensure_ascii=False, indent=0),
               encoding="utf-8")
print("抓取 %d 题 / 共 %s" % (len(rows), total))
print("示例：" + json.dumps(rows[0], ensure_ascii=False))
print("无组别：" + str(sum(1 for r in rows if not r["group"])))