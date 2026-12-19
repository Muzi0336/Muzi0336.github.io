import json, os, re, zipfile
from datetime import datetime
from openpyxl import load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.table import Table, TableStyleInfo

root=os.getcwd()
p=os.path.join(root,'assets/data/contest-sources-backup.xlsx')
w=load_workbook(p)
configs=[]
for name in sorted(os.listdir('assets/contests')):
    if name.endswith('.json'):
        with open('assets/contests/'+name,encoding='utf-8') as f: configs.append((name,json.load(f)))

def link(v):
    return v.get('href',v.get('url','')) if isinstance(v,dict) else v if isinstance(v,str) else ''
def compact(v): return json.dumps(v,ensure_ascii=False,separators=(',',':'))
def sheet(name,headers,rows,table):
    assert name not in w.sheetnames, 'Already appended: '+name
    s=w.create_sheet(name);s.append(headers)
    for row in rows:
        s.append(row)
    for cell in s[1]:
        cell.fill=PatternFill('solid',fgColor='1F4E78');cell.font=Font(name='Microsoft YaHei',bold=True,color='FFFFFF')
    for row in s.iter_rows(min_row=2):
        for c in row:
            if isinstance(c.value,str) and c.value.startswith(('=','+','@')): c.data_type='s'
            c.font=Font(name='Microsoft YaHei',size=10)
            c.alignment=Alignment(vertical='top',wrap_text=True)
            if isinstance(c.value,str) and re.match(r'^https?://\S+$',c.value):
                c.hyperlink=c.value;c.font=Font(name='Microsoft YaHei',size=10,color='0563C1',underline='single')
    for i,header in enumerate(headers,1):
        from openpyxl.utils import get_column_letter
        s.column_dimensions[get_column_letter(i)].width=70 if 'JSON' in header else 54 if '链接' in header else 28
    s.freeze_panes='C2'
    if rows:
        t=Table(displayName=table,ref=s.dimensions);t.tableStyleInfo=TableStyleInfo(name='TableStyleMedium2',showRowStripes=True);s.add_table(t)
    for r in range(2,s.max_row+1):s.row_dimensions[r].height=60
    return s

sources=[];mapping=[];tracks=[];raw=[]
for filename,c in configs:
    cid=c['id'];name=c.get('name',cid);a=c.get('automation') or {}
    for s in a.get('sources',[]):
        sources.append([cid,name,s.get('id',''),s.get('title',''),s.get('url',''),s.get('parser',''),s.get('family',''),s.get('tier','primary'),'停用' if s.get('enabled') is False else '启用',s.get('season',''),'\n'.join(s.get('hosts',[])),'\n'.join(s.get('attachmentHosts',[])),compact(s)])
    for m in a.get('coverage',[]):
        mapping.append([cid,name,m.get('trackId',''),m.get('status',''),'\n'.join(m.get('sourceIds',[])),'\n'.join(m.get('urls',[])),m.get('reason',''),compact(m)])
    for t in c.get('tracks',[]):
        tracks.append([cid,name,t.get('id',''),t.get('name',''),link(t.get('entry')),link(t.get('source')),link(t.get('detail')),t.get('task',''),compact(t)])
    # Split long JSON deliberately to avoid Excel's 32,767-character cell limit.
    text=compact(c)
    chunks=[text[i:i+28000] for i in range(0,len(text),28000)]
    for n,ch in enumerate(chunks,1): raw.append(['assets/contests/'+filename,cid,n,len(chunks),ch])
sheet('自动采集来源',['赛事ID','赛事名称','来源ID','来源标题','采集链接','解析器','来源族','主备级别','启用状态','赛季','允许主机','附件主机','完整来源配置JSON'],sources,'AutomationSourcesBackup')
sheet('采集赛道映射',['赛事ID','赛事名称','赛道ID','覆盖状态','来源ID列表','链接列表','覆盖说明','完整映射JSON'],mapping,'CoverageMappingBackup')
sheet('赛道入口与来源',['赛事ID','赛事名称','赛道ID','赛道名称','赛道入口链接','赛道来源链接','详情链接','赛道说明','完整赛道JSON'],tracks,'TrackSourceBackup')
sheet('原始赛事配置备份',['配置路径','赛事ID','分段序号','分段总数','配置JSON分段'],raw,'RawContestConfigBackup')
notes=w['说明']
r=notes.max_row+3
for k,v in [
 ('补充备份时间',datetime.now().astimezone().isoformat(timespec='seconds')),
 ('完整来源范围','除有效公告证据外，另备份所有赛事 JSON 内的 automation.sources（含停用来源）、coverage 赛道映射、赛道入口和原始赛事配置。'),
 ('新增表计数',f'{len(sources)} 条采集来源；{len(mapping)} 条赛道映射；{len(tracks)} 条赛道入口；{len(configs)} 份原始赛事配置。'),
 ('恢复提示','原始赛事配置备份表按配置路径分组、分段序号排序，拼接配置JSON分段即可恢复原始 JSON；来源是快照，不保证网址未来持续可用。'),
 ('分类限制','A/B/C 分类仅依据此前来源审计，不能等同于年度自动采集已经实现或接口始终可用。')]:
    notes.cell(r,1,k);notes.cell(r,2,v);notes.cell(r,2).alignment=Alignment(wrap_text=True,vertical='top');notes.row_dimensions[r].height=45;r+=1
# Reapply URL appearance after the original generator's generic font styling.
for s in w:
    for row in s:
        for c in row:
            if c.hyperlink:c.font=Font(name='Microsoft YaHei',size=10,color='0563C1',underline='single')
w.save(p)
with zipfile.ZipFile(p) as z:assert z.testzip() is None
v=load_workbook(p,read_only=True)
assert v['赛事数据源总览'].max_row-1==len(configs)
assert v['公告证据明细'].max_row-1 >= 1
assert v['自动采集来源'].max_row-1==len(sources)
assert v['采集赛道映射'].max_row-1==len(mapping)
track_count=sum(len(json.load(open('assets/contests/'+name,encoding='utf-8')).get('tracks',[])) for name,_ in configs)
assert v['赛道入口与来源'].max_row-1==track_count
restored={}
for row in v['原始赛事配置备份'].iter_rows(min_row=2,values_only=True):
    restored.setdefault(row[0],[]).append((row[2],row[4]))
for filename,c in configs:
    data=json.loads(''.join(x[1] for x in sorted(restored['assets/contests/'+filename])))
    assert data==c
print(json.dumps({'sources':len(sources),'mapping':len(mapping),'tracks':len(tracks),'rawConfigs':len(configs),'sheets':v.sheetnames,'bytes':os.path.getsize(p),'roundTrip':'passed'},ensure_ascii=True))
v.close()
