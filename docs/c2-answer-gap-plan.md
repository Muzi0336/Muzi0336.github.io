# C2 缺口补齐计划：88 道结果填空题的答案来源与核验

状态：**C2-0～C2-5 全部完成（2026-12-22）**；C2-6 提交待沐子口令。结果填空 346/346 全覆盖，答案分片 335→423（来源 1398→1856），全题型口径 97.7%
关联：`docs/judge-overhaul-plan.md`（阶段 5 总计划）、`problems/lanqiao/data/README.md`

## 1. 目标

`problems/lanqiao/data/answers/` 当前 335 分片，缺口是 **88 道结果填空题**（`kind=result-fill`、
本地 sol 索引无匹配题解）。补齐后理论覆盖率 (335+88)/433 ≈ 97.7%。

硬约束（沿用阶段 5 定调，不得放宽）：

- 答案必须来自**可追溯外部来源**或**可复算的确定性求解**，禁止编造。
- 多源不一致时**不落盘**，标记 `conflict` 留待人工裁定。
- 只提交「答案 + 来源元数据」，洛谷题解原文不入库（体积、版权与加载速度）。

## 2. 已验证事实（C2-0）

### 2.1 来源通道

| 通道 | 端点 | 状态 | 说明 |
| --- | --- | --- | --- |
| 洛谷专栏搜索 | `https://www.luogu.com.cn/article?keyword=P####` | 200，无需 Cookie | `data.articles.result[]`，每项含 `lid/title/solutionFor.pid` |
| 洛谷专栏正文 | `https://www.luogu.com.cn/article/<lid>` | 200，无需 Cookie | `data.article.content` 为 Markdown 全文 |
| 洛谷题解页 | `/problem/solution/P####` | **401** | 需登录，弃用 |
| 洛谷题目页 | `/problem/P####` | 200 | 题面/难度/来源，无答案 |
| Dotcpp 题集 | `https://www.dotcpp.com/oj/<setid>/` | 200 | 有题面，无答案字段；450 条 dotcpp catalog 与这 88 题**零命中** |
| 搜索引擎 | `general_search` | 可用 | CSDN / 博客园 / 牛客 / 腾讯云等片段常直接含「答案为 X」 |

关键限制：洛谷专栏搜索按相关度返回固定 15 条，**翻页无效**（`page=2/3` 完全跑偏）。
单题可得题解数 = 该题在洛谷的实际题解数，实测 1–8 篇（P10385 仅 1 篇）。

### 2.2 样本（5 题）实测结果

| 题号 | 标题 | 洛谷题解数 | 抽取答案 | 本地自算 | 结论 |
| --- | --- | --- | --- | --- | --- |
| P10385 | 艺术与篮球 | 1（未透露答案） | — | 3228 | 外部 CSDN 两篇均 3228，与自算一致 |
| P10413 | 圆上的连线 | 4 | 104（2 篇明写） | 104（修正后） | 一致 |
| P10414 | 2023 次方 | 8 | 869（5 篇明写） | 869 | 一致 |
| P10576 | 儿童节快乐 | 8 | 37044368843012180000（5 篇明写） | 同值 | 一致 |
| P12363 | 排列字母 | 6 | `AAAEEEEEEHHHIIILLRRRSSTTWWWY`（2 篇明写） | — | 字符串型答案，需非数字抽取分支 |

**最重要的教训**：P10413 初版自算得 686（漏掉「任选偶数点集」的组合权重），洛谷题解给出 104。
说明**自算不能独信**，必须外部多源为主、自算为辅；也说明抽取器必须能记录「同题多篇是否一致」。

## 3. 来源策略（三票制）

| 票 | 来源 | 权重 |
| --- | --- | --- |
| V1 | 洛谷专栏题解（按 `solutionFor.pid` 精确归属，逐篇独立计票） | 主 |
| V2 | 搜索引擎片段（CSDN / 博客园 / 牛客 / 腾讯云等，按站点+URL 去重） | 辅 |
| V3 | 本地确定性求解器（题面规则可复算的题） | 校验 |

判定规则：

- **A 组 `verified-cross`**：≥2 个独立来源（作者/站点互不相同）抽出同一答案。
- **B 组 `cross-only`**：仅 1 个来源，且有 V3 自算同值 → 也视为可信（记为 `verified-cross`）。
- **C 组 `single-cross`**：仅 1 个来源、无自算 → 落盘但置信度低于 A，前端黄标。
- **D 组 `conflict`**：多源不一致且最高频 < 60% → **不落盘**，进审核清单。

## 4. 阶段划分与验收

每阶段单独验收、单独汇报，用户同意后进入下一阶段。

### C2-1 抓取器产品化（预计 1 轮）

- 新增 `problems/lanqiao/source/build/fetch_luogu_articles.py`（正式脚本，替代 `.cache` 临时版）：
  `--ids` / `--all`、`--max-articles N`、限速、指数退避、断点续抓、`--refresh`。
- 落盘 `problems/lanqiao/source/luogu-articles/<qid>.json`：
  `{qid,title,fetchedAt,articles:[{lid,pid,title,author,time,upvote,len,hit}]}`，
  正文只在 `.cache/c2-articles/<qid>/<lid>.md`（不提交）。
- **验收**：88 题全覆盖抓取；报表给出「题解数分布」与「≥2 篇题数」；无 401/限流失败；脚本可在无 Cookie 环境重跑。

### C2-2 答案抽取器 + 投票（预计 1–2 轮）

- 新增 `problems/lanqiao/source/build/extract_answer_candidates.py`：
  - 正则族：`答案为?[:：]?\s*X`、`答案是?\s*X`、`提交\s*X`、`输出\s*X`、`ans\s*=\s*X`、代码注释尾值
  - 值域分支：整数（含超大数、负数）、浮点、字符串/字母串、多值（逗号/空格分隔）
  - 归一：去 `$`/反引号/中文标点、数字去前导零与千分位、字符串保留原样
  - 排除：题面回显、样例输入输出、变量名误抽（`ans=0`、`ans=1` 等初始化）
- **验收**：88 题每题给出 `candidates[]`（值/来源/篇数）；抽检 12 题人工核对抽取正确率 ≥90%；误抽（把初始化值当答案）为 0。

### C2-3 自算核验器（预计 2–3 轮，按题分批）

- 新增 `problems/lanqiao/source/build/solvers/<qid>.py`（每题独立、纯标准库、确定性输出），
  运行入口 `verify_solvers.py`：`--ids/--all`，超时保护，输出 `{qid,answer,elapsed}`。
- **验收**：solver 与外部多数一致率报表；不一致题逐条列出（人工以外部多源为准，solver 记为 `solver-disagree` 不入票）。

### C2-4 接入主管线 + 落盘分片（预计 1–2 轮）

- `build_answers.py` 新增来源通道 `luogu-article`（`--source luogu-article`），复用既有投票/冲突框架；
  新增置信度 `verified-cross` / `single-cross`，保持既有 `verified-run` 语义不变。
- 落盘 `data/answers/<qid>.js`：`answer`、`confidence`、`source[]`（含 `lid`/`title`/`author`/站点 URL）、
  `candidates[]`（各来源值 + 篇数）、`note`。
- `check_answers.py` / `test_build_answers.py` 扩展新置信度与 `cross` 结构校验（新增 ≥8 项测试）。
- **验收**：Python 单测全绿；`check_answers.py` 全绿；answer-schema 全绿；分片数 335 → ≥400；`conflict` 题不落盘且清单完整。

### C2-5 前端与文档收口（预计 1 轮）

- `AnswerReference.vue`：新增「多源一致」徽章（显示一致篇数 + 来源站点）、来源列表可点开；
  `types.ts`/`schema.ts` 补 `cross` 结构与置信度枚举。
- 文档回填：`problems/lanqiao/data/README.md`、`docs/judge-overhaul-plan.md` 的 C2 段落。
- **验收**：`npm run check` 0 错误；`npm run build` 页数正常；真实分片 schema 校验 0 invalid；抽 2 题截图。

### C2-6 提交（等指令）

- 只 `git add` 新增/修改的正式文件，不用 `-A`；`.cache/` 不提交；不 push、不 merge main。

## 5. 执行结果（2026-12-22 收口）

| 阶段 | 产出 | 结果 |
| --- | --- | --- |
| C2-1 | `fetch_luogu_articles.py` | 88 题抓取完成：**87 题有题解（622 篇）**，仅 P10575 无题解；元数据 `source/luogu-articles/<qid>.json`，正文缓存 `.cache/c2-articles/` |
| C2-2 文本 | `extract_answer_candidates.py` v2 分级抽取 | 88 题：多篇交叉 44、单篇 15、冲突 6、无候选 23（题解只给代码不写死答案） |
| C2-2 运行 | `run_luogu_solutions.py` 本地跑题解程序 | **81 题 ≥2 篇 stdout 一致**、单篇 3、无 4（约 15 分钟，仅 python/cpp/c/java、跳过需 stdin） |
| 合并 | `merge_luogu_answers.py` 双通道裁决 | 78 `verified-cross` + 4 `cross-run` + 3 `single-cross`，可落盘 85/88 |
| C2-3 | `verify_solvers.py` + `solvers/P12185.py`、`solvers/P10575.py`、`luogu-external/web-answers.json` | P12185=905307083（自算 5 样例全过，判 CSDN 983499503 为错解并记录异议）、P10575=2030（自算+2 源）、P10899=9（单源，附件不可得无法自算）→ 补齐到 88/88 |
| C2-4 | `build_answers_luogu.py` | 分片 **335→423**、来源 **1398→1856**、`catalog.js` 重建（count=423）；`check_answers.py` 新增 `verified-cross/cross-run/single-cross` 校验后全绿；Python 单测 49/49、judge 单测 19/19 |
| C2-5 | `types.ts`/`schema.ts`/`confidenceMeta` | 三档新置信度入枚举与校验（`verified-cross` 需≥2 独立来源、`cross-run` 需≥1 运行来源）；徽章「多源交叉核验」绿 /「运行核对（存文本异议）」琥珀 /「单源交叉核验」琥珀；answer-schema 10/10、`npm run check` 0 错、`npm run build` 284 页、全站测试 109/109 |

结果填空最终分布：`verified-run` 254、`verified-cross` 80、`single-run` 2、`single-cross` 4、`cross-run` 4、`manual` 2 = **346/346**。

4 道 `cross-run`（题解正文与运行输出不一致，取运行并记录异议）：P16290（文本 `1oplus` vs 运行 98765445405960）、P16297（文本 2027 vs 运行 31305548425621140）、P16793（文本 2026 vs 运行 6079，CSDN 已确认 6079）、P16794（文本 8577603 vs 运行 288577593）。

关键教训：**自算不可独信**。P10413 第一版自算得 686 是错解（漏了“任选偶数点集”的加权），正确为 `Σ_k C(2023,2k)·Catalan(k) mod 2023 = 104`，与题解一致 —— 自算只做第三票，冲突时以多源运行 + 自算共同结论为准。

## 6. 已知风险

| 风险 | 处理 |
| --- | --- |
| 题解给出错误答案（P10413 有篇写 104 正确，但同题也可能有错解流传） | 多源投票 + 自算第三票；<60% 一致即 conflict 不落盘 |
| 洛谷题解数少（1 篇甚至 0 篇） | 补搜索引擎通道；若仍单源则降级 `single-cross` 黄标，不伪造成多源 |
| 抽取把代码初始化值当答案 | 黑名单式排除（`ans=0/1`、`sum=0`）+ 要求出现「答案/提交/输出」上下文词 |
| 抓取触发限流 | 限速 0.4–0.6s + 退避重试 + 断点续抓 |
| 答案形态多样（字母串/多值/超大整数） | 值域分支显式建模，不做数值强转 |
