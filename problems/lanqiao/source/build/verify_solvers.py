# -*- coding: utf-8 -*-
"""批量运行 solvers/<qid>.py 的自算核验器，产出第三票结果。

用法：
  python verify_solvers.py [--ids P12185 P10575]
输出：.cache/reports/c2-solvers.json  {qid: {answer, elapsed}}
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[4]
SOLVERS = HERE.parent / "solvers"
REPORT = ROOT / ".cache/reports/c2-solvers.json"


def run_one(path: Path) -> dict:
    t0 = time.time()
    try:
        cp = subprocess.run([sys.executable, str(path)], capture_output=True, text=True,
                            timeout=180, encoding="utf-8", errors="replace")
        out = cp.stdout.strip()
        ans = None
        for line in reversed(out.splitlines()):
            if line.startswith(f"{path.stem} ="):
                ans = line.split("=", 1)[1].strip()
                break
        return {"ok": cp.returncode == 0, "answer": ans, "stdout": out[-800:],
                "stderr": cp.stderr[-400:], "elapsed": round(time.time() - t0, 2)}
    except subprocess.TimeoutExpired:
        return {"ok": False, "answer": None, "error": "timeout", "elapsed": round(time.time() - t0, 2)}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", nargs="*", default=[])
    args = ap.parse_args()
    files = sorted(SOLVERS.glob("*.py"))
    if args.ids:
        keep = {x.upper() for x in args.ids}
        files = [f for f in files if f.stem.upper() in keep]

    res = {}
    for f in files:
        r = run_one(f)
        res[f.stem] = r
        print(f"{f.stem}: ok={r['ok']} answer={r['answer']} ({r['elapsed']}s)")
        if not r["ok"]:
            print("   stderr:", (r.get("stderr") or r.get("error") or "")[:200])

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    old = {}
    if REPORT.exists():
        try:
            old = json.loads(REPORT.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            old = {}
    old.update(res)
    REPORT.write_text(json.dumps(old, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n写入 {REPORT}（{len(res)} 项）")


if __name__ == "__main__":
    main()
