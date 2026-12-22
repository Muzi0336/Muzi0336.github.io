# -*- coding: utf-8 -*-
"""运行洛谷题解中的完整程序，把 stdout 作为该篇题解对结果填空题的答案投票。

用于文本里没写死答案、只给代码的题解（C2 缺口里 23 题正是这种）。

输入：problems/lanqiao/source/luogu-articles/<qid>.json + .cache/c2-articles/<qid>/<lid>.md
输出：problems/lanqiao/source/luogu-runs/<qid>.json
      {qid, runs:[{lid,lang,status,stdout}], tally:[{value,kind,votes,lids}]}

用法：
  python run_luogu_solutions.py --ids P12323 P13928
  python run_luogu_solutions.py --all [--refresh] [--timeout 10]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[4]
sys.path.insert(0, str(HERE.parent))

import build_answers as ba  # noqa: E402

SRC = ROOT / "problems/lanqiao/source"
ARTS = SRC / "luogu-articles"
OUT = SRC / "luogu-runs"
CACHE = ROOT / ".cache/c2-articles"
RUNROOT = ROOT / ".cache/answer-run"
GAP = ROOT / ".cache/reports/c2-gap-audit.json"
REPORT = ROOT / ".cache/reports/c2-run-report.json"

RUN_LANGS = {"python", "cpp", "c", "java"}
NOISE = {"0", "1", "", "ans", "null", "None"}


def is_complete(code: str, lang: str) -> bool:
    if lang == "python":
        return not re.search(r"^\s*def\s+\w+\s*\(", code, re.M) or "print(" in code
    return ("main" in code) and ("{" in code)


def classify_stdout(s: str) -> tuple[str, str]:
    t = ba.norm_output(s)
    if not t:
        return "", "empty"
    if len(t) > 120:
        return "", "too-long"
    if re.fullmatch(r"-?\d{1,60}", t):
        return t.lstrip("0") or "0", "int"
    if re.fullmatch(r"-?\d{1,40}\.\d{1,20}", t):
        return t, "float"
    if re.fullmatch(r"[A-Za-z0-9_\-]{2,120}", t):
        return t, "mixed"
    return ba.norm_answer(s), "text"


def run_problem(qid: str, timeout: int, refresh: bool) -> dict:
    out_path = OUT / f"{qid}.json"
    if out_path.exists() and not refresh:
        try:
            old = json.loads(out_path.read_text(encoding="utf-8"))
            if old.get("runs") is not None:
                return old | {"cached": True}
        except Exception:  # noqa: BLE001
            pass

    idx_path = ARTS / f"{qid}.json"
    if not idx_path.exists():
        return {"qid": qid, "runs": [], "tally": []}
    idx = json.loads(idx_path.read_text(encoding="utf-8"))
    runs = []
    tally: dict[str, dict] = {}
    for art in idx.get("articles", []):
        lid = str(art.get("lid") or "")
        md = CACHE / qid / f"{lid}.md"
        if not lid or not md.exists():
            continue
        text = md.read_text(encoding="utf-8")
        blocks = ba.extract_code_blocks(text)
        for bi, blk in enumerate(blocks):
            lang = blk.get("lang") or ""
            code = blk.get("code") or ""
            if lang not in RUN_LANGS or not is_complete(code, lang):
                continue
            if ba.needs_stdin(code, lang):
                continue
            workdir = RUNROOT / f"{qid}-{lid}-{bi}"
            res = ba.run_code(lang, code, workdir, timeout=timeout) if "timeout" in ba.run_code.__code__.co_varnames \
                else ba.run_code(lang, code, workdir)
            val, kind = classify_stdout(res.get("stdout") or "")
            rec = {"lid": lid, "lang": lang, "block": bi,
                   "status": "ok" if res.get("ok") and val else ("empty" if res.get("ok") else "fail"),
                   "value": val, "kind": kind,
                   "stdout": (res.get("stdout") or "")[:400],
                   "stderr": (res.get("stderr") or "")[:200]}
            runs.append(rec)
            if rec["status"] == "ok" and val not in NOISE:
                t = tally.setdefault(val, {"value": val, "kind": kind, "lids": []})
                if lid not in t["lids"]:
                    t["lids"].append(lid)
    tlist = sorted(tally.values(), key=lambda r: -len(r["lids"]))
    for t in tlist:
        t["votes"] = len(t["lids"])
    payload = {"qid": qid, "runs": runs, "tally": tlist}
    OUT.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    return payload


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", nargs="*", default=[])
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--timeout", type=int, default=10)
    args = ap.parse_args()

    if args.ids:
        targets = [x.upper() for x in args.ids]
    else:
        gap = json.loads(GAP.read_text(encoding="utf-8"))
        targets = [g["qid"] for g in gap]

    rows = []
    for i, qid in enumerate(targets, 1):
        p = run_problem(qid, args.timeout, args.refresh)
        ok = sum(1 for r in p["runs"] if r["status"] == "ok")
        top = p["tally"][0] if p["tally"] else None
        print(f"[{i:2d}/{len(targets)}] {qid}: runs={len(p['runs']):<3} ok={ok:<3} "
              f"top={(top['value'][:26] if top else '-'):<26} v={top['votes'] if top else 0}"
              f"{' (cached)' if p.get('cached') else ''}")
        rows.append({"qid": qid, "runs": len(p["runs"]), "ok": ok,
                     "top": top["value"] if top else None, "votes": top["votes"] if top else 0})
        if not p.get("cached"):
            time.sleep(0.05)

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    solved = [r for r in rows if r["votes"] >= 2]
    single = [r for r in rows if r["votes"] == 1]
    print(f"\n=== 运行汇总 ===\n题目 {len(rows)}  ≥2篇一致 {len(solved)}  单篇 {len(single)}  无 {len(rows)-len(solved)-len(single)}")
    REPORT.write_text(json.dumps({"items": rows}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
