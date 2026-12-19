# -*- coding: utf-8 -*-
"""Build a multi-sheet Excel backup of all useful contest data sources."""
import json, os, re, sys
from collections import defaultdict
from datetime import datetime
from urllib.parse import urlparse
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'data', 'contest-sources-backup.xlsx')
ARCHIVE_DIR = os.path.join(ROOT, 'assets', 'notices', 'archive')
CONTEST_DIR = os.path.join(ROOT, 'assets', 'contests')
MD_RE = re.compile(r'```json notice-archive\r?\n([\s\S]*?)\r?\n```')
DATE_FIELDS = ['at', 'start', 'end', 'date']

with open(os.path.join(ROOT, 'assets', 'notices', 'index.json'), encoding='utf-8') as f:
    index = json.load(f)
contest_order = [x['id'] for x in index['contests']]

contest_rows = {}
contest_index = {}
def link_href(value):
    return value.get('href', '') if isinstance(value, dict) else (value if isinstance(value, str) else '')

def link_label(value):
    return value.get('label', '') if isinstance(value, dict) else ''

for cid in contest_order:
    with open(os.path.join(CONTEST_DIR, cid + '.json'), encoding='utf-8') as f:
        raw = json.load(f)
    with open(os.path.join(ROOT, 'assets', 'notices', 'index', 'contests', cid + '.json'), encoding='utf-8') as f:
        pub = json.load(f)
    contest_rows[cid] = raw
    contest_index[cid] = pub

contests = {}
for cid in contest_order:
    raw = contest_rows[cid]
    pub = contest_index[cid]
    contests[cid] = {
        'id': cid,
        'name': raw.get('name') or pub.get('name') or cid,
        'entry': link_href(raw.get('entry')) or link_href(pub.get('entry')) or '',
        'entry_label': link_label(raw.get('entry')) or link_label(pub.get('entry')) or '',
        'source_label': link_label(raw.get('source')) or '',
        'source_href': link_href(raw.get('source')) or '',
        'status': raw.get('status') or pub.get('status') or '',
        'summary': raw.get('summary') or pub.get('summary') or '',
        'tracks': pub.get('tracks') or [],
        'phases': 0, 'dated': 0, 'text': 0, 'hosts': set(), 'kinds': defaultdict(int),
        'participating_notices': set(), 'tracks_with_data': set(), 'years': set(),
        'min_date': '', 'max_date': '',
    }

notices = []
for fn in sorted(os.listdir(ARCHIVE_DIR)):
    if not fn.endswith('.md'):
        continue
    with open(os.path.join(ARCHIVE_DIR, fn), encoding='utf-8') as f:
        text = f.read()
    m = MD_RE.search(text)
    if not m:
        continue
    record = json.loads(m.group(1))
    rev = record['revisions'][record['currentRevision'] - 1]
    phases = [p for p in (rev.get('phases') or []) if p.get('status') == 'active']
    if not phases:
        continue
    cid = phases[0]['contestId']
    c = contests.setdefault(cid, {
        'id': cid, 'name': cid, 'entry': '', 'entry_label': '', 'source_label': '', 'source_href': '', 'status': '', 'summary': '', 'tracks': [],
        'phases': 0, 'dated': 0, 'text': 0, 'hosts': set(), 'kinds': defaultdict(int), 'participating_notices': set(), 'tracks_with_data': set(), 'years': set(), 'min_date': '', 'max_date': '',
    })
    n_hosts = set(); n_kinds = defaultdict(int); n_tracks = []; n_locs = []; n_years = set(); n_dates = []
    for p in phases:
        c['phases'] += 1
        c['participating_notices'].add(record['id'])
        c['tracks_with_data'].add(p['trackId'])
        c['kinds'][p['evidence']['kind']] += 1
        n_kinds[p['evidence']['kind']] += 1
        loc = str(p['evidence']['locator']).strip()
        if loc and loc not in n_locs:
            n_locs.append(loc)
        try:
            host = urlparse(loc).hostname
            host = host[4:] if host and host.startswith('www.') else host
            host = host or '内置参考资料(contest-catalog.js)'
        except Exception:
            host = '内置参考资料(contest-catalog.js)'
        c['hosts'].add(host)
        n_hosts.add(host)
        if p['trackId'] not in n_tracks:
            n_tracks.append(p['trackId'])
        d = next((p[f] for f in DATE_FIELDS if p.get(f)), '')
        if d:
            c['dated'] += 1
            n_dates.append(str(d)[:10])
            if not c['min_date'] or str(d)[:10] < c['min_date']:
                c['min_date'] = str(d)[:10]
            if not c['max_date'] or str(d)[:10] > c['max_date']:
                c['max_date'] = str(d)[:10]
        else:
            c['text'] += 1
        years_here = set(re.findall(r'20\d{2}', ' '.join(str(p.get(k, '')) for k in ['start', 'end', 'at', 'date', 'text', 'label'])))
        c['years'] |= years_here
        n_years |= years_here
    track_names = {t['id']: t.get('name', t['id']) for t in c['tracks']}
    notices.append({
        'contestId': cid,
        'noticeId': record['id'],
        'title': rev.get('title') or '',
        'url': rev.get('url') or '',
        'sourceTitle': (record.get('source') or {}).get('title') or '',
        'sourceUrl': (record.get('source') or {}).get('url') or '',
        'publishedAt': rev.get('publishedAt') or '',
        'status': rev.get('status') or '',
        'phaseCount': len(phases),
        'dated': len([1 for p in phases if any(p.get(f) for f in DATE_FIELDS)]),
        'text': len([1 for p in phases if not any(p.get(f) for f in DATE_FIELDS)]),
        'kinds': dict(sorted(n_kinds.items())),
        'tracks': [(p['trackId'], track_names.get(p['trackId'], p['trackId'])) for p in phases],
        'trackIds': n_tracks,
        'trackNames': [track_names.get(t, t) for t in n_tracks],
        'hosts': sorted(n_hosts),
        'locators': n_locs,
        'years': sorted(n_years),
        'minDate': min(n_dates) if n_dates else '',
        'maxDate': max(n_dates) if n_dates else '',
        'reviewReason': rev.get('reviewReason') or '',
    })

# De-duplicate notice tracks preserving order
for n in notices:
    seen = set(); uniq = []
    for tid, tname in n['tracks']:
        if tid not in seen:
            seen.add(tid); uniq.append((tid, tname))
    n['tracks'] = uniq

SECONDARY = {
    'huawei-ict-2026': '不能保证全自动：中国赛详细时间为高校转发的组委会安排（全球总决赛有华为官方手册），下一年需回主办方或人工复核。',
    'catalog-analysis-2023-main-011': '部分依赖承办校新闻与官方 OCR 通知，建议年度人工复核。',
    'catalog-analysis-2023-observation-011': '组委会章程 PDF 的高校官网镜像，非主办方列表，需人工或搜索补录。',
    'catalog-analysis-2023-observation-024': '组委会红头文件的高校官网镜像，需人工或搜索补录。',
    'catalog-hebei-2026-003': '河北赛区时间依赖承办校官方报道，组委会主通知可自动，赛区时间需人工复核。',
    'catalog-hebei-2026-004': '仅省级决赛承办校官方报道，无公开报名/初赛通知全文，需人工补录。',
    'catalog-hebei-2026-007': '仅高校转发的组委会通知 PDF，需人工或搜索补录。',
    'catalog-hebei-2026-028': '实施方案与获奖公布依赖高校官网转发或报道，需人工复核。',
}
NO_DATA_NOTE = {
    'challenge-cup': '第二十届全国竞赛通知尚未发布，全国统一赛程待官方公布。',
    'catalog-analysis-2023-main-074': '缺组委会原始赛程原文，只有第三方转载线索，未写入确定时间。',
}
CATEGORY = {}
for cid, c in contests.items():
    if c['phases'] == 0:
        CATEGORY[cid] = '无有用时间数据'
    elif cid in SECONDARY:
        CATEGORY[cid] = 'C 高校转发/镜像'
    elif any(k in ('official-document', 'official-image', 'ocr') for k in c['kinds']):
        CATEGORY[cid] = 'B 官方页面/官方附件'
    else:
        CATEGORY[cid] = 'A 官方网页/结构化'
assert sum(1 for _ in CATEGORY.values()) == len(contests)

def repeat_text(cid):
    cat = CATEGORY[cid]
    if cat.startswith('A'):
        return '可年度重复获取：官方网页或结构化源；每年需更新年份与解析规则。'
    if cat.startswith('B'):
        return '可年度重复获取但维护更重：需下载官方附件、解析/OCR/图片核读并人工复核。'
    if cat.startswith('C'):
        return SECONDARY[cid]
    return NO_DATA_NOTE[cid]

def outlook(cid):
    cat = CATEGORY[cid]
    if cat.startswith('A'): return '适合年度自动采集'
    if cat.startswith('B'): return '可自动采集，需附件/OCR 管线'
    if cat.startswith('C'): return '仅适合半自动/人工复核'
    return '待官方发布后再配置'

def kinds_text(d):
    return '；'.join(f'{k}:{int(d[k])}' for k in sorted(d))

# ---------- Styles ----------
HEADER_FILL = PatternFill('solid', fgColor='1F4E78')
HEADER_FONT = Font(name='Microsoft YaHei', color='FFFFFF', bold=True, size=11)
BODY_FONT = Font(name='Microsoft YaHei', size=10)
TITLE_FONT = Font(name='Microsoft YaHei', size=14, bold=True, color='1F4E78')
SECTION_FONT = Font(name='Microsoft YaHei', size=11, bold=True, color='1F4E78')
THIN = Side(style='thin', color='D9E2F3')
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
ALT_FILL = PatternFill('solid', fgColor='EEF4FB')
CAT_FILL = {
    'A': PatternFill('solid', fgColor='E2EFDA'),
    'B': PatternFill('solid', fgColor='FFF2CC'),
    'C': PatternFill('solid', fgColor='FCE4D6'),
    'N': PatternFill('solid', fgColor='EDEDED'),
}

wb = Workbook()
ws = wb.active
ws.title = '说明'
ws.column_dimensions['A'].width = 24
ws.column_dimensions['B'].width = 112
ws['A1'] = '赛事有用数据源备份表'
ws['A1'].font = TITLE_FONT
ws.merge_cells('A1:B1')
ws['A1'].alignment = Alignment(horizontal='center')
rows_info = [
    ('生成时间', '2026-12-19（Asia/Shanghai）'),
    ('备份范围', f'有用数据：{len(contests)} 项赛事的有效赛道配置，以及进入公开时间线的 {len(notices)} 条公告、{sum(c["phases"] for c in contests.values())} 个 active 阶段、{sum(len(c["tracks"]) for c in contests.values())} 条赛道（{sum(len(c["tracks_with_data"]) for c in contests.values())} 条有可见阶段）。'),
    ('真相源', 'assets/contests/*.json（人工赛事配置）、assets/notices/archive/*.md（公告证据真源）、assets/notices/index.json 及 index/**（派生索引）。本工作簿是数据源地址与分类的备份，不改写真相源。'),
    ('工作簿结构', f'「赛事数据源总览」每赛事一行，共 {len(contests)} 行；「公告证据明细」每条有用公告一行，共 {len(notices)} 行；「证据链接清单」每个赛事+证据定位 URL 一行；「来源域名汇总」每个来源域名一行。'),
    ('数据源定义', '指 active 阶段 evidence.locator 指向的官网公告页、官方附件/PDF/图片、结构化接口或公告档案内部定位；已删去无 active 阶段、未进入公开时间线的记录。'),
    ('A 类：官方网页/结构化', f'{sum(1 for v in CATEGORY.values() if v.startswith("A"))} 项。组委会/主办方官网、官网公开 JSON、官方赛事平台 HTML。可年度重复获取，但每年需更新年份、栏目地址与解析规则，官网改版时要维护。'),
    ('B 类：官方页面/官方附件', f'{sum(1 for v in CATEGORY.values() if v.startswith("B"))} 项。官方通知 PDF/DOCX、扫描盖章件、官网图片或 OCR；可年度重复获取，但需“发现通知→下载附件→解析/OCR→人工复核”，维护更重。'),
    ('C 类：高校转发/镜像', f'{sum(1 for v in CATEGORY.values() if v.startswith("C"))} 项。依赖高校转发的组委会通知、承办校新闻稿或高校官网镜像；不能保证每年自动获取，应回主办方官网或人工补录。'),
    ('无有用时间数据', f'{sum(1 for v in CATEGORY.values() if v.startswith("无"))} 项：挑战杯第二十届全国赛通知尚未发布。'),
    ('年度复用结论', 'A/B 类从来源上可以每年获取但并非“配置一次永久有效”；C 类不能保证全自动；目前多数新增数据为人工检索和附件核读，要年度自动需按分类配置与维护解析器。'),
    ('判断性质', '来源与年度复用性判断基于 2026-12-19 的 URL 结构、证据形态、是否官方域名及页面类型；未实测下一年度页面是否改版。'),
    ('配套报告', 'docs/contest-source-audit.md 有人工可读的分类说明与逐赛事表。'),
]
for i, (k, v) in enumerate(rows_info, start=3):
    ws.cell(i, 1, k).font = SECTION_FONT
    ws.cell(i, 1).fill = PatternFill('solid', fgColor='D9EAF7')
    ws.cell(i, 1).alignment = Alignment(vertical='top', wrap_text=True)
    ws.cell(i, 1).border = BORDER
    ws.cell(i, 2, v).font = BODY_FONT
    ws.cell(i, 2).alignment = Alignment(vertical='top', wrap_text=True)
    ws.cell(i, 2).border = BORDER
    ws.row_dimensions[i].height = 48 if len(v) > 70 else 30
# classification legend below
start = len(rows_info) + 5
ws.cell(start, 1, '分类').font = SECTION_FONT
ws.cell(start, 2, '年度可重复获取判断').font = SECTION_FONT
for j, (k, v, fill) in enumerate([
    ('A 官方网页/结构化', '可年度重复获取（需年度更新解析规则）', CAT_FILL['A']),
    ('B 官方页面/官方附件', '可年度重复获取但需附件解析、OCR/图片核读与人工复核', CAT_FILL['B']),
    ('C 高校转发/镜像', '不能保证每年自动获取，需人工补录或回主办方官网', CAT_FILL['C']),
    ('无有用时间数据', '官方尚未发布可用阶段，发布后再配置', CAT_FILL['N']),
], start=start + 1):
    ws.cell(j, 1, k).font = BODY_FONT; ws.cell(j, 1).fill = fill; ws.cell(j, 1).border = BORDER
    ws.cell(j, 2, v).font = BODY_FONT; ws.cell(j, 2).border = BORDER
ws.freeze_panes = 'A2'

def style_sheet(ws, headers, widths, table_name, wrap_cols=None):
    wrap_cols = set(wrap_cols or [])
    for c, h in enumerate(headers, 1):
        cell = ws.cell(1, c, h)
        cell.fill = HEADER_FILL; cell.font = HEADER_FONT; cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); cell.border = BORDER
        ws.column_dimensions[get_column_letter(c)].width = widths[c - 1]
    ws.row_dimensions[1].height = 30
    for r in range(2, ws.max_row + 1):
        for c in range(1, len(headers) + 1):
            cell = ws.cell(r, c)
            cell.font = BODY_FONT
            cell.border = BORDER
            cell.alignment = Alignment(vertical='top', wrap_text=(c in wrap_cols), horizontal='left')
            if r % 2 == 0:
                cell.fill = ALT_FILL
    ws.freeze_panes = 'C2' if len(headers) > 3 else 'A2'
    ref = f'A1:{get_column_letter(len(headers))}{ws.max_row}'
    tab = Table(displayName=table_name, ref=ref)
    tab.tableStyleInfo = TableStyleInfo(name='TableStyleMedium2', showFirstColumn=False, showLastColumn=False, showRowStripes=True, showColumnStripes=False)
    ws.add_table(tab)
    ws.auto_filter.ref = ref

# ---------- Sheet: contest overview ----------
ws2 = wb.create_sheet('赛事数据源总览')
headers2 = ['赛事ID', '赛事名称', '官网/入口链接', '官网/入口说明', '配置状态', '赛道总数', '有数据赛道数', '有用公告数', 'active阶段数', '带日期节点数', '文字阶段数', '涉及年份', '证据类型统计', '主要数据源域名', '数据源分类', '年度可重复获取判断', '年度自动化建议', '配置摘要']
widths2 = [34, 36, 46, 18, 24, 8, 10, 9, 9, 9, 8, 14, 32, 46, 24, 58, 26, 80]
for i, cid in enumerate(contest_order, start=2):
    c = contests[cid]
    rows = [
        cid, c['name'], c['entry'] or '（未提供）', c['entry_label'] or c['source_label'] or '', c['status'],
        len(c['tracks']), len(c['tracks_with_data']), len(c['participating_notices']), c['phases'], c['dated'], c['text'],
        ', '.join(sorted(c['years'])) or '—', kinds_text(c['kinds']) or '—', '\n'.join(sorted(c['hosts'])) or '—',
        CATEGORY[cid], repeat_text(cid), outlook(cid), c['summary'],
    ]
    for j, v in enumerate(rows, start=1):
        ws2.cell(i, j, v)
    cfill = CAT_FILL['A' if CATEGORY[cid].startswith('A') else 'B' if CATEGORY[cid].startswith('B') else 'C' if CATEGORY[cid].startswith('C') else 'N']
    ws2.cell(i, 15).fill = cfill
    ws2.cell(i, 3).font = Font(name='Microsoft YaHei', size=10, color='0563C1', underline='single')
    if str(c['entry']).startswith('http'):
        ws2.cell(i, 3).hyperlink = c['entry']
style_sheet(ws2, headers2, widths2, 'ContestSourceOverview', wrap_cols=[2, 3, 4, 5, 13, 14, 15, 16, 17, 18])

# ---------- Sheet: notice evidence detail ----------
ws3 = wb.create_sheet('公告证据明细')
headers3 = ['赛事ID', '赛事名称', '公告ID', '公告标题', '公告原文链接', '来源标题', '来源链接', '发布日期', '公告状态', 'active阶段数', '带日期节点数', '文字阶段数', '涉及赛道（名称+ID）', '涉及年份', '最早日期节点', '最晚日期节点', '证据类型统计', '证据链接数', '证据链接（逐条换行）', '来源域名', '数据源分类', '年度可重复获取判断']
widths3 = [32, 30, 46, 42, 48, 34, 44, 12, 12, 9, 9, 9, 40, 14, 12, 12, 26, 8, 90, 34, 22, 56]
notices.sort(key=lambda n: (contest_order.index(n['contestId']) if n['contestId'] in contest_order else 9999, n['noticeId']))
for i, n in enumerate(notices, start=2):
    c = contests.get(n['contestId'], {})
    rows = [
        n['contestId'], c.get('name', n['contestId']), n['noticeId'], n['title'], n['url'], n['sourceTitle'], n['sourceUrl'], n['publishedAt'], n['status'], n['phaseCount'], n['dated'], n['text'],
        '\n'.join(f'{tname} [{tid}]' for tid, tname in n['tracks']),
        ', '.join(n['years']) or '—', n['minDate'] or '—', n['maxDate'] or '—', kinds_text(n['kinds']), len(n['locators']), '\n'.join(n['locators']), '\n'.join(n['hosts']), CATEGORY.get(n['contestId'], ''), repeat_text(n['contestId']) if n['contestId'] in contests else '',
    ]
    for j, v in enumerate(rows, start=1):
        ws3.cell(i, j, v)
    cat = CATEGORY.get(n['contestId'], '')
    ws3.cell(i, 21).fill = CAT_FILL['A' if cat.startswith('A') else 'B' if cat.startswith('B') else 'C' if cat.startswith('C') else 'N']
    for col in (5, 7):
        if str(ws3.cell(i, col).value).startswith('http'):
            ws3.cell(i, col).hyperlink = ws3.cell(i, col).value
            ws3.cell(i, col).font = Font(name='Microsoft YaHei', size=10, color='0563C1', underline='single')
style_sheet(ws3, headers3, widths3, 'NoticeEvidenceDetail', wrap_cols=[2, 4, 5, 6, 7, 13, 17, 19, 20, 22])

# ---------- Sheet: evidence URL list ----------
groups = {}
for n in notices:
    for p_idx, _ in enumerate(n['tracks']):
        pass
# rebuild from archive to retain phase-level info per locator
loc_groups = {}
for fn in sorted(os.listdir(ARCHIVE_DIR)):
    if not fn.endswith('.md'): continue
    with open(os.path.join(ARCHIVE_DIR, fn), encoding='utf-8') as f: text = f.read()
    m = MD_RE.search(text)
    if not m: continue
    record = json.loads(m.group(1)); rev = record['revisions'][record['currentRevision'] - 1]
    for p in (rev.get('phases') or []):
        if p.get('status') != 'active': continue
        cid = p['contestId']; loc = str(p['evidence']['locator']).strip()
        key = (cid, loc)
        g = loc_groups.setdefault(key, {'contestId': cid, 'locator': loc, 'hosts': set(), 'kinds': defaultdict(int), 'phases': 0, 'notices': set(), 'tracks': set(), 'years': set(), 'labels': [], 'urls': []})
        g['phases'] += 1; g['kinds'][p['evidence']['kind']] += 1; g['notices'].add(record['id']); g['tracks'].add(p['trackId'])
        try:
            host = urlparse(loc).hostname; host = (host[4:] if host.startswith('www.') else host) if host else '内置参考资料(contest-catalog.js)'
        except Exception: host = '内置参考资料(contest-catalog.js)'
        g['hosts'].add(host)
        if len(g['labels']) < 6: g['labels'].append(p.get('label') or p['phase'])
        g['years'] |= set(re.findall(r'20\d{2}', ' '.join(str(p.get(k, '')) for k in ['start', 'end', 'at', 'date', 'text', 'label'])))
ws4 = wb.create_sheet('证据链接清单')
headers4 = ['序号', '赛事ID', '赛事名称', '来源域名', '证据定位链接', '证据类型统计', 'active阶段数', '涉及公告数', '涉及赛道数', '涉及年份', '代表阶段标签（最多6条）', '数据源分类', '年度可重复获取判断']
widths4 = [6, 32, 30, 32, 88, 24, 9, 9, 9, 14, 56, 22, 52]
loc_sorted = sorted(loc_groups.values(), key=lambda g: (contest_order.index(g['contestId']) if g['contestId'] in contest_order else 9999, sorted(g['hosts'])[0], g['locator']))
for i, g in enumerate(loc_sorted, start=2):
    c = contests.get(g['contestId'], {})
    rows = [i - 1, g['contestId'], c.get('name', g['contestId']), '\n'.join(sorted(g['hosts'])), g['locator'], kinds_text(g['kinds']), g['phases'], len(g['notices']), len(g['tracks']), ', '.join(sorted(g['years'])) or '—', '；'.join(g['labels']), CATEGORY.get(g['contestId'], ''), repeat_text(g['contestId']) if g['contestId'] in contests else '']
    for j, v in enumerate(rows, start=1): ws4.cell(i, j, v)
    cat = CATEGORY.get(g['contestId'], '')
    ws4.cell(i, 12).fill = CAT_FILL['A' if cat.startswith('A') else 'B' if cat.startswith('B') else 'C' if cat.startswith('C') else 'N']
    if g['locator'].startswith('http'):
        ws4.cell(i, 5).hyperlink = g['locator']; ws4.cell(i, 5).font = Font(name='Microsoft YaHei', size=10, color='0563C1', underline='single')
style_sheet(ws4, headers4, widths4, 'EvidenceLocatorList', wrap_cols=[3, 4, 5, 6, 11, 12, 13])

# ---------- Sheet: host summary ----------
host_groups = {}
for g in loc_groups.values():
    cid = g['contestId']; cat = CATEGORY.get(cid, '')
    for host in g['hosts']:
        h = host_groups.setdefault(host, {'contestIds': set(), 'notices': set(), 'phases': 0, 'urls': set(), 'kinds': defaultdict(int), 'cats': set(), 'examples': []})
        h['contestIds'].add(cid); h['notices'] |= g['notices']; h['phases'] += g['phases']; h['urls'].add(g['locator']); h['cats'].add(cat[:1] if cat else '')
        for k, v in g['kinds'].items(): h['kinds'][k] += v
        if len(h['examples']) < 3 and g['locator'].startswith('http'): h['examples'].append(g['locator'])
ws5 = wb.create_sheet('来源域名汇总')
headers5 = ['来源域名', '涉及赛事数', '赛事列表', '证据链接数', 'active阶段数', '证据类型统计', '赛事分类集合', '示例证据链接（最多3条）']
widths5 = [46, 10, 80, 10, 10, 28, 20, 100]
for i, host in enumerate(sorted(host_groups, key=lambda h: (-host_groups[h]['phases'], h)), start=2):
    h = host_groups[host]
    names = '；'.join(contests[c]['name'] if c in contests else c for c in sorted(h['contestIds'], key=lambda x: contest_order.index(x) if x in contest_order else 9999))
    rows = [host, len(h['contestIds']), names, len(h['urls']), h['phases'], kinds_text(h['kinds']), ', '.join(sorted(h['cats'])), '\n'.join(h['examples'])]
    for j, v in enumerate(rows, start=1): ws5.cell(i, j, v)
style_sheet(ws5, headers5, widths5, 'SourceHostSummary', wrap_cols=[3, 6, 7, 8])

# Row height adjustments for wrapped content (capped)
for sheet, widths, cap in [(ws2, widths2, 120), (ws3, widths3, 180), (ws4, widths4, 120), (ws5, widths5, 90)]:
    for r in range(2, sheet.max_row + 1):
        max_lines = 1
        for c in range(1, len(widths) + 1):
            v = sheet.cell(r, c).value
            if v is None: continue
            s = str(v)
            lines = s.count('\n') + 1
            if len(s) > widths[c - 1]:
                lines += len(s) // max(8, widths[c - 1] // 2) if c not in [] else 0
            max_lines = max(max_lines, min(lines, 8))
        sheet.row_dimensions[r].height = min(cap, max(18, 15 * max_lines))

wb.properties.title = '赛事有用数据源备份表'
wb.properties.subject = '赛事数据源、证据链接与年度可重复获取性'
wb.properties.creator = 'DeepSeek Harness'
wb.properties.description = f'备份 {len(contests)} 项赛事、{len(notices)} 条有用公告与证据链接；真相源为 assets/contests 与 assets/notices/archive。'
os.makedirs(os.path.dirname(OUT), exist_ok=True)
wb.save(OUT)
print('saved', OUT, os.path.getsize(OUT), 'bytes')
print('counts', {'contests': len(contests), 'notices': len(notices), 'locators': len(loc_groups), 'hosts': len(host_groups), 'phases': sum(c['phases'] for c in contests.values())})
# quick read-back validation
w = load_workbook(OUT, read_only=True)
print('sheets', [(s.title, s.max_row, s.max_column) for s in w.worksheets])
w.close()
