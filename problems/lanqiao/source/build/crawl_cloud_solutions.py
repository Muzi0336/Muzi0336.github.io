# -*- coding: utf-8 -*-
"""抓取蓝桥云课（lanqiao.cn）用户题解，按年份合并进 data/sol-<年份>.js。

云课题解接口 /api/v2/problems/<题号>/questions/ 需登录态（未登录返回 401）。
登录态通过以下任一方式提供，脚本不会把 cookie 写进仓库：
  1. --cookie "lqtoken=...; platform=LANQIAO-FE"
  2. --cookie-file <文件>（默认仓库根 .cache/cloud_cookie.txt，.cache 已被 git 忽略）
  3. 环境变量 LANQIAO_COOKIE

输出与 crawl_solutions.py 共用 data/sol-<年份>.js：
  window.LQ_SOL["<年份>"]["lq<云课题号>"] = [
    {aid, title, date, likes, views, md, author, lang, source:"lanqiao", url}
  ]
云课条目键带 lq/lqt 前缀，与 Dotcpp 纯数字键共存；重跑按题幂等覆盖。

用法：
  python crawl_cloud_solutions.py --sample 5     # 只抓前 5 题并打印统计，不写文件
  python crawl_cloud_solutions.py                # 增量抓取全部 src=lanqiao 题目（已有键跳过）
  python crawl_cloud_solutions.py --force        # 忽略已有云课键，全部重抓（先清 lq* 旧键）
  python crawl_cloud_solutions.py --years 2026   # 只抓年份名含 2026 的题
"""
import argparse
import json
import os
import random
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]          # problems/lanqiao
REPO = BASE.parents[1]                                # 仓库根
DATA = BASE / "data"
CATALOG = DATA / "catalog.js"
DEFAULT_COOKIE_FILE = REPO / ".cache" / "cloud_cookie.txt"

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")
MAX_PER_PROBLEM = 5      # 每题最多收录前 5 篇（接口默认按点赞热度排序）
MAX_BODY = 4000          # 单篇正文截断长度，与 crawl_solutions.py 一致
TIMEOUT = 30


class CookieExpired(RuntimeError):
    pass


def load_catalog():
    raw = CATALOG.read_text(encoding="utf-8")
    return json.loads(raw.split("=", 1)[1].strip().rstrip(";"))


def sol_filename(year):
    return "sol-" + re.sub(r"[^\w\u4e00-\u9fa5]+", "_", year) + ".js"


def load_year_sol(year):
    """读取 data/sol-<year>.js 里 window.LQ_SOL[year] 的对象；文件缺失/解析失败返回 {}。"""
    path = DATA / sol_filename(year)
    if not path.exists():
        return {}
    text = path.read_text(encoding="utf-8")
    m = re.search(r'window\.LQ_SOL\[\s*"' + re.escape(year) + r'"\s*\]\s*=\s*(\{.*\})\s*;?\s*$',
                  text, re.S)
    if not m:
        return {}
    try:
        return json.loads(m.group(1))
    except json.JSONDecodeError:
        return {}


def write_year_sol(year, pack):
    path = DATA / sol_filename(year)
    payload = json.dumps(pack, ensure_ascii=False, separators=(",", ":"))
    path.write_text(
        'window.LQ_SOL=window.LQ_SOL||{};window.LQ_SOL[%s]=%s;\n'
        % (json.dumps(year, ensure_ascii=False), payload),
        encoding="utf-8")


def http_get(url, cookie, tries=3):
    last = ""
    for i in range(tries):
        req = urllib.request.Request(url, headers={
            "User-Agent": UA,
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "zh-CN,zh;q=0.9",
            "Referer": "https://www.lanqiao.cn/",
            "Origin": "https://www.lanqiao.cn",
            "X-Requested-With": "XMLHttpRequest",
            "Cookie": cookie,
        })
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                return r.status, r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                raise CookieExpired("云课接口返回 %s：登录态失效或无权限，请重新导出 lqtoken" % e.code)
            last = "HTTP %s" % e.code
        except Exception as e:  # noqa: BLE001
            last = "%s: %s" % (type(e).__name__, e)
        time.sleep(1.2 + i * 0.8)
    raise RuntimeError("请求失败 %s：%s" % (url, last))


def fetch_questions(pid, cookie):
    url = "https://www.lanqiao.cn/api/v2/problems/%s/questions/?page=1" % pid
    _, body = http_get(url, cookie)
    j = json.loads(body)
    return j.get("results") or []


def parse_item(it):
    try:
        attr = json.loads(it.get("question_answer_attr") or "{}")
    except (json.JSONDecodeError, TypeError):
        attr = {}
    body = (it.get("content") or "").strip()
    if len(body) > MAX_BODY:
        body = body[:MAX_BODY].rstrip() + "\n\n（正文过长，已截断，全文见原文链接）"
    qid = str(it.get("id") or "")
    return {
        "aid": qid,
        "title": (it.get("title") or "未命名题解").strip(),
        "date": (it.get("created_at") or "")[:10],
        "likes": int(it.get("like_count") or 0),
        "views": int(it.get("views") or 0),
        "md": body,
        "author": ((it.get("author") or {}).get("name") or "").strip(),
        "lang": attr.get("language") or "",
        "source": "lanqiao",
        "url": "https://www.lanqiao.cn/questions/%s/" % qid if qid else "",
    }


def resolve_cookie(args):
    if args.cookie:
        return args.cookie.strip()
    if args.cookie_file:
        p = Path(args.cookie_file)
        if p.exists():
            return p.read_text(encoding="utf-8").strip()
    if DEFAULT_COOKIE_FILE.exists():
        return DEFAULT_COOKIE_FILE.read_text(encoding="utf-8").strip()
    if os.environ.get("LANQIAO_COOKIE"):
        return os.environ["LANQIAO_COOKIE"].strip()
    return ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sample", type=int, default=0, help="只抓前 N 题并打印统计，不写文件")
    ap.add_argument("--force", action="store_true", help="忽略已有云课键全部重抓，写回前先清 lq* 旧键")
    ap.add_argument("--years", default="", help="只抓年份名含该子串的题，逗号分隔")
    ap.add_argument("--cookie", default="", help="完整 Cookie 头，如 lqtoken=...; platform=LANQIAO-FE")
    ap.add_argument("--cookie-file", default="", help="从文件读 Cookie（默认 .cache/cloud_cookie.txt）")
    args = ap.parse_args()

    cookie = resolve_cookie(args)
    if not cookie:
        print("缺少登录态：用 --cookie 传入，或写入 .cache/cloud_cookie.txt，或设置 LANQIAO_COOKIE。")
        return 2
    if "lqtoken" not in cookie:
        print("警告：Cookie 中未发现 lqtoken，接口很可能返回 401。")

    cat = load_catalog()
    targets = [p for p in cat["problems"] if p.get("src") == "lanqiao"]
    if args.years:
        keys = [s.strip() for s in args.years.split(",") if s.strip()]
        targets = [p for p in targets if any(k in (p.get("year") or "") for k in keys)]
    if args.sample:
        targets = targets[:args.sample]

    # 预载各年份现有分片，用于增量跳过判断
    existing = {}
    for p in targets:
        existing.setdefault(p["year"], load_year_sol(p["year"]))

    fresh = {}          # year -> {qid: [items]}，本次成功抓取
    total_arts = 0
    empty = 0
    skipped = 0
    failed = []

    for n, p in enumerate(targets, 1):
        y, qid = p["year"], p["id"]
        # catalog 摘要行无 num；云课 id 为 lq<题号>（真题）/ lqt<题号>（模板题），去前缀即原始题号
        pid = re.sub(r"^lqt?", "", qid)
        if not args.force and qid in existing[y]:
            skipped += 1
            print("[%d/%d] %s %s 已有 %d 篇，跳过"
                  % (n, len(targets), qid, (p.get("title") or "")[:24], len(existing[y][qid])), flush=True)
            continue
        try:
            results = fetch_questions(pid, cookie)
        except CookieExpired as e:
            print("\n登录态失效，终止：%s" % e)
            return 2
        except Exception as e:  # noqa: BLE001
            failed.append((qid, str(e)))
            print("[%d/%d] %s 抓取失败：%s" % (n, len(targets), qid, e), flush=True)
            time.sleep(0.3)
            continue

        arts = []
        for it in results[:MAX_PER_PROBLEM]:
            item = parse_item(it)
            if item["md"]:
                arts.append(item)
        fresh.setdefault(y, {})[qid] = arts
        total_arts += len(arts)
        if not arts:
            empty += 1
        print("[%d/%d] %s %s → %d 篇"
              % (n, len(targets), qid, (p.get("title") or "")[:24], len(arts)), flush=True)
        time.sleep(0.25 + random.random() * 0.25)

    print("\n目标 %d｜本次抓取 %d｜无题解 %d｜跳过 %d｜失败 %d｜题解 %d 篇"
          % (len(targets), len(targets) - skipped - len(failed), empty, skipped, len(failed), total_arts))
    for qid, err in failed[:20]:
        print("  FAIL", qid, err[:100])

    if args.sample:
        print("（采样模式，未写文件）")
        return 0

    # 写回：force 先清该年份 lq* 旧键；非 force 仅 update 本次成功的键（跳过/失败的保留）
    for y, new_pack in fresh.items():
        pack = load_year_sol(y)
        if args.force:
            for k in [k for k in pack if str(k).startswith("lq")]:
                del pack[k]
        pack.update(new_pack)
        write_year_sol(y, pack)
        print("写出", sol_filename(y), len(pack), "题")

    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
