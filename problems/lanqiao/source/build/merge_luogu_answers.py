# -*- coding: utf-8 -*-
"""合并「文本抽取」与「代码运行」两个通道的答案，做最终裁决。

输入：problems/lanqiao/source/luogu-answers/<qid>.json   （文本明写答案）
      problems/lanqiao/source/luogu-runs/<qid>.json      （题解程序 stdout）
输出：problems/lanqiao/source/luogu-final/<qid>.json
      {qid,title,answer,confidence,votes,text:{...},run:{...},sources:[...],note}

confidence:
  verified-cross  两个通道一致，或单一通道 ≥2 篇题解独立一致
  cross-run       运行通道 ≥3 篇一致且文本通道异议（≤1 票）
  single-cross    仅 1 篇题解给出（无第二票）
  conflict        通道间/篇间明显不一致，不落盘
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[4]
SRC = ROOT / "problems/lanqiao/source"
TXT = SRC / "luogu-answers"
RUN = SRC / "luogu-runs"
OUT = SRC / "luogu-final"
GAP = ROOT / ".cache/reports/c2-gap-audit.json"
REPORT = ROOT / ".cache/reports/c2-final-report.json"


def load_dir(d: Path, qid: str) -> dict:
    p = d / f"{qid}.json"
    if not p.exists():
        return {}
    return json.loads(p.read_text(encoding="utf-8"))


def top_of(rec: dict, key: str = "candidates") -> dict | None:
    items = rec.get(key) or []
    return items[0] if items else None


def merge(qid: str, gap_row: dict) -> dict:
    t = load_dir(TXT, qid)
    r = load_dir(RUN, qid)
    ttop = top_of(t)
    rtop = top_of(r, "tally")
    tv = (ttop or {}).get("votes", 0)
    rv = (rtop or {}).get("votes", 0)
    tval = (ttop or {}).get("value")
    rval = (rtop or {}).get("value")

    sources = []
    for art in (load_dir(SRC / "luogu-articles", qid).get("articles") or []):
        if art.get("lid") in ((ttop or {}).get("lids", []) + (rtop or {}).get("lids", [])):
            sources.append({"lid": art["lid"], "title": art.get("title"),
                            "author": art.get("author"), "url": art.get("url")})

    if tval and rval and tval == rval:
        conf, ans, votes = "verified-cross", tval, tv + rv
        note = f"文本明写 {tv} 篇 + 程序 stdout {rv} 篇一致"
    elif tval and rval and tval != rval:
        if rv >= 3 and tv <= 1:
            conf, ans, votes = "cross-run", rval, rv
            note = f"文本异议 {tval}({tv} 篇) vs 运行 {rval}({rv} 篇)，取运行多数"
        elif tv >= 3 and rv <= 1:
            conf, ans, votes = "verified-cross", tval, tv
            note = f"文本 {tval}({tv} 篇) vs 运行异议 {rval}({rv} 篇)，取文本多数"
        else:
            conf, ans, votes = "conflict", None, max(tv, rv)
            note = f"冲突：文本 {tval}({tv} 篇) vs 运行 {rval}({rv} 篇)"
    elif rval:
        conf = "verified-cross" if rv >= 2 else "single-cross"
        ans, votes = rval, rv
        note = f"仅运行通道 {rv} 篇程序输出一致" if rv >= 2 else "仅 1 篇程序输出"
    elif tval:
        conf = "verified-cross" if tv >= 2 else "single-cross"
        ans, votes = tval, tv
        note = f"仅文本通道 {tv} 篇明写" if tv >= 2 else "仅 1 篇文本明写"
    else:
        conf, ans, votes = "no-answer", None, 0
        note = "两个通道均无有效答案"

    return {
        "qid": qid,
        "title": gap_row.get("title"),
        "answer": ans,
        "confidence": conf,
        "votes": votes,
        "text": {"value": tval, "votes": tv, "candidates": len(t.get("candidates") or []),
                 "lids": (ttop or {}).get("lids") or []},
        "run": {"value": rval, "votes": rv, "runs": len(r.get("runs") or []),
                "ok": sum(1 for x in (r.get("runs") or []) if x.get("status") == "ok"),
                "lids": (rtop or {}).get("lids") or []},
        "sources": sources,
        "note": note,
        "updatedAt": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", nargs="*", default=[])
    args = ap.parse_args()

    gap = json.loads(GAP.read_text(encoding="utf-8"))
    rows = gap if not args.ids else [g for g in gap if g["qid"] in set(x.upper() for x in args.ids)]
    OUT.mkdir(parents=True, exist_ok=True)
    out = []
    for i, g in enumerate(rows, 1):
        rec = merge(g["qid"], g)
        (OUT / f"{g['qid']}.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
        out.append(rec)
        print(f"[{i:2d}/{len(rows)}] {g['qid']} {rec['confidence']:<15} "
              f"ans={(str(rec['answer'])[:30] if rec['answer'] else '-'):<30} v={rec['votes']:<3} | {rec['note'][:60]}")

    import collections
    c = collections.Counter(r["confidence"] for r in out)
    print("\n=== 合并裁决 ===")
    for k, v in c.most_common():
        print(f"  {k}: {v}")
    solved = [r for r in out if r["confidence"] in ("verified-cross", "cross-run", "single-cross")]
    print(f"可落盘 {len(solved)} / {len(out)}")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({"status": dict(c), "items": out}, ensure_ascii=False, indent=1),
                      encoding="utf-8")


if __name__ == "__main__":
    main()
