# -*- coding: utf-8 -*-
"""把云课题面里的远程图片下载到本地 images/，并生成 url → 本地文件名清单。

用法：python fetch_images.py [--cookie "lqtoken=...; platform=LANQIAO-FE"]

输出：
  images/<题号>_<sha8>.<ext>            图片本体
  source/cloud/image-manifest.json      {原始 URL: "images/xxx.png"}
build_cloud.py 读这份清单，把题面里的远程地址替换成本地相对路径。
"""
import argparse
import hashlib
import json
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
CLOUD = BASE / "source" / "cloud"
IMAGES = BASE / "images"
MANIFEST = CLOUD / "image-manifest.json"

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/126.0 Safari/537.36")


def collect():
    """返回 [(题号, url)]，按出现顺序去重。"""
    seen, rows = set(), []
    for fn in ("problems-1118.json", "templates-154.json"):
        data = json.loads((CLOUD / fn).read_text(encoding="utf-8"))
        for it in data:
            stem = it.get("question_stem") or ""
            found = re.findall(r"!\[[^\]]*\]\(([^)\s]+)\)", stem)
            found += re.findall(r'<img[^>]*?src="([^"]+)"', stem, re.I)
            for u in found:
                if u.startswith("/"):
                    u = "https://www.lanqiao.cn" + u
                if not u.startswith("http") or u in seen:
                    continue
                seen.add(u)
                rows.append((str(it["id"]), u))
    return rows


def fetch_one(task, cookie):
    pid, url = task
    safe = urllib.parse.quote(url, safe=":/?&=#%+@,;~[]!$'()*")
    req = urllib.request.Request(safe, headers={
        "User-Agent": UA,
        "Referer": "https://www.lanqiao.cn/",
        **({"Cookie": cookie} if cookie else {}),
    })
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            blob = resp.read()
            ctype = resp.headers.get("Content-Type", "")
    except Exception as exc:  # noqa: BLE001
        return pid, url, None, str(exc)
    if not blob:
        return pid, url, None, "空响应"
    ext = "png"
    for k, e in (("jpeg", "jpg"), ("jpg", "jpg"), ("png", "png"), ("gif", "gif"),
                 ("webp", "webp"), ("svg", "svg"), ("bmp", "bmp")):
        if k in ctype:
            ext = e
            break
    name = "%s_%s.%s" % (pid, hashlib.sha1(blob).hexdigest()[:8], ext)
    (IMAGES / name).write_bytes(blob)
    return pid, url, "images/" + name, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cookie", default="")
    args = ap.parse_args()

    IMAGES.mkdir(exist_ok=True)
    tasks = collect()
    old = json.loads(MANIFEST.read_text(encoding="utf-8")) if MANIFEST.exists() else {}
    manifest, fails = dict(old), []

    with ThreadPoolExecutor(max_workers=6) as pool:
        for pid, url, local, err in pool.map(lambda t: fetch_one(t, args.cookie), tasks):
            if local:
                manifest[url] = local
            else:
                fails.append((pid, url, err))

    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    print("图片 %d 个｜成功 %d｜失败 %d｜清单 %d 条" % (
        len(tasks), len(tasks) - len(fails), len(fails), len(manifest)))
    for pid, url, err in fails[:20]:
        print("  FAIL", pid, url[:100], err[:80])
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())

