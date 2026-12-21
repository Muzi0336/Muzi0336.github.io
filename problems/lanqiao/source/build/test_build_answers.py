# -*- coding: utf-8 -*-
"""build_answers.py 纯函数单元测试（题号对齐 / 代码提取 / stdin 检测 / 规范化 / 内联答案）。

运行：python -m unittest problems.lanqiao.source.build.test_build_answers
或：  python problems/lanqiao/source/build/test_build_answers.py
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_answers as ba  # noqa: E402


class TestKeyVariants(unittest.TestCase):
    def test_lq(self):
        v = ba.key_variants("lq1018")
        self.assertIn("lq1018", v)
        self.assertIn("1018", v)

    def test_lqt(self):
        v = ba.key_variants("lqt2391")
        self.assertIn("lqt2391", v)
        self.assertIn("2391", v)

    def test_plain(self):
        self.assertEqual(ba.key_variants("1427"), {"1427"})


class TestExtractCode(unittest.TestCase):
    def test_fenced_python(self):
        blocks = ba.extract_code_blocks("```python\nprint(1)\n```", "python3")
        self.assertEqual(len(blocks), 1)
        self.assertEqual(blocks[0]["lang"], "python")
        self.assertIn("print(1)", blocks[0]["code"])

    def test_fenced_cpp_sniff(self):
        blocks = ba.extract_code_blocks("```\n#include <iostream>\nint main(){std::cout<<1;}\n```", "")
        self.assertEqual(blocks[0]["lang"], "cpp")

    def test_fenced_java(self):
        blocks = ba.extract_code_blocks("```java\npublic class Main{}\n```", "")
        self.assertEqual(blocks[0]["lang"], "java")

    def test_dotcpp_plain_reference(self):
        md = "参考代码:\n#include <stdio.h>\nint main(){printf(\"1\");return 0;}\nupdate: x"
        blocks = ba.extract_code_blocks(md, "")
        self.assertTrue(any("printf" in b["code"] for b in blocks))

    def test_no_code(self):
        self.assertEqual(ba.extract_code_blocks("只有文字，没有代码", ""), [])


class TestStdinDetect(unittest.TestCase):
    def test_python_input(self):
        self.assertTrue(ba.needs_stdin("x = input()", "python"))

    def test_c_cin(self):
        self.assertTrue(ba.needs_stdin("cin >> n;", "cpp"))

    def test_scan_next(self):
        self.assertTrue(ba.needs_stdin("scan.nextInt();", "java"))

    def test_scanner_decl_only(self):
        # 仅声明 Scanner 但不调用读取，不应判为依赖 stdin（lq1019 场景）
        self.assertFalse(ba.needs_stdin("Scanner scan = new Scanner(System.in);", "java"))

    def test_pure_compute(self):
        self.assertFalse(ba.needs_stdin("print(1 + 2)", "python"))


class TestNormAnswer(unittest.TestCase):
    def test_crlf_and_trim(self):
        self.assertEqual(ba.norm_answer("  563\r\n"), "563")

    def test_multiline_trim_ends(self):
        self.assertEqual(ba.norm_answer("\n1\n2\n"), "1\n2")

    def test_none(self):
        self.assertEqual(ba.norm_answer(None), "")


class TestInlineAnswers(unittest.TestCase):
    def test_answer_colon(self):
        self.assertIn("563", ba.inline_answers("答案：563"))

    def test_hash_comment(self):
        self.assertIn("563", ba.inline_answers("print(count)#563"))

    def test_slash_comment(self):
        self.assertIn("1713", ba.inline_answers('printf("%d",1713);//1713'))


class TestEmbeddedInput(unittest.TestCase):
    def test_pick_largest_data_fence(self):
        big = "\n".join("01" * 30 for _ in range(30))
        q = {"sections": [{"h": "题目描述", "md": "样例：\n```txt\n1111\n2222\n```\n数据：\n```txt\n%s\n```" % big}]}
        inp = ba.extract_embedded_input(q)
        self.assertIsNotNone(inp)
        self.assertEqual(len(inp.splitlines()), 30)

    def test_multi_txt_sections_concat(self):
        q = {"sections": [
            {"h": "A.txt:", "md": "```text\n" + "\n".join("12345678,%08d" % i for i in range(3)) + "\n```"},
            {"h": "B.txt:", "md": "```text\n" + "\n".join("%08d" % i for i in range(4)) + "\n```"},
            {"h": "C.txt:", "md": "```text\n" + "\n".join("%08d" % i for i in range(3)) + "\n```"},
        ]}
        inp = ba.extract_embedded_input(q)
        self.assertIsNotNone(inp)
        self.assertEqual(len(inp.splitlines()), 10)

    def test_source_code_excluded(self):
        q = {"sections": [{"h": "源代码", "md": "```c\n#include <stdio.h>\nint main(){printf(\"1\");return 0;}\n```"}]}
        self.assertIsNone(ba.extract_embedded_input(q))

    def test_none_when_no_fence(self):
        self.assertIsNone(ba.extract_embedded_input({"sections": [{"h": "x", "md": "纯文字"}]}))


class TestPickRepresentative(unittest.TestCase):
    def test_prefer_final_scalar(self):
        runs = [
            {"answer": " ".join(str(i) for i in range(60)), "aid": "a"},
            {"answer": "26960268160", "aid": "b"},
        ]
        self.assertEqual(ba.pick_post_representative(runs)["answer"], "26960268160")

    def test_fallback_last(self):
        runs = [{"answer": "DDDDRRUR", "aid": "a"}]
        self.assertEqual(ba.pick_post_representative(runs)["answer"], "DDDDRRUR")

    def test_empty(self):
        self.assertIsNone(ba.pick_post_representative([]))


class TestRunCodeStdin(unittest.TestCase):
    def test_python_stdin(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            res = ba.run_code("python", "import sys\nprint(sys.stdin.read().strip())",
                              Path(d), stdin_text="hello\n")
            self.assertTrue(res["ok"], res.get("stderr"))
            self.assertEqual(res["stdout"].strip(), "hello")


class TestCodeFill(unittest.TestCase):
    def test_family_normalize(self):
        self.assertEqual(ba.normalize_code_family("C"), "c")
        self.assertEqual(ba.normalize_code_family("C++"), "c")
        self.assertEqual(ba.normalize_code_family("JAVA"), "java")
        self.assertEqual(ba.normalize_code_family("python3"), "python")
        self.assertEqual(ba.normalize_code_family(""), "unknown")

    def test_parse_starters_only_placeholder_fences(self):
        q = {"sections": [{"h": "源代码", "md": (
            "**C**\n```c\nint a = ____;\n```\n"
            "**Java**\n```java\nint b = ____;\n```\n"
            "```c\nint no_placeholder = 1;\n```\n"
            "```txt\n1 2 3\n```")}]}
        starters = ba.parse_code_starters(q)
        self.assertEqual([s["fam"] for s in starters], ["c", "java"])

    def test_compact_code(self):
        self.assertEqual(ba.compact_code("int a = 1; // c\nint b=2;"), "inta=1;intb=2;")

    def test_extract_single_slot(self):
        starter = "#include <stdio.h>\nint main(){ int n = ____ ; return 0; }"
        sol = "#include <stdio.h>\nint main(){ int n = size/3 ; return 0; }"
        self.assertEqual(ba.extract_slot_fills(starter, sol), ["size/3"])

    def test_extract_multi_slot(self):
        starter = "int a=____; int b=____;"
        sol = "int a=1; int b=2;"
        self.assertEqual(ba.extract_slot_fills(starter, sol), ["1", "2"])

    def test_extract_no_anchor_returns_none(self):
        fills = ba.extract_slot_fills("int a=____;", "completely different code xyz")
        self.assertEqual(len(fills), 1)
        self.assertIsNone(fills[0])

    def test_clean_fill(self):
        self.assertIsNone(ba.clean_slot_fill(""))
        self.assertIsNone(ba.clean_slot_fill(";;;"))
        self.assertIsNone(ba.clean_slot_fill("x" * 300))
        self.assertEqual(ba.clean_slot_fill("size/3"), "size/3")

    def test_fill_slots_into_starter(self):
        starter = "int a=____; int b=____;"
        self.assertEqual(ba.fill_slots_into_starter(starter, ["1", "2"]), "int a=1; int b=2;")

    def _q(self, tag, fence, code):
        return {"id": "lq9999", "title": "测试补全", "sections": [
            {"h": "源代码", "md": "**%s**\n```%s\n%s\n```" % (tag, fence, code)}]}

    def _post(self, aid, lang, code):
        return {"aid": aid, "author": "u" + aid, "source": "lanqiao", "url": "http://x/%s" % aid,
                "lang": lang, "md": "```%s\n%s\n```" % (lang, code),
                "_file": "sol-1.js", "_year": "2018"}

    def _args(self):
        import types
        return types.SimpleNamespace(date="2026-12-22", dry_run=True, refresh=False)

    def test_process_cross(self):
        q = self._q("C", "c", "int main(){ int n = ____ ; return 0; }")
        sol = "int main(){ int n = size/3 ; return 0; }"
        idx = {"lq9999": [self._post("1", "c", sol), self._post("2", "c", sol)]}
        r = ba.process_codefill("lq9999", q, idx, self._args())
        self.assertEqual(r["action"], "dry")
        self.assertEqual(r["confidence"], "fill-cross")
        self.assertEqual(r["answer"], "size/3")

    def test_process_single(self):
        q = self._q("C", "c", "int main(){ int n = ____ ; return 0; }")
        idx = {"lq9999": [self._post("1", "c", "int main(){ int n = size/3 ; return 0; }")]}
        r = ba.process_codefill("lq9999", q, idx, self._args())
        self.assertEqual(r["confidence"], "fill-single")

    def test_process_no_extract_when_fam_mismatch(self):
        q = self._q("C", "c", "int main(){ int n = ____ ; return 0; }")
        idx = {"lq9999": [self._post("1", "python3", "print('hello')")]}
        r = ba.process_codefill("lq9999", q, idx, self._args())
        self.assertEqual(r["action"], "no_extract")

    # ---- 增量 B：回填编译/运行核验 ----
    def test_norm_output_strips_whitespace(self):
        self.assertEqual(ba.norm_output(" 1 2\n3\t"), "123")
        self.assertEqual(ba.norm_output(None), "")

    def test_candidate_combos_cartesian_and_limit(self):
        slots = [{"top": [{"fill": "a"}, {"fill": "b"}]},
                 {"top": [{"fill": "1"}, {"fill": "2"}]}]
        self.assertEqual(ba.candidate_combos(slots), [["a", "1"], ["a", "2"], ["b", "1"], ["b", "2"]])
        self.assertIsNone(ba.candidate_combos([{"top": []}]))
        many = [{"top": [{"fill": str(i)} for i in range(5)]} for _ in range(3)]
        self.assertLessEqual(len(ba.candidate_combos(many, max_combos=12)), 12)

    def test_compile_lang_of_distinguishes_c_cpp_java(self):
        self.assertEqual(ba.compile_lang_of("C", "c"), "c")
        self.assertEqual(ba.compile_lang_of("C++", "cpp"), "cpp")
        self.assertEqual(ba.compile_lang_of("Java", "java"), "java")
        self.assertEqual(ba.compile_lang_of("Python3", "py"), "python")

    def test_verify_verified_python(self):
        import tempfile
        starter = "x = ____\nprint(x)\n"
        slots = [{"slot": 0, "top": [{"fill": "2", "votes": 1}]}]
        posts = [{"aid": "1", "lang": "python", "md": "```python\nx = 2\nprint(x)\n```"}]
        with tempfile.TemporaryDirectory() as d:
            v = ba.verify_codefill_group(starter, "python", "python", slots, posts,
                                         Path(d), 0, do_run=True)
        self.assertEqual(v["status"], "verified", v)
        self.assertTrue(v["matched"])
        self.assertEqual(v["combo"], ["2"])
        self.assertEqual(v["reference"], "2")

    def test_verify_compile_failed(self):
        import tempfile
        starter = "x = ____\nprint(x)\n"
        slots = [{"slot": 0, "top": [{"fill": "def (", "votes": 1}]}]
        with tempfile.TemporaryDirectory() as d:
            v = ba.verify_codefill_group(starter, "python", "python", slots, [],
                                         Path(d), 0, do_run=True)
        self.assertEqual(v["status"], "compile-failed")
        self.assertFalse(v["compileOk"])

    def test_verify_stdin_compile_only(self):
        import tempfile
        starter = "import sys\ns = ____\nprint(sys.stdin.read())\n"
        slots = [{"slot": 0, "top": [{"fill": "x", "votes": 1}]}]
        with tempfile.TemporaryDirectory() as d:
            v = ba.verify_codefill_group(starter, "python", "python", slots, [],
                                         Path(d), 0, do_run=True)
        self.assertEqual(v["status"], "compiled-stdin", v)
        self.assertTrue(v["compileOk"])
        self.assertFalse(v["matched"])

    def test_verify_missing_slot(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            v = ba.verify_codefill_group("x=____", "python", "python",
                                         [{"slot": 0, "top": []}], [], Path(d), 0)
        self.assertEqual(v["status"], "missing-slot")

    def test_process_codefill_verify_upgrade_and_write(self):
        import tempfile
        import types
        q = self._q("Python", "python", "x = ____\nprint(x)\n")
        idx = {"lq9999": [self._post("1", "python", "x = 2\nprint(x)\n")]}
        args = types.SimpleNamespace(date="2026-12-22", dry_run=False, refresh=True,
                                     no_fill_verify=False)
        with tempfile.TemporaryDirectory() as d:
            tmp = Path(d)
            old_ans, old_run = ba.ANS_DIR, ba.RUN_DIR
            ba.ANS_DIR = tmp / "ans"
            ba.RUN_DIR = tmp / "run"
            try:
                r = ba.process_codefill("lq9999", q, idx, args)
            finally:
                ba.ANS_DIR, ba.RUN_DIR = old_ans, old_run
            self.assertEqual(r["action"], "written")
            self.assertEqual(r["confidence"], "fill-verified")
            self.assertEqual(r["fills"][0]["verify"]["status"], "verified")
            self.assertEqual(r["fills"][0]["slots"][0]["confidence"], "fill-verified")
            self.assertTrue((tmp / "ans" / "lq9999.js").exists())

    def test_process_codefill_no_verify_skips(self):
        import tempfile
        import types
        q = self._q("Python", "python", "x = ____\nprint(x)\n")
        idx = {"lq9999": [self._post("1", "python", "x = 2\nprint(x)\n")]}
        args = types.SimpleNamespace(date="2026-12-22", dry_run=False, refresh=True,
                                     no_fill_verify=True)
        with tempfile.TemporaryDirectory() as d:
            tmp = Path(d)
            old_ans, old_run = ba.ANS_DIR, ba.RUN_DIR
            ba.ANS_DIR = tmp / "ans"
            ba.RUN_DIR = tmp / "run"
            try:
                r = ba.process_codefill("lq9999", q, idx, args)
            finally:
                ba.ANS_DIR, ba.RUN_DIR = old_ans, old_run
            self.assertEqual(r["action"], "written")
            self.assertNotIn("verify", r["fills"][0])

    def test_extract_preserves_keyword_spaces(self):
        # 回归：compact 对齐后必须映射回原文切分，保留 return v 之间的空格，避免回填粘连。
        starter = "if(v.indexOf(n)>=0) ____;"
        sol = "if(v.indexOf(n)>=0) return v.size()-v.indexOf(n);"
        fills = ba.extract_slot_fills(starter, sol)
        self.assertEqual(len(fills), 1)
        self.assertEqual(ba.compact_code(fills[0]), "returnv.size()-v.indexOf(n)")
        self.assertIn(" ", fills[0])

    def test_vote_key_merges_whitespace_variants(self):
        # 投票 key 用 compact 归一，等价写法（空格差异）合并票数；展示仍用代表性原文。
        self.assertEqual(ba.compact_code("return v.size()"), ba.compact_code("returnv.size()"))
        self.assertEqual(ba.compact_code("int i = 0;"), ba.compact_code("inti=0;"))


if __name__ == "__main__":
    unittest.main()
