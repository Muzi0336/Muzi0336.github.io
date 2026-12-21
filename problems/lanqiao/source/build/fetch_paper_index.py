# -*- coding: utf-8 -*-
"""抓取蓝桥云课「真题卷」（https://www.lanqiao.cn/paper/）索引：每张卷的科目/组别/届数/赛段与卷内题目顺序。

为什么需要：云课题目接口（/api/v2/problems/）只给 tags（年份/赛段/算法），没有语言与组别；
卷面接口的卷名形如「第十七届蓝桥杯大赛软件赛省赛C/C++ 大学 A 组」，且 user-exam-detail 会返回
该卷的题目顺序（即卷内题号）。两者拼起来才能给题目补上「语言 + 组别 + 题号」。

接口（2026-12 实测）：
  GET  /api/v2/paper/?subject_code=<1 C/C++|2 Python|3 Java>&page=N&page_size=50
  POST /api/v2/paper/<paper_id>/user-join/          # 等价于页面上点「开始答题」，重复点返回 400 不致命
  GET  /api/v2/paper/<paper_id>/user-exam-detail/   # problems_info 的顺序就是卷面题号

注意：user-join 会在账号里生成一条待作答记录，脚本会跳过已经抓过的卷（断点续跑）。

用法：python fetch_paper_index.py [--refresh]
前置：.cache/cloud_cookie.txt 里有登录态 cookie（含 lqtoken / csrftoken）
输出：source/cloud/papers-index.json
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
ROOT = BASE.parents[1]
CACHE = ROOT / ".cache"
COOKIE_FILE = CACHE / "cloud_cookie.txt"
API = "https://www.lanqiao.cn/api/v2/paper/"
OUT = BASE / "source" / "cloud" / "papers-index.json"

SUBJECTS = {1: "C/C++", 2: "Python", 3: "Java"}
CN_NUM = {"六": 6, "七": 7, "八": 8, "九": 9, "十": 10, "十一": 11, "十二": 12,
          "十三": 13, "十四": 14, "十五": 15, "十六": 16, "十七": 17}


def cookie():
    return COOKIE_FILE.read_text(encoding="utf-8").strip()


def csrf(ck):
    m = re.search(r"csrftoken=([^;]+)", ck)
    return m.group(1) if m else ""


def request(url, method="GET"):
    ck = cookie()
    req = urllib.request.Request(url, method=method)
    req.add_header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
    req.add_header("Cookie", ck)
    req.add_header("Referer", "https://www.lanqiao.cn/paper/")
    req.add_header("X-CSRFToken", csrf(ck))
    req.add_header("X-Requested-With", "XMLHttpRequest")
    if method == "POST":
        req.data = b""
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            return resp.status, resp.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read().decode("utf-8", "replace")
    except Exception as exc:  # noqa: BLE001
        return -1, str(exc)


def parse_name(name):
    m = re.search(r"第(.+?)届", name)
    jie = CN_NUM.get(m.group(1)) if m else None
    year = 2009 + jie if jie else None
    if "省赛" in name:
        stage = "省赛"
    elif "国赛" in name:
        stage = "国赛"
    elif "决赛" in name:
        stage = "决赛"
    else:
        stage = ""
    if "C/C++" in name:
        lang = "C/C++"
    elif "Python" in name:
        lang = "Python"
    elif "Java" in name:
        lang = "Java"
    else:
        lang = ""
    g = re.search(r"(研究生组|大学\s*[ABC]\s*组|大学组)", name)
    group = g.group(1).replace(" ", "") if g else ""
    return {"jie": jie, "year": year, "stage": stage, "lang": lang, "group": group}


def problem_names():
    path = CACHE / "data" / "problem_details.json"
    if not path.exists():
        return {}
    raw = json.loads(path.read_text(encoding="utf-8"))
    return {k: v.get("name") for k, v in raw.items() if v.get("name")}


def main():
    refresh = "--refresh" in sys.argv
    names = problem_names()
    papers = []
    for code, lang in SUBJECTS.items():
        page = 1
        while True:
            status, body = request("%s?subject_code=%d&page=%d&page_size=50" % (API, code, page))
            if status != 200:
                print("列表失败", lang, page, status)
                break
            data = json.loads(body)
            rows = data.get("results") or []
            for row in rows:
                papers.append({"id": row["id"], "name": row["name"], "subjectCode": code})
            if page * 50 >= data.get("count", 0) or not rows:
                break
            page += 1
            time.sleep(0.3)
        print("科目 %s：%d 张卷" % (lang, sum(1 for p in papers if p["subjectCode"] == code)))

    old = {}
    if OUT.exists() and not refresh:
        raw = json.loads(OUT.read_text(encoding="utf-8"))
        old = {p["id"]: p for p in raw["papers"]}

    out = []
    for i, paper in enumerate(papers, 1):
        prev = old.get(paper["id"])
        if prev and prev.get("problems"):
            out.append(prev)
            continue
        request("%s%d/user-join/" % (API, paper["id"]), "POST")
        status, body = request("%s%d/user-exam-detail/" % (API, paper["id"]))
        ids = []
        if status == 200:
            ids = [x["problem_id"] for x in json.loads(body).get("problems_info") or []]
        rec = dict(paper)
        rec.update(parse_name(paper["name"]))
        rec["url"] = "https://www.lanqiao.cn/paper/%d/" % paper["id"]
        rec["problems"] = [{"id": qid, "slot": idx, "name": names.get(str(qid), "")}
                           for idx, qid in enumerate(ids, 1)]
        out.append(rec)
        if i % 20 == 0:
            print("  %d/%d" % (i, len(papers)), flush=True)
        time.sleep(0.4)

    out.sort(key=lambda p: (p["year"] or 0, p["stage"], p["subjectCode"], p["group"]), reverse=True)
    payload = {
        "source": "https://www.lanqiao.cn/paper/",
        "fetched": time.strftime("%Y-%m-%d"),
        "total": len(out),
        "papers": out,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    empty = [p["name"] for p in out if not p["problems"]]
    print("写出 %d 张卷，空卷 %d %s" % (len(out), len(empty), empty[:3]))


if __name__ == "__main__":
    main()