# 有用数据来源与年度可重复获取性审计

生成日期：2026-12-19。依据清理后的 `assets/notices/archive/*.md`、`assets/notices/index.json` 与 `assets/contests/*.json`。

多工作表表格备份见 `assets/data/contest-sources-backup.xlsx`（赛事总览、公告证据明细、证据链接清单、来源域名汇总、说明）。

## 一、清理结果

- 公告从 319 条裁到 **177 条有用记录**，删除 **142 条**无 active 阶段、未进入公开时间线的记录（旧抓取元数据、往届参考、重复/悬空阶段、未采用待审核材料）。
- 保留的 177 条记录中，19 条混有非 active 阶段，已追加修订只保留 active 阶段，共剔除 45 个不进入时间线的阶段。
- 归档原文材料由 217 份缩减到 **11 份**被有用公告引用的材料；派生索引与 `index.json` 已重建，`archive.cjs --check` 通过。
- 清理掉本任务临时文件（`.cache/research`、任务期临时脚本与日志）；`.cache/research/batch-n/tmp` 有 3 个 pip 临时目录因继承 Everyone DENY ACL 无法删除，只占空目录，未进站点或提交。

## 二、来源类型与年度可重复性判定

| 类别 | 赛事数 | 来源特征 | 下一年度重复获取判断 |
|---|---:|---|---|
| A 官方网页/结构化接口 | 38 | 组委会/主办方官网、官网公开 JSON、官方赛事平台 HTML、官方公众号 | **可年度重复获取**：官方每年发布新通知/报名页；需要每年更新年份、栏目 URL/选择器，官网改版时要维护解析器。 |
| B 官方页面/官方附件（PDF/OCR/图片） | 26 | 官方通知 PDF/DOCX、扫描盖章件、官网图片或结构化平台；多数需下载附件后解析/OCR | **可年度重复获取但成本更高**：官方源稳定，但需附件发现、下载、OCR、逐页定位与人工复核；单纯抓 HTML 不够。 |
| C 依赖高校转发/镜像 | 8 | 官方通知被高校官网转发、承办校新闻稿或组委会文件的高校镜像 | **不能保证每年自动获取**：原页面可能下线/换届次且非主办方列表；需从主办方官网或年度官方通知人工/搜索补录，不宜当作唯一自动源。 |
| 无有用时间数据 | 1 | 仅赛道定义，官方尚未发布可用阶段 | 下一届通知发布后才有源可采，当前无法年度自动获取。 |

## A · 官方网页/结构化接口（可直接年度抓取）（38 项）

| 赛事 | 赛道数/有数据赛道 | 有用公告数 | active 阶段数 | 主要来源主机 | 证据形态 |
|---|---:|---:|---:|---|---|
| lanqiao 蓝桥杯 | 6/6 | 7 | 12 | dasai.lanqiao.cn, , design.lanqiao.cn | 结构化:8, 网页:4 |
| sanchuang 全国大学生电子商务“创新、创意及创业”挑战赛 | 2/2 | 4 | 7 | 3chuang.net | 网页:7 |
| mcm-2026 全国大学生数学建模竞赛（高教社杯） | 1/1 | 1 | 2 | mcm.edu.cn | 网页:2 |
| cnsoftbei-2026 第十五届“中国软件杯”大学生软件设计大赛 | 1/1 | 1 | 4 | cnsoftbei.com | 网页:4 |
| c4 中国高校计算机大赛（C4） | 5/5 | 5 | 17 | chaspark.com, nercbds.tsinghua.edu.cn, c4best.cn, appcontest.net, net.c4best.cn, oss.moocollege.com | 网页:17 |
| cmit-2026 第十四届全国大学生数字媒体科技作品及创意竞赛（CMIT） | 3/3 | 3 | 15 | cmit.cn | 网页:15 |
| ccf-cat-2026 第七届 CCF 中国计算机应用技术大赛 | 3/3 | 1 | 6 | ccf.org.cn | 网页:6 |
| ccpc-2026 中国大学生程序设计竞赛（CCPC） | 3/3 | 1 | 7 | ccpc.io | 网页:7 |
| icpc-2026 国际大学生程序设计竞赛（ICPC） | 4/4 | 1 | 14 | icpc.pku.edu.cn, worldfinals.icpc.global | 网页:14 |
| main-003 “挑战杯”中国大学生创业计划大赛 | 8/8 | 2 | 24 | 2026.tiaozhanbei.net | 网页:24 |
| observation-004 “中译国青杯”国际组织文件翻译大赛 | 2/2 | 1 | 6 | youthcup.ctpc.com.cn | 结构化:6 |
| main-006 全国大学生电子设计竞赛 | 4/3 | 4 | 13 | nuedc-training.com.cn | 网页:13 |
| observation-006 中国大学生广告艺术节学院奖 | 6/6 | 2 | 18 | 5iidea.com | 网页:18 |
| main-013 中国大学生工程实践与创新能力大赛 | 3/3 | 2 | 9 | gcxl.dlut.edu.cn | 网页:9 |
| main-015 外研社全国大学生英语系列赛（英语演讲、英语辩论、英语写作、英语阅读） | 7/7 | 2 | 31 | ucc.fltrp.com | 网页:31 |
| observation-015 全国大学生软件测试大赛 | 4/4 | 1 | 16 | mooctest.org | 网页:16 |
| observation-016 全国大学生语言文字能力大赛 | 6/6 | 5 | 21 | yywz.org.cn | 网页:21 |
| main-017 全国大学生创新创业训练计划年会展示 | 3/3 | 3 | 15 | gjcxcy.cn | 网页:15 |
| main-020 全国大学生市场调查与分析大赛 | 4/4 | 2 | 42 | china-cssc.org | 网页:42 |
| main-023 “西门子杯”中国智能制造挑战赛 | 3/3 | 4 | 14 | siemenscup-cimc.org.cn | 网页:14 |
| main-025 中国大学生计算机设计大赛 | 11/11 | 1 | 11 | jsjds.blcu.edu.cn | 网页:11 |
| observation-027 “求是杯”国际诗歌创作与翻译大赛 | 8/8 | 2 | 31 | qiushipoem.moocollege.com | 网页:31 |
| observation-028 时报金犊奖 | 3/3 | 1 | 12 | ad-young.com | 网页:12 |
| observation-029 国际先进机器人及仿真技术大赛 | 5/5 | 6 | 10 | csf-sim.org.cn, urc.ilur.org | 网页:10 |
| main-039 中美青年创客大赛 | 2/2 | 1 | 6 | chinaus-maker.cscse.edu.cn | 结构化:6 |
| main-041 “大唐杯”全国大学生新一代信息通信技术大赛 | 3/3 | 1 | 3 | ksup.cn | 网页:3 |
| main-052 全国大学生节能减排社会实践与科技竞赛 | 3/3 | 4 | 6 | jienengjianpai.org | 网页:6 |
| main-053 “21世纪杯”全国英语演讲比赛 | 3/3 | 3 | 7 | contest.i21st.cn | 网页:7 |
| main-055 “工行杯”全国大学生金融科技创新大赛 | 1/1 | 2 | 6 | gonghangbei.com | 网页:6 |
| main-063 全国大学生计算机系统能力大赛 | 6/5 | 7 | 14 | course.educg.net | 结构化:14 |
| main-066 全国大学生信息安全与对抗技术竞赛 | 6/5 | 4 | 16 | isclab.org.cn | 网页:16 |
| main-067 全国大学生测绘学科创新创业智能大赛 | 3/3 | 2 | 15 | csgpc.org | 网页:15 |
| main-068 全国大学生统计建模大赛 | 2/2 | 1 | 8 | cmathc.org.cn | 网页:8 |
| main-073 全国企业竞争模拟大赛 | 4/4 | 1 | 4 | ibizsim.cn | 网页:4 |
| main-074 全国高等院校数智化企业经营沙盘大赛 | 3/3 | 1 | 3 | mp.weixin.qq.com | 网页:3 |
| main-076 全球校园人工智能算法精英大赛 | 8/8 | 4 | 19 | aicomp.cn | 网页:19 |
| main-084 码蹄杯全国职业院校程序设计大赛 | 5/4 | 2 | 28 | matiji.net | 结构化:28 |
| hebei-040 第二届大学生新文科实践创新大赛 | 4/4 | 2 | 12 | xwkds.sdu.edu.cn | 网页:12 |

## B · 官方页面或官方附件（含 PDF/OCR/图片，可年度获取但维护更重）（26 项）

| 赛事 | 赛道数/有数据赛道 | 有用公告数 | active 阶段数 | 主要来源主机 | 证据形态 |
|---|---:|---:|---:|---|---|
| computer-challenge 计算机挑战赛 | 5/5 | 5 | 14 | ncccu2026.oss-cn-zhangjiakou.aliyuncs.com, (non-url), ncccu.org.cn | 文档:6, 旧参考:2, 结构化:6 |
| main-001 中国国际“互联网+”大学生创新创业大赛 | 5/5 | 2 | 14 | cy.ncss.cn, moe.gov.cn | 文档:5, 网页:9 |
| main-010 全国大学生广告艺术大赛 | 11/11 | 3 | 42 | sun-ada.net, file.sun-ada.net | 网页:32, 图片:10 |
| observation-013 全国大学生计算机应用能力与信息素养大赛 | 4/3 | 3 | 9 | 51ds.org.cn, aosspic10001.websiteonline.cn | 网页:6, 文档:3 |
| observation-014 全国大学生软件创新大赛 | 4/4 | 2 | 64 | staticfile.eduplus.net | 文档:64 |
| observation-018 全国大学生商务谈判大赛 | 4/4 | 2 | 17 | negotiationchina.com | 文档:8, 网页:9 |
| main-019 全国大学生机器人大赛（RoboMaster、RoboCon） | 6/6 | 6 | 28 | 30049936.s21i.faiusr.com, robomaster.com, terra-1-g.djicdn.com | 文档:18, 网页:7, ocr:3 |
| observation-019 全国大学生数学竞赛 | 3/3 | 2 | 8 | cms.org.cn | 图片:2, 文档:6 |
| main-024 中国大学生服务外包创新创业大赛 | 4/4 | 7 | 30 | fwwb.org.cn | 文档:30 |
| main-030 全国大学生光电设计竞赛 | 2/2 | 3 | 6 | oss.moocollege.com | 文档:6 |
| main-031 全国大学生集成电路创新创业大赛 | 3/2 | 3 | 20 | univ.ciciec.com, download.s21i.co99.net | 网页:2, 文档:18 |
| main-033 全国大学生信息安全竞赛 | 3/3 | 3 | 18 | ciscn.cn | 网页:5, 图片:13 |
| observation-033 新华三杯全国大学生数字技术大赛 | 2/2 | 2 | 8 | h3c.com | ocr:2, 网页:6 |
| main-037 中国机器人大赛暨RoboCup机器人世界杯中国赛 | 4/4 | 4 | 9 | rcccaa.drct-caa.org.cn | 文档:7, 网页:2 |
| main-040 睿抗机器人开发者大赛（RAICOM） | 4/4 | 1 | 12 | raicom-caia1caim2.oss-cn-hangzhou.aliyuncs.com | 文档:12 |
| main-043 全国大学生嵌入式芯片与系统设计竞赛 | 3/1 | 1 | 4 | socoss.socchina.net | 文档:4 |
| main-047 全国高校商业精英挑战赛 | 8/2 | 2 | 16 | ccpitcsc.org, sdssfw.com | 网页:10, 文档:6 |
| main-048 “学创杯”全国大学生创业综合模拟大赛 | 3/3 | 3 | 4 | xcbds.com | 文档:4 |
| main-049 中国高校智能机器人创意大赛 | 3/3 | 2 | 19 | oss.moocollege.com | 文档:19 |
| main-051 中国机器人及人工智能大赛 | 4/4 | 5 | 32 | craic.aicomp.cn, caairobot.com | 文档:16, 图片:16 |
| main-054 iCAN大学生创新创业大赛 | 3/3 | 1 | 9 | ican-x.oss-cn-beijing.aliyuncs.com | 文档:9 |
| main-056 中华经典诵写讲大赛 | 4/4 | 1 | 12 | moe.gov.cn | 文档:12 |
| main-057 “外教社杯”全国高校学生跨文化能力大赛 | 2/2 | 1 | 7 | ictvd.oss-cn-beijing.aliyuncs.com | 文档:7 |
| main-058 百度之星·程序设计大赛 | 4/4 | 3 | 17 | astar.baidu.com | 文档:13, 网页:4 |
| main-065 全国大学生物联网设计竞赛 | 2/1 | 1 | 5 | iot.sjtu.edu.cn | 文档:5 |
| main-080 全国大学生机器人大赛-RoboTac | 3/3 | 2 | 16 | robotac.cn, 27794517.s21i.faiusr.com | 网页:8, 文档:8 |

## C · 依赖高校转发或镜像（年度自动获取不稳定，需人工复核）（8 项）

| 赛事 | 赛道数/有数据赛道 | 有用公告数 | active 阶段数 | 主要来源主机 | 证据形态 |
|---|---:|---:|---:|---|---|
| huawei-ict-2026 第十一届华为 ICT 大赛（2026–2027） | 7/7 | 1 | 26 | jwc.ynu.edu.cn, e.huawei.com, jwc.shzu.edu.cn | 网页:22, 文档:4 |
| main-011 全国大学生智能汽车竞赛 | 3/3 | 2 | 5 | ahu.edu.cn, smartcar.zone | 网页:2, ocr:3 |
| observation-011 “外教社·词达人杯”全国大学生英语词汇能力大赛 | 4/4 | 1 | 20 | jwc.zzife.edu.cn | 文档:20 |
| observation-024 全国高校经济决策虚仿实验大赛 | 5/5 | 1 | 20 | hbfs.edu.cn | 文档:20 |
| hebei-003 华北五省（市、自治区）大学生机器人大赛（河北赛区） | 8/8 | 2 | 16 | robot.bistu.edu.cn, xxgk.cdmc.edu.cn | 网页:16 |
| hebei-004 华北五省（市、自治区）大学生人文知识竞赛（河北赛区） | 2/2 | 1 | 2 | news.hebtu.edu.cn | 网页:2 |
| hebei-007 第十届河北省大学生程序设计竞赛 | 1/1 | 1 | 1 | jwc.hebuet.edu.cn | 网页:1 |
| hebei-028 河北省大学生“用外语讲好中国故事”短视频比赛 | 3/3 | 2 | 6 | jgwfx.hueb.edu.cn, tsc.edu.cn | 网页:6 |

## 无有用时间数据（待官方发布）（1 项）

| 赛事 | 赛道数/有数据赛道 | 有用公告数 | active 阶段数 | 主要来源主机 | 证据形态 |
|---|---:|---:|---:|---|---|
| challenge-cup “挑战杯”全国大学生课外学术科技作品竞赛 | 1/0 | 0 | 0 | — |  |

## 三、关键判断

1. 清理后 177 条有用公告、1037 个 active 阶段；后续补录现为 201 条公告、1113 个 active 阶段，数据源绝大多数可追溯到赛事组委会/主办方官网或其官方平台；详细逐项主机见上表与 `assets/data/contest-sources-backup.xlsx`。
2. **A 类 38 项是最适合每年自动重复获取的候选**，例如 lanqiao、sanchuang、ccf-cat-2026、icpc-2026、全国大学生市场调查与分析大赛、数字媒体科技作品及创意竞赛、全球校园人工智能算法精英大赛等。
3. **B 类 26 项也能每年从官方获取，但应设计为“栏目发现 → 下载官方附件 → 文本/OCR → 抽取并待审核”**。例如软件创新大赛（官方 PDF 两届完整）、全国大学生广告艺术大赛（官方图片赛程）、全国大学生服务外包创新创业大赛、全国大学生物联网设计竞赛、睿抗机器人大赛、iCAN、全国大学生信息安全竞赛等。
4. **C 类 8 项不建议声称可全自动年度重复获取**：华为 ICT 大赛的详细中国赛时间来自高校转发的组委会安排（全球总决赛有华为官方手册）；智能汽车竞赛决赛依赖承办校新闻与室外赛 OCR；词达人杯、经济决策虚仿实验赛使用组委会文件的高校官网镜像；河北 003/004/007/028 部分依赖承办校/参赛校官网报道或转发。下一年度应优先回到主办方官网，或人工补录。
5. **1 项暂无有用时间数据**：挑战杯（第二十届全国通知未发布）。不是数据源可重复性问题，而是当届官方材料尚未公开。
6. 机器人/OCR 类来源（如 RoboMaster/RoboCON、大广赛图片赛程、H3C 扫描附件、RAICOM 等）虽可年度获取，但自动化不能只看网页文本，需 OCR 与逐字校对；本次审计只判断来源结构，未实测下一届页面是否改版。
