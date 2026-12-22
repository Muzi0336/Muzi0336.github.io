# -*- coding: utf-8 -*-
"""从洛谷题解正文中抽取「结果填空」答案候选，并按题做多源投票（v2）。

v2 相对 v1 的变化：
  - 分级抽取（T1 最可信 → T5 最弱），每篇题解只投 1 票（取最高可信度里最先出现的值），
    避免同一篇里 ans=0 之类的杂值污染投票。
  - 扩充上下文词：答案就是 / 答案应是 / 取余后得到 / 结果为 / 得到 / 输出这个数。
  - 值过滤：拒绝算式（含 + - * / ^ \\ mod）、拒绝中文、整数去 n/LL/ll/U/f 后缀。
  - 支持多值答案（逗号/空格分隔的多个数字）与字母串答案。

输入：problems/lanqiao/source/luogu-articles/<qid>.json + .cache/c2-articles/<qid>/<lid>.md
输出：problems/lanqiao/source/luogu-answers/<qid>.json

用法：
  python extract_answer_candidates.py --all [--refresh]
  python extract_answer_candidates.py --ids P10385 P10413
  python extract_answer_candidates.py --report
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[4]
SRC = ROOT / "problems/lanqiao/source"
ARTS = SRC / "luogu-articles"
OUT = SRC / "luogu-answers"
CACHE = ROOT / ".cache/c2-articles"
GAP = ROOT / ".cache/reports/c2-gap-audit.json"
REPORT = ROOT / ".cache/reports/c2-extract-report.json"

BLACKLIST = {
    "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "-1",
    "100", "1000", "10000", "100000", "1000000", "10000000", "100000000",
    "1e9", "1E9", "1e18", "1e5", "1e6", "1e7", "1e8",
    "1000000007", "1000000009", "998244353", "2147483647", "9223372036854775807",
    "0x3f3f3f3f", "inf", "INF",
}
BAD_CHARS = set("+-*/^\\=<>%×÷①②③④")

# 分级模式：T1 最可信
TIERS: list[tuple[int, re.Pattern]] = [
    (1, re.compile(r"答案\s*(?:就|应|则|便)?\s*(?:是|为)\s*[:：]?\s*([^\s。，,；;]{1,80})")),
    (1, re.compile(r"最后\s*(?:的)?\s*答案\s*(?:就|应|则)?\s*(?:是|为)\s*[:：]?\s*([^\s。，,；;]{1,80})")),
    (2, re.compile(r"(?:取余|取模|mod)\s*后\s*(?:得到|为|是|结果)\s*[:：]?\s*([^\s。，,；;]{1,80})")),
    (2, re.compile(r"结果\s*(?:为|是|就是)\s*[:：]?\s*([^\s。，,；;]{1,80})")),
    (3, re.compile(r"(?:直接)?提交\s*(?:答案\s*[:：]?\s*)?([^\s。，,；;]{1,80})")),
    (3, re.compile(r"输出\s*(?:这?个数|它|答案)?\s*(?:即可|就行|便是)?\s*[:：]?\s*([^\s。，,；;]{1,80})")),
    (4, re.compile(r"\bans\s*=\s*(-?\d[\d_]{0,40}[nlLfU]{0,3})")),
    (4, re.compile(r"cout\s*<<\s*[\"']?(-?\d[\d_]{0,40})")),
    (4, re.compile(r"printf\s*\(\s*[\"']([^\"']{1,40})[\"']")),
    (5, re.compile(r"得到\s*[:：]?\s*([^\s。，,；;]{1,80})")),
]
CTX_WORDS = ("答案", "提交", "输出", "ans", "answer", "结果", "取余", "取模", "得到")
TRAIL = "，,。.；;：:）)】]」'\"` \\|"


def norm_value(raw: str) -> tuple[str, str]:
    """归一答案值 -> (value, kind)；kind ∈ int/float/alpha/multi/empty"""
    v = (raw or "").strip()
    v = v.strip("$`'\"*「」『』【】[]()（）")
    v = v.rstrip(TRAIL).strip()
    v = v.replace("\\", "").replace("_", "").replace(",", " ").replace("，", " ")
    v = v.replace("−", "-").replace("＋", "+").strip()
    if not v:
        return "", "empty"
    # 多值：两个以上数字，空格分隔（原本有逗号或空格）
    parts = [p for p in v.split() if p]
    if len(parts) >= 2 and all(re.fullmatch(r"-?\d{1,20}", p) for p in parts):
        return " ".join(parts), "multi"
    if any(ch in BAD_CHARS for ch in v):
        return "", "empty"
    if re.fullmatch(r"-?\d{1,3}[nlLfU]{1,3}", v):
        v = re.sub(r"[nlLfU]+$", "", v)
    if not v or v in BLACKLIST:
        return "", "empty"
    if re.fullmatch(r"-?\d{1,60}", v):
        neg = v.startswith("-")
        digits = v.lstrip("-").lstrip("+").lstrip("0") or "0"
        v2 = ("-" + digits) if neg else digits
        if len(digits) < 3:
            return "", "empty"
        return v2, "int"
    if re.fullmatch(r"-?\d{1,40}\.\d{1,20}", v):
        return v, "float"
    if re.fullmatch(r"[A-Za-z]{3,80}", v):
        return v, "alpha"
    if re.fullmatch(r"[A-Za-z0-9\-]{4,80}", v) and re.search(r"\d", v) and re.search(r"[A-Za-z]", v):
        return v, "mixed"
    return "", "empty"


def is_code_like(v: str) -> bool:
    """排除变量名/函数名类候选（纯小写标识符且无数字）。"""
    return bool(re.fullmatch(r"[a-z_][a-z0-9_]{2,30}", v)) and not re.search(r"\d", v)


def pick_one(text: str) -> tuple[str, str, int, str] | None:
    """对一篇题解取一票：返回 (value, kind, tier, evidence) 或 None。"""
    best = None
    for line in text.splitlines():
        low = line.lower()
        if not any(w in low for w in CTX_WORDS):
            continue
        for tier, pat in TIERS:
            if best is not None and tier >= best[2]:
                continue
            for m in pat.finditer(line):
                val, kind = norm_value(m.group(1))
                if not val or kind == "empty":
                    continue
                if kind in ("alpha", "mixed") and is_code_like(val):
                    continue
                best = (val, kind, tier, line.strip()[:200])
                break
            if best is not None and best[2] == tier:
                break
        if best is not None and best[2] == 1:
            break
    return best


def vote(qid: str) -> dict:
    idx_path = ARTS / f"{qid}.json"
    if not idx_path.exists():
        return {"qid": qid, "status": "no-index", "candidates": []}
    idx = json.loads(idx_path.read_text(encoding="utf-8"))
    cache_dir = CACHE / qid
    tally: dict[str, dict] = {}
    used = 0
    for art in idx.get("articles", []):
        lid = str(art.get("lid") or "")
        md = cache_dir / f"{lid}.md"
        if not lid or not md.exists():
            continue
        text = md.read_text(encoding="utf-8")
        pick = pick_one(text)
        if not pick:
            continue
        used += 1
        val, kind, tier, ev = pick
        author = art.get("author") or f"lid:{lid}"
        rec = tally.setdefault(val, {"value": val, "kind": kind, "lids": [], "authors": [],
                                     "tiers": [], "evidence": []})
        rec["lids"].append(lid)
        rec["authors"].append(author)
        rec["tiers"].append(tier)
        if len(rec["evidence"]) < 3:
            rec["evidence"].append({"lid": lid, "author": author, "tier": tier, "text": ev})
    cands = sorted(tally.values(), key=lambda r: (-len(r["lids"]), min(r["tiers"])))
    for c in cands:
        c["votes"] = len(c["lids"])
        c["authors"] = sorted(set(c["authors"]))

    total_arts = len(idx.get("articles", []))
    if not cands:
        status = "no-candidate"
    else:
        top = cands[0]
        votes_all = sum(c["votes"] for c in cands)
        ratio = top["votes"] / max(1, votes_all)
        if top["votes"] >= 2 and ratio >= 0.6:
            status = "cross"
        elif len(cands) == 1:
            status = "single"
        elif top["votes"] == 1 and votes_all == 1:
            status = "single"
        else:
            status = "conflict"
    return {
        "qid": qid,
        "title": idx.get("title"),
        "articles": total_arts,
        "votedArticles": used,
        "status": status,
        "candidates": cands,
        "updatedAt": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", nargs="*", default=[])
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--report", action="store_true")
    args = ap.parse_args()

    if args.ids:
        targets = [x.upper() for x in args.ids]
    else:
        gap = json.loads(GAP.read_text(encoding="utf-8"))
        targets = [g["qid"] for g in gap]

    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for i, qid in enumerate(targets, 1):
        p = OUT / f"{qid}.json"
        if p.exists() and not args.refresh and not args.report:
            res = json.loads(p.read_text(encoding="utf-8"))
        else:
            res = vote(qid)
            if not args.report:
                p.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
        rows.append(res)
        top = res["candidates"][0] if res["candidates"] else None
        print(f"[{i:2d}/{len(targets)}] {qid} {res['status']:<13} arts={res.get('articles',0):<3} "
              f"voted={res.get('votedArticles',0):<3} top={(top['value'][:26] if top else '-'):<26} "
              f"v={top['votes'] if top else 0} n={len(res['candidates'])}")

    import collections
    st = collections.Counter(r["status"] for r in rows)
    print("\n=== 抽取汇总 ===")
    for k, v in st.most_common():
        print(f"  {k}: {v}")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({
        "status": dict(st),
        "items": [{"qid": r["qid"], "status": r["status"], "articles": r.get("articles"),
                   "voted": r.get("votedArticles"),
                   "top": (r["candidates"][0]["value"] if r["candidates"] else None),
                   "votes": (r["candidates"][0]["votes"] if r["candidates"] else 0),
                   "cands": len(r["candidates"])} for r in rows]},
        ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
