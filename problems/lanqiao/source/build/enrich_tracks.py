# -*- coding: utf-8 -*-
"""用洛谷蓝桥杯题单索引补齐题目的组别/语言、难度与「同名题号」互链。

背景：蓝桥云课（lanqiao.cn）只给年份+赛段+算法标签，没有组别/语言，并入时 tracks 只能写
「未区分科目」；Dotcpp 老卷同样不分组别。洛谷题名 `<[蓝桥杯 2020 省 AB1] 门牌制作>`
带完整归属，可作为对齐依据。

用法：python enrich_tracks.py [--dry]
前置：build_layer0.py、build_cloud.py 已跑完；source/cloud/luogu-index.json 已抓取
输出：就地改写 data/p-*.js（全量记录）与 data/catalog.js（摘要行），并写
      .cache/reports/luogu-match-report.json（临时产物，不入库）
"""
import collections
import difflib
import json
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
REPO = BASE.parents[1]
DATA = BASE / "data"
INDEX = BASE / "source" / "cloud" / "luogu-index.json"
REPORT = REPO / ".cache" / "reports" / "luogu-match-report.json"
FUZZY_MIN = 0.95


def load_js(path):
    return json.loads(path.read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))


def dump_js(path, var, obj):
    path.write_text("window.%s=%s;\n" % (var, json.dumps(obj, ensure_ascii=False, separators=(",", ":"))),
                    encoding="utf-8")


def norm_title(title):
    t = re.sub(r"[\s\u3000]+", "", title or "")
    t = re.sub(r"[（(【\[].*?[）)】\]]", "", t)
    t = re.sub(r"[·、,，.。:：;；!！?？\"'“”‘’《》<>_\-—/\\|]+", "", t)
    t = re.sub(r"(19|20)\d{2}$", "", t)
    return t


def bucket_of(year, years):
    if year is None:
        return None
    y = int(year)
    if y <= 2012:
        return "2012年及以前"
    for b in years:
        if b.startswith("%d年" % y):
            return b
    return None


def main():
    dry = "--dry" in sys.argv
    cat = load_js(DATA / "catalog.js")
    years = list(cat["years"])
    idx = json.loads(INDEX.read_text(encoding="utf-8"))["problems"]

    by_pid = {r["pid"]: r for r in idx}
    by_key = collections.defaultdict(list)
    for r in idx:
        b = bucket_of(r["year"], years)
        if b:
            by_key[(b, norm_title(r["title"]))].append(r)

    shards = {}
    for f in sorted(DATA.glob("p-*.js")):
        shards[f.name[2:-3]] = load_js(f)

    recs = [r for obj in shards.values() for r in obj.values()]
    by_key_local = collections.defaultdict(list)
    for r in recs:
        by_key_local[(r.get("year"), norm_title(r.get("title") or ""))].append(r)

    stats = collections.Counter()
    sample = []

    def pick_stage(rec, cands):
        stages = set(rec.get("stages") or [])
        hit = [c for c in cands if c["stage"] in stages]
        return hit or cands

    for shard_name, obj in shards.items():
        for pid_key, r in obj.items():
            touched = False
            # 1) 洛谷题：pid 直接对表，最可靠
            rec_idx = by_pid.get(r["id"]) if r.get("src") == "luogu" else None
            cands = [rec_idx] if rec_idx else []
            if not cands:
                key = (r.get("year"), norm_title(r.get("title") or ""))
                cands = pick_stage(r, by_key.get(key, []))
                if not cands and key[1]:
                    best, score = [], 0.0
                    for (b, t), rows in by_key.items():
                        if b != key[0] or not t:
                            continue
                        s = difflib.SequenceMatcher(None, key[1], t).ratio()
                        if s > score:
                            best, score = rows, s
                    if score >= FUZZY_MIN and len({x["pid"] for x in best}) <= 2:
                        cands = best
                        stats["fuzzy"] += 1

            tracks = list(r.get("tracks") or [])
            need_tracks = (not tracks) or tracks == ["未区分科目"] or tracks == ["C/C++"]
            refs = [x for x in (r.get("refs") or []) if x.get("src") == "luogu"]
            if cands:
                groups = []
                for c in cands:
                    for g in c.get("group") or []:
                        if g not in groups:
                            groups.append(g)
                if groups and need_tracks:
                    r["tracks"] = groups
                    r["trackFrom"] = "luogu"
                    touched = True
                    stats["tracks"] += 1
                slot = next((c["no"] for c in cands if c.get("no")), "")
                if slot and not r.get("slot"):
                    r["slot"] = slot
                    touched = True
                refs = [{"src": "luogu", "num": c["pid"], "slot": c.get("no") or ""} for c in cands]
                # 难度：云课按通过率排名的档位不真实，命中洛谷就换成洛谷实判
                if r.get("src") == "lanqiao" and cands[0].get("diff"):
                    r["diff"] = cands[0]["diff"]
                    r["diffRaw"] = cands[0].get("diffRaw") or ""
                    r["diffFrom"] = "luogu"
                    touched = True
                    stats["diff"] += 1

            # 2) 同名 Dotcpp 题：既补题号互链，也在洛谷缺条目时兜底组别
            local = [x for x in by_key_local.get((r.get("year"), norm_title(r.get("title") or "")), [])
                     if x.get("src") == "dotcpp" and x.get("id") != r.get("id")]
            if need_tracks and not cands:
                groups = []
                for x in local:
                    for g in x.get("tracks") or []:
                        if g != "未区分科目" and g not in groups:
                            groups.append(g)
                if groups:
                    r["tracks"] = groups
                    r["trackFrom"] = "dotcpp"
                    touched = True
                    stats["tracks"] += 1
            dot = [{"src": "dotcpp", "num": str(x.get("num") or x["id"])} for x in local[:3]]
            refs = [x for x in refs if x.get("src") == "luogu"] + [x for x in dot
                                                                  if x["num"] not in {y["num"] for y in refs}]
            if refs != (r.get("refs") or []):
                r["refs"] = refs
                touched = True
            if touched:
                stats[r.get("src", "?")] += 1

    # 摘要行同步 tracks / diff / refs
    sum_by_id = {}
    for obj in shards.values():
        for r in obj.values():
            sum_by_id[r["id"]] = r
    changed = 0
    for p in cat["problems"]:
        full = sum_by_id.get(p["id"])
        if not full:
            continue
        for k in ("tracks", "diff", "diffRaw", "diffFrom", "trackFrom", "refs", "slot"):
            if k in full:
                if p.get(k) != full[k]:
                    p[k] = full[k]
                    changed += 1
            elif k in p:
                del p[k]

    labeled = sum(1 for p in cat["problems"] if p.get("tracks") and p["tracks"] != ["未区分科目"])
    report = {
        "indexTotal": len(idx),
        "tracksFilled": stats["tracks"],
        "diffFromLuogu": stats["diff"],
        "fuzzyMatched": stats["fuzzy"],
        "bySrc": {k: v for k, v in stats.items() if k not in ("tracks", "diff", "fuzzy")},
        "labeledTotal": labeled,
        "problemsTotal": len(cat["problems"]),
        "unlabeledTotal": len(cat["problems"]) - labeled,
    }
    print(json.dumps(report, ensure_ascii=False, indent=1))
    if dry:
        print("dry run：未写文件")
        return
    for name, obj in shards.items():
        dump_js(DATA / ("p-%s.js" % name), "LQ_PAGES[\"%s\"]" % name, obj)

    # data/q/<id>.js 是题目页真正读取的单题单元，必须同步，否则页面仍显示旧组别
    today = __import__("datetime").date.today().isoformat()
    unit_changed = 0
    for f in sorted((DATA / "q").glob("*.js")):
        raw = f.read_text(encoding="utf-8")
        unit = json.loads(raw.split("=", 1)[1].strip().rstrip(";"))
        rec = sum_by_id.get(unit.get("id"))
        if not rec:
            continue
        q = unit.get("q") or {}
        dirty = False
        for k in ("tracks", "diff", "diffRaw", "diffFrom", "trackFrom", "refs", "slot"):
            if k in rec:
                if q.get(k) != rec[k]:
                    q[k] = rec[k]
                    dirty = True
            elif k in q:
                del q[k]
                dirty = True
        if dirty:
            unit["q"] = q
            unit["generated"] = today
            f.write_text("window.LQ_ONE=%s;\n" % json.dumps(unit, ensure_ascii=False, separators=(",", ":")),
                         encoding="utf-8")
            unit_changed += 1
    cat["generated"] = today
    DATA.joinpath("catalog.js").write_text(
        "window.LQ_CATALOG=%s;\n" % json.dumps(cat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print("已写回分片与 catalog，摘要行改动 %d 处；单题单元更新 %d 个" % (changed, unit_changed))


if __name__ == "__main__":
    main()