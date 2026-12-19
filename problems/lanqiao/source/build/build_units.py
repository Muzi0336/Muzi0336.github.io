"""把整年分片拆成单题分片：题目页只取自己那一道题。

输入（已提交的数据）：
  data/catalog.js      window.LQ_CATALOG={...}      全部题目元数据与试卷
  data/p-<年份>.js      window.LQ_PAGES["<年份>"]={id: 题面}
输出：
  data/q/<id>.js        window.LQ_ONE={id,q,nav}     单题题面 + 上下题导航

单题文件里带 pos/total/prev/next，所以题目页不再需要 catalog.js，
也不用为了看一道题下载整年分片。回退逻辑留在 exam.js：单题文件缺失
时仍走 catalog + 年分片的老路。

用法：python problems/lanqiao/source/build/build_units.py
"""

import json
import pathlib
import re
import sys

DATA = pathlib.Path(__file__).resolve().parents[2] / 'data'
UNIT_DIR = DATA / 'q'


def read_jsonp(path: pathlib.Path, head: str):
    text = path.read_text(encoding='utf-8').strip()
    at = text.find(head)
    if at < 0:
        raise SystemExit('%s 里没有 %s' % (path.name, head))
    body = text[text.index('=', at) + 1:].rstrip().rstrip(';')
    return json.loads(body)


def num_key(pid: str) -> str:
    return re.sub(r'\D', '', str(pid)).rjust(6, '0') or '0'


def sort_key(problem):
    # 与 problem.html 里的排序保持一致：Dotcpp 在前，其余按题号数字
    return (0 if problem.get('src') == 'dotcpp' else 1, num_key(problem['id']), problem['id'])


def nav_of(items, pid):
    at = next((i for i, p in enumerate(items) if p['id'] == pid), None)
    if at is None:
        return None
    prev = items[at - 1] if at > 0 else None
    nxt = items[at + 1] if at + 1 < len(items) else None
    return {
        'pos': at + 1,
        'total': len(items),
        'prev': [prev['id'], prev['title']] if prev else None,
        'next': [nxt['id'], nxt['title']] if nxt else None,
    }


def main():
    catalog = read_jsonp(DATA / 'catalog.js', 'window.LQ_CATALOG')
    problems = catalog.get('problems') or []
    papers = {p['id']: p for p in (catalog.get('papers') or [])}
    meta = {p['id']: p for p in problems}

    # 年份分片
    shards = {}
    for path in sorted(DATA.glob('p-*.js')):
        text = path.read_text(encoding='utf-8').strip()
        at = text.find('window.LQ_PAGES[')
        if at < 0:
            continue
        eq = text.index(']', at)
        key = json.loads(text[text.index('[', at) + 1:eq])
        shards[key] = read_jsonp(path, 'window.LQ_PAGES[')

    # 年份 -> 排序后的题目列表；试卷 -> 题目列表
    year_items, paper_items = {}, {}
    for pid, m in meta.items():
        year_items.setdefault(m.get('year') or '其他', []).append(m)
        for paper_id in m.get('papers') or []:
            paper_items.setdefault(paper_id, []).append(m)
    for bucket in year_items.values():
        bucket.sort(key=sort_key)
    for bucket in paper_items.values():
        bucket.sort(key=sort_key)

    full = {}
    for key, obj in shards.items():
        for pid, q in obj.items():
            full.setdefault(pid, {}).update(q)

    UNIT_DIR.mkdir(parents=True, exist_ok=True)
    for old in UNIT_DIR.glob('*.js'):
        old.unlink()

    written, total = 0, 0
    for pid, m in meta.items():
        q = full.get(pid)
        if not q:
            continue
        year = m.get('year') or '其他'
        nav = {'year': dict(nav_of(year_items.get(year) or [], pid) or {}, year=year), 'papers': {}}
        for paper_id in m.get('papers') or []:
            entry = nav_of(paper_items.get(paper_id) or [], pid)
            if entry:
                entry['title'] = (papers.get(paper_id) or {}).get('title') or paper_id
                nav['papers'][paper_id] = entry
        unit = {'id': pid, 'generated': catalog.get('generated') or '', 'q': q, 'nav': nav}
        blob = json.dumps(unit, ensure_ascii=False, separators=(',', ':'))
        (UNIT_DIR / ('%s.js' % pid)).write_text('window.LQ_ONE=%s;\n' % blob, encoding='utf-8')
        written += 1
        total += len(blob.encode('utf-8'))

    print('单题分片 %d 个，合计 %.2f MB，平均 %.1f KB' % (written, total / 1048576, total / max(written, 1) / 1024))
    if not written:
        sys.exit('没有写出任何单题分片，检查 data/ 下的 catalog.js 与 p-*.js')


if __name__ == '__main__':
    main()
