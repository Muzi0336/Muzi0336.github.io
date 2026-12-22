# 第 0 层 · 统一数据层

蓝桥杯真题站点共用的单一题源。上层（试卷大厅 / 卷面 / 题目页）只读这里的文件，不再解析年度 md。

## 文件

| 文件 | 体积 | 作用 |
|---|---|---|
| `catalog.js` | 441 KB | 轻量索引：15 个年份 + 2 个合集、113 张卷、1393 道题的摘要行 |
| `lq-papers.js` | 42 KB | 195 张蓝桥云课真卷的元数据（卷名/年份/赛段/科目/组别/原卷链接），只由题目页加载 |
| `q/<id>.js` | 1–12 KB | 单题分片：题面全文 + 上下题位置，题目页只加载自己这一份（`build_units.py` 生成） |
| `p-<年份届>.js` | 19–325 KB | 按年份分片的题目全文，按需懒加载 |
| `p-算法模板题.js` / `p-未标年份真题.js` | 201 KB / 38 KB | 两个合集分片，与年份分片同构 |
| `sol-<年份届>.js` | 19–412 KB | 按年份分片的题解（Dotcpp 博客 + 蓝桥云课用户题解），仅题目页按年懒加载 |
| `README.md` | — | 本说明 |

全量 JSON 不在站点目录保留；需要离线备份时跑 `source/build/build_layer0.py`，它会把 `problems.json` 写到 `source/` 下。

## 题目来源（三源）

| `src` | 来源 | 题号写法 | 覆盖 |
|---|---|---|---|
| `dotcpp` | Dotcpp 蓝桥杯题库 | 纯数字，如 `3351`，页面显示 `#3351` | 450 题 |
| `luogu` | 洛谷蓝桥杯题单 | `P` 号，如 `P16224` | 307 题 |
| `lanqiao` | 蓝桥云课题库（lanqiao.cn） | `lq<题号>` / `lqt<题号>`，页面显示 `#题号` | 真题 482 + 模板题 154 |

合计 **1393 题 / 113 卷**：15 个年份 1220 题，另加「算法模板题」154 题与「未标年份真题」19 题两个合集。

## 云课题源（lanqiao）

- 原始抓取归档：`source/cloud/problems-1118.json`（真题 1118 条，含题面）、`source/cloud/templates-154.json`（算法模板题 154 条）。两条接口分别是 `/api/v2/problems/?first_category_id=1&second_category_id=3`（真题）与 `second_category_id=8`（模板题），详情走 `/api/v2/problems/<id>/new/`；接口需登录态，抓取时带 `lqtoken` Cookie。
- **去重口径**：先按 tags 里的 `20xx` 年份标签落到既有年份桶（≤2012 归「2012年及以前」），标题归一化（去空白、去括号内容、去标点）后先精确匹配，再用 `difflib` 相似度 ≥0.86 兜底。命中 636 题（精确 634 / 近似 2），命中即保留原 Dotcpp/洛谷 条目、不重复收录；新增 482 题。报告见 `.cache/reports/cloud-merge-report.json`（临时产物，不入库）。
- **没有年份标签的 19 题**（迷宫、奇怪的捐赠、分糖果等）单列「未标年份真题」合集，`extraYears` 里给出入口卡。
- **组别/科目**：云课 tags 只有 `蓝桥杯 / 年份 / 赛段 / 算法`，接口不返回「A组/B组/研究生/C++」，所以并入时先写 `["未区分科目"]`；随后由 `source/build/enrich_tracks.py` 用洛谷题单索引（题名自带 `[蓝桥杯 2020 省 AB1]` 这样的年份/赛段/组别/组内题号）反查回填，命中多条即合并成多条赛道（同一题被 C/C++、Java、Python 多个组共用时会得到多条 `tracks`）。回填不到的保持「未区分科目」，不臆造。洛谷之后再接一轮真题卷回填（`enrich_from_papers.py`），组别明确题数由 713 升到 919。
- **难度**：云课 `difficulty_level` 实测与真实难度不一致（如「区间修改」LV.2、「质数判定」LV.13），不采用；命中洛谷的云课题改用洛谷实判档位并记 `diffFrom:"luogu"`，其余按站内通过率推算（≥60% 简单、30–60% 中等、<30% 困难），`diffRaw` 留空，`pctFrom` 记 `lanqiao`。
- **题面**：绝大多数是 markdown（`### 题目描述` 等）。13 条是 HTML 片段，构建时统一转 markdown：`<img>` 转 `![](...)` 并把 `/RequireFile.do` 相对地址补成 `https://www.lanqiao.cn/...`，`<br>/<p>` 转换行，中文栏目标题提升成 `###` 小节，`样例输入 / 样例输出` 小节抽成 `samples`。
- **配图**：全部落到本地 `images/`，题面里的地址已改写为 `images/<题号>_<sha8>.<ext>`。抓取脚本见下节，映射表是 `source/cloud/image-manifest.json`。上游已 404 的两张图按题面内容改写成文字：`#540 三角形面积` 补海伦公式，`#2227 点亮` 指向样例输出。

## 图片

题目配图一律存本地，不引外链。

```bash
python source/build/fetch_images.py   # 下载云课题面里的图片 → images/ + source/cloud/image-manifest.json
```

- 文件名 `<题号>_<内容 sha1 前 8 位>.<ext>`，与既有 Dotcpp 图片同一套命名。
- `build_cloud.py` 读清单，把题面里的原始 URL 换成本地相对路径，`images` 字段只存本地文件名。
- 清单外的 URL 会原样保留并在构建报告里体现；目前 141 张全部落地，2 张上游 404 的按题面改写成文字。

## 生成顺序（五条流水线，顺序不能换）

```bash
python source/build/fetch_luogu_index.py   # 洛谷蓝桥杯题单索引（年份/赛段/组别/组内题号）→ source/cloud/luogu-index.json
python source/build/build_layer0.py        # Dotcpp + 洛谷 → data/
python source/build/build_cloud.py         # 云课 → 追加进 data/（幂等，先剔除 lq* 再重建）
python source/build/enrich_tracks.py       # 用洛谷索引补组别/语言、难度、同名题号互链（幂等）
python source/build/fetch_paper_index.py   # 云课真题卷索引（195 张卷 + 卷内题号）→ source/cloud/papers-index.json
python source/build/enrich_from_papers.py  # 用真题卷补语言/组别/赛段/卷内题号（幂等）
python source/build/check_layer0.py        # 校验
```

首次或需要补图时，在 `build_cloud.py` 之前跑一次 `fetch_images.py`。

`enrich_tracks.py` 必须排在 `build_layer0.py` / `build_cloud.py` 之后，因为它要读已生成的 `data/p-*.js` 再原地补齐，并同步改写 `data/q/<id>.js`（题目页真正读取的单题单元），漏改会只在题库列表里生效。报告写入 `.cache/reports/luogu-match-report.json`：`tracksFilled`（补上组别/语言的题数）、`diffFromLuogu`、`labeledTotal` / `unlabeledTotal`。洛谷索引单独跑完后，全站 1393 题里 713 题组别明确。

`fetch_paper_index.py` / `enrich_from_papers.py` 是第二条补齐链路，数据源换成官方真题卷：

- 卷面在 `https://www.lanqiao.cn/paper/`，按科目分三类（`subject_code` 1=C/C++、2=Python、3=Java，实测共 195 张卷），卷名形如「第十七届蓝桥杯大赛软件赛省赛 C/C++ 大学 A 组」，自带届数、赛段、科目、组别。
- 卷内题目顺序来自 `GET /api/v2/paper/<卷 id>/user-exam-detail/`，`problems_info` 的顺序就是卷面题号（已用第十一届省赛 A 组第 1 题门牌制作、第 2 题既约分数、第 3 题蛇形填数核对过）。该接口要求账号已加入这张卷，所以脚本先调 `POST /api/v2/paper/<卷 id>/user-join/`（等价于点页面上的「开始答题」，会在账号里留一条待作答记录，重复加入返回 400 但不影响后续查询）。需要 `.cache/cloud_cookie.txt` 里的登录态，脚本不打印 cookie。
- 匹配顺序：云课题目 `problem_id` 直接落在某张卷里 → 精确命中（182 题）；否则按「年份桶 + 归一标题」对齐（625 题）；年份桶不可判定时只接受「该标题在全库唯一一张卷里出现」的严格匹配。
- 回填结果：命中 808 题，其中 590 题组别从「未区分科目」变为明确（含 Dotcpp 268、洛谷 110），命中题目写入卷内题号，题目页 Info 卡多出「真题卷」一行（可点开原卷，题目页按卷显示「第 N 题」）。报告见 `.cache/reports/paper-match-report.json`（临时产物，不入库）。全站组别明确从 713 题升到 919 题。
- 剩余 474 题补不上：云课真题卷只覆盖第六届（2015）到第十七届（2026），2014 及以前的 Dotcpp 老卷没有对应云课卷；另有 300 道云课真题不在任何一张卷里（多为校赛/旧赛制题）。

`build_cloud.py` 需要 `data/` 已由 `build_layer0.py` 生成；它会重写 `catalog.js` 与所有分片（云课条目 id 以 `lq` 开头，重跑时先整批删除再写入，不会累积重复）。

## 题解分片

题解按年份写成 `sol-<年份届>.js`，题目页按需懒加载（`LQ.loadSol(year)`）。Dotcpp 与云课共用同一分片，键前缀区分：

```js
window.LQ_SOL["2026年第十七届"] = {
  "3351": [ { aid, title, date, likes, views, md } ],                                  // Dotcpp，键为纯数字题号
  "lq89": [ { aid, title, date, likes, views, md, author, lang, source:"lanqiao", url } ] // 云课，键为 lq/lqt+题号
}
```

### Dotcpp 题解（无登录态）

`source/build/crawl_solutions.py` 抓 `blog.dotcpp.com/tijie/p<题号>/` 的题解列表，再逐篇读 `blog.dotcpp.com/a/<文章 id>` 的正文，按年份写成 `sol-<年份届>.js`：

- 每题最多收前 5 篇（列表第一页前 5），单篇正文超过 4000 字截断。
- 450 道 Dotcpp 题里 345 道有题解，共 1222 篇、约 158 万字；没题解的题在页面上显示「本题暂无收录题解」并给原站题解页链接。

### 蓝桥云课题解（需登录态）

`source/build/crawl_cloud_solutions.py` 抓云课 `GET /api/v2/problems/<题号>/questions/?page=1`（接口默认按点赞热度排序），取前 5 篇合并进同一份 `sol-<年份>.js`：

- 云课 questions 接口未登录返回 401，必须带 `lqtoken`。登录态按优先级读取：`--cookie "lqtoken=...; platform=LANQIAO-FE"` → `--cookie-file`（默认仓库根 `.cache/cloud_cookie.txt`，`.cache/` 已被 git 忽略、不提交）→ 环境变量 `LANQIAO_COOKIE`。脚本不硬编码、不打印 cookie。
- 云课条目键为 `lq<真题题号>` / `lqt<模板题号>`，与题目分片 `p-*.js` 的 `id` 一致；与 Dotcpp 纯数字键共存。`--sample N` 只试跑不写文件；默认增量（已有键跳过），`--force` 先清该年份 `lq*` 旧键再全量重建，`--years 2026` 只抓指定年份。
- 云课题解是用户 UGC（`type=answer_analysis`），条目含 `author/lang/likes/views/created_at`，原文链接 `https://www.lanqiao.cn/questions/<aid>/`；页面脚注标注「内容来自蓝桥云课用户题解，版权归原作者」。
- 云课题目页（`src=lanqiao`）不再显示「未收录」，改为与 Dotcpp 一致的「加载云课题解」按需按钮；加载后取 `LQ_SOL[year][q.id]`，无收录时给云课原题链接与 AI 讲解入口。

### 通用说明

- 洛谷题仍不抓题解（讨论区需登录、内容由前端渲染），题目页只给原站入口。
- 题解正文是纯文本 + 轻量 markdown（围栏代码转 `<pre>`、`#` 行转标题、链接与行内代码保留），版权归原作者，页面附原文链接。
- **抓取顺序**：先跑 `crawl_solutions.py`（重建 Dotcpp 键），再跑 `crawl_cloud_solutions.py`（合并云课键）；若单独重跑 `crawl_solutions.py` 会覆盖分片里的云课键，需再跑一次云课脚本。

## 加载方式

```html
<script src="data/catalog.js"></script>            <!-- window.LQ_CATALOG -->
<script src="data/p-2026年第十七届.js"></script>     <!-- window.LQ_PAGES["2026年第十七届"] -->
<script src="data/sol-2026年第十七届.js"></script>   <!-- window.LQ_SOL["2026年第十七届"] -->
```

`catalog.js` 里的 `problems` 是摘要行（`id/title/diff/pct/year/src/tracks`），点开某题时再加载对应年份分片取全文；`extraYears` 是年份之外的合集卡（`year/title/desc/count/href`），序号与年份分开计。

## 题目字段

```
id          唯一键：dotcpp 用题号（如 3351），洛谷用 P 号（如 P16224），云课用 lq/lqt + 题号
src         dotcpp | luogu | lanqiao
num         题号（洛谷为 P 号，Dotcpp 与云课为站点题号）
year        年份届，如 "2026年第十七届"；合集为 "算法模板题" / "未标年份真题"
title       短标题，已去掉站点前缀（如 "循环右移"）
rawTitle    原始标题（Dotcpp 站点原样 "蓝桥杯2026年第十七届省赛真题-循环右移"）
diff        归一难度：入门 / 简单 / 中等 / 困难 / 未评定
diffRaw     原始档位：Dotcpp 同 diff；洛谷为洛谷原档，如 "普及+/提高−"；云课留空
pct         通过率百分数（数字，无 % 号）
pctFrom     口径来源：dotcpp（站内历史累计正确率）| luogu（通过数/提交数）| lanqiao（站内 pass_rate）
timeLimit   时间限制字符串，如 "1s" / "1.00s"
memLimit    内存限制字符串，如 "128MB" / "512M"
url         原题链接
tracks      规范后的科目+组别，如 ["C/C++ 大学B组"]，AB 组已拆成两条；同一题被多个组/语言共用时列多条，如 ["Python 大学A组","Java 大学A组"]；查不到归属的为 ["未区分科目"]
trackFrom   组别来源：luogu（洛谷题单反查）| dotcpp（同名 Dotcpp 题带过来）| lanqiao-paper（真题卷卷名，最权威），缺失表示原始来源自带
refs        同名题号互链：[{src:"luogu",num:"P8706",slot:"1"}] 或 [{src:"dotcpp",num:"3351"}]，题目页显示「同名题号」
paperRefs   所属真题卷与卷面题号：[{p:"lqp7754",s:1}]，卷名等元数据在 data/lq-papers.js，题目页显示「真题卷」
slot        组内题号：该题在它出现的所有卷里题号一致时才写（真题卷口径），否则留空并靠 paperRefs 逐卷给出
diffFrom    难度来源：luogu 表示换成了洛谷实判档位；缺失表示本来源原始难度
stages      赛段：省赛 / 国赛 / 决赛 / 省模拟赛 / 模板题
papers      所属卷 id 数组；云课真题挂合成卷 "lq-<年份桶>"，模板题挂 "lq-tpl"
sections    [{h:"题目描述", md:"..."}]，正文为原 md（含 $公式$、<sub> 等）
samples     [{in,out}]，空样例已剔除；无样例时为 []
images      配图：本地相对路径 images/xxx.png（恒为本地文件，不存外链）
note        洛谷"测试数据为洛谷自造"一类声明，无则空串
```

## 口径说明（页面上应体现）

1. `pct` 有三套口径（Dotcpp / 洛谷 / 云课），数字不能横向比较，题目页按 `pctFrom` 标注来源。
2. 93 道洛谷填空题本身没有样例（洛谷页面样例块为空），页面应显示"本题无样例"，不要留空表格。
3. Dotcpp 页面把多组用例塞进同一个 `<pre>`，因此 `samples` 恒为 1 组，其 `in`/`out` 内部可能含多组，页面原样展示并提示"样例可能含多组"。
4. `diff` 中"入门"是 Dotcpp 原有档位，未并入"简单"。
5. 3 道 Dotcpp 题站点未给难度，标"未评定"；云课难度命中洛谷时用洛谷实判，其余按通过率推算，题目页「难度」行会标注来源。
6. 云课 68 道带配图的题已全部本地化；老题里 `RequireFile.do?fid=` 与 `/Users/...` 两张原图上游已 404，改写成文字说明。
7. 431 道填空题（代码补全 84、结果填空 347）由题面自动识别：题面不显示输入/输出双栏，样例区改为题型说明；代码补全题把「源代码」小节或题目描述里的 `**C**`/`**Java**` 代码块按语言填入编辑器，结果填空题默认「无输入直接运行」，练习台可把最终答案记在本机（`lq.answer.<id>`），不判题。

## 页面（建在这层数据之上的三层）

| 页面 | 作用 |
|---|---|
| `index.html` | 年份入口：15 个年份块（2026 → 2012）+ 2 个合集块（算法模板题、未标年份真题），块内是该年关键词、赛段分布、题数与来源分布 |
| `bank.html?y=<年份>` | 年份题库列表：某一年全部题目按题号排开，三源混排，搜索 + 难度筛选；不带参数为全部 1393 题 |
| `paper.html?p=<卷 id>` | 卷面：卷头（年份/赛段/科目/组别/题数/难度分布）、题号进度格、本卷题目、上一卷/下一卷 |
| `problem.html?id=<题 id>&p=<卷 id>` | 题目页：题面分节 + 左大纲、INPUT/OUTPUT 双栏卡、样例 tab、配图、手敲代码区、上一题/下一题、右侧 Info 卡 |

样式复用站点 `assets/css/site.css` + `assets/css/detail.css`；公式由 `vendor/` 下的 KaTeX 本地渲染 `$...$` 与 `$$...$$`。手敲代码按计挑赛形态（语言切换、关键词补全、Tab 缩进、括号配对、自动保存），存放在 localStorage 的 `lq.code.<题 id>.<语言>`，不运行、不判题。已读痕迹存在 `lq.seen`。

## 评测分片（judge/，分点得分）

> 前端评测引擎、计分状态机、记录/草稿兼容、Service Worker 缓存、构建部署与灰度铺开计划，统一见 [`docs/judge-system.md`](../../../docs/judge-system.md)。

`data/judge/<id>.js` 是单题分点评测配置，题目页按需懒加载 `window.LQ_JUDGE_<id>`；`data/judge/catalog.js` 是轻量索引 `window.LQ_JUDGE_CATALOG`。与题面分片 `data/q/` 平级、独立维护，不被 `build_cloud.py` 重建覆盖。

单题配置字段（TS 类型见 `web/src/data/judge/types.ts`）：

```
problemId   对应 data/q/<id>.js 的题目 id
kind        program | result-fill | code-fill
languages   允许语言：cpp / c / java / python
totalScore  题目总分（默认 100）；scoring=sum 时 testCases 分值合计必须等于它
timeLimitMs / memLimitMb  运行时限/内存（对齐题面）
checker     exact | whitespace | numeric | tokenset
testCases[] { id, input, expected, score, visible, kind, source, checker?, tolerance? }
version     配置 schema 版本
```

- `visible=true` 为公开样例；`false` 为自造/隐藏练习点，练习台对 false 只展示状态、不展示输入。
- `source`：sample（题面公开样例）/ generated（自造，期望由参考解或手工核验）/ authorized（授权来源）/ manual。
- 本站用例是**练习用例**，非蓝桥官方隐藏评测数据，分值为练习口径；每题 `note` 注明来源与可信度。
- 校验：`python source/build/check_judge.py`（schema、分值合计、case id 唯一、q 分片存在、catalog 一致、sample 与 q 公开样例 compact 血缘、catalog 字段完整、覆盖率）；构建管线单测 `python source/build/test_build_judge_samples.py`；前端结构测试 `node --test web/tests/judge-schema.test.mjs`。
- 公开样例批量导入已落地（阶段 5b，2026-12-21）：`python source/build/build_judge_samples.py --ids 1882,lq1608`（显式指定，**默认直接落盘**，先加 `--dry-run` 预览）；`--all` 全量扫描、`--all --limit 20` 按样例数降序取前 N；`--refresh` 重建纯 sample 分片（含 generated/manual/authorized 手工点的分片始终保护跳过）；`--catalog-only` 仅重建索引。脚本从 `data/q/<id>.js` 的 `samples` 生成 `source='sample'` 用例，n 个样例均分 100（`base=100//n`，前 `100%n` 个点各 +1，合计严格 100），时限/内存从题面解析（缺省 1000ms/128MB），默认四语言 `cpp,c,java,python`；普通题 `checker=whitespace`，**浮点输出题自动 `checker=numeric`（引擎默认相对/绝对容差 1e-6，练习口径）**；落盘后自动重建 `catalog.js`。
- 覆盖现状（阶段 5b）：**948/1393 题、1030 个测试点（1027 sample + 1882 的 3 generated），覆盖率 68.1%**；所有有公开样例的编程题已 100% 覆盖。自动排除：结果填空 346、代码补全填空 84、选择 1、兜底填空 2（不进代码分点，走答案管线阶段 5c）；无公开样例编程题 12（需可运行参考解，禁止编造）。
- 题解资产（阶段 5c 答案管线用）：`data/sol-<年份>.js` 共 16 个文件、970 个题组、4240 篇用户题解，由 `source/build/crawl_solutions.py`（Dotcpp，无登录）与 `crawl_cloud_solutions.py`（蓝桥云课，需 `.cache/cloud_cookie.txt`，不提交）抓取，结构 `window.LQ_SOL["<年份>"]["<题号>"]=[{aid,title,md,author,lang,source,url,likes,views}]`；题解为 UGC，**不能直接当标准答案**，须经多源交叉 + 可运行核验。
- 保守原则：结果填空/代码补全/选择的标准答案在 q 分片无字段，严禁编造；自造边界/压力用例由待建的 `gen_judge_cases.py` 用可运行参考解/暴力解生成，`source='generated'`、`oracle='community'`，不冒充官方答案。

## 参考答案分片（answers/，阶段 5c）

`data/answers/<id>.js` 是填空类题目的**练习参考标准答案**，题目页按需懒加载 `window.LQ_ANSWER_<id>`；`data/answers/catalog.js` 是轻量索引 `window.LQ_ANSWER_CATALOG`。与 `data/judge/` 平级、独立维护，不被 `build_cloud.py` 重建覆盖。当前覆盖两类：`kind=result-fill`（结果填空，本地编译/运行核验）与 `kind=code-fill`（代码补全，starter 占位符与题解对齐提取 + 多源投票，`fills` 按语言组/空位存候选片段；增量 B 起回填候选组合编译/运行并与参考 stdout 比对，组级 `verify.status` 标记 verified / compiled-stdin / compile-failed 等，verified 空位置信度升 fill-verified）。

单题分片字段：`id / kind / title / answer / confidence / source[] / candidates[] / updatedAt / note`。`confidence` 取值：`verified-run`（≥2 个独立来源本地编译运行结果一致）、`single-run`（仅 1 源，前端标「单源运行参考」待交叉）、`conflict`（多源冲突，不写盘）、`manual` / `authorized`（人工/授权，受保护）；C2 起补三档：`verified-cross`（洛谷专栏题解正文答案与本地跑通题解程序输出一致，≥2 独立来源）、`cross-run`（文本有异议，以本地运行输出为准并记录异议）、`single-cross`（仅 1 个可追溯来源）。`source[]` 保留 `aid/author/lang/source/url/file/year/method` 可追溯，`method` ∈ `run`（本地编译运行）、`text`（题解正文明写）、`web`（网页来源）、`solver`（自算核验器）、`extract`（代码补全片段抽取）。

- 生成：`python source/build/build_answers.py --all` 同时处理两类——结果填空：提取题解代码 → 无 stdin 检测 → 本地 python/g++/gcc/javac 编译运行 → 答案归一化分组聚合；代码补全：解析题面 starter 的 `_{3,}` 占位符 → difflib 匹配块对齐题解 compact 代码 → 逐空位多源投票（`method=extract`，置信度 `fill-cross/fill-single/fill-conflict`）；最后落盘并重建 catalog。`--ids lq1018,lq410` 试点、`--dry-run` 预览、`--refresh` 重建管线分片（`manual/authorized` 始终保护）、`--catalog-only` 仅重建索引；已存在的管线分片默认幂等跳过，续跑只补缺口。
- 校验：`python source/build/check_answers.py`（文件名/id、必填字段、confidence 枚举、verified 需≥2 个 `method=run` 来源、`verified-cross` 需≥2 独立来源、`cross-run` 需≥1 个 run 来源、code-fill 需非空 `fills` 且每个组/空位结构合法、catalog count/items 一致、覆盖率）；管线单测 `python source/build/test_build_answers.py`（49/49）；前端结构测试 `node --test web/tests/answer-schema.test.mjs`（10/10）。
- 洛谷题解通道（C2，2026-12-22）：`source/build/fetch_luogu_articles.py` 抓洛谷专栏（`article?keyword=P####` 搜索 → `<qid>.json` 元数据；正文走 `article/<lid>`，缓存 `.cache/`）；`extract_answer_candidates.py` 分级抽取题解正文明写答案（method=text）；`run_luogu_solutions.py` 本地跑通题解程序取 stdout（method=run，仅 python/cpp/c/java、跳过需 stdin）；`merge_luogu_answers.py` 双通道裁决；`build_answers_luogu.py` 落盘 + 重建 catalog；`verify_solvers.py` + `solvers/<qid>.py` 自算第三票（method=solver）；`luogu-external/web-answers.json` 记录人工核录的网页来源（method=web）。
- 覆盖现状（2026-12-22）：**423 个答案分片 / 1856 条来源，全题型口径 423/433=97.7%**。结果填空 **346/346 全覆盖**（verified-run 254、verified-cross 80、single-run 2、single-cross 4、cross-run 4、manual 2）；代码补全 **77**（增量 B 回填核验后 fill-verified 58、fill-cross 5、fill-single 5、fill-conflict 9；组级 verified 74、compiled-stdin 12、compile-failed 4、missing-slot 5、compiled 3；代码补全口径 77/84）。未覆盖：代码补全 6 题整题无候选与 lq494（无本地题解）、选择 1、兜底填空 2；4 个 compile-failed 组与 3 个 compiled-unmatched 组保留红/琥珀徽章、不强行升级。
- 前端：`web/src/data/answers/{types,schema,load}.ts` 懒加载（失败静默、不阻断做题），`web/src/components/AnswerReference.vue` 在结果填空与代码补全区展示（verified/fill-cross 高亮、single/conflict 警示、来源链接、复制、折叠）；代码补全按语言组（C/Java）→ 空位渲染多源候选片段与票数，可逐片段复制；`PracticeDesk.vue` 对 `fill.kind` 为 `result`/`code` 的题均挂载；`web/scripts/compat.mjs` 构建时把 answers 目录同步到站点产物。
- 口径：答案由公开题解在本地编译/运行核验，**非蓝桥官方隐藏答案**，仅供练习参考；`single-run`/`single-cross`/冲突项不得当权威，严禁编造。`cross-run` 表示题解正文与运行输出不一致，采用运行结果并在 `note` 记录异议。

## 生成

`source/build/build_layer0.py` → 读 `source/蓝桥杯真题数据.json` + 15 个年度 md + `source/cache/problems/<pid>.html`（可选，补 Dotcpp 样例输出）→ 输出 `data/`，并把全量 `problems.json` 写到 `source/build/`。

`source/build/check_layer0.py` 校验：题数、卷 count、孤儿题、年份覆盖、字段空值、图片引用（远程 URL 单独统计、不判缺失）、分片体积。
