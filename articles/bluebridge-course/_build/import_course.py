#!/usr/bin/env python3
"""把「蓝桥杯算法知识文档」导入为站点课程数据。

用法:
    python articles/bluebridge-course/_build/import_course.py [源目录]

行为:
  * 跳过 __MACOSX / .DS_Store 与分类索引 md；
  * 目录名去空格，保持 7 大类 / 39 知识点 / 1.知识文档·2.C语言习题及解答·3.Python习题及解答 三层结构；
  * 按内容哈希去重课件，重复的只在 docs/_shared/ 存一份，其余知识点引用同一 URL；
  * 从 00-总览.md 解析每个知识点的「内容要点」写入目录数据；
  * 生成 docs/../data/catalog.js（window.LQ_COURSE）。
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

PROBLEM_NO_RE = re.compile(r"^([BP]\d{4})")
LUOGU_PROBLEM = "https://www.luogu.com.cn/problem/"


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


def collect(src: Path, topic_desc: dict[str, str], bank: dict):
    data = {"groups": []}
    stats = {"topics": 0, "docs": 0, "shared": 0, "c": 0, "py": 0, "bytes": 0}
    seen: dict[str, str] = {}          # sha -> url（已落盘的课件）
    DOCS.mkdir(parents=True, exist_ok=True)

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
                    digest = sha256(f)
                    if slot == "material" and digest in seen:
                        # 同一份课件被多个知识点复用：只留一份，其余引用同一 URL。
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
                        if slot == "material":
                            seen[digest] = url
                            stats["docs"] += 1
                    item = {"t": f.stem, "n": f.name, "u": url, "k": kind}
                    if kind != "md":
                        item["s"] = f.stat().st_size
                    if slot == "material":
                        # 幻灯片与讲义分成两栏，前端不再混在一个列表里
                        topic["slides" if kind in SLIDE_KINDS else "notes"].append(item)
                    else:
                        no = PROBLEM_NO_RE.match(f.stem)
                        if no:
                            item["no"] = no.group(1)
                            item["link"] = LUOGU_PROBLEM + no.group(1)
                            hit = bank.get(no.group(1))
                            if hit:
                                item["link"] = "/problems/lanqiao/problem.html?id=" + str(hit.get("id") or no.group(1))
                                item["bank"] = hit.get("title") or no.group(1)
                        topic[slot].append(item)
                        stats[slot] += 1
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
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
