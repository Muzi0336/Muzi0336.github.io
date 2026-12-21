# -*- coding: utf-8 -*-
"""把蓝桥云课（lanqiao.cn）题源并入第 0 层数据。

前置：先跑 build_layer0.py 生成 dotcpp/洛谷 数据，再跑本脚本。
输入：source/cloud/problems-1118.json（真题）、source/cloud/templates-154.json（算法模板题）
输出：
  data/p-<年份届>.js     追加云课真题（src=lanqiao，id=lq<题号>），按标题+年份与既有题去重
  data/p-算法模板题.js    新增模板题分片（id=lqt<题号>）
  data/catalog.js        追加摘要行、合成卷与 extraYears 集合
  .cache/reports/cloud-merge-report.json  去重与转换报告（临时产物，不入库）

用法：python build_cloud.py
"""
import collections
import datetime
import html as htmllib
import statistics
import difflib
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]           # problems/lanqiao
REPO = BASE.parents[1]                                # 仓库根
DATA = BASE / "data"
CLOUD = BASE / "source" / "cloud"
REPORT = REPO / ".cache" / "reports" / "cloud-merge-report.json"

MANIFEST = CLOUD / "image-manifest.json"

# 上游已 404 的两张图：按题面本身可确定的内容补成文字/公式，不留死链
IMAGE_FIXUPS = {
    # 三角形面积：正文已给 s=(a+b+c)/2 与"面积="，缺的就是海伦公式
    "https://www.lanqiao.cn/RequireFile.do?fid=yLLF7Qyy":
        "$\\sqrt{s(s-a)(s-b)(s-c)}$",
    # 点亮：所谓"下图"就是样例输出那张棋盘，直接指向样例
    "https://www.lanqiao.cn/Users/gsjztle/Desktop/%E6%B5%8B%E8%AF%95%E6%95%B0%E6%8D%AE/JC/8/image-20220725101753641.png": "",
}
STEM_FIXUPS = {
    "2227": [("答案对应的棋盘布局如下图所示:", "答案对应的棋盘布局见上方样例输出:")],
}

TEMPLATE_YEAR = "算法模板题"
# 云课有 19 条题没打年份标签，按用户要求统一并入 2015 年（第六届）
UNKNOWN_YEAR = "2015年第六届"

# 云课 LV 档位 → 站点四档（LV1–5 易、6–12 中、13–15 难）
def rank_diffs(items):
    """云课 difficulty_level 实测与真实难度不一致（区间修改 LV.2、质数判定 LV.13），不采用；
    云课站内通过率中位数高达 92%，固定阈值会把九成题判成"简单"。
    改成按云课自身通过率排名三等分：前 1/3 简单、中 1/3 中等、后 1/3 困难。"""
    rows = []
    for it in items:
        rate = (it.get("statistics") or {}).get("pass_rate")
        rows.append((rate, str(it["id"])))
    known = sorted([r for r in rows if r[0] is not None], key=lambda x: (-x[0], x[1]))
    out = {}
    n = len(known)
    for i, (rate, pid) in enumerate(known):
        out[pid] = "简单" if i < n / 3 else ("中等" if i < n * 2 / 3 else "困难")
    for rate, pid in rows:
        out.setdefault(pid, "未评定")
    return out


def load_js(path):
    raw = path.read_text(encoding="utf-8")
    return json.loads(raw.split("=", 1)[1].strip().rstrip(";"))


def dump_js(path, var, obj):
    payload = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    path.write_text('window.%s=%s;\n' % (var, payload), encoding="utf-8")


def norm_title(title):
    t = re.sub(r"[\s\u3000]+", "", title or "")
    t = re.sub(r"[（(【\[].*?[）)】\]]", "", t)
    t = re.sub(r"[·、,，.。:：;；!！?？\"'“”‘’《》<>_\-—/\\|]+", "", t)
    # 云课沿用站内命名，常把年份缀在标题尾巴上（分考场2019 / 分糖果2023），比对时去掉
    t = re.sub(r"(19|20)\d{2}$", "", t)
    return t


STD_LABELS = ("问题描述", "题目描述", "输入格式", "输入描述", "输出格式", "输出描述",
              "样例输入", "样例输出", "输入输出样例", "输入样例", "输出样例",
              "数据规模与约定", "数据规模和约定", "提示", "说明", "注意", "运行限制")


def load_manifest():
    if not MANIFEST.exists():
        return {}
    return json.loads(MANIFEST.read_text(encoding="utf-8"))


def localize_images(stem, mapping):
    """把题面里的远程图片换成本地 images/ 相对路径；上游死链改写成文字公式。"""
    def resolve(url):
        return "https://www.lanqiao.cn" + url if url.startswith("/") else url

    def repl_md(m):
        url = resolve(m.group(2))
        if url in mapping:
            return "![](%s)" % mapping[url]
        if url in IMAGE_FIXUPS:
            return IMAGE_FIXUPS[url]
        return m.group(0)

    def repl_img(m):
        url = resolve(m.group(1))
        if url in mapping:
            return m.group(0).replace(m.group(1), mapping[url])
        if url in IMAGE_FIXUPS:
            return IMAGE_FIXUPS[url]
        return m.group(0)

    stem = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)\)", repl_md, stem)
    stem = re.sub(r'<img[^>]*?src="([^"]+)"[^>]*?/?>', repl_img, stem, flags=re.I)
    return stem


def normalize_stem(md):
    """少部分云课题面是 HTML 片段（无 ### 标题），统一转成 markdown：
    图片转绝对地址、<br>/<p> 转换行、中文栏目标题提升为 ### 小节。"""
    s = md or ""
    if not re.search(r"<\s*(p|div|br|img|span|table|pre)\b", s, re.I):
        return s
    s = re.sub(r"<div[^>]*>[^<]{0,80}(版权|©️|©)[^<]*</div>", "", s, flags=re.I)

    def img_tag(m):
        src = m.group(1)
        if src.startswith("/"):
            src = "https://www.lanqiao.cn" + src
        return "\n\n![](%s)\n\n" % src

    s = re.sub(r'<img[^>]*?src="([^"]+)"[^>]*?/?>', img_tag, s, flags=re.I)
    s = re.sub(r"<\s*br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"<\s*/\s*p\s*>", "\n\n", s, flags=re.I)
    s = re.sub(r"<\s*p[^>]*>", "\n\n", s, flags=re.I)
    s = re.sub(r"<\s*/?\s*(div|span|li|tr|table|pre)[^>]*>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    s = htmllib.unescape(s)
    s = re.sub(r"[ \t]+\n", "\n", s)
    s = re.sub(r"\n{3,}", "\n\n", s).strip()

    if not re.search(r"^#{2,4}\s", s, re.M):
        out = []
        for line in s.splitlines():
            key = line.strip().rstrip("：:")
            if key in STD_LABELS:
                out.extend(["### " + key, ""])
            else:
                out.append(line)
        s = re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip()
    return s


def split_samples(sections):
    """把「样例输入 / 样例输出」小节转成样例对，并从正文里去掉重复展示。"""
    si = next((s for s in sections if s["h"] in ("样例输入", "输入样例")), None)
    so = next((s for s in sections if s["h"] in ("样例输出", "输出样例")), None)
    if not si or not so:
        return sections, []
    a, b = strip_code_fence(si["md"]).strip(), strip_code_fence(so["md"]).strip()
    if not a or not b:
        return sections, []
    keep = [s for s in sections if s is not si and s is not so]
    return keep, [{"in": a, "out": b}]


def parse_sections(md):
    """按 ### / ## 标题切分为 [{h, md}]，忽略正文首行标题。"""
    lines = (md or "").splitlines()
    sections, cur_h, buf = [], None, []
    for line in lines:
        m = re.match(r"^#{2,4}\s*(.+?)\s*$", line)
        if m:
            if cur_h is not None and "".join(buf).strip():
                sections.append({"h": cur_h, "md": "\n".join(buf).strip()})
            cur_h, buf = m.group(1).strip(), []
        else:
            if cur_h is None:
                continue
            buf.append(line)
    if cur_h is not None and "".join(buf).strip():
        sections.append({"h": cur_h, "md": "\n".join(buf).strip()})
    if not sections:
        body = (md or "").strip()
        if body:
            sections = [{"h": "题目描述", "md": body}]
    return sections


def parse_samples(sections):
    block = next((s for s in sections if "样例" in s["h"]), None)
    if not block:
        return []
    fences = re.findall(r"```[a-zA-Z0-9]*\n(.*?)```", block["md"], re.S)
    out = []
    for i in range(0, len(fences) - 1, 2):
        out.append({"in": fences[i].strip(), "out": fences[i + 1].strip()})
    return out


# 云课把合并小节命名为「示例 1 / 样例」，正文多为 “>输入” + ```txt 块 + “>输出” + 块；
# 少数无围栏，退化为 “输入 txt … 输出 txt …” 文本。以下规则与 web/src/data/lq.ts 对齐，
# 仅在结构化 samples 缺失时保守补全：输入/输出都能切出非空内容才收录，绝不臆造。
EXAMPLE_HEAD_RE = re.compile(r"^(?:示例|样例)\s*\d*")
IO_LABEL_RE = re.compile(
    r"(输入|输出)\s*[:：]?\s*(?:txt|text|c|cpp|cc|c\+\+|java|python|py|go|js|json|xml|html)?\s*$",
    re.I)
FENCE_RE = re.compile(r"```([a-zA-Z0-9]*)[ \t]*\n(.*?)```", re.S)
IO_PAIR_TEXT_RE = re.compile(
    r"输入\s*[:：]?\s*(?:txt|text|c|cpp|cc|c\+\+|java|python|py|go|js|json|xml|html)?\s*"
    r"([\s\S]*?)\s*输出\s*[:：]?\s*(?:txt|text|c|cpp|cc|c\+\+|java|python|py|go|js|json|xml|html)?\s*([\s\S]*?)$",
    re.I)
OUTPUT_TAIL_RE = re.compile(
    r"\n\s*(?:样例说明|说明\s*[:：]|提示\s*[:：]|注意\s*[:：]|备注\s*[:：]|解释\s*[:：])")
LANG_TAG_RE = re.compile(r"^(?:txt|text|c|cpp|cc|c\+\+|java|python|py|go|js|json|xml|html)\s*$", re.I)


def strip_code_fence(text):
    """剥掉整段首尾的 ```lang ... ``` 围栏；容忍结束围栏缩进/空白与未闭合，非围栏文本原样返回。"""
    s = (text or "").strip()
    m = re.match(r"^```[a-zA-Z0-9]*[ \t]*\n(.*?)\n[ \t]*```[ \t]*$", s, re.S)
    if m:
        return m.group(1).strip("\n")
    if "```" in s:
        # 兜底：删除成行的围栏标记（缩进异常或未闭合），保留代码内容行
        s = re.sub(r"(?m)^[ \t]*```[a-zA-Z0-9]*[ \t]*$", "", s).strip("\n")
    return s


def _clean_example_side(s):
    s = re.sub(r"```[^\n]*\n?", "", s)
    s = s.replace("```", "")
    s = re.sub(r"^[ \t]*>[ \t]?", "", s, flags=re.M)
    s = s.replace("\r", "")
    s = re.sub(r"[ \t]+$", "", s, flags=re.M)
    return s.strip()


def _label_before(md, pos):
    """取代码块前间隙末尾最近的「输入/输出」标签；容忍 >、**、冒号与语言词。"""
    tail = md[max(0, pos - 160):pos]
    for line in reversed(tail.splitlines()):
        raw = line.strip()
        if not raw:
            continue
        clean = re.sub(r"^[\s>*]+|[\s>*]+$", "", raw).strip()
        m = IO_LABEL_RE.search(clean)
        if m:
            return m.group(1)
        return None
    return None


def parse_example_section(md, require_label=False):
    """解析单个「示例 N / 样例」合并小节，保守返回 [{in, out}]。
    require_label=True 时只认代码块前明确的「输入/输出」标签，不做无标签顺序兜底、
    也不做纯文本回退，用于「输入描述」等正文小节，避免把图示/源代码误配成样例。"""
    pairs = []
    found_label = False
    fences = list(FENCE_RE.finditer(md or ""))
    if fences:
        pending_in = None
        for fm in fences:
            content = fm.group(2).strip("\n")
            label = _label_before(md, fm.start())
            if label:
                found_label = True
            if label == "输入":
                pending_in = content
            elif label == "输出":
                if pending_in is not None and content:
                    pairs.append({"in": pending_in.strip(), "out": content.strip()})
                    pending_in = None
            elif not require_label:
                if pending_in is None and content:
                    # 标签缺失：首个块暂存为输入
                    pending_in = content
                elif pending_in is not None and content:
                    # 标签缺失：顺序上的下一块当作输出配对
                    pairs.append({"in": pending_in.strip(), "out": content.strip()})
                    pending_in = None
        if require_label and not found_label:
            pairs = []
    if not pairs and not require_label:
        m = IO_PAIR_TEXT_RE.search(md or "")
        if m:
            a = _clean_example_side(m.group(1))
            b = _clean_example_side(m.group(2))
            cut = OUTPUT_TAIL_RE.search(b)
            if cut:
                b = b[:cut.start()].strip()
            if a and b:
                pairs.append({"in": a, "out": b})
    out, seen = [], set()
    for p in pairs:
        a, b = (p.get("in") or "").strip(), (p.get("out") or "").strip()
        if not a or not b or len(a) > 4000 or len(b) > 4000:
            continue
        if LANG_TAG_RE.match(a) or LANG_TAG_RE.match(b):
            continue
        key = a + "\x00" + b
        if key in seen:
            continue
        seen.add(key)
        out.append({"in": a, "out": b})
    return out


def parse_example_sections(sections):
    out = []
    for s in sections or []:
        h = (s.get("h") or "").strip()
        if not EXAMPLE_HEAD_RE.match(h):
            continue
        out.extend(parse_example_section(s.get("md") or ""))
    return out


NUMBERED_IO_HEAD_RE = re.compile(r"^(样例输入|输入样例|样例输出|输出样例)\s*(\d+)\s*$")


def parse_numbered_io_sections(sections):
    """「样例输入 1 / 样例输出 1 / 样例输入 2 …」带编号独立小节按编号配对。
    无编号的独立小节由 split_samples 处理，这里只补带编号的多组样例。"""
    inputs, outputs = {}, {}
    for s in sections or []:
        m = NUMBERED_IO_HEAD_RE.match((s.get("h") or "").strip())
        if not m:
            continue
        kind, idx = m.group(1), m.group(2)
        content = strip_code_fence(s.get("md") or "").strip()
        if not content:
            continue
        if kind in ("样例输入", "输入样例"):
            inputs.setdefault(idx, content)
        else:
            outputs.setdefault(idx, content)
    pairs, seen = [], set()
    for idx in sorted(set(inputs) | set(outputs), key=lambda x: int(x)):
        a, b = inputs.get(idx), outputs.get(idx)
        if not a or not b:
            continue
        key = a + "\x00" + b
        if key in seen:
            continue
        seen.add(key)
        pairs.append({"in": a, "out": b})
    return pairs


IO_DESC_HEAD_RE = re.compile(r"^输入(格式|描述|说明|要求|信息)?\s*$")


def parse_io_description_sections(sections):
    """「输入描述/输入格式」等正文小节里内嵌的成对输入输出样例（必须有明确标签）。"""
    out = []
    for s in sections or []:
        h = (s.get("h") or "").strip()
        if not IO_DESC_HEAD_RE.match(h):
            continue
        out.extend(parse_example_section(s.get("md") or "", require_label=True))
    return out


def parse_limits(sections, limits, runtime, memory):
    sec = next((s for s in sections if s["h"] in ("运行限制", "限制", "评测用例规模与约定")), None)
    tl, ml = None, None
    if sec:
        m = re.search(r"最大运行时间[：:]\s*([0-9.]+\s*(?:ms|s))", sec["md"])
        if m:
            tl = m.group(1).replace(" ", "")
        m = re.search(r"最大运行内存[：:]\s*([0-9.]+\s*[MK]B?)", sec["md"])
        if m:
            ml = m.group(1).replace(" ", "")
    if not tl and runtime is not None:
        tl = "%ss" % runtime
    if not ml and memory is not None:
        ml = "%sMB" % memory
    return tl or "", ml or ""


def main():
    today = datetime.date.today().isoformat()
    cat = load_js(DATA / "catalog.js")
    years = list(cat["years"])
    existing = [p for p in cat["problems"] if p.get("src") != "lanqiao"]

    # 分片：读入本次涉及的所有年份 + 模板题
    shards = {}
    for f in DATA.glob("p-*.js"):
        key = f.name[2:-3]
        shards[key] = {k: v for k, v in load_js(f).items() if not str(k).startswith("lq")}

    by_bucket = collections.defaultdict(list)
    for p in existing:
        by_bucket[p["year"]].append(p)

    def bucket_of(year_tag):
        if not year_tag:
            return UNKNOWN_YEAR
        y = int(year_tag)
        if y <= 2012:
            return "2012年及以前"
        for b in years:
            if b.startswith("%d年" % y):
                return b
        return None

    cloud137 = json.loads((CLOUD / "problems-1118.json").read_text(encoding="utf-8"))
    templates = json.loads((CLOUD / "templates-154.json").read_text(encoding="utf-8"))

    diffs = rank_diffs(cloud137 + templates)
    manifest = load_manifest()

    matched, exact_n, fuzzy_n = [], 0, 0
    new_rows, notes = [], []
    paper_members = collections.defaultdict(list)
    unmatched_by_bucket = collections.Counter()

    for item in cloud137:
        tags = [str(t) for t in item.get("tags") or []]
        ytag = next((t for t in tags if re.fullmatch(r"(19|20)\d{2}", t)), "")
        bucket = bucket_of(ytag)
        nt = norm_title(item["name"])
        cands = by_bucket.get(bucket, [])
        hit = next((p for p in cands if norm_title(p["title"]) == nt), None)
        score = None
        if not hit:
            best = None
            for p in cands:
                s = difflib.SequenceMatcher(None, nt, norm_title(p["title"])).ratio()
                if score is None or s > score:
                    best, score = p, s
            if best is not None and score >= 0.86:
                hit = best
        if hit:
            if norm_title(hit["title"]) == nt:
                exact_n += 1
            else:
                fuzzy_n += 1
            matched.append({"cloud": item["id"], "title": item["name"], "local": hit["id"], "score": score})
            continue

        stages = [t for t in tags if t in ("省赛", "国赛", "省模拟赛", "决赛")]
        algo = [t for t in tags if t not in ("蓝桥杯", "蓝桥杯备赛练习题", "模拟") and not re.fullmatch(r"(19|20)\d{2}", t)
                and t not in ("省赛", "国赛", "省模拟赛", "决赛")]
        stem = localize_images(item["question_stem"], manifest)
        for old, new in STEM_FIXUPS.get(str(item["id"]), []):
            stem = stem.replace(old, new)
        stem = normalize_stem(stem)
        sections = parse_sections(stem)
        samples = parse_samples(sections)
        if not samples:
            sections, samples = split_samples(sections)
        if not samples:
            samples = parse_example_sections(sections)
        if not samples:
            samples = parse_numbered_io_sections(sections)
        if not samples:
            samples = parse_io_description_sections(sections)
        limits = item.get("limit_details") or []
        runtime = limits[0]["max_runtime_seconds"] if limits else None
        memory = limits[0]["max_runtime_memory_mb"] if limits else None
        tl, ml = parse_limits(sections, limits, runtime, memory)
        pid = "lq%s" % item["id"]
        rec = {
            "id": pid,
            "src": "lanqiao",
            "num": str(item["id"]),
            "year": bucket,
            "title": item["name"],
            "rawTitle": "蓝桥云课 %s %s · %s" % (ytag, "/".join(stages) or "真题", item["name"]),
            "diff": diffs[str(item["id"])],
            "diffRaw": "",
            "pct": (None if (item.get("statistics") or {}).get("pass_rate") is None
                    else round(item["statistics"]["pass_rate"] * 100, 2)),
            "pctFrom": "lanqiao",
            "timeLimit": tl,
            "memLimit": ml,
            "url": item["url"],
            "tracks": ["未区分科目"],
            "stages": stages or ["真题"],
            "papers": [],
            "sections": sections,
            "samples": samples,
            "images": re.findall(r"!\[[^\]]*\]\((images/[^)\s]+)\)", stem),
            "note": "",
            "tags": algo,
            "submit": (item.get("statistics") or {}).get("submit_student_count"),
            "pass": (item.get("statistics") or {}).get("pass_student_count"),
            "hasAnswer": item.get("has_answer", False),
        }
        shards.setdefault(bucket, {})[pid] = rec
        new_rows.append(rec)

    tpl_shard = {}
    for item in templates:
        tags = [str(t) for t in item.get("tags") or []]
        algo = [t for t in tags if t not in ("蓝桥杯", "蓝桥杯备赛练习题") and not re.fullmatch(r"(19|20)\d{2}", t)
                and t not in ("省赛", "国赛", "省模拟赛", "决赛")]
        stem = localize_images(item["question_stem"], manifest)
        for old, new in STEM_FIXUPS.get(str(item["id"]), []):
            stem = stem.replace(old, new)
        stem = normalize_stem(stem)
        sections = parse_sections(stem)
        samples = parse_samples(sections)
        if not samples:
            sections, samples = split_samples(sections)
        if not samples:
            samples = parse_example_sections(sections)
        if not samples:
            samples = parse_numbered_io_sections(sections)
        if not samples:
            samples = parse_io_description_sections(sections)
        limits = item.get("limit_details") or []
        runtime = limits[0]["max_runtime_seconds"] if limits else None
        memory = limits[0]["max_runtime_memory_mb"] if limits else None
        tl, ml = parse_limits(sections, limits, runtime, memory)
        ytag = next((t for t in tags if re.fullmatch(r"(19|20)\d{2}", t)), "")
        pid = "lqt%s" % item["id"]
        tpl_shard[pid] = {
            "id": pid,
            "src": "lanqiao",
            "num": str(item["id"]),
            "year": TEMPLATE_YEAR,
            "title": item["name"],
            "rawTitle": "蓝桥云课 算法模板题 · %s" % item["name"],
            "diff": diffs[str(item["id"])],
            "diffRaw": "",
            "pct": (None if (item.get("statistics") or {}).get("pass_rate") is None
                    else round(item["statistics"]["pass_rate"] * 100, 2)),
            "pctFrom": "lanqiao",
            "timeLimit": tl,
            "memLimit": ml,
            "url": item["url"],
            "tracks": ["未区分科目"],
            "stages": [t for t in tags if t in ("省赛", "国赛", "省模拟赛")] or ["模板题"],
            "papers": ["lq-tpl"],
            "sections": sections,
            "samples": samples,
            "images": re.findall(r"!\[[^\]]*\]\((images/[^)\s]+)\)", stem),
            "note": "",
            "tags": algo,
            "submit": (item.get("statistics") or {}).get("submit_student_count"),
            "pass": (item.get("statistics") or {}).get("pass_student_count"),
            "hasAnswer": item.get("has_answer", False),
            "originYear": ytag,
        }

    # ---------- 合成卷 ----------
    papers = [p for p in cat["papers"] if not str(p.get("id", "")).startswith("lq-")]
    for bucket in sorted({r["year"] for r in new_rows}):
        rows = [r for r in new_rows if r["year"] == bucket]
        pid = "lq-%s" % bucket
        for r in rows:
            r["papers"] = [pid]
        papers.append({
            "id": pid,
            "title": "%s · 蓝桥云课真题" % bucket,
            "year": bucket,
            "stage": "真题",
            "lang": "未区分",
            "group": "综合",
            "count": len(rows),
            "dup": False,
            "src": "lanqiao",
            "url": "https://www.lanqiao.cn/problems/?first_category_id=1&second_category_id=3",
        })
    tpl_rows = list(tpl_shard.values())
    papers.append({
        "id": "lq-tpl",
        "title": "算法模板题（蓝桥云课）",
        "year": TEMPLATE_YEAR,
        "stage": "模板题",
        "lang": "未区分",
        "group": "综合",
        "count": len(tpl_rows),
        "dup": False,
        "src": "lanqiao",
        "url": "https://www.lanqiao.cn/problems/?first_category_id=1&second_category_id=8",
    })

    # ---------- 写分片 ----------
    for bucket, obj in shards.items():
        if not obj:
            continue
        dump_js(DATA / ("p-%s.js" % bucket), "LQ_PAGES[\"%s\"]" % bucket, obj)
    dump_js(DATA / ("p-%s.js" % TEMPLATE_YEAR), "LQ_PAGES[\"%s\"]" % TEMPLATE_YEAR, tpl_shard)

    # ---------- catalog ----------
    summary = []
    for r in new_rows + tpl_rows:
        summary.append({
            "id": r["id"], "src": r["src"], "year": r["year"], "title": r["title"],
            "diff": r["diff"], "pct": r["pct"], "tracks": r["tracks"],
            "stages": r["stages"], "papers": r["papers"],
        })
    cat["problems"] = existing + summary
    cat["papers"] = papers
    cat["generated"] = today
    cat["source"] = "Dotcpp 蓝桥杯真题 450 题 + 洛谷蓝桥杯题单 307 题 + 蓝桥云课真题 %d 题 + 算法模板题 %d 题" % (
        len(new_rows), len(tpl_rows))
    cat["extraYears"] = [{
        "year": TEMPLATE_YEAR,
        "title": "算法模板题",
        "desc": "按知识点编排的模板题，一题一个套路：背包、双指针、线段树、KMP……",
        "count": len(tpl_rows),
        "href": "bank.html?y=" + TEMPLATE_YEAR,
    }]
    (DATA / "catalog.js").write_text(
        "window.LQ_CATALOG=%s;\n" % json.dumps(cat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    dup = sum(1 for p in cat["problems"] if p["id"] in {q["id"] for q in existing})
    report = {
        "generated": today,
        "cloudTotal": len(cloud137),
        "dedupKeptExisting": len(matched),
        "dedupExact": exact_n,
        "dedupFuzzy": fuzzy_n,
        "cloudAdded": len(new_rows),
        "templates": len(tpl_rows),
        "catalogProblems": len(cat["problems"]),
        "matched": matched[:400],
        "notes": notes,
    }
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print("云课真题 %d｜去重命中 %d（精确 %d / 近似 %d）｜新增 %d｜模板题 %d" % (
        len(cloud137), len(matched), exact_n, fuzzy_n, len(new_rows), len(tpl_rows)))
    print("catalog 题目 %d｜卷 %d" % (len(cat["problems"]), len(cat["papers"])))
    print("分片：" + "，".join("%s %d" % (k, len(v)) for k, v in sorted(shards.items()) if v))


if __name__ == "__main__":
    main()
