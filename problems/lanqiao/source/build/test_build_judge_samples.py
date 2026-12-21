# -*- coding: utf-8 -*-
"""build_judge_samples.py 的单元测试（unittest，临时目录，不碰真实 data/）。

运行：python problems/lanqiao/source/build/test_build_judge_samples.py
"""
import json
import os
import pathlib
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_judge_samples as bj  # noqa: E402


class TestCompact(unittest.TestCase):
    def test_crlf_and_blank_lines(self):
        self.assertEqual(bj.compact('5 2\r\n\r\n1\r\n2\r\n'), '5 2\n1\n2')

    def test_trailing_spaces(self):
        # 只去行尾空白，保留行首缩进（居中输出/图案类题的前导空格是输出格式的一部分）。
        self.assertEqual(bj.compact('a   \n b\t'), 'a\n b')

    def test_none(self):
        self.assertEqual(bj.compact(None), '')


class TestScoreSplit(unittest.TestCase):
    def _cfg(self, n):
        samples = [{'in': str(i), 'out': str(i)} for i in range(n)]
        q = {'title': 't', 'src': 'dotcpp', 'timeLimit': '1s', 'memLimit': '128MB', 'samples': samples}
        return bj.build_config('t1', q, samples, bj.JUDGE_LANGS, 'whitespace', '2026-12-21')

    def test_sum_100_integer(self):
        for n in (1, 2, 3, 4, 5):
            cfg = self._cfg(n)
            scores = [c['score'] for c in cfg['testCases']]
            self.assertEqual(sum(scores), 100)
            self.assertTrue(all(isinstance(s, int) for s in scores))
            self.assertEqual(len(scores), n)

    def test_remainder_front_loaded(self):
        self.assertEqual([c['score'] for c in self._cfg(3)['testCases']], [34, 33, 33])

    def test_single_sample_full_score(self):
        self.assertEqual(self._cfg(1)['testCases'][0]['score'], 100)


class TestParseLimits(unittest.TestCase):
    def test_ms(self):
        self.assertEqual(bj.parse_ms('1s'), 1000)
        self.assertEqual(bj.parse_ms('2.00s'), 2000)
        self.assertEqual(bj.parse_ms('500ms'), 500)
        self.assertIsNone(bj.parse_ms(''))

    def test_mb(self):
        self.assertEqual(bj.parse_mb('128MB'), 128)
        self.assertEqual(bj.parse_mb('512M'), 512)
        self.assertEqual(bj.parse_mb('1GB'), 1024)


class TestClassify(unittest.TestCase):
    def test_float_uses_numeric_checker(self):
        q = {'sections': [{'h': '输出格式', 'md': '输出一个实数，保留两位小数'}],
             'samples': [{'in': '1', 'out': '1.00'}]}
        status, payload, checker = bj.classify('x', q)
        self.assertEqual(status, 'ok')
        self.assertEqual(checker, 'numeric')
        self.assertEqual(len(payload), 1)

    def test_fill_without_answer_skipped(self):
        status, _, _ = bj.classify('x', {'hasAnswer': True, 'samples': [], 'sections': []})
        self.assertEqual(status, 'skip_fill')

    def test_no_sample_skipped(self):
        status, _, _ = bj.classify('x', {'hasAnswer': False, 'samples': [], 'sections': []})
        self.assertEqual(status, 'skip_nosample')

    def test_program_ok(self):
        q = {'sections': [{'h': '输出格式', 'md': '输出一个整数'}],
             'samples': [{'in': '1', 'out': '1'}]}
        status, payload, checker = bj.classify('x', q)
        self.assertEqual(status, 'ok')
        self.assertEqual(len(payload), 1)
        self.assertEqual(checker, 'whitespace')

    def test_result_fill_excluded(self):
        q = {'title': '美丽的 2', 'sections': [{'h': '题目描述', 'md': '本题为填空题，只需要算出结果后输出。'}],
             'samples': []}
        status, _, _ = bj.classify('lq1018', q)
        self.assertEqual(status, 'skip_result_fill')

    def test_code_fill_excluded(self):
        q = {'title': '打印图形', 'sections': [{'h': '题目描述', 'md': '本题为代码补全填空题，请将源代码补全。'}],
             'samples': []}
        status, _, _ = bj.classify('lq410', q)
        self.assertEqual(status, 'skip_code_fill')

    def test_choice_excluded(self):
        q = {'title': '练习', 'sections': [{'h': '题目描述', 'md': '请在以下选项中选择所有可能的原因。'}],
             'samples': []}
        status, _, _ = bj.classify('lq2376', q)
        self.assertEqual(status, 'skip_choice')

    def test_program_with_choice_like_names_not_excluded(self):
        # lq1787 出差：A/B/C/D 是人物代号，不是选择题，且有样例，应正常进入 ok。
        q = {'title': '出差', 'sections': [{'h': '题目描述', 'md': 'A、B、C、D 四个人中派两个人出差。'}],
             'samples': [{'in': '1', 'out': '1'}]}
        status, _, checker = bj.classify('lq1787', q)
        self.assertEqual(status, 'ok')
        self.assertEqual(checker, 'whitespace')


class TestDeriveSource(unittest.TestCase):
    def test_only_sample(self):
        self.assertEqual(bj.derive_source([{'source': 'sample'}]), 'sample')

    def test_mixed(self):
        self.assertEqual(bj.derive_source([{'source': 'sample'}, {'source': 'generated'}]),
                         'sample+generated')


class TestCatalogBuild(unittest.TestCase):
    def test_catalog_entries(self):
        with tempfile.TemporaryDirectory() as td:
            root = pathlib.Path(td)
            qd, jd = root / 'q', root / 'judge'
            qd.mkdir()
            jd.mkdir()
            (qd / '100.js').write_text(
                'window.LQ_ONE={"q":{"id":"100","title":"题A","src":"dotcpp",'
                '"samples":[{"in":"1","out":"1"}]}};', encoding='utf-8')
            samples = [{'in': '1', 'out': '1'}]
            cfg = bj.build_config('100', {'title': '题A', 'src': 'dotcpp', 'samples': samples},
                                  samples, bj.JUDGE_LANGS, 'whitespace', '2026-12-21')
            bj.write_shard(jd / '100.js', cfg)
            entries = bj.build_catalog(qd, jd, '2026-12-21')
            self.assertEqual(len(entries), 1)
            e = entries[0]
            self.assertEqual(e['id'], '100')
            self.assertEqual(e['title'], '题A')
            self.assertEqual(e['cases'], 1)
            self.assertEqual(e['source'], 'sample')
            raw = (jd / 'catalog.js').read_text(encoding='utf-8')
            cat = json.loads(raw[raw.find('{'):raw.rfind('}') + 1])
            self.assertEqual(cat['problems'][0]['id'], '100')
            self.assertEqual(cat['generated'], '2026-12-21')


if __name__ == '__main__':
    unittest.main(verbosity=2)
