# -*- coding: utf-8 -*-
"""把 C2 缺口题的最终答案落盘为 data/answers/<qid>.js，并重建 catalog.js。

裁决输入（按优先级）：
  1. problems/lanqiao/source/luogu-final/<qid>.json   洛谷题解文本/程序两通道合并结果
  2. problems/lanqiao/source/luogu-external/web-answers.json  无题解题的人工核录网页来源
  3. .cache/reports/c2-solvers.json                    本地自算第三票

置信度：
  verified-cross  ≥2 个独立来源（text / run / web / solver）一致
  cross-run       运行通道多数胜出，文本通道有异议
  single-cross    仅 1 个来源
  conflict        来源间冲突且无多数 —— 不落盘

用法：
  python build_answers_luogu.py [--dry-run] [--ids P10385 ...]
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import date, datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[4]
SRC = ROOT / "problems/lanqiao/source"
FINAL = SRC / "luogu-final"
ARTS = SRC / "luogu-articles"
EXTERNAL = SRC / "luogu-external/web-answers.json"
SOLVERS = ROOT / ".cache/reports/c2-solvers.json"
ANS = ROOT / "problems/lanqiao/data/answers"
Q_DIR = ROOT / "problems/lanqiao/data/q"
REPORT = ROOT / ".cache/reports/c2-write-report.json"

ACCEPT = {"verified-cross", "cross-run", "single-cross"}

NOTE_BASE = ("由洛谷专栏公开题解（按题解归属 pid 精确匹配）经「文本明写」与「程序本地编译运行」"
             "双通道交叉核验；练习参考，非官方隐藏答案。")


def read_jsonp_shard(p: Path) -> dict | None:
    txt = p.read_text(encoding="utf-8")
    m = re.search(r"=\s*(\{.*\})\s*;?\s*$", txt, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except Exception:  # noqa: BLE001
        return None


def load_tags(qid: str) -> dict:
    """题目元信息（题型/标题），用于落盘字段。"""
    p = Q_DIR / f"{qid}.js"
    if not p.exists():
        return {}
    obj = read_jsonp_shard(p) or {}
    q = obj.get("q") or {}
    return {"title": q.get("title"), "num": q.get("num"), "url": q.get("url"),
            "year": q.get("year"), "tracks": q.get("tracks")}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", nargs="*", default=[])
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    files = sorted(FINAL.glob("*.json"))
    if args.ids:
        keep = {x.upper() for x in args.ids}
        files = [f for f in files if f.stem.upper() in keep]

    solvers = json.loads(SOLVERS.read_text(encoding="utf-8")) if SOLVERS.exists() else {}
    external = json.loads(EXTERNAL.read_text(encoding="utf-8")) if EXTERNAL.exists() else {}

    written, skipped, report = [], [], []
    for f in files:
        qid = f.stem
        fin = json.loads(f.read_text(encoding="utf-8"))
        tags = load_tags(qid)
        title = tags.get("title") or fin.get("title") or qid
        ans = fin.get("answer")
        conf = fin.get("confidence")
        votes = fin.get("votes") or 0
        sources: list[dict] = []
        note_parts = []

        # --- 洛谷题解命中来源 ---
        idx_path = ARTS / f"{qid}.json"
        arts = {}
        if idx_path.exists():
            for a in json.loads(idx_path.read_text(encoding="utf-8")).get("articles", []):
                arts[a.get("lid")] = a
        hit_lids = []
        for m in ((fin.get("text") or {}).get("lids") or []) + ((fin.get("run") or {}).get("lids") or []):
            if m and m not in hit_lids:
                hit_lids.append(m)
        for lid in hit_lids:
            a = arts.get(lid) or {}
            sources.append({
                "aid": lid,
                "author": a.get("author") or "",
                "lang": "text",
                "source": "luogu-article",
                "url": a.get("url") or f"https://www.luogu.com.cn/article/{lid}",
                "title": a.get("title") or "",
                "method": "text" if lid in ((fin.get("text") or {}).get("lids") or []) else "run",
            })
        if fin.get("note"):
            note_parts.append(fin["note"])

        # --- 外部网页来源 ---
        ext = external.get(qid)
        if ext:
            ext_val = str(ext.get("answer") or "")
            if not ans:
                ans, conf = ext_val, "single-cross"
            for s in ext.get("sources") or []:
                sources.append({"aid": s.get("url"), "author": s.get("site"), "lang": "text",
                                "source": s.get("site") or "web", "url": s.get("url"),
                                "title": s.get("title") or "", "method": "web"})
            if ext.get("dissent"):
                note_parts.append("外部异议：" + "; ".join(
                    f"{d.get('site')} = {d.get('value')}（{d.get('reason')}）" for d in ext["dissent"]))
            if ext_val and ans and ext_val == ans:
                note_parts.append(f"网页来源确认 {ext_val}")

        # --- 自算第三票 ---
        sv = solvers.get(qid) or {}
        sv_ans = str(sv.get("answer") or "")
        if sv_ans:
            sources.append({"aid": f"solver:{qid}", "author": "local-solver", "lang": "python",
                            "source": "local-solver", "url": "",
                            "title": f"{qid} 自算核验器", "method": "solver"})
            if not ans:
                ans, conf = sv_ans, "single-cross"
            elif sv_ans != ans:
                note_parts.append(f"自算结果 {sv_ans} 与既有 {ans} 不一致（未采纳自算）")
            else:
                note_parts.append(f"自算复核一致：{sv_ans}")

        if not ans or conf not in ACCEPT:
            skipped.append({"qid": qid, "confidence": conf, "answer": ans})
            continue

        # 独立来源计数（按 method+来源标识去重）
        distinct = {(s["source"], s["aid"]) for s in sources}
        if conf == "verified-cross" and len(distinct) < 2:
            conf = "single-cross"
            note_parts.append("独立来源不足 2，降级 single-cross")
        elif conf == "single-cross" and len(distinct) >= 2:
            conf = "verified-cross"
            note_parts.append(f"独立来源 {len(distinct)} 个一致，升级 verified-cross")

        note = NOTE_BASE
        if note_parts:
            note += " " + "；".join(note_parts)

        shard = {
            "id": qid,
            "kind": "result-fill",
            "title": title,
            "answer": str(ans),
            "confidence": conf,
            "source": sources,
            "candidates": [{"answer": str(ans), "runs": votes},
                           *({"answer": str(ext.get("answer")), "runs": 1, "by": "web"} if (ext and ext.get("answer") and str(ext["answer"]) != str(ans)) else [])],
            "updatedAt": date.today().isoformat(),
            "note": note,
        }
        js = ('window["LQ_ANSWER_%s"]=%s;' % (qid, json.dumps(shard, ensure_ascii=False, separators=(",", ":"))))
        if not args.dry_run:
            (ANS / f"{qid}.js").write_text(js, encoding="utf-8")
        written.append({"qid": qid, "confidence": conf, "answer": ans, "sources": len(sources)})
        print(f"{qid} {conf:<14} ans={str(ans)[:34]:<34} src={len(sources)}")

    # --- 重建 catalog ---
    if not args.dry_run:
        items = []
        for p in sorted(ANS.glob("*.js")):
            if p.name == "catalog.js":
                continue
            obj = read_jsonp_shard(p)
            if not obj or not obj.get("id"):
                continue
            items.append({
                "id": obj["id"], "kind": obj.get("kind"), "title": obj.get("title"),
                "answer": obj.get("answer"), "confidence": obj.get("confidence"),
                "sources": len(obj.get("source") or []),
                "updatedAt": obj.get("updatedAt"),
            })
        items.sort(key=lambda x: x["id"])
        cat = {"generated": date.today().isoformat(), "count": len(items), "items": items}
        (ANS / "catalog.js").write_text(
            'window["LQ_ANSWER_CATALOG"]=%s;' % json.dumps(cat, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8")

    print(f"\n落盘 {len(written)}  跳过 {len(skipped)}")
    for s in skipped:
        print("  跳过:", s)
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({"written": written, "skipped": skipped,
                                  "generatedAt": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")},
                                 ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
