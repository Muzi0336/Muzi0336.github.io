# -*- coding: utf-8 -*-
"""抓取洛谷专栏中「归属指定题目」的题解文章，产出可由 build_answers 消费的题解索引。

来源通道（均无需登录 Cookie）：
  搜索  https://www.luogu.com.cn/article?keyword=P####  -> data.articles.result[]
  正文  https://www.luogu.com.cn/article/<lid>          -> data.article.content

落盘：
  problems/lanqiao/source/luogu-articles/<qid>.json   元数据（提交入库）
  .cache/c2-articles/<qid>/<lid>.md                   正文（不提交，供抽取/核验）

用法：
  python fetch_luogu_articles.py --ids P10385 P10413
  python fetch_luogu_articles.py --all [--refresh] [--max-articles 10]
"""
from __future__ import annotations

import argparse
import http.cookiejar
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[4]          # problems/lanqiao/source/build -> repo root
SRC = ROOT / "problems/lanqiao/source"
OUT_INDEX = SRC / "luogu-articles"
CACHE = ROOT / ".cache/c2-articles"
GAP = ROOT / ".cache/reports/c2-gap-audit.json"

UA = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Accept-Language": "zh-CN,zh;q=0.9",
}
CTX = re.compile(r'<script id="lentille-context" type="application/json">(.*?)</script>', re.S)
ANSWER_HINT = re.compile(r"答案|提交|输出|ans\s*=|answer", re.I)
OPENER = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def jget(url: str, tries: int = 3):
    """取页面内嵌 lentille-context JSON；失败退避重试。"""
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with OPENER.open(req, timeout=30) as resp:
                body = resp.read().decode("utf-8", "replace")
            m = CTX.search(body)
            if not m:
                return None
            return json.loads(m.group(1))
        except Exception as exc:  # noqa: BLE001
            if i == tries - 1:
                print(f"    ERR {type(exc).__name__}: {exc}", file=sys.stderr)
                return None
            time.sleep(1.5 * (i + 1))
    return None


def pid_of(solution_for) -> str:
    if isinstance(solution_for, dict):
        return str(solution_for.get("pid") or "").upper()
    return ""


def author_of(item) -> str:
    a = item.get("author")
    if isinstance(a, dict):
        return str(a.get("name") or a.get("uid") or "")
    return ""


def fetch_problem(qid: str, max_articles: int, refresh: bool) -> dict:
    out_path = OUT_INDEX / f"{qid}.json"
    if out_path.exists() and not refresh:
        try:
            old = json.loads(out_path.read_text(encoding="utf-8"))
            if old.get("articles"):
                return old | {"cached": True}
        except Exception:  # noqa: BLE001
            pass

    d = jget(f"https://www.luogu.com.cn/article?keyword={urllib.parse.quote(qid)}")
    listing = ((d or {}).get("data") or {}).get("articles") or {}
    result = listing.get("result") or []
    picks = [it for it in result if pid_of(it.get("solutionFor")) == qid.upper()]

    cache_dir = CACHE / qid
    cache_dir.mkdir(parents=True, exist_ok=True)
    articles = []
    for it in picks[:max_articles]:
        lid = str(it.get("lid") or "")
        if not lid:
            continue
        md = cache_dir / f"{lid}.md"
        rec = {
            "lid": lid,
            "title": it.get("title"),
            "author": author_of(it),
            "time": it.get("time"),
            "upvote": it.get("upvote"),
            "replyCount": it.get("replyCount"),
            "url": f"https://www.luogu.com.cn/article/{lid}",
        }
        if md.exists():
            content = md.read_text(encoding="utf-8")
        else:
            art = ((jget(f"https://www.luogu.com.cn/article/{lid}") or {}).get("data") or {}).get("article") or {}
            if pid_of(art.get("solutionFor")) not in ("", qid.upper()):
                rec["skip"] = "pid-mismatch:" + pid_of(art.get("solutionFor"))
                articles.append(rec)
                continue
            content = art.get("content") or ""
            if content:
                md.write_text(content, encoding="utf-8")
            time.sleep(0.35)
        rec["contentLen"] = len(content)
        rec["hasAnswerHint"] = bool(ANSWER_HINT.search(content))
        articles.append(rec)

    payload = {
        "qid": qid,
        "totalCandidates": listing.get("count"),
        "matched": len(articles),
        "fetchedAt": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
        "articles": articles,
    }
    OUT_INDEX.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    return payload


def load_targets(args) -> list[str]:
    if args.ids:
        return [x.strip().upper() for x in args.ids if x.strip()]
    if not GAP.exists():
        raise SystemExit(f"missing {GAP}")
    gap = json.loads(GAP.read_text(encoding="utf-8"))
    return [g["qid"] for g in gap]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", nargs="*", default=[])
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--max-articles", type=int, default=10)
    ap.add_argument("--refresh", action="store_true")
    args = ap.parse_args()

    targets = load_targets(args)
    if not targets:
        raise SystemExit("no targets")

    stats = {"with_articles": 0, "multi": 0, "single": 0, "none": 0, "total_articles": 0}
    report = []
    for i, qid in enumerate(targets, 1):
        p = fetch_problem(qid, args.max_articles, args.refresh)
        n = p.get("matched") or 0
        stats["total_articles"] += n
        if n == 0:
            stats["none"] += 1
        elif n == 1:
            stats["single"] += 1
            stats["with_articles"] += 1
        else:
            stats["multi"] += 1
            stats["with_articles"] += 1
        report.append({"qid": qid, "matched": n,
                       "hint": sum(1 for a in p.get("articles", []) if a.get("hasAnswerHint"))})
        print(f"[{i:2d}/{len(targets)}] {qid}: articles={n} "
              f"hint={report[-1]['hint']}{' (cached)' if p.get('cached') else ''}")
        if not p.get("cached"):
            time.sleep(0.35)

    print("\n=== 抓取汇总 ===")
    print(f"题目 {len(targets)}  有题解 {stats['with_articles']}  "
          f"（多篇 {stats['multi']} / 单篇 {stats['single']}）  无题解 {stats['none']}")
    print(f"累计文章 {stats['total_articles']}")
    (ROOT / ".cache/reports").mkdir(parents=True, exist_ok=True)
    (ROOT / ".cache/reports/c2-fetch-report.json").write_text(
        json.dumps({"stats": stats, "items": report}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
