# -*- coding: utf-8 -*-
"""用蓝桥云课「真题卷」索引补齐题目的语言（科目）、组别、赛段与卷内题号。

数据来源：source/cloud/papers-index.json（fetch_paper_index.py 抓取的 195 张真卷，
卷名自带科目+组别+届数+赛类，problems 的顺序就是卷面题号）。

匹配顺序：
  1) 云课题：problem_id 直接落在某张卷里 —— 精确命中，最可靠；
  2) 其余来源（Dotcpp / 洛谷 / 云课旧号）：按「年份桶 + 归一标题」对齐，年份未知时按标题全局对齐。

写入字段：
  tracks    语言+组别，例如 ["C/C++ 大学A组", "Java 大学A组"]
  stages    卷面赛段（省赛 / 国赛 / 决赛）
  paperRefs 所属真卷与卷内题号，形如 [{"p": "lqp7754", "s": 3}]
  slot      仅当该题在它出现的所有卷里题号一致时才写，避免给出错误题号
  trackFrom 标记来源为 lanqiao-paper

同时生成 data/lq-papers.js（题目页渲染卷名用），不进入 catalog，避免首页体积膨胀。

用法：python enrich_from_papers.py [--dry]
前置：build_layer0.py / build_cloud.py / enrich_tracks.py 已跑完；papers-index.json 已抓取
"""
import collections
import json
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
REPO = BASE.parents[1]
DATA = BASE / "data"
INDEX = BASE / "source" / "cloud" / "papers-index.json"
REPORT = REPO / ".cache" / "reports" / "paper-match-report.json"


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


def year_of(label):
    m = re.search(r"(\d{4})", label or "")
    return int(m.group(1)) if m else None


def main():
    dry = "--dry" in sys.argv
    cat = load_js(DATA / "catalog.js")
    years = list(cat["years"])
    idx = json.loads(INDEX.read_text(encoding="utf-8"))["papers"]

    def bucket_of(y):
        if y is None:
            return None
        if y <= 2012:
            return "2012年及以前"
        for b in years:
            if b.startswith("%d年" % y):
                return b
        return None

    papers_meta = {}
    by_id = collections.defaultdict(list)
    by_title = collections.defaultdict(list)
    for p in idx:
        pid = "lqp%d" % p["id"]
        bucket = bucket_of(p["year"])
        papers_meta[pid] = {
            "title": p["name"],
            "year": bucket or "",
            "stage": p["stage"],
            "lang": p["lang"],
            "group": p["group"],
            "url": p["url"],
            "count": len(p["problems"]),
        }
        for item in p["problems"]:
            entry = {"paper": pid, "slot": item["slot"], "lang": p["lang"],
                     "group": p["group"], "stage": p["stage"], "year": bucket,
                     "pid": str(item["id"]), "name": item.get("name") or ""}
            by_id[entry["pid"]].append(entry)
            if entry["name"]:
                by_title[(bucket, norm_title(entry["name"]))].append(entry)

    title_year_only = collections.Counter()
    for (b, t), rows in by_title.items():
        title_year_only[t] += 1

    shards = {}
    for f in sorted(DATA.glob("p-*.js")):
        shards[f.name[2:-3]] = load_js(f)

    stats = collections.Counter()
    samples = []

    for obj in shards.values():
        for r in obj.values():
            year = bucket_of(year_of(r.get("year")))
            key = (year, norm_title(r.get("title") or ""))
            cands = []
            src_id = re.match(r"lq(\d+)$", str(r.get("id") or ""))
            if src_id and src_id.group(1) in by_id:
                cands = by_id[src_id.group(1)]
                stats["byId"] += 1
            if not cands:
                cands = by_title.get(key, [])
                if cands:
                    stats["byTitle"] += 1
            if not cands and key[1] and year in (None, "2012年及以前"):
                # 年份桶不可判定时，只接受「该标题在全库唯一一张卷里出现」的严格匹配
                pool = [e for (b, t), rows in by_title.items() if t == key[1] for e in rows]
                if len({e["paper"] for e in pool}) == 1:
                    cands = pool
                    stats["byTitleSolePaper"] += 1
            if not cands:
                continue

            langs, groups, stages, refs = [], [], [], []
            for c in cands:
                track = " ".join(x for x in (c["lang"], c["group"]) if x)
                if track and track not in langs:
                    langs.append(track)
                if c["group"] and c["group"] not in groups:
                    groups.append(c["group"])
                if c["stage"] and c["stage"] not in stages:
                    stages.append(c["stage"])
                ref = {"p": c["paper"], "s": c["slot"]}
                if ref not in refs:
                    refs.append(ref)
            refs.sort(key=lambda x: x["p"])
            refs = refs[:8]
            slots = {c["slot"] for c in cands}

            old_tracks = [t for t in (r.get("tracks") or []) if t != "未区分科目"]
            merged = sorted(set(langs) | set(old_tracks))
            # 归一：「C/C++」「研究生组」这类只有语言或只有组别的旧写法，在拿到「语言+组别」完整轨道后丢掉
            if any(" " in t for t in merged):
                merged = [t for t in merged if " " in t]
            if merged and merged != (r.get("tracks") or []):
                r["tracks"] = merged
                r["trackFrom"] = "lanqiao-paper"
                stats["tracks"] += 1
            if stages:
                merged_stage = sorted(set(stages) | {s for s in (r.get("stages") or []) if s in ("省赛", "国赛", "决赛")})
                if merged_stage and merged_stage != (r.get("stages") or []):
                    r["stages"] = merged_stage
                    stats["stages"] += 1
            if len(slots) == 1:
                if r.get("slot") != str(next(iter(slots))):
                    r["slot"] = str(next(iter(slots)))
                    stats["slot"] += 1
            elif r.get("slot") and str(r["slot"]) not in {str(s) for s in slots}:
                del r["slot"]
                stats["slotCleared"] += 1
            if refs and r.get("paperRefs") != refs:
                r["paperRefs"] = refs
                stats["paperRefs"] += 1
            if len(samples) < 5 and len(langs) > 2:
                samples.append({"id": r["id"], "title": r.get("title"), "tracks": r["tracks"],
                                "slot": r.get("slot"), "papers": len(refs)})

    sum_by_id = {}
    for obj in shards.values():
        for r in obj.values():
            sum_by_id[r["id"]] = r

    fields = ("tracks", "stages", "slot", "paperRefs", "trackFrom", "diff", "diffRaw", "diffFrom", "refs")
    changed = 0
    for p in cat["problems"]:
        full = sum_by_id.get(p["id"])
        if not full:
            continue
        for k in fields:
            if k in full:
                if p.get(k) != full[k]:
                    p[k] = full[k]
                    changed += 1
            elif k in p:
                del p[k]

    labeled = sum(1 for p in cat["problems"] if p.get("tracks") and p["tracks"] != ["未区分科目"])
    by_src = collections.Counter()
    for r in sum_by_id.values():
        if r.get("trackFrom") == "lanqiao-paper":
            by_src[r.get("src", "?")] += 1
    report = {
        "paperTotal": len(idx),
        "paperProblems": sum(len(p["problems"]) for p in idx),
        "matchedProblems": sum(1 for r in sum_by_id.values() if r.get("paperRefs")),
        "tracksUpdated": stats["tracks"],
        "stagesUpdated": stats["stages"],
        "slotSet": stats["slot"],
        "slotCleared": stats["slotCleared"],
        "byId": stats["byId"],
        "byTitle": stats["byTitle"],
        "byTitleAnyYear": stats["byTitleAnyYear"],
        "trackFromPaperBySrc": dict(by_src),
        "labeledTotal": labeled,
        "slotTotal": sum(1 for p in cat["problems"] if p.get("slot")),
        "paperRefTotal": sum(1 for p in cat["problems"] if p.get("paperRefs")),
        "problemsTotal": len(cat["problems"]),
        "unlabeledTotal": len(cat["problems"]) - labeled,
        "samples": samples,
    }
    print(json.dumps(report, ensure_ascii=False, indent=1))
    if dry:
        print("dry run：未写文件")
        return

    for name, obj in shards.items():
        dump_js(DATA / ("p-%s.js" % name), "LQ_PAGES[\"%s\"]" % name, obj)

    today = __import__("datetime").date.today().isoformat()
    unit_changed = 0
    for f in sorted((DATA / "q").glob("*.js")):
        unit = json.loads(f.read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))
        rec = sum_by_id.get(unit.get("id"))
        if not rec:
            continue
        q = unit.get("q") or {}
        dirty = False
        for k in fields:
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

    dump_js(DATA / "lq-papers.js", "LQ_PAPERS", {
        "generated": today,
        "source": "https://www.lanqiao.cn/paper/",
        "papers": papers_meta,
    })
    cat["generated"] = today
    (DATA / "catalog.js").write_text(
        "window.LQ_CATALOG=%s;\n" % json.dumps(cat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print("已写回：摘要行改动 %d 处，单题单元 %d 个，卷元数据 %d 张" % (changed, unit_changed, len(papers_meta)))


if __name__ == "__main__":
    main()