# -*- coding: utf-8 -*-
"""阶段 5c：蓝桥真题「选择/填空答案」数据管线（多源题解 → 本地运行核验 → 落盘）。

设计原则（严禁编造）：
  1. 答案只来自本地题解代码的真实编译/运行 stdout（verified-run / single-run），
     或多源正文显式答案一致（cross）；单源文本不冒充权威。
  2. 结果填空题（skip_result_fill）题面无 stdin，题解多为完整计算代码，可直接运行；
     依赖输入（input/cin/scanf/nextInt）的题解篇跳过运行，不喂假输入。
  3. 代码补全（skip_code_fill）需样例输入，选择题（skip_choice）无结构化选项，
     本版默认不处理，进入人工/后续阶段。
  4. 落盘 data/answers/<id>.js（window["LQ_ANSWER_<id>"]）+ data/answers/catalog.js；
     含 manual/authorized 保护标记的分片默认跳过，--refresh 仅重建管线生成的分片。

用法：
    python build_answers.py --audit                 # C1 只读：目标题题解覆盖统计，不写文件
    python build_answers.py --ids lq1018,lq1028     # 试点：运行核验指定题并落盘
    python build_answers.py --all --limit 20 --dry-run
    python build_answers.py --all                   # 全量结果填空（默认直接落盘）
    python build_answers.py --all --refresh         # 重建管线生成分片（保留 manual/authorized）
    python build_answers.py --catalog-only          # 仅重建 catalog.js
"""
import argparse
import difflib
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_judge_samples import classify, read_jsonp  # noqa: E402

BASE = Path(__file__).resolve().parents[2]          # problems/lanqiao
REPO = BASE.parents[1]                              # 仓库根
Q_DIR = BASE / "data" / "q"
SOL_DIR = BASE / "data"
ANS_DIR = BASE / "data" / "answers"
RUN_DIR = REPO / ".cache" / "answer-run"
TODAY = "2026-12-21"
RUN_TIMEOUT = 6

# 自动处理的题型：结果填空（本地运行核验）+ 代码补全（starter 占位符对齐提取/多源投票）
AUTO_KINDS = {"skip_result_fill": "result-fill", "skip_code_fill": "code-fill"}

FENCE_RE = re.compile(r"```([A-Za-z0-9_+\-]*)\s*\n(.*?)```", re.S)
# 仅在“实际读取输入”时判定 stdin 依赖；仅声明 Scanner 不算（如 lq1019）。
STDIN_RE = re.compile(
    r"input\s*\(|sys\.stdin|readline\s*\(|"
    r"cin\s*>>|scanf\s*\(|gets\s*\(|getchar\s*\(|"
    r"\.next(?:Int|Line|Double|Long|Boolean|Float|Short|Byte)?\s*\("
)
INLINE_ANS_RE = re.compile(r"答案[是为：:\s]*([0-9][0-9A-Za-z.\-]*)")
HASH_COMMENT_RE = re.compile(r"#\s*([0-9]{1,7})\s*$")
SLASH_COMMENT_RE = re.compile(r"//\s*([0-9]{1,7})\s*$")
DOTCPP_CODE_START_RE = re.compile(r"参考代码\s*[:：]?")
DOTCPP_CODE_STOP_RE = re.compile(r"update\s*:|E\s*正文|注意事项|原题链接|解题思路|参考代码")


# ---------------------------------------------------------------- 数据加载

def load_q():
    """返回 {qid: q}，q 为 window.LQ_ONE.q。"""
    out = {}
    for p in sorted(Q_DIR.glob("*.js")):
        try:
            obj = read_jsonp(p, "window.LQ_ONE")
            q = obj.get("q", {})
            if q.get("id"):
                out[q["id"]] = q
        except Exception as e:  # noqa: BLE001
            print("  [warn] q 解析失败 %s: %s" % (p.name, e))
    return out


def load_sol_index():
    """遍历 sol-*.js，flatten 成 {variantKey: [post, ...]}，post 附带 _file/_year/_solKey。"""
    dec = json.JSONDecoder()
    idx = defaultdict(list)
    files = sorted(SOL_DIR.glob("sol-*.js"))
    for path in files:
        text = path.read_text(encoding="utf-8")
        pat = re.compile(
            r'window\.LQ_SOL\s*\[\s*(?P<yk>"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\')\s*\]\s*=\s*'
        )
        for m in pat.finditer(text):
            try:
                yk = json.loads(m.group("yk"))
                obj, _ = dec.raw_decode(text[m.end():])
            except Exception:  # noqa: BLE001
                continue
            if not isinstance(obj, dict):
                continue
            for k, v in obj.items():
                groups = []
                if isinstance(v, list):
                    groups.append((k, v))
                elif isinstance(v, dict):
                    for k2, v2 in v.items():
                        if isinstance(v2, list):
                            groups.append((k2, v2))
                for sol_key, posts in groups:
                    for post in posts:
                        if not isinstance(post, dict):
                            continue
                        rec = dict(post)
                        rec["_file"] = path.name
                        rec["_year"] = yk
                        rec["_solKey"] = str(sol_key)
                        for variant in key_variants(str(sol_key)):
                            idx[variant].append(rec)
    return idx


def key_variants(key):
    """sol 键 / qid 的对齐变体：原样、去 lq/lqt 前缀、纯数字。"""
    k = str(key)
    vs = {k}
    if k.startswith("lqt"):
        vs.add(k[3:])
    elif k.startswith("lq"):
        vs.add(k[2:])
    return vs


def q_variants(qid, q):
    vs = key_variants(qid)
    num = str(q.get("num") or "")
    if num:
        vs.add(num)
    return vs


def match_posts(qid, q, sol_index):
    seen = set()
    out = []
    for v in q_variants(qid, q):
        for rec in sol_index.get(v, []):
            dedup = (rec.get("source") or "", str(rec.get("aid") or ""))
            if dedup in seen:
                continue
            seen.add(dedup)
            out.append(rec)
    return out


# ---------------------------------------------------------------- 代码提取

def sniff_lang(code, hint=""):
    h = (hint or "").strip().lower()
    if h in ("python3", "py", "python"):
        return "python"
    if h in ("cpp", "c++", "cc", "cxx"):
        return "cpp"
    if h == "c":
        return "c"
    if h == "java":
        return "java"
    if re.search(r"#include\s*<iostream>|std::|cout\s*<<|cin\s*>>", code):
        return "cpp"
    if re.search(r"#include\s*<stdio\.h>|printf\s*\(|scanf\s*\(", code):
        return "c"
    if re.search(r"public\s+class\s+\w+|System\.out\.print", code):
        return "java"
    if re.search(r"^\s*def\s+\w+|print\s*\(|^\s*import\s+\w+", code, re.M):
        return "python"
    return "python"


def extract_code_blocks(md, lang_hint=""):
    """返回 [{lang, code}]；优先 ```围栏，Dotcpp 纯文本 best-effort 提取参考代码段。"""
    blocks = []
    for m in FENCE_RE.finditer(md or ""):
        code = m.group(2).strip("\n")
        # sniff_lang(code, hint)：围栏标签优先，缺失时回退题解 post.lang
        lang = sniff_lang(code, m.group(1) or lang_hint)
        if code.strip():
            blocks.append({"lang": lang, "code": code})
    if blocks:
        return blocks
    # Dotcpp 无围栏：定位“参考代码:”后到停止标记之间的代码行
    m = DOTCPP_CODE_START_RE.search(md or "")
    if m:
        tail = md[m.end():]
        stop = DOTCPP_CODE_STOP_RE.search(tail)
        if stop:
            tail = tail[:stop.start()]
        lines = []
        for ln in tail.splitlines():
            s = ln.strip()
            if not s:
                continue
            if re.search(r"#include|int\s+main|void\s+\w+\s*\(|cout|printf|scanf|cin|System\.out|public\s+class|def\s+\w+|print\s*\(|import\s+\w+|return\s+0|using\s+namespace|std::|for\s*\(|while\s*\(|if\s*\(", s):
                lines.append(ln)
        code = "\n".join(lines).strip()
        if len(code) >= 12 and ("main" in code or "print" in code or "System.out" in code):
            blocks.append({"lang": sniff_lang(code, lang_hint), "code": code})
    return blocks


def needs_stdin(code, lang):
    return bool(STDIN_RE.search(code or ""))


# 题面“源代码”fence 的特征（代码补全题），不应被当作内嵌输入数据。
SOURCE_HINT_RE = re.compile(
    r"#include\s*[<\"]|public\s+class\s+\w+|^\s*def\s+\w+|int\s+main\s*\("
    r"|System\.out\.print|scanf\s*\(|cin\s*>>", re.M)


def extract_embedded_input(q):
    """从题面 sections 提取可作为 stdin 的内嵌数据（结果填空常把网格/学号贴在题面）。

    保守策略，避免把样例小矩阵或源代码 fence 误当输入：
      1. 多个 section 含数据 fence（如 A.txt/B.txt/C.txt 分节）时，按 section 顺序拼接全部 fence；
      2. 否则在所有 fence 中选“有效数据行最多”的一个（真数据远大于样例），去空行/行尾空白；
      3. 命中源代码特征或数据量不足时返回 None。
    """
    sec_fences = []
    all_fences = []
    for sec in q.get("sections") or []:
        md = sec.get("md") or ""
        codes = [m.group(2).strip("\n") for m in FENCE_RE.finditer(md)]
        if codes:
            sec_fences.append((sec.get("h") or "", codes))
            all_fences.extend(codes)
    if not all_fences:
        return None

    def data_lines(code):
        return [ln.rstrip() for ln in code.splitlines() if ln.strip()]

    def is_source(code):
        return bool(SOURCE_HINT_RE.search(code or ""))

    # 1) 多数据 section（A.txt/B.txt/C.txt 等）：按顺序拼接
    data_secs = [(h, cs) for h, cs in sec_fences
                 if any(data_lines(c) and not is_source(c) for c in cs)]
    if len(data_secs) >= 2:
        joined = []
        for _h, cs in data_secs:
            for c in cs:
                if not is_source(c):
                    joined.extend(data_lines(c))
        if len(joined) >= 8:
            return "\n".join(joined) + "\n"

    # 2) 单/多 fence：选有效数据行最多、且非源代码的一个
    best = None
    best_n = 0
    for c in all_fences:
        if is_source(c):
            continue
        lines = data_lines(c)
        if len(lines) >= 8 and sum(len(x) for x in lines) / len(lines) >= 8 and len(lines) > best_n:
            best, best_n = c, len(lines)
    if best is not None:
        return "\n".join(data_lines(best)) + "\n"
    return None


def pick_post_representative(post_runs):
    """同一篇题解多个代码块成功时选一个代表答案。

    优先“最终标量”：单行、短长度、非长空格分隔序列（题解常在最后一块 print 答案）；
    否则取最后一个成功块（保留长路径/多行输出，如迷宫路径串）。
    """
    if not post_runs:
        return None

    def is_scalar(r):
        a = r["answer"]
        if "\n" in a or len(a) > 80:
            return False
        if a.count(" ") >= 6 and len(a) > 40:  # 过程打印的长数字序列
            return False
        return True

    for r in reversed(post_runs):
        if is_scalar(r):
            return r
    return post_runs[-1]


# ---------------------------------------------------------------- 本地运行

def decode_bytes(b):
    for enc in ("utf-8", "gbk"):
        try:
            return b.decode(enc)
        except UnicodeDecodeError:
            continue
    return b.decode("utf-8", errors="replace")


def _run_subprocess(cmd, cwd, timeout, input_text=None):
    """运行子进程；超时杀整棵进程树（Windows taskkill /T /F，POSIX killpg）。

    input_text 非空时通过 stdin 喂入（题面内嵌数据）；否则 stdin=DEVNULL。
    返回 (result_dict, start_error)；start_error 为编译器缺失等启动失败。
    """
    creationflags = subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0
    try:
        p = subprocess.Popen(cmd, cwd=str(cwd),
                             stdin=subprocess.PIPE if input_text is not None else subprocess.DEVNULL,
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                             creationflags=creationflags)
    except FileNotFoundError as e:
        return None, "compiler missing: %s" % e
    try:
        out, err = p.communicate(input=input_text.encode("utf-8") if input_text is not None else None,
                                 timeout=timeout)
        return {"ok": p.returncode == 0, "stdout": decode_bytes(out),
                "stderr": decode_bytes(err), "rc": p.returncode,
                "timed_out": False, "stage": "run"}, None
    except subprocess.TimeoutExpired:
        if os.name == "nt":
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(p.pid)], capture_output=True)
        else:
            try:
                os.killpg(os.getpgid(p.pid), signal.SIGKILL)
            except Exception:  # noqa: BLE001
                p.kill()
        try:
            out, err = p.communicate(timeout=3)
        except Exception:  # noqa: BLE001
            out, err = b"", b""
        return {"ok": False, "stdout": decode_bytes(out), "stderr": "timeout",
                "rc": -1, "timed_out": True, "stage": "run"}, None


def run_code(lang, code, workdir, stdin_text=None, compile_only=False):
    """在隔离 workdir 编译/运行代码；stdin_text 非空时作为标准输入喂入（题面内嵌数据）。

    compile_only=True 时 C/Java 编译成功即返回（不运行），用于 code-fill 有 stdin 题的语法核验。
    """
    workdir.mkdir(parents=True, exist_ok=True)
    compile_timeout = 20
    try:
        if lang == "python":
            (workdir / "main.py").write_text(code, encoding="utf-8")
            cp, cerr = _run_subprocess([sys.executable, "-m", "py_compile", "main.py"],
                                       workdir, compile_timeout)
            if cerr or not cp["ok"]:
                return {"ok": False, "stdout": "", "stderr": cerr or cp.get("stderr", ""),
                        "rc": cp.get("rc", -1), "timed_out": cp.get("timed_out", False),
                        "stage": "compile"}
            if compile_only:
                return {"ok": True, "stdout": "", "stderr": "", "rc": 0,
                        "timed_out": False, "stage": "compile"}
            res, err = _run_subprocess([sys.executable, "main.py"], workdir, RUN_TIMEOUT,
                                       input_text=stdin_text)
            if err:
                return {"ok": False, "stdout": "", "stderr": err, "rc": -1,
                        "timed_out": False, "stage": "run"}
            res["stage"] = "run"
            return res
        if lang in ("cpp", "c"):
            src_name = "main.cpp" if lang == "cpp" else "main.c"
            exe = "main.exe" if os.name == "nt" else "main"
            (workdir / src_name).write_text(code, encoding="utf-8")
            compiler = "g++" if lang == "cpp" else "gcc"
            flags = ["-O2", "-std=c++17"] if lang == "cpp" else ["-O2", "-std=c11"]
            cp, err = _run_subprocess([compiler, *flags, src_name, "-o", exe], workdir, compile_timeout)
            if err:
                return {"ok": False, "stdout": "", "stderr": err, "rc": -1,
                        "timed_out": False, "stage": "compile"}
            if not cp["ok"]:
                return {"ok": False, "stdout": "", "stderr": cp["stderr"], "rc": cp["rc"],
                        "timed_out": cp["timed_out"], "stage": "compile"}
            if compile_only:
                return {"ok": True, "stdout": "", "stderr": "", "rc": 0,
                        "timed_out": False, "stage": "compile"}
            res, err = _run_subprocess([str(workdir / exe)], workdir, RUN_TIMEOUT,
                                       input_text=stdin_text)
            if err:
                return {"ok": False, "stdout": "", "stderr": err, "rc": -1,
                        "timed_out": False, "stage": "run"}
            return res
        if lang == "java":
            # 蓝桥题解主类必须 Main、无 package；统一改写类名并剥离 package。
            jcode = re.sub(r"^\s*package\s+[\w.]+\s*;\s*", "", code, count=1, flags=re.M)
            jcode = re.sub(r"public\s+class\s+\w+", "public class Main", jcode)
            if not re.search(r"class\s+Main\b", jcode):
                jcode = jcode.replace("class ", "public class Main { class ", 1)
            (workdir / "Main.java").write_text(jcode, encoding="utf-8")
            cp, err = _run_subprocess(["javac", "-encoding", "UTF-8", "Main.java"], workdir, compile_timeout)
            if err:
                return {"ok": False, "stdout": "", "stderr": err, "rc": -1,
                        "timed_out": False, "stage": "compile"}
            if not cp["ok"]:
                return {"ok": False, "stdout": "", "stderr": cp["stderr"], "rc": cp["rc"],
                        "timed_out": cp["timed_out"], "stage": "compile"}
            if compile_only:
                return {"ok": True, "stdout": "", "stderr": "", "rc": 0,
                        "timed_out": False, "stage": "compile"}
            res, err = _run_subprocess(["java", "-Dfile.encoding=UTF-8", "Main"], workdir, RUN_TIMEOUT,
                                       input_text=stdin_text)
            if err:
                return {"ok": False, "stdout": "", "stderr": err, "rc": -1,
                        "timed_out": False, "stage": "run"}
            return res
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "stdout": "", "stderr": "%s: %s" % (type(e).__name__, e),
                "rc": -1, "timed_out": False, "stage": "run"}
    return {"ok": False, "stdout": "", "stderr": "unsupported", "rc": -1,
            "timed_out": False, "stage": "run"}


def norm_answer(s):
    if s is None:
        return ""
    t = str(s).replace("\r\n", "\n").replace("\r", "\n")
    lines = [ln.rstrip(" \t") for ln in t.split("\n")]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines).strip()


def inline_answers(md):
    out = []
    for rx in (INLINE_ANS_RE, HASH_COMMENT_RE, SLASH_COMMENT_RE):
        for m in rx.finditer(md or ""):
            v = m.group(1)
            if v and v not in out:
                out.append(v)
    return out


# ---------------------------------------------------------------- 单题处理

def existing_protected(qid):
    p = ANS_DIR / ("%s.js" % qid)
    if not p.exists():
        return False, None
    try:
        obj = read_jsonp(p, 'window["LQ_ANSWER_%s"]' % qid) if False else None
    except Exception:  # noqa: BLE001
        obj = None
    # 直接正则取 JSON 体，避免全局名方括号差异
    txt = p.read_text(encoding="utf-8")
    m = re.search(r"=\s*(\{.*\})\s*;?\s*$", txt, re.S)
    if m:
        try:
            obj = json.loads(m.group(1))
        except Exception:  # noqa: BLE001
            obj = None
    if isinstance(obj, dict) and obj.get("confidence") in ("manual", "authorized"):
        return True, obj
    return False, obj


# ---------------------------------------------------------------- 代码补全（code-fill）

CODE_FILL_PH_RE = re.compile(r"_{3,}")
CODE_FILL_TAG_RE = re.compile(r"\*\*\s*(C\+\+|C|Java|Python3?|Python)\s*\*\*")
CODE_FILL_NOISE_RE = re.compile(r"^[\s;,.()\[\]{}<>+\-*/=:|!&^%~]+$")
# code-fill 专用置信度（区别于 result-fill 的 manual/authorized 人工保护，避免被 existing_protected 误判）
FILL_CONF_RANK = {"fill-verified": 4, "fill-cross": 3, "fill-single": 2, "fill-conflict": 1}


def normalize_code_family(lang):
    lang = (lang or "").strip().lower()
    if lang in ("c", "cpp", "c++"):
        return "c"
    if lang == "java":
        return "java"
    if lang in ("python", "python3", "py"):
        return "python"
    return lang or "unknown"


def compile_lang_of(tag, fence=""):
    """starter 实际编译语言（C 与 C++ 不合并，避免 gcc 编译 iostream 题解）。"""
    t = (tag or fence or "").strip().lower()
    if t in ("c++", "cpp", "cc", "cxx"):
        return "cpp"
    if t == "c":
        return "c"
    if t == "java":
        return "java"
    if t in ("python", "python3", "py"):
        return "python"
    return "c"


def parse_code_starters(q):
    """题面中含连续下划线占位符的源代码 fence，按语言分组返回 [{fam, clang, code}]。

    fam 用于跨 C/C++ 的候选投票（归一）；clang 是实际编译语言（c/cpp/java/python）。
    """
    out = []
    for sec in q.get("sections") or []:
        md = sec.get("md") or ""
        for m in FENCE_RE.finditer(md):
            code = m.group(2)
            if CODE_FILL_PH_RE.search(code):
                tags = CODE_FILL_TAG_RE.findall(md[:m.start()])
                tag = tags[-1] if tags else (m.group(1) or "?")
                out.append({"fam": normalize_code_family(tag),
                            "clang": compile_lang_of(tag, m.group(1)),
                            "code": code})
    return out


def strip_code_comments(s):
    """去行/块注释（保留原始空白与换行），用于从题解原文切出可回填片段。"""
    s = re.sub(r"//[^\n]*", "", s or "")
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    return s


def compact_with_map(s):
    """去注释、去全部空白做字符级对齐；返回 (compact, 原串索引映射, 去注释原文)。

    omap[i] 为 compact 第 i 个字符在 strip_code_comments(s) 中的下标，
    便于把 compact 匹配区间映射回原文切出保留空格的可回填片段。
    """
    clean = strip_code_comments(s)
    chars, idx = [], []
    for i, ch in enumerate(clean):
        if not ch.isspace():
            chars.append(ch)
            idx.append(i)
    return "".join(chars), idx, clean


def compact_code(s):
    """去行/块注释与全部空白，用于 starter 与题解的字符级对齐/投票 key。"""
    return compact_with_map(s)[0]


def extract_slot_fills(starter, sol_code):
    """difflib 匹配块对齐：把 starter 每个占位符映射到题解对应片段。

    匹配块锚定占位符前后的固定代码；在 compact 空间定位区间，再经偏移映射
    回题解原文切分，保留关键字间空格（避免 int i / return v 被压成粘连 token）。
    返回与占位符等长的列表，元素为保留空白的填充字符串或 None。
    """
    sc = compact_code(starter)
    oc, omap, sol_clean = compact_with_map(sol_code)
    sm = difflib.SequenceMatcher(None, sc, oc, autojunk=False)
    blocks = [b for b in sm.get_matching_blocks() if b.size > 0]
    fills = []
    for m in CODE_FILL_PH_RE.finditer(sc):
        a, b = m.start(), m.end()
        prev = next((x for x in reversed(blocks) if x.a + x.size <= a), None)
        nxt = next((x for x in blocks if x.a >= b), None)
        if prev and nxt:
            c0, c1 = prev.b + prev.size, nxt.b
            if c0 < c1:
                o0, o1 = omap[c0], omap[c1 - 1] + 1
                fills.append(sol_clean[o0:o1])
            else:
                fills.append(None)
        else:
            fills.append(None)
    return fills


def clean_slot_fill(f):
    if not f:
        return None
    # 内部连续空白（含换行/缩进）归一为单空格，保留关键字分隔，便于回填编译与前端展示。
    f = re.sub(r"\s+", " ", f).strip()
    if not f or len(f) > 240 or CODE_FILL_NOISE_RE.match(f):
        return None
    return f


def fill_slots_into_starter(starter, fills):
    """按占位符出现顺序把候选片段回填到原始 starter（compact 片段，C/Java 表达式通常可编译）。"""
    it = iter(fills)
    return CODE_FILL_PH_RE.sub(lambda _m: next(it, ""), starter)


def norm_output(s):
    """宽松归一 stdout：去全部空白，便于比对数值/字符序列输出。"""
    if s is None:
        return ""
    return re.sub(r"\s+", "", str(s))


def candidate_combos(slots_out, top_n=3, max_combos=12):
    """每空位取 top_n 候选做笛卡尔组合（top1 优先、总数截断）；任一空位无候选返回 None。"""
    per_slot = []
    for sl in slots_out:
        fills = []
        for t in (sl.get("top") or [])[:top_n]:
            f = (t.get("fill") or "").strip()
            if f and f not in fills:
                fills.append(f)
        if not fills:
            return None
        per_slot.append(fills)
    combos = [[]]
    for fills in per_slot:
        combos = [c + [f] for c in combos for f in fills]
        if len(combos) > max_combos:
            combos = combos[:max_combos]
    return combos


def reference_stdout(fam, posts, work_root):
    """同 family 题解中找一个无 stdin 依赖、可成功运行且 stdout 非空的参考输出（用题解自身语言编译）。"""
    for pi, post in enumerate(posts):
        for bi, blk in enumerate(extract_code_blocks(post.get("md") or "", post.get("lang") or "")):
            if normalize_code_family(blk["lang"]) != fam:
                continue
            if needs_stdin(blk["code"], blk["lang"]):
                continue
            wd = work_root / ("ref_p%d_b%d" % (pi, bi))
            try:
                res = run_code(blk["lang"], blk["code"], wd)
            finally:
                shutil.rmtree(wd, ignore_errors=True)
            if res.get("ok") and norm_output(res.get("stdout")):
                return norm_output(res["stdout"]), {"aid": str(post.get("aid") or ""), "lang": blk["lang"]}
    return None, None


def verify_codefill_group(starter_code, clang, fam, slots_out, posts, work_root, starter_index, do_run=True):
    """回填候选组合并编译/运行核验一组 starter。

    status：verified（编译+运行+参考 stdout 一致）/ compiled-stdin（读 stdin，仅编译通过）/
    run-ok-no-reference（运行成功但无参考比对）/ compiled（编译通过但未匹配输出）/
    compile-failed（所有组合编译/运行失败）/ missing-slot（有空位无候选）。
    有 stdin 的 starter 只做 compile_only（不喂假输入）；无 stdin 才运行并与参考 stdout 比对。
    """
    combos = candidate_combos(slots_out)
    if combos is None:
        return {"status": "missing-slot", "compileOk": False, "matched": False, "attempts": 0}

    starter_stdin = needs_stdin(starter_code, clang)
    reference = None
    ref_src = None
    if do_run and not starter_stdin:
        reference, ref_src = reference_stdout(fam, posts, work_root)

    attempts = 0
    saw_compile_ok = False
    for ci, combo in enumerate(combos):
        attempts += 1
        code = fill_slots_into_starter(starter_code, combo)
        wd = work_root / ("g%d_c%d" % (starter_index, ci))
        if starter_stdin:
            try:
                res = run_code(clang, code, wd, compile_only=True)
            finally:
                shutil.rmtree(wd, ignore_errors=True)
            if not res.get("ok"):
                continue  # 该组合编译失败，尝试下一组合
            return {"status": "compiled-stdin", "compileOk": True, "matched": False,
                    "attempts": attempts, "combo": combo,
                    "note": "starter 读 stdin，未喂输入，仅编译通过"}
        try:
            res = run_code(clang, code, wd)
        finally:
            shutil.rmtree(wd, ignore_errors=True)
        if res.get("stage") == "compile":
            continue
        saw_compile_ok = True
        if not res.get("ok"):
            continue
        out = norm_output(res.get("stdout"))
        if not out:
            continue
        if reference is not None:
            if out == reference:
                return {"status": "verified", "compileOk": True, "matched": True,
                        "attempts": attempts, "combo": combo, "reference": reference[:200],
                        "referenceSource": ref_src}
            continue  # 输出不符，尝试下一组合
        return {"status": "run-ok-no-reference", "compileOk": True, "matched": False,
                "attempts": attempts, "combo": combo, "stdout": out[:200]}

    if saw_compile_ok:
        return {"status": "compiled", "compileOk": True, "matched": False, "attempts": attempts}
    return {"status": "compile-failed", "compileOk": False, "matched": False, "attempts": attempts}


def process_codefill(qid, q, sol_index, args):
    """代码补全：starter 占位符 ↔ 多源题解对齐提取 → 投票 → 落盘 kind=code-fill。

    增量 A 仅静态提取/投票（method=extract），不做回填编译运行；
    fill-cross=多源 top1 一致，fill-single=仅单源，fill-conflict=候选分散/缺失。
    回填编译运行核验（fill-verified）在增量 B 叠加。
    """
    starters = parse_code_starters(q)
    if not starters:
        return {"qid": qid, "action": "no_starter", "answer": None}
    posts = match_posts(qid, q, sol_index)
    if not posts:
        return {"qid": qid, "action": "no_sol", "answer": None}

    groups_out = []
    all_sources = {}
    best_answer = None  # (置信度rank, top票数, fill)，顶层摘要取最可信空位

    for si, st in enumerate(starters):
        nph = len(CODE_FILL_PH_RE.findall(compact_code(st["code"])))
        votes = [Counter() for _ in range(nph)]
        slot_aids = [dict() for _ in range(nph)]  # compact key -> set(aid)
        slot_repr = [dict() for _ in range(nph)]  # compact key -> 代表性原始 fill（保留空格）
        for post in posts:
            for blk in extract_code_blocks(post.get("md") or "", post.get("lang") or ""):
                if normalize_code_family(blk["lang"]) != st["fam"]:
                    continue
                fills = extract_slot_fills(st["code"], blk["code"])
                for k, f in enumerate(fills):
                    cf = clean_slot_fill(f)
                    if not cf or k >= nph:
                        continue
                    vkey = compact_code(cf)
                    if not vkey:
                        continue
                    votes[k][vkey] += 1
                    slot_aids[k].setdefault(vkey, set()).add(str(post.get("aid") or ""))
                    slot_repr[k].setdefault(vkey, cf)
                    all_sources[(post.get("source") or "", str(post.get("aid") or ""))] = {
                        "aid": str(post.get("aid") or ""),
                        "author": post.get("author") or "",
                        "lang": blk["lang"],
                        "source": post.get("source") or "",
                        "url": post.get("url") or "",
                        "file": post.get("_file") or "",
                        "year": post.get("_year") or "",
                        "method": "extract",
                    }

        slots_out = []
        for k in range(nph):
            ranked = votes[k].most_common(6)
            if not ranked:
                slots_out.append({"slot": k, "confidence": "fill-conflict", "top": [], "candidates": []})
                continue
            top_key, top_n = ranked[0]
            top_fill = slot_repr[k].get(top_key, top_key)
            top_aids = slot_aids[k].get(top_key, set())
            total = sum(votes[k].values())
            if len(top_aids) >= 2 and top_n / total >= 0.6:
                slot_conf = "fill-cross"
            elif len(top_aids) >= 2:
                slot_conf = "fill-cross"  # 多源 top1 一致；占比低多为等价写法分散，candidates 全量保留
            elif top_n == 1 and total == 1:
                slot_conf = "fill-single"
            else:
                slot_conf = "fill-conflict"  # 单源但多候选/错位残片，需回填编译或人工
            cand = (FILL_CONF_RANK[slot_conf], top_n, top_fill)
            if best_answer is None or cand > best_answer:
                best_answer = cand
            slots_out.append({
                "slot": k,
                "confidence": slot_conf,
                "top": [{"fill": slot_repr[k].get(vk, vk), "votes": n,
                         "aids": sorted(slot_aids[k].get(vk, set()))}
                        for vk, n in ranked],
                "candidates": [slot_repr[k].get(vk, vk) for vk, _ in ranked],
            })
        groups_out.append({"fam": st["fam"], "starterIndex": si, "slots": slots_out})

    if best_answer is None:
        return {"qid": qid, "action": "no_extract", "answer": None, "posts": len(posts)}

    # 增量 B：回填编译/运行核验（默认开启；--no-fill-verify 或 dry-run 跳过）。
    if not getattr(args, "no_fill_verify", False) and not args.dry_run:
        verify_root = RUN_DIR / qid / "fill"
        if verify_root.exists():
            shutil.rmtree(verify_root, ignore_errors=True)
        for g in groups_out:
            si = g.get("starterIndex") or 0
            st = starters[si] if si < len(starters) else None
            if st is None:
                continue
            v = verify_codefill_group(st["code"], st.get("clang") or g["fam"], g["fam"],
                                      g["slots"], posts, verify_root, si, do_run=True)
            g["verify"] = v
            if v.get("status") == "verified":
                for sl in g["slots"]:
                    sl["confidence"] = "fill-verified"

    # 顶层整体置信度取所有空位的最弱档（初始最高档，逐 slot 下降），前端按组/空细化展示。
    overall = "fill-verified"
    for g in groups_out:
        for sl in g["slots"]:
            if FILL_CONF_RANK[sl["confidence"]] < FILL_CONF_RANK[overall]:
                overall = sl["confidence"]

    sources = list(all_sources.values())
    verified_groups = sum(
        1 for g in groups_out if (g.get("verify") or {}).get("status") == "verified")
    if any(g.get("verify") for g in groups_out):
        note = ("代码补全参考答案：由公开题解与题面 starter 做占位符对齐提取并多源投票；"
                "其中 %d 个语言组已回填候选组合、编译运行并与参考题解 stdout 比对一致（fill-verified），"
                "其余组为仅编译通过或静态候选，练习参考请以题面与官方评测为准。" % verified_groups)
    else:
        note = ("代码补全参考答案：由公开题解与题面 starter 做占位符对齐提取并多源投票；"
                "fill-cross 为多源一致、fill-single 为单源、fill-conflict 为候选分散/缺失，"
                "本版未做回填编译运行核验，练习参考请以题面与官方评测为准。")
    payload = {
        "id": qid,
        "kind": "code-fill",
        "title": q.get("title") or "",
        "answer": best_answer[2],
        "confidence": overall,
        "source": sources,
        "fills": groups_out,
        "updatedAt": args.date,
        "note": note,
    }
    if args.dry_run:
        return {"qid": qid, "action": "dry", "answer": best_answer[2], "confidence": overall,
                "sources": len(sources), "posts": len(posts)}

    ANS_DIR.mkdir(parents=True, exist_ok=True)
    out = ANS_DIR / ("%s.js" % qid)
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    out.write_text('window["LQ_ANSWER_%s"]=%s;\n' % (qid, body), encoding="utf-8")
    return {"qid": qid, "action": "written", "answer": best_answer[2], "confidence": overall,
            "sources": len(sources), "posts": len(posts), "fills": groups_out}


def process_problem(qid, q, sol_index, args):
    status, _payload, _checker = classify(qid, q)
    if status not in AUTO_KINDS:
        return {"qid": qid, "action": "skip_%s" % status, "answer": None}

    protected, old = existing_protected(qid)
    if protected:
        # manual/authorized 分片为人工/授权核验结果，任何模式（含 --refresh）都不得被管线覆盖。
        return {"qid": qid, "action": "protected",
                "answer": old.get("answer") if isinstance(old, dict) else None}
    if old is not None and not args.refresh:
        # 已存在管线生成的分片（verified-run/single-run/cross/fill-*）：幂等续跑跳过；--refresh 强制重建。
        return {"qid": qid, "action": "exists", "answer": old.get("answer"),
                "confidence": old.get("confidence")}

    if status == "skip_code_fill":
        return process_codefill(qid, q, sol_index, args)

    posts = match_posts(qid, q, sol_index)
    if not posts:
        return {"qid": qid, "action": "no_sol", "answer": None}

    embedded = extract_embedded_input(q)
    runs = []          # 成功运行来源（每篇题解最多一个代表 run）
    skipped_stdin = 0
    compile_fail = 0
    work_root = RUN_DIR / qid
    if work_root.exists():
        shutil.rmtree(work_root, ignore_errors=True)

    for pi, post in enumerate(posts):
        md = post.get("md") or ""
        blocks = extract_code_blocks(md, post.get("lang") or "")
        post_runs = []
        for bi, blk in enumerate(blocks):
            stdin_dep = needs_stdin(blk["code"], blk["lang"])
            if stdin_dep and not embedded:
                skipped_stdin += 1
                continue
            wd = work_root / ("p%d_b%d_%s" % (pi, bi, blk["lang"]))
            res = run_code(blk["lang"], blk["code"], wd,
                           stdin_text=embedded if stdin_dep else None)
            if res["ok"] and norm_answer(res["stdout"]):
                ans = norm_answer(res["stdout"])
                post_runs.append({
                    "answer": ans,
                    "aid": str(post.get("aid") or ""),
                    "author": post.get("author") or "",
                    "lang": blk["lang"],
                    "source": post.get("source") or "",
                    "url": post.get("url") or "",
                    "file": post.get("_file") or "",
                    "year": post.get("_year") or "",
                    "method": "run",
                    "stdin": bool(stdin_dep),
                })
            elif res["stage"] == "compile":
                compile_fail += 1
            shutil.rmtree(wd, ignore_errors=True)
        rep = pick_post_representative(post_runs)
        if rep:
            runs.append(rep)

    if not runs:
        return {"qid": qid, "action": "no_run", "answer": None,
                "posts": len(posts), "skipped_stdin": skipped_stdin, "compile_fail": compile_fail}

    groups = defaultdict(list)
    for r in runs:
        groups[r["answer"]].append(r)
    ranked = sorted(groups.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    best_ans, best_runs = ranked[0]
    distinct_aids = {(r["source"], r["aid"]) for r in best_runs}
    total_runs = len(runs)
    conflict = len(groups) > 1 and len(best_runs) < total_runs * 0.6
    if conflict:
        return {"qid": qid, "action": "conflict", "answer": None,
                "groups": {a: len(v) for a, v in groups.items()}, "posts": len(posts)}

    confidence = "verified-run" if len(distinct_aids) >= 2 else "single-run"
    # 同答案多来源去重保留（按 aid）
    seen = set()
    sources = []
    for r in best_runs:
        key = (r["source"], r["aid"])
        if key in seen:
            continue
        seen.add(key)
        sources.append({k: r[k] for k in ("aid", "author", "lang", "source", "url", "file", "year", "method")})

    payload = {
        "id": qid,
        "kind": AUTO_KINDS[status],
        "title": q.get("title") or "",
        "answer": best_ans,
        "confidence": confidence,
        "source": sources,
        "candidates": [{"answer": a, "runs": len(v)} for a, v in ranked],
        "updatedAt": args.date,
        "note": "由公开题解代码在本地编译/运行核验；练习参考，非官方隐藏答案。single-run 为单篇题解运行结果，建议交叉核对。",
    }
    if args.dry_run:
        return {"qid": qid, "action": "dry", "answer": best_ans, "confidence": confidence,
                "sources": len(sources), "posts": len(posts)}

    ANS_DIR.mkdir(parents=True, exist_ok=True)
    out = ANS_DIR / ("%s.js" % qid)
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    out.write_text('window["LQ_ANSWER_%s"]=%s;\n' % (qid, body), encoding="utf-8")
    return {"qid": qid, "action": "written", "answer": best_ans, "confidence": confidence,
            "sources": len(sources), "posts": len(posts)}


# ---------------------------------------------------------------- catalog

def rebuild_catalog(date):
    items = []
    for p in sorted(ANS_DIR.glob("*.js")):
        if p.name == "catalog.js":
            continue
        txt = p.read_text(encoding="utf-8")
        m = re.search(r"=\s*(\{.*\})\s*;?\s*$", txt, re.S)
        if not m:
            continue
        try:
            obj = json.loads(m.group(1))
        except Exception:  # noqa: BLE001
            continue
        items.append({
            "id": obj.get("id"),
            "kind": obj.get("kind"),
            "title": obj.get("title"),
            "answer": obj.get("answer"),
            "confidence": obj.get("confidence"),
            "sources": len(obj.get("source") or []),
            "updatedAt": obj.get("updatedAt"),
        })
    items.sort(key=lambda x: str(x.get("id")))
    cat = {"generated": date, "count": len(items), "items": items}
    ANS_DIR.mkdir(parents=True, exist_ok=True)
    (ANS_DIR / "catalog.js").write_text(
        'window["LQ_ANSWER_CATALOG"]=%s;\n' % json.dumps(cat, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8")
    return len(items)


# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", default="", help="逗号分隔 qid，显式指定")
    ap.add_argument("--all", action="store_true", help="扫描全部 q 分片")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--refresh", action="store_true", help="重建管线生成分片（保留 manual/authorized）")
    ap.add_argument("--catalog-only", action="store_true")
    ap.add_argument("--audit", action="store_true", help="只读：输出目标题题解覆盖统计")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--no-fill-verify", action="store_true", help="code-fill 跳过回填编译/运行核验")
    ap.add_argument("--kind", default="", choices=["result-fill", "code-fill"],
                    help="只处理指定题型（配合 --all/--refresh）")
    ap.add_argument("--date", default=TODAY)
    args = ap.parse_args()

    ANS_DIR.mkdir(parents=True, exist_ok=True)
    if args.catalog_only:
        n = rebuild_catalog(args.date)
        print("catalog 重建：%d 条" % n)
        return 0

    qmap = load_q()
    sol_index = load_sol_index()
    print("q 分片 %d 个；sol 索引变体 %d 个" % (len(qmap), len(sol_index)))

    # 目标题：classify 为 skip_result_fill（本版自动）；audit 时统计全部 skip_*
    targets = []
    kind_counter = Counter()
    for qid, q in qmap.items():
        status, _p, _c = classify(qid, q)
        kind_counter[status] += 1
        if status in AUTO_KINDS:
            targets.append(qid)
    print("题型分布：%s" % dict(kind_counter))

    if args.audit:
        matched = 0
        post_total = 0
        for qid in targets:
            posts = match_posts(qid, qmap[qid], sol_index)
            if posts:
                matched += 1
                post_total += len(posts)
        print("[audit] 结果填空目标 %d 题；有题解匹配 %d 题（%.1f%%）；题解篇数 %d"
              % (len(targets), matched, 100.0 * matched / max(1, len(targets)), post_total))
        return 0

    if args.ids:
        wanted = [s.strip() for s in args.ids.split(",") if s.strip()]
        targets = [q for q in wanted if q in qmap]
        missing = [q for q in wanted if q not in qmap]
        if missing:
            print("未知 qid：%s" % ",".join(missing))
    elif args.all:
        targets = sorted(targets)
    else:
        print("请指定 --ids 或 --all（或 --audit / --catalog-only）")
        return 2

    if args.kind:
        targets = [q for q in targets
                   if AUTO_KINDS.get(classify(q, qmap[q])[0]) == args.kind]

    if args.limit:
        targets = targets[:args.limit]

    stats = Counter()
    manual = []
    for i, qid in enumerate(targets, 1):
        r = process_problem(qid, qmap[qid], sol_index, args)
        stats[r["action"]] += 1
        if r["action"] in ("no_run", "conflict", "no_sol"):
            manual.append(r)
        if args.verbose or r["action"] in ("written", "conflict"):
            print("[%d/%d] %s -> %s %s" % (i, len(targets), qid, r["action"],
                                            r.get("answer") or r.get("confidence") or ""))

    print("\n=== 汇总 ===")
    for k, v in sorted(stats.items()):
        print("  %-14s %d" % (k, v))
    if manual:
        print("需人工/后续（前 20）：")
        for r in manual[:20]:
            print("  %s %s %s" % (r["qid"], r["action"], r.get("groups") or ("posts=%d" % r.get("posts", 0))))

    if not args.dry_run:
        n = rebuild_catalog(args.date)
        print("catalog 重建：%d 条" % n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
