# -*- coding: utf-8 -*-
"""从 data/q/<id>.js 的公开 samples 生成/更新 data/judge/<id>.js 分点评测分片。

原则（与 docs/judge-overhaul-plan.md 阶段 5 一致）：
- 只导入题面真实公开样例，不编造期望输出；自造边界用例需由可运行参考解生成（gen_judge_cases.py，后续）。
- 已存在且含非 sample 用例（generated/manual/authorized）的分片默认跳过，保护手工成果；
  纯 sample 分片可用 --refresh 按最新 q 重建。
- 分值：n 个样例均分 100，整数权重（前 rem 个点 +1），合计严格等于 totalScore=100。
- 浮点输出题（题面含实数/误差/精度线索）自动采用 numeric checker（引擎默认 1e-6 容差，练习口径）；其余默认 whitespace。
- hasAnswer=true 且无样例的结果填空题：q 分片不含答案数据，跳过（严禁编造），待授权/人工录入。

用法：
  python build_judge_samples.py --ids 1882,lq1608
  python build_judge_samples.py --all --limit 12 --dry-run
  python build_judge_samples.py --all            # 新建缺失分片，已存在/含手工点跳过
  python build_judge_samples.py --refresh --all # 重建纯 sample 分片（含手工点仍保护）
  python build_judge_samples.py --catalog-only  # 仅重建 data/judge/catalog.js
"""
import argparse
import datetime
import json
import pathlib
import re
import sys

DATA = pathlib.Path(__file__).resolve().parents[2] / 'data'
Q_DIR = DATA / 'q'
JUDGE_DIR = DATA / 'judge'

JUDGE_LANGS = ['cpp', 'c', 'java', 'python']
# 浮点输出强信号：只在“输出格式”段或明确“输出实数/浮点数”时判定，避免题面描述里的“小数/精度”误伤整数题。
FLOAT_RE = re.compile(
    r'实数|浮点数|浮点|保留\s*[0-9一二三四五六七八九十]+\s*位(?:小数|有效数字)?|小数点后|误差|精度|double|float|%\.?\d*f'
)
# 题型排除信号（与 web/src/data/lq.ts 的 RESULT_FILL_RE / CODE_FILL_RE 对齐）。
# 沐子要求：选择/填空不进代码分点评测，改走答案展示；代码补全填空同属填空，默认排除。
RESULT_FILL_RE = re.compile(r'本题为填空题|结果填空|只需要算出结果|算出结果后|在提交答案时只填写|只填写这个')
CODE_FILL_RE = re.compile(r'代码补全填空|代码填空|补全[^。\n]{0,8}(源代码|代码)|填写代码|填入代码')
CHOICE_RE = re.compile(r'本题为选择题|本题为单选题|本题为多选题|单选题|多选题|以下选项中选择')


def read_jsonp(path, head):
    """读取 window.XXX = {...}; 形式的 JSONP 分片。"""
    text = path.read_text(encoding='utf-8').strip()
    at = text.find(head)
    if at < 0:
        raise ValueError('%s 中没有 %s' % (path.name, head))
    body = text[text.index('=', at) + 1:].rstrip().rstrip(';')
    return json.loads(body)


def load_shard(path):
    raw = path.read_text(encoding='utf-8')
    return json.loads(raw[raw.find('{'):raw.rfind('}') + 1])


def compact(text):
    """紧凑规范化：CRLF->LF、去每行尾部空白、删除纯空白行、去首尾空白。

    蓝桥标准输入以空白分隔 token，排版空行无语义；比前端 whitespace checker 更激进，
    仅用于生成器落盘与 sample 血缘校验，不替代运行时判题的 normalizeWhitespace。
    """
    if text is None:
        return ''
    s = str(text).replace('\r\n', '\n').replace('\r', '\n')
    lines = [ln.rstrip(' \t') for ln in s.split('\n')]
    lines = [ln for ln in lines if ln.strip() != '']
    return '\n'.join(lines).strip()


def parse_ms(value):
    if not value:
        return None
    m = re.search(r'([\d.]+)\s*(ms|s)\b', str(value).lower())
    if not m:
        return None
    x = float(m.group(1))
    return int(round(x if m.group(2) == 'ms' else x * 1000))


def parse_mb(value):
    if not value:
        return None
    m = re.search(r'([\d.]+)\s*(gb|mb|m)\b', str(value).lower())
    if not m:
        return None
    x = float(m.group(1))
    return int(round(x * 1024 if m.group(2) == 'gb' else x))


def valid_samples(q):
    out = []
    for s in q.get('samples') or []:
        if isinstance(s, dict) and compact(s.get('in')) and compact(s.get('out')):
            out.append(s)
    return out


def classify(pid, q, default_checker='whitespace'):
    """返回 (status, payload, checker)。

    ok 时 payload 为 samples 列表、checker 为该题 checker；
    skip_* 时 payload 为原因字符串、checker 为 None。
    选择/填空优先显式排除（不进代码分点）；浮点题自动 numeric 容差兜底。
    """
    samples = valid_samples(q)
    text = '\n'.join([str(q.get('title', ''))] +
                     [str(s.get('md', '')) for s in q.get('sections', []) if isinstance(s, dict)])
    if CHOICE_RE.search(text):
        return 'skip_choice', '选择题不做代码分点，走答案展示', None
    if CODE_FILL_RE.search(text):
        return 'skip_code_fill', '代码补全填空题排除出代码分点（前端已有补全运行框架）', None
    if RESULT_FILL_RE.search(text):
        return 'skip_result_fill', '结果填空题排除出代码分点（答案需数据源，禁止编造）', None
    if not samples:
        if q.get('hasAnswer') is True:
            return 'skip_fill', '无样例且 hasAnswer 的填空/结果题，q 分片无答案字段', None
        return 'skip_nosample', '无有效公开样例', None
    out_blob = '\n'.join(
        str(sec.get('md', '')) for sec in q.get('sections', [])
        if isinstance(sec, dict) and '输出' in str(sec.get('h', ''))
    )
    desc_blob = ' '.join(
        str(sec.get('md', '')) for sec in q.get('sections', []) if isinstance(sec, dict)
    )
    if FLOAT_RE.search(out_blob) or re.search(r'输出[^。\n]{0,12}(?:实数|浮点数|小数)', desc_blob):
        return 'ok', samples, 'numeric'
    return 'ok', samples, default_checker


def build_config(pid, q, samples, langs, checker, today, version=1):
    n = len(samples)
    base = 100 // n
    rem = 100 - base * n
    cases = []
    for i, s in enumerate(samples):
        cases.append({
            'id': 'sample-%d' % (i + 1),
            'input': compact(s.get('in')),
            'expected': compact(s.get('out')),
            'score': base + (1 if i < rem else 0),
            'visible': True,
            'kind': 'sample',
            'source': 'sample',
        })
    note = (
        '由 build_judge_samples.py 从题面公开样例自动导入（%d 个样例，合计 100 分，样例均分）。'
        '本站练习用例，非蓝桥官方隐藏评测数据，分值为练习口径；自造/授权用例待补充。题源 %s。'
    ) % (n, q.get('src', '?'))
    if checker == 'numeric':
        note += ' 浮点题采用 numeric 容差比对（默认相对/绝对容差 1e-6，练习口径，非官方误差标准）。'
    return {
        'problemId': pid,
        'kind': 'program',
        'languages': langs,
        'totalScore': 100,
        'scoring': 'sum',
        'timeLimitMs': parse_ms(q.get('timeLimit')) or 1000,
        'memLimitMb': parse_mb(q.get('memLimit')) or 128,
        'checker': checker,
        'version': version,
        'note': note,
        'testCases': cases,
    }


def write_shard(path, cfg):
    body = json.dumps(cfg, ensure_ascii=False, indent=2)
    header = (
        '// 蓝桥真题分点评测分片（自动生成）。sample 段由 build_judge_samples.py 维护；\n'
        '// 手工补充的 generated/manual/authorized 用例请保留，脚本默认不覆盖含手工点的分片。\n'
    )
    path.write_text(header + 'window.LQ_JUDGE_%s = %s;\n' % (cfg['problemId'], body), encoding='utf-8')


def derive_source(cases):
    srcs = sorted({str(c.get('source', '?')) for c in cases})
    if srcs == ['sample']:
        return 'sample'
    if 'sample' in srcs:
        return 'sample+' + '+'.join(s for s in srcs if s != 'sample')
    return '+'.join(srcs)


def build_catalog(q_dir, judge_dir, today):
    entries = []
    for f in sorted(judge_dir.glob('*.js')):
        if f.name == 'catalog.js':
            continue
        cfg = load_shard(f)
        pid = str(cfg.get('problemId') or f.stem)
        title, src = '', ''
        qf = q_dir / (pid + '.js')
        if qf.exists():
            try:
                q = read_jsonp(qf, 'window.LQ_ONE').get('q') or {}
                title, src = q.get('title', ''), q.get('src', '')
            except Exception:  # noqa: BLE001
                pass
        cases = cfg.get('testCases') or []
        entries.append({
            'id': pid,
            'title': title,
            'src': src,
            'kind': cfg.get('kind', 'program'),
            'cases': len(cases),
            'totalScore': cfg.get('totalScore', 100),
            'source': derive_source(cases),
            'updatedAt': today,
        })
    entries.sort(key=lambda e: e['id'])
    catalog = {'generated': today, 'problems': entries}
    out = judge_dir / 'catalog.js'
    out.write_text(
        '// 由 build_judge_samples.py 自动重建；check_judge.py 校验与磁盘分片一致。\n'
        'window.LQ_JUDGE_CATALOG = %s;\n' % json.dumps(catalog, ensure_ascii=False, indent=2),
        encoding='utf-8',
    )
    return entries


def main():
    ap = argparse.ArgumentParser(description='从公开样例生成蓝桥分点评测分片')
    ap.add_argument('--ids', help='逗号分隔的题目 id 列表（显式指定，不受 --limit 限制）')
    ap.add_argument('--all', action='store_true', help='扫描 data/q 全部题目')
    ap.add_argument('--limit', type=int, default=0, help='--all 时最多新建/刷新的题数（按样例数降序）')
    ap.add_argument('--dry-run', action='store_true', help='只打印计划，不写文件')
    ap.add_argument('--refresh', action='store_true', help='重建纯 sample 分片（含手工点仍保护跳过）')
    ap.add_argument('--catalog-only', action='store_true', help='仅重建 catalog.js')
    ap.add_argument('--langs', default=','.join(JUDGE_LANGS), help='逗号分隔语言，默认 cpp,c,java,python')
    ap.add_argument('--checker', default='whitespace', choices=['exact', 'whitespace', 'numeric', 'tokenset'])
    ap.add_argument('--date', default=datetime.date.today().isoformat(), help='catalog 日期（可复现）')
    ap.add_argument('--verbose', action='store_true', help='打印每个跳过原因（默认只汇总）')
    args = ap.parse_args()
    show_skip = args.verbose or bool(args.ids)

    JUDGE_DIR.mkdir(parents=True, exist_ok=True)
    langs = [x.strip() for x in args.langs.split(',') if x.strip()]
    bad = [x for x in langs if x not in JUDGE_LANGS]
    if bad:
        sys.exit('非法语言：%s（可选 %s）' % (','.join(bad), ','.join(JUDGE_LANGS)))

    if args.catalog_only:
        entries = build_catalog(Q_DIR, JUDGE_DIR, args.date)
        print('catalog 重建：%d 个分片 -> %s' % (len(entries), JUDGE_DIR / 'catalog.js'))
        return

    if not args.ids and not args.all:
        sys.exit('请指定 --ids a,b,c 或 --all（可用 --dry-run 先预览）')

    if args.ids:
        wanted = [x.strip() for x in args.ids.split(',') if x.strip()]
        q_files = [Q_DIR / (pid + '.js') for pid in wanted]
    else:
        q_files = sorted(Q_DIR.glob('*.js'))

    stats = {'create': 0, 'refresh': 0, 'skip_exists': 0, 'skip_manual': 0,
             'skip_result_fill': 0, 'skip_code_fill': 0, 'skip_choice': 0,
             'skip_fill': 0, 'skip_nosample': 0, 'skip_float': 0, 'numeric': 0, 'error': 0}
    candidates = []
    plans = []

    for qf in q_files:
        pid = qf.stem
        if not qf.exists():
            stats['error'] += 1
            print('[error] %s: 题面分片不存在' % pid)
            continue
        try:
            q = read_jsonp(qf, 'window.LQ_ONE').get('q') or {}
        except Exception as e:  # noqa: BLE001
            stats['error'] += 1
            print('[error] %s: 解析失败 %s' % (pid, e))
            continue

        status, payload, checker = classify(pid, q, args.checker)
        if status != 'ok':
            stats[status] += 1
            if show_skip:
                print('[skip:%s] %s %s' % (status, pid, payload))
            continue

        samples = payload
        target = JUDGE_DIR / (pid + '.js')
        action = 'create'
        version = 1
        if target.exists():
            try:
                old = load_shard(target)
            except Exception as e:  # noqa: BLE001
                stats['error'] += 1
                print('[error] %s: 现有分片解析失败 %s' % (pid, e))
                continue
            old_cases = old.get('testCases') or []
            has_manual = any(str(c.get('source', '')) != 'sample' for c in old_cases)
            if has_manual:
                stats['skip_manual'] += 1
                if show_skip:
                    print('[skip:manual] %s 含 generated/manual/authorized 用例，保护不覆盖' % pid)
                continue
            if not args.refresh:
                stats['skip_exists'] += 1
                if show_skip:
                    print('[skip:exists] %s 已有纯 sample 分片（加 --refresh 可重建）' % pid)
                continue
            action = 'refresh'
            version = int(old.get('version', 1)) + 1

        candidates.append((pid, len(samples), action, version, q, samples, checker))

    # --all --limit：按样例数降序、id 升序取前 N；--ids 显式列表不受限。
    if args.all and args.limit > 0:
        candidates.sort(key=lambda c: (-c[1], c[0]))
        candidates = candidates[:args.limit]

    for pid, n, action, version, q, samples, checker in candidates:
        if checker == 'numeric':
            stats['numeric'] += 1
        cfg = build_config(pid, q, samples, langs, checker, args.date, version)
        plans.append((pid, action, n))
        if args.dry_run:
            print('[dry-run:%s] %s %d 个样例 -> 100 分（%s）' % (action, pid, n, ','.join(langs)))
            continue
        write_shard(JUDGE_DIR / (pid + '.js'), cfg)
        stats[action] += 1
        print('[%s] %s %d 个样例，总分 100，checker=%s' % (action, pid, n, checker))

    total_q = len(list(Q_DIR.glob('*.js')))
    print('\n--- 汇总（%s）---' % ('dry-run 预览，未写文件' if args.dry_run else '已落盘'))
    print('新建 %d，刷新 %d，已存在跳过 %d，手工保护跳过 %d' % (
        stats['create'], stats['refresh'], stats['skip_exists'], stats['skip_manual']))
    print('排除：结果填空 %d，代码补全 %d，选择 %d，兜底填空 %d，无样例 %d，错误 %d；numeric 浮点兜底 %d' % (
        stats['skip_result_fill'], stats['skip_code_fill'], stats['skip_choice'],
        stats['skip_fill'], stats['skip_nosample'], stats['error'], stats['numeric']))
    if args.dry_run:
        print('[dry-run] 计划 %d 个分片；去掉 --dry-run 执行落盘。' % len(plans))
    else:
        entries = build_catalog(Q_DIR, JUDGE_DIR, args.date)
        print('judge 分片 %d / q 分片 %d，覆盖率 %.1f%%' % (
            len(entries), total_q, 100.0 * len(entries) / max(total_q, 1)))


if __name__ == '__main__':
    main()
