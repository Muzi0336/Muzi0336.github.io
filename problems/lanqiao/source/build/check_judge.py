# -*- coding: utf-8 -*-
"""校验蓝桥真题分点评测分片 data/judge/*.js。

用法：python check_judge.py

每个单题分片为 window.LQ_JUDGE_<id> = { ...JSON... };
catalog.js 为 window.LQ_JUDGE_CATALOG = { ...JSON... };
校验内容：
- 文件名与 problemId 一致、对应题面分片 data/q/<id>.js 存在；
- 枚举字段（kind/languages/scoring/checker/case.kind/source）合法；
- totalScore/timeLimitMs/memLimitMb/version 为正整数；
- testCases 非空、case id 唯一、input/expected 为字符串、score 非负、visible 为布尔；
- 用例分值合计等于 totalScore；
- catalog.js 条目与磁盘分片的 cases/totalScore 一致；
- source=sample 用例与 data/q/<id>.js 公开样例同源（compact 后 input/expected 匹配）；
- catalog 条目字段完整（title/src/kind/cases/totalScore/source/updatedAt）；
- 末尾打印对照 data/catalog.js 题库总数的覆盖率。
"""
import json
import os
import glob
import sys

BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(BASE, 'data')
JUDGE = os.path.join(DATA, 'judge')
QDIR = os.path.join(DATA, 'q')

LANGUAGES = {'cpp', 'c', 'java', 'python'}
KINDS = {'program', 'result-fill', 'code-fill'}
CHECKERS = {'exact', 'whitespace', 'numeric', 'tokenset'}
CASE_KINDS = {'sample', 'normal', 'boundary', 'stress'}
SOURCES = {'sample', 'generated', 'authorized', 'manual'}
SCORING = {'sum', 'partition'}


def load_json_object(path):
    """从 JS 赋值文件中提取第一个 { 到最后一个 } 之间的 JSON 对象。"""
    raw = open(path, encoding='utf-8').read()
    start = raw.find('{')
    end = raw.rfind('}')
    if start < 0 or end <= start:
        raise ValueError('未找到 JSON 对象: ' + path)
    return json.loads(raw[start:end + 1])


def compact_text(text):
    """与 build_judge_samples.py 一致的紧凑规范化，用于 sample 血缘比对。"""
    if text is None:
        return ''
    s = str(text).replace('\r\n', '\n').replace('\r', '\n')
    lines = [ln.rstrip(' \t') for ln in s.split('\n')]
    return '\n'.join(ln for ln in lines if ln.strip() != '').strip()


def main():
    if not os.path.isdir(JUDGE):
        print('judge 目录不存在：%s' % JUDGE)
        sys.exit(1)

    files = sorted(
        f for f in glob.glob(os.path.join(JUDGE, '*.js'))
        if os.path.basename(f) != 'catalog.js'
    )
    errors = []
    disk = {}
    total_cases = 0
    source_count = {}

    for f in files:
        pid = os.path.basename(f)[:-3]
        try:
            cfg = load_json_object(f)
        except Exception as e:  # noqa: BLE001
            errors.append('%s: JSON 解析失败 %s' % (pid, e))
            continue

        if cfg.get('problemId') != pid:
            errors.append('%s: problemId=%r 与文件名不一致' % (pid, cfg.get('problemId')))
        q_path = os.path.join(QDIR, pid + '.js')
        if not os.path.exists(q_path):
            errors.append('%s: 对应题面分片 data/q/%s.js 不存在' % (pid, pid))
        q_samples = []
        if os.path.exists(q_path):
            try:
                q_unit = load_json_object(q_path)
                q_obj = q_unit.get('q') if isinstance(q_unit, dict) else None
                for s in (q_obj or {}).get('samples') or []:
                    if isinstance(s, dict):
                        q_samples.append((compact_text(s.get('in')), compact_text(s.get('out'))))
            except Exception as e:  # noqa: BLE001
                errors.append('%s: 题面分片解析失败 %s' % (pid, e))

        if cfg.get('kind') not in KINDS:
            errors.append('%s: kind 非法 %r' % (pid, cfg.get('kind')))

        langs = cfg.get('languages')
        if not isinstance(langs, list) or not langs:
            errors.append('%s: languages 必须是非空数组' % pid)
        elif any(l not in LANGUAGES for l in langs):
            errors.append('%s: languages 含非法值 %r' % (pid, langs))

        for key in ('totalScore', 'timeLimitMs', 'memLimitMb', 'version'):
            v = cfg.get(key)
            if not isinstance(v, int) or isinstance(v, bool) or v <= 0:
                errors.append('%s: %s 必须是正整数' % (pid, key))

        if cfg.get('scoring') not in SCORING:
            errors.append('%s: scoring 非法 %r' % (pid, cfg.get('scoring')))
        if cfg.get('checker') not in CHECKERS:
            errors.append('%s: checker 非法 %r' % (pid, cfg.get('checker')))

        cases = cfg.get('testCases')
        if not isinstance(cases, list) or not cases:
            errors.append('%s: testCases 必须是非空数组' % pid)
            continue

        ids = set()
        score_sum = 0
        for i, tc in enumerate(cases):
            where = '%s.testCases[%d]' % (pid, i)
            if not isinstance(tc, dict):
                errors.append('%s 必须是对象' % where)
                continue
            cid = tc.get('id')
            if not isinstance(cid, str) or not cid.strip():
                errors.append('%s.id 必须是非空字符串' % where)
            elif cid in ids:
                errors.append('%s.id 重复：%s' % (where, cid))
            else:
                ids.add(cid)

            if not isinstance(tc.get('input'), str):
                errors.append('%s.input 必须是字符串' % where)
            if not isinstance(tc.get('expected'), str):
                errors.append('%s.expected 必须是字符串' % where)

            sc = tc.get('score')
            if not isinstance(sc, (int, float)) or isinstance(sc, bool) or sc < 0:
                errors.append('%s.score 必须是非负数字' % where)
            else:
                score_sum += sc

            if not isinstance(tc.get('visible'), bool):
                errors.append('%s.visible 必须是布尔值' % where)
            if tc.get('kind') not in CASE_KINDS:
                errors.append('%s.kind 非法 %r' % (where, tc.get('kind')))
            if tc.get('source') not in SOURCES:
                errors.append('%s.source 非法 %r' % (where, tc.get('source')))
            if tc.get('source') == 'sample':
                if not q_samples:
                    errors.append('%s: source=sample 但 data/q/%s.js 无有效公开样例' % (where, pid))
                else:
                    pair = (compact_text(tc.get('input')), compact_text(tc.get('expected')))
                    if pair not in q_samples:
                        errors.append('%s: sample 用例与 data/q/%s.js 公开样例不同源（input/expected 不匹配）' % (where, pid))
            if tc.get('checker') is not None and tc.get('checker') not in CHECKERS:
                errors.append('%s.checker 非法' % where)
            tol = tc.get('tolerance')
            if tol is not None and (not isinstance(tol, (int, float)) or isinstance(tol, bool) or tol < 0):
                errors.append('%s.tolerance 必须是非负数字' % where)

        total = cfg.get('totalScore')
        if isinstance(total, int) and not isinstance(total, bool) and abs(score_sum - total) > 1e-9:
            errors.append('%s: 用例分值合计 %s != totalScore %s' % (pid, score_sum, total))

        total_cases += len(cases)
        for tc in cases:
            src = tc.get('source', '?')
            source_count[src] = source_count.get(src, 0) + 1

        disk[pid] = {
            'kind': cfg.get('kind'),
            'cases': len(cases),
            'totalScore': total,
        }
        print('%-10s %-12s %2d 用例 总分 %-4s 语言 %s' % (
            pid, cfg.get('kind'), len(cases), total, ','.join(langs or [])))

    # catalog.js 一致性
    cat_path = os.path.join(JUDGE, 'catalog.js')
    if os.path.exists(cat_path):
        try:
            cat = load_json_object(cat_path)
            cat_problems = {
                p['id']: p for p in cat.get('problems', [])
                if isinstance(p, dict) and p.get('id')
            }
            disk_ids = set(disk)
            cat_ids = set(cat_problems)
            for pid in sorted(disk_ids - cat_ids):
                errors.append('catalog 缺少分片条目：%s' % pid)
            for pid in sorted(cat_ids - disk_ids):
                errors.append('catalog 含无分片条目：%s' % pid)
            for pid in sorted(disk_ids & cat_ids):
                e = disk[pid]
                c = cat_problems[pid]
                if c.get('cases') != e['cases']:
                    errors.append('%s: catalog.cases=%s 与磁盘 %s 不一致' % (pid, c.get('cases'), e['cases']))
                if c.get('totalScore') != e['totalScore']:
                    errors.append('%s: catalog.totalScore=%s 与磁盘 %s 不一致' % (pid, c.get('totalScore'), e['totalScore']))
                for field in ('title', 'src', 'kind', 'source', 'updatedAt'):
                    if c.get(field) in (None, ''):
                        errors.append('catalog 条目 %s 缺字段 %s' % (pid, field))
        except Exception as e:  # noqa: BLE001
            errors.append('catalog.js 解析失败：%s' % e)
    else:
        errors.append('缺少 catalog.js 索引')

    catalog_all = os.path.join(DATA, 'catalog.js')
    total_problems = None
    if os.path.exists(catalog_all):
        try:
            total_problems = len(load_json_object(catalog_all).get('problems') or [])
        except Exception:  # noqa: BLE001
            total_problems = None

    print('\n--- 汇总 ---')
    print('judge 分片 %d 个，测试点 %d 个，来源分布 %s' % (len(files), total_cases, source_count))
    if total_problems:
        print('覆盖率：judge 分片 %d / 题库 %d（%.1f%%）' % (len(files), total_problems, 100.0 * len(files) / total_problems))
    if errors:
        print('\n发现 %d 个问题：' % len(errors))
        for e in errors:
            print('  - ' + e)
        print('\n结论：未通过')
        sys.exit(1)
    print('\n结论：全部通过')
    sys.exit(0)


if __name__ == '__main__':
    main()
