# -*- coding: utf-8 -*-
"""阶段 5c 答案分片校验：schema / 置信度 / 来源 / catalog 一致性 / 覆盖率。

用法：python check_answers.py
退出码：全过 0，有错误 1。
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_judge_samples import classify, read_jsonp  # noqa: E402

BASE = Path(__file__).resolve().parents[2]          # problems/lanqiao
ANS = BASE / "data" / "answers"
Q_DIR = BASE / "data" / "q"

VALID_KIND = {"result-fill", "code-fill", "choice"}
VALID_CONF = {
    "verified-run", "single-run", "cross", "manual", "authorized",
    "fill-verified", "fill-cross", "fill-single", "fill-conflict",
    # C2：洛谷专栏题解（文本明写 / 程序本地运行）+ 网页来源 + 自算核验
    "verified-cross", "cross-run", "single-cross",
}
VALID_METHOD = {"run", "text", "web", "solver", "extract"}
TARGET_STATUS = {"skip_result_fill", "skip_code_fill", "skip_choice", "skip_fill"}


def load_shard(path):
    txt = path.read_text(encoding="utf-8")
    m = re.search(r"=\s*(\{.*\})\s*;?\s*$", txt, re.S)
    if not m:
        return None, "无 JSON 体"
    try:
        return json.loads(m.group(1)), None
    except Exception as e:  # noqa: BLE001
        return None, str(e)


def main():
    errors = []
    items = []
    conf = Counter()
    kind = Counter()
    src_total = 0

    files = sorted(p for p in ANS.glob("*.js") if p.name != "catalog.js") if ANS.exists() else []
    for p in files:
        obj, err = load_shard(p)
        if err:
            errors.append("%s: %s" % (p.name, err))
            continue
        qid = obj.get("id")
        if qid != p.stem:
            errors.append("%s: id=%s 与文件名不一致" % (p.name, qid))
        for f in ("kind", "answer", "confidence", "source", "updatedAt"):
            if f not in obj:
                errors.append("%s: 缺字段 %s" % (p.name, f))
        if obj.get("kind") not in VALID_KIND:
            errors.append("%s: 非法 kind=%r" % (p.name, obj.get("kind")))
        if obj.get("confidence") not in VALID_CONF:
            errors.append("%s: 非法 confidence=%r" % (p.name, obj.get("confidence")))
        ans = obj.get("answer")
        if not isinstance(ans, str) or not ans.strip():
            errors.append("%s: answer 为空" % p.name)
        srcs = obj.get("source") or []
        if not isinstance(srcs, list) or not srcs:
            errors.append("%s: source 为空" % p.name)
        else:
            src_total += len(srcs)
            for s in srcs:
                if not s.get("aid") or not s.get("method"):
                    errors.append("%s: source 缺 aid/method" % p.name)
                elif s.get("method") not in VALID_METHOD:
                    errors.append("%s: 非法来源 method=%r" % (p.name, s.get("method")))
            if obj.get("confidence") in ("verified-cross", "cross-run", "single-cross"):
                if obj.get("kind") != "result-fill":
                    errors.append("%s: %s 仅用于 result-fill" % (p.name, obj.get("confidence")))
                distinct = {(s.get("source"), s.get("aid")) for s in srcs}
                if obj.get("confidence") == "verified-cross" and len(distinct) < 2:
                    errors.append("%s: verified-cross 需≥2 独立来源，实际 %d" % (p.name, len(distinct)))
                if obj.get("confidence") == "cross-run" and not any(s.get("method") == "run" for s in srcs):
                    errors.append("%s: cross-run 需至少 1 个 run 来源" % p.name)
                if not any(s.get("method") in ("text", "run", "web", "solver") for s in srcs):
                    errors.append("%s: 缺可追溯来源（text/run/web/solver）" % p.name)
            if obj.get("confidence") == "verified-run":
                distinct = {(s.get("source"), s.get("aid")) for s in srcs if s.get("method") == "run"}
                if len(distinct) < 2:
                    errors.append("%s: verified-run 需≥2 独立 run 来源，实际 %d" % (p.name, len(distinct)))
            if obj.get("confidence") == "single-run" and not any(s.get("method") == "run" for s in srcs):
                errors.append("%s: single-run 需至少 1 个 run 来源" % p.name)
        if obj.get("kind") == "code-fill":
            fills = obj.get("fills")
            if not isinstance(fills, list) or not fills:
                errors.append("%s: code-fill 缺 fills 数组" % p.name)
            else:
                has_top = False
                for g in fills:
                    if not isinstance(g, dict) or not g.get("fam") or not isinstance(g.get("slots"), list):
                        errors.append("%s: fills 组结构非法" % p.name)
                        continue
                    for sl in g["slots"]:
                        top = sl.get("top")
                        if isinstance(top, list) and top and all(
                            isinstance(t, dict)
                            and isinstance(t.get("fill"), str) and t["fill"].strip()
                            and isinstance(t.get("votes"), int)
                            for t in top
                        ):
                            has_top = True
                if not has_top:
                    errors.append("%s: code-fill 无有效 top 候选" % p.name)
        conf[obj.get("confidence")] += 1
        kind[obj.get("kind")] += 1
        items.append(obj)

    cat_path = ANS / "catalog.js"
    if not cat_path.exists():
        errors.append("缺 catalog.js")
    else:
        cat, err = load_shard(cat_path)
        if err:
            errors.append("catalog.js 解析失败：%s" % err)
        else:
            if cat.get("count") != len(files):
                errors.append("catalog count=%s 与分片数 %d 不一致" % (cat.get("count"), len(files)))
            cat_ids = {i.get("id"): i for i in cat.get("items", [])}
            for o in items:
                ci = cat_ids.get(o["id"])
                if not ci:
                    errors.append("catalog 缺 %s" % o["id"])
                    continue
                if ci.get("answer") != o.get("answer") or ci.get("confidence") != o.get("confidence"):
                    errors.append("catalog %s 答案/置信度与分片不一致" % o["id"])

    # 覆盖率：目标题 = classify 命中的填空/选择
    target = 0
    for qp in Q_DIR.glob("*.js"):
        try:
            q = read_jsonp(qp, "window.LQ_ONE").get("q", {})
            if classify(q.get("id"), q)[0] in TARGET_STATUS:
                target += 1
        except Exception:  # noqa: BLE001
            pass

    print("答案分片 %d 个；来源记录 %d 条；目标题 %d；覆盖率 %.1f%%"
          % (len(files), src_total, target, 100.0 * len(files) / max(1, target)))
    print("按置信度：%s" % dict(conf))
    print("按题型：%s" % dict(kind))
    if errors:
        print("\n=== 错误 %d ===" % len(errors))
        for e in errors[:50]:
            print(" -", e)
        return 1
    print("结论：全部通过")
    return 0


if __name__ == "__main__":
    sys.exit(main())
