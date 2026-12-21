#!/usr/bin/env python3
"""把「蓝桥杯算法知识文档」导入为站点课程数据。

用法:
    python articles/bluebridge-course/_build/import_course.py [源目录]

行为:
  * 跳过 __MACOSX / .DS_Store 与分类索引 md；
  * 目录名去空格，保持 7 大类 / 39 知识点 / 1.知识文档·2.C语言习题及解答·3.Python习题及解答 三层结构；
  * 1.知识文档 的 PPT 进「课件」栏、PDF/Word/Markdown 进「讲义」栏，按内容哈希去重；
  * 2./3. 的题解 md 不再是「文档」，解析成结构化题目（题面 / 输入输出 / 样例 / 思路 / 代码），
    落盘到 data/problems/<知识点>.js，两种语言合并成同一道题，前端按题库样式呈现；
  * 题目按题号对齐蓝桥题库：命中就跳题库题目页，未命中给洛谷原题链接；
  * 从 00-总览.md 解析每个知识点的「内容要点」写入目录数据；
  * 生成 data/catalog.js（window.LQ_COURSE）。
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

DEFAULT_SRC = Path.home() / "Downloads" / "蓝桥杯算法知识文档" / "蓝桥杯算法知识文档"
ROOT = Path(__file__).resolve().parents[1]          # articles/bluebridge-course
DOCS = ROOT / "docs"
CATALOG = ROOT / "data" / "catalog.js"
PROBLEMS = ROOT / "data" / "problems"

JUNK_NAMES = {".DS_Store", "Thumbs.db"}
JUNK_DIRS = {"__MACOSX"}
INDEX_RE = re.compile(r"^\d\d-(?:总览|本类目录)\.md$")

KIND_BY_EXT = {
    ".md": "md", ".pdf": "pdf", ".ppt": "pptx", ".pptx": "pptx",
    ".docx": "docx", ".doc": "docx", ".png": "image", ".jpg": "image",
    ".jpeg": "image", ".svg": "image", ".gif": "image", ".webp": "image",
    ".txt": "text",
}

# 知识文档按「幻灯片」与「讲义」分开陈列：PPT 是课堂讲解，PDF/Word/MD 是文字讲义。
SLIDE_KINDS = {"pptx"}
NOTE_KINDS = {"pdf", "docx", "md"}

PROBLEM_NAME_RE = re.compile(r"^([BP]\d{4})[-_　 ]*(.*?)[-_　 ]*(C|Python)$", re.I)
LUOGU_PROBLEM = "https://www.luogu.com.cn/problem/"
CODE_SECTION = {"C": "参考代码（C 语言）", "Python": "参考代码（Python）"}
LANG_ALIAS = {"C": "C", "Python": "Python"}


def load_bank_index() -> dict:
    """读取蓝桥题库的题号索引，用于判断课程练习能否直接跳题库。

    题库里是蓝桥真题（dotcpp）、洛谷蓝桥杯题单、蓝桥云课题与算法模板题；
    课程里的练习来自洛谷入门题单，两边题号可能完全不重叠，这里只做能力预留：
    命中就跳题库题目页，没命中才用洛谷原始链接。
    """
    path = ROOT.parents[1] / "problems" / "lanqiao" / "data" / "catalog.js"
    if not path.exists():
        return {}
    text = path.read_text(encoding="utf-8")
    start = text.find("{")
    if start < 0:
        return {}
    payload = text[start:].rstrip().rstrip(";").rstrip()
    try:
        data = json.loads(payload)
    except json.JSONDecodeError:
        return {}
    index = {}
    for item in data.get("problems", []):
        nums = {str(item.get("id", ""))}
        for ref in item.get("refs") or []:
            if isinstance(ref, dict):
                nums.add(str(ref.get("num", "")))
        for num in nums:
            if re.fullmatch(r"[BP]\d{4}", num) and num not in index:
                index[num] = {"id": item.get("id", num), "title": item.get("title", "")}
    return index


def clean(name: str) -> str:
    """目录/文件名去空格，保持可读与可直接用于 URL。"""
    name = name.replace("\u3000", " ")
    name = re.sub(r"\s+", "", name)
    return name.strip(". ")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_overview(path: Path):
    """从 00-总览.md 取 大类标题 与 知识点内容要点。"""
    groups: dict[str, dict] = {}
    topics: dict[str, str] = {}
    if not path.exists():
        return groups, topics
    group = None
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^###\s+(\S+?)（", line)
        if m:
            group = m.group(1)
            groups[group] = {"title": group.split(".", 1)[-1], "dir": group}
            continue
        m = re.match(r"^\|\s*\[([^\]]+)\]\(([^)]+)\)\s*\|\s*([^|]*)\|", line)
        if m and group:
            topics[re.sub(r"^\d+-", "", m.group(1).strip())] = m.group(3).strip()
    return groups, topics


def split_sections(md: str) -> dict[str, str]:
    parts = re.split(r"^##\s+(.+?)\s*$", md, flags=re.M)
    out: dict[str, str] = {}
    for head, body in zip(parts[1::2], parts[2::2]):
        out[head.strip()] = body.strip()
    return out


def first_fence(block: str) -> str:
    m = re.search(r"```[^\n]*\n(.*?)```", block or "", re.S)
    return m.group(1).rstrip("\n") if m else ""


def parse_samples(block: str) -> list[dict]:
    pairs: dict[str, dict] = {}
    pat = re.compile(r"\*\*样例\s*(\d+)\s*(输入|输出)\*\*\s*```[^\n]*\n(.*?)```", re.S)
    for m in pat.finditer(block or ""):
        idx, kind, val = m.group(1), m.group(2), m.group(3).rstrip("\n")
        pairs.setdefault(idx, {})["in" if kind == "输入" else "out"] = val
    return [pairs[k] for k in sorted(pairs, key=lambda x: int(x))]


def parse_problem_md(path: Path) -> dict | None:
    """把一份题解 md 拆成结构化题目：题面 / 输入输出 / 样例 / 思路 / 复杂度 / 易错点 / 代码。"""
    m = PROBLEM_NAME_RE.match(path.stem)
    if not m:
        return None
    no, title, lang = m.group(1).upper(), m.group(2).strip(), m.group(3)
    lang_name = "Python" if lang.lower() == "python" else "C"
    lang_key = "py" if lang_name == "Python" else "c"
    md = path.read_text(encoding="utf-8")
    sec = split_sections(md)

    diff = ""
    dm = re.search(r"\*\*难度\*\*：\s*([^\s｜|]+)", md)
    if dm:
        diff = dm.group(1).strip()

    rec = {
        "no": no,
        "t": title,
        "d": diff,
        "desc": sec.get("题目描述", ""),
        "in": sec.get("输入格式", ""),
        "out": sec.get("输出格式", ""),
        "hint": sec.get("提示", ""),
        "samples": parse_samples(sec.get("样例", "")),
        "idea": sec.get("解题思路", ""),
        "cplx": sec.get("复杂度分析", ""),
        "trap": sec.get("易错点", ""),
        "code": {lang_key: first_fence(sec.get(CODE_SECTION[lang_name], ""))},
    }
    return rec


def merge_problem(bucket: dict[str, dict], rec: dict) -> None:
    cur = bucket.get(rec["no"])
    if not cur:
        bucket[rec["no"]] = rec
        return
    # 两种语言的 md 题面重复，保留第一份，只补代码与缺字段
    for key in ("desc", "in", "out", "hint", "idea", "cplx", "trap", "d", "t"):
        if not cur.get(key) and rec.get(key):
            cur[key] = rec[key]
    if not cur.get("samples") and rec.get("samples"):
        cur["samples"] = rec["samples"]
    cur.setdefault("code", {}).update(rec.get("code", {}))


def collect(src: Path, topic_desc: dict[str, str], bank: dict):
    data = {"groups": []}
    stats = {"topics": 0, "notes": 0, "shared": 0, "c": 0, "py": 0, "bytes": 0, "problems": 0}
    seen: dict[str, str] = {}
    DOCS.mkdir(parents=True, exist_ok=True)
    PROBLEMS.mkdir(parents=True, exist_ok=True)

    for gdir in sorted(p for p in src.iterdir() if p.is_dir() and p.name not in JUNK_DIRS):
        gtitle = gdir.name.split(".", 1)[-1]
        group = {"id": gdir.name.split(".")[0], "dir": clean(gdir.name), "title": gtitle, "topics": []}
        for tdir in sorted(p for p in gdir.iterdir() if p.is_dir() and p.name not in JUNK_DIRS):
            tkey = re.sub(r"^\d+-", "", tdir.name)
            topic = {
                "id": clean(tdir.name),
                "dir": clean(tdir.name),
                "title": tkey,
                "desc": topic_desc.get(tkey, ""),
                "slides": [],
                "notes": [],
                "c": [],
                "py": [],
            }
            bucket: dict[str, dict] = {}
            for sub in sorted(p for p in tdir.iterdir() if p.is_dir() and p.name not in JUNK_DIRS):
                sub_name = sub.name
                slot = "material"
                if sub_name.startswith("2."):
                    slot = "c"
                elif sub_name.startswith("3."):
                    slot = "py"
                for f in sorted(p for p in sub.rglob("*") if p.is_file()):
                    if f.name in JUNK_NAMES or INDEX_RE.match(f.name) or f.suffix == "":
                        continue
                    if any(part in JUNK_DIRS for part in f.parts):
                        continue
                    kind = KIND_BY_EXT.get(f.suffix.lower())
                    if not kind:
                        continue
                    if slot != "material":
                        # 题解不再是待渲染的文档：解析成结构化题目，两种语言合并
                        rec = parse_problem_md(f)
                        if rec:
                            merge_problem(bucket, rec)
                        continue
                    digest = sha256(f)
                    if digest in seen:
                        url = seen[digest]
                        stats["shared"] += 1
                    else:
                        rel = Path(clean(gdir.name)) / topic["dir"] / clean(sub_name) / clean(f.name)
                        dest = DOCS / rel
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        if not dest.exists():
                            shutil.copy2(f, dest)
                            stats["bytes"] += dest.stat().st_size
                        url = "/articles/bluebridge-course/docs/" + rel.as_posix()
                        seen[digest] = url
                        stats["notes"] += 1
                    item = {"t": f.stem, "n": f.name, "u": url, "k": kind}
                    if kind != "md":
                        item["s"] = f.stat().st_size
                    topic["slides" if kind in SLIDE_KINDS else "notes"].append(item)

            if bucket:
                ordered = sorted(bucket.values(), key=lambda r: (r["no"][0] != "B", r["no"]))
                for rec in ordered:
                    hit = bank.get(rec["no"])
                    if hit:
                        rec["link"] = "/problems/lanqiao/problem.html?id=" + str(hit.get("id") or rec["no"])
                        rec["bank"] = hit.get("title") or ""
                    else:
                        rec["link"] = LUOGU_PROBLEM + rec["no"]
                slug = topic["id"]
                payload = json.dumps(ordered, ensure_ascii=False, separators=(",", ":"))
                (PROBLEMS / f"{slug}.js").write_text(
                    "/* 由 _build/import_course.py 生成，勿手改。 */\n"
                    f"window.LQ_COURSE_P=window.LQ_COURSE_P||{{}};\nwindow.LQ_COURSE_P[{json.dumps(slug, ensure_ascii=False)}]={payload};\n",
                    encoding="utf-8",
                )
                stats["problems"] += len(ordered)
                for rec in ordered:
                    ref = {"no": rec["no"], "t": rec["t"], "d": rec["d"], "link": rec["link"]}
                    if rec.get("bank"):
                        ref["bank"] = rec["bank"]
                    if "c" in (rec.get("code") or {}):
                        topic["c"].append(ref)
                        stats["c"] += 1
                    if "py" in (rec.get("code") or {}):
                        topic["py"].append(ref)
                        stats["py"] += 1

            if topic["slides"] or topic["notes"] or topic["c"] or topic["py"]:
                group["topics"].append(topic)
                stats["topics"] += 1
        if group["topics"]:
            data["groups"].append(group)

    stats["unique_docs"] = len(seen)
    return data, stats


def main() -> int:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC
    if not src.exists():
        print(f"源目录不存在: {src}")
        return 1
    if DOCS.exists():
        shutil.rmtree(DOCS)
    if PROBLEMS.exists():
        shutil.rmtree(PROBLEMS)
    _, topic_desc = parse_overview(src / "00-总览.md")
    bank = load_bank_index()
    data, stats = collect(src, topic_desc, bank)
    slides = sum(len(t["slides"]) for g in data["groups"] for t in g["topics"])
    notes = sum(len(t["notes"]) for g in data["groups"] for t in g["topics"])
    data["stats"] = {
        "groups": len(data["groups"]),
        "topics": stats["topics"],
        "slides": slides,
        "notes": notes,
        "docs": stats["unique_docs"],
        "docRefs": slides + notes,
        "problems": stats["problems"],
        "c": stats["c"],
        "py": stats["py"],
        "sharedSaved": stats["shared"],
        "bankMatched": sum(1 for g in data["groups"] for t in g["topics"]
                           for item in t["c"] + t["py"] if item.get("bank")),
    }
    CATALOG.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    CATALOG.write_text(
        "/* 由 _build/import_course.py 生成，勿手改。源：蓝桥杯算法知识文档 */\n"
        f"window.LQ_COURSE={payload};\n",
        encoding="utf-8",
    )
    print(json.dumps(data["stats"], ensure_ascii=False, indent=2))
    print(f"课件落盘 {stats['bytes'] / 1048576:.1f} MB（去重节省 {stats['shared']} 份）")
    print(f"题目数据 {len(list(PROBLEMS.glob('*.js')))} 个知识点文件")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
