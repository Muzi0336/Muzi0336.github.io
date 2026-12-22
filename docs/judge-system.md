# 蓝桥真题分点评测系统说明（judge-system）

> 适用范围：`Muzi0336.github.io` 蓝桥真题练习台的「按测试点分点得分」改造（分支 `feat/judge-scoring`）。
> 最近更新：2026-12-22（阶段 7 部署、文档与灰度收口）。本文描述**当前线上代码的真实行为**；数据覆盖率随管线持续更新，以 `check_judge.py` / `check_answers.py` 输出为准。

---

## 1. 定位与边界

本站练习台对标蓝桥杯官方「逐测试用例独立运行、通过即得该点分」的练习方式（7 个用例过 3 个也按 3 个点计分，而非全对才给分），但有明确边界：

- **练习级、纯前端**：`cpp / c / java` 走公共 **Wandbox** API，`python` 走浏览器本地 **Pyodide 0.27.7**（WebAssembly）。没有自建评测服务器。
- **用例与分值是练习口径**：测试点来自题面公开样例、本地可运行参考解生成的自造点或人工/授权来源，**不是蓝桥官方隐藏评测数据**；`totalScore=100` 与每点 `score` 是本站练习权重，不声称等同正式赛分数。
- **答案是参考、不是官方标准答案**：结果填空 / 代码补全答案由公开题解多源交叉并在本地编译运行核验，`single-*` / `conflict` 等状态仅作参考警示，严禁编造。
- **无服务器决策（2026-12-22 沐子确认）**：当前没有 `git.zyyc.cc` 或其他 VPS，**不实施** Judge0/Piston 自建后端；引擎已为后端预留 runner 注入点与 `engine: 'judge0'` 类型（见 §11）。

未配置 judge 分片的题目（含不进入分点的 `C# (Mono)` 等）自动回退到阶段 3 之前的旧单样例运行链路（Wandbox / Pyodide），两条链路并存、互不影响。

---

## 2. 架构与数据流

### 2.1 分层

| 层 | 位置 | 职责 |
|---|---|---|
| 磁盘数据 | `problems/lanqiao/data/judge/<id>.js`、`data/answers/<id>.js` + 各自 `catalog.js` | 单题评测配置 / 参考答案分片，题目页按需懒加载，独立于题面分片 `data/q/`，不被 `build_cloud.py` 重建覆盖 |
| 数据模型与校验 | `web/src/data/judge/types.ts`、`schema.ts`、`normalize.ts`、`score.ts`、`load.ts`、`storage.ts` | TS 类型、配置校验、输出归一化、逐点计分、分片懒加载、本地记录存储 |
| 执行器 | `web/src/data/judge/runners/{types,index,wandbox,pyodide}.ts` | 统一 `CaseRunner` 契约；python→Pyodide，cpp/c/java→Wandbox；`engine.ts` 只依赖接口，可注入 mock / 未来 judge0 |
| 评测引擎 | `web/src/data/judge/engine.ts` | 校验配置 → 逐点串行运行 → checker 判定 → 逐点计分 → 汇总，支持 `AbortSignal` 与进度回调 |
| UI | `web/src/components/JudgePanel.vue`、`AnswerReference.vue`；集成于 `web/src/components/PracticeDesk.vue` | 总分/用例表/状态徽章/用时/编译错误/手动 stdin/重跑/历史回放；填空与代码补全答案卡片 |
| 记录 | `web/src/records/practice.ts`、`backup.ts`、`runtime.ts` | `practice.attempt.<uuid>` 持久化、备份合并、StudyRecords 白名单与 IndexedDB 同步 |
| 构建部署 | `web/scripts/compat.mjs`、`.github/workflows/site.yml`、`sw.js`、`web/public/sw.js` | Astro 构建 + 旧站合并 + 数据分片同步 + SW + GitHub Pages 部署 |

### 2.2 一次分点练习的数据流

```
题目页 problem.html?id=<id>
  └─ load.ts 动态 <script> 加载 data/judge/<id>.js（失败静默 undefined → 回退旧链路）
       └─ PracticeDesk 选定语言（仅 config.languages 内可选）
            └─ runJudge(config, code, lang, { signal, onProgress, runner? })
                 ├─ validateJudgeConfig（schema.ts）
                 ├─ 逐 testCase 串行调用 runCase（runners/index.ts）
                 │    ├─ python → runPythonCase（本地 Pyodide）
                 │    └─ cpp/c/java → runWandboxCase（公共 API）
                 ├─ compareOutput（normalize.ts）：exact/whitespace/numeric/tokenset
                 ├─ 命中 AC 得该点 score，其余 0；CE 后续点补 CE(0) 并停止
                 └─ aggregate（score.ts）→ SubmissionResult
                      ├─ JudgePanel 渲染总分、逐点表、diff、CE 块、进度
                      └─ saveAttempt（practice.ts）→ StudyRecords.merge 持久化
                           └─ 部分分未满分自动进错题本（见 §7）
```

`load.ts` 以全局变量 `window.LQ_JUDGE_<id>` / `window.LQ_JUDGE_CATALOG` 读取分片；答案分片对应 `window.LQ_ANSWER_<id>` / `window.LQ_ANSWER_CATALOG`。懒加载失败不阻断做题，只降级到旧链路或隐藏答案卡片。

---

## 3. 评测模型与计分

### 3.1 状态机（`JUDGE_STATUSES`）

| 状态 | 含义 | 该点得分 |
|---|---|---|
| `AC` | 输出通过 checker | 得 `testCase.score` |
| `WA` | 程序正常结束但输出不匹配 | 0 |
| `TLE` | 超过该点时限 | 0 |
| `MLE` | 超过内存限制（runner 能判定时） | 0 |
| `RE` | 运行时错误（非编译错误） | 0 |
| `CE` | 编译错误：**整题 0 分**，后续用例不再执行、统一补 `CE` | 0 |
| `SE` | 引擎/中止状态：用户主动中止时未执行点标记 `SE`，不计用户失分、可重试 | 0 |

整题状态优先级（`score.ts`）：`CE > TLE > MLE > RE > WA > SE`；全部点 `AC` 时整题 `AC`。

### 3.2 计分规则

- **逐点累加**：`earned = Σ(AC 点 score)`，`maxScore = Σ testCase.score`（缺省回退 `config.totalScore`）。这是沐子确认的官方练习口径：7 个用例过 3 个即得 3 个点的分。
- `scoring: 'sum' | 'partition'`：当前两者等价（每点权重已在 `testCases.score` 给出）；`partition` 字段保留给未来官方分区权重。
- **CE 整题强制 0 分**（对齐官方「编译错误不进入用例评分」），即使前面有点 AC 也不计分。
- 中止时已完成点保留得分，未执行点为 `SE`（`engine.ts`）。
- 进度事件 `onProgress` 逐点回传 `index/total/caseId/status/earned/totalEarned`，供面板实时刷新。

### 3.3 输出比对 checker（`CHECKER_KINDS`）

- `exact`：逐字节精确匹配。
- `whitespace`：忽略首尾/多余空白差异（普通编程题默认）。
- `numeric`：浮点数值比对，默认相对/绝对容差 `1e-6`（练习口径，可在用例级 `tolerance` 覆盖）。
- `tokenset`：按 token 集合比对（顺序不敏感，用于多解输出）。

### 3.4 时限与内存

- 配置级 `timeLimitMs / memLimitMb` 对齐题面，用例级可覆盖（`TestCase.timeLimitMs/memLimitMb`）。
- Wandbox 的 `timeMs` 含网络/排队，仅作练习参考；`memoryKb` 在 Wandbox/Pyodide 无可靠数据时**留空，不编造**（见 `runners/types.ts`）。
- 旧单样例 Python 链路（`web/src/data/python.ts`）另有前端保护：约 5 秒超时、输出超过 64 KiB 截断；分点 judge 的 Python runner 复用 Pyodide 并按用例时限软超时。

---

## 4. 数据 Schema 与校验

### 4.1 评测配置（`JudgeConfig`，TS 为准）

关键字段：`problemId / kind(program|result-fill|code-fill) / languages / totalScore / scoring / timeLimitMs / memLimitMb / checker / testCases[] / note / version`。

`TestCase`：`id / input / expected / score / visible / kind(sample|normal|boundary|stress) / source(sample|generated|authorized|manual) / timeLimitMs? / memLimitMb? / checker? / tolerance?`。

- `visible=true` 为公开样例；`false` 为自造/隐藏练习点，练习台对 `false` 只展示状态、不展示输入。
- `source` 记录用例来源与可信度；`note` 注明非官方声明。

运行结果 `SubmissionResult`：`id / problemId / language / code / totalScore(实际得分) / maxScore / status / cases: CaseResult[] / compilerError? / submittedAt / engine('wandbox'|'pyodide'|'judge0') / configVersion`。

### 4.2 校验层级

- **前端**：`web/src/data/judge/schema.ts` 的 `validateJudgeConfig`（结构、分值合计、语言、checker 等），引擎运行前强制校验，非法配置直接抛错。
- **磁盘分片**：`python problems/lanqiao/source/build/check_judge.py` 校验文件名/id、schema、`sum` 模式分值合计等于 `totalScore`、case id 唯一、`q/<id>.js` 存在、catalog 一致、sample 与题面公开样例 compact 血缘、覆盖率。
- **构建管线单测**：`test_build_judge_samples.py`（19/19）；前端 judge 引擎/计分/归一化单测随 `web npm test`（109/109）。

### 4.3 答案分片（`answers/`）

`data/answers/<id>.js` 字段：`id / kind(result-fill|code-fill) / title / answer / confidence / source[] / candidates[] / updatedAt / note`。

置信度（`confidence`）：

- 结果填空：`verified-run`（≥2 独立来源本地编译运行一致）、`verified-cross`（洛谷正文答案与本地跑通输出一致，≥2 独立来源）、`cross-run`（文本有异议，以运行输出为准并记录异议）、`single-run` / `single-cross`（仅 1 个可追溯来源，前端警示）、`manual` / `authorized`（人工/授权，受保护）。
- 代码补全：组级 `verify.status`（`verified / compiled-stdin / compile-failed / missing-slot / compiled` 等），空位级 `fill-verified / fill-cross / fill-single / fill-conflict`。

`source[]` 保留 `aid/author/lang/source/url/file/year/method`，`method ∈ run | text | web | solver | extract`，保证可追溯。校验：`check_answers.py`（schema、verified 来源数、code-fill 结构、catalog 一致、覆盖率）+ `web/tests/answer-schema.test.mjs`（10/10）。

---

## 5. 用例来源、合规与「不编造」原则

1. **公开样例批量导入**：`build_judge_samples.py` 从 `data/q/<id>.js` 的 `samples` 生成 `source='sample'` 用例，n 个样例均分 100（`base=100//n`，前 `100%n` 个点各 +1，合计严格 100），时限/内存从题面解析（缺省 1000ms / 128MB），默认四语言 `cpp,c,java,python`；普通题 `checker=whitespace`，浮点题自动 `numeric`。
2. **自造点**：`source='generated'` 的边界/压力用例必须由**可运行参考解或暴力解**生成期望，`oracle='community'`，不得冒充官方答案；待建的 `gen_judge_cases.py` 负责批量生成。
3. **无公开样例的编程题（当前 12 题）**：需要可运行参考解才能补点，**禁止编造输入/期望**；在补齐前不进入分点。
4. **填空/选择/代码补全**：标准答案在题面分片无结构化字段，严禁臆造；答案管线只收录多源交叉或本地核验通过的内容，缺失即跳过并列入待人工清单。
5. **题解版权**：Dotcpp / 蓝桥云课 / 洛谷题解为 UGC，`source[]` 保留作者与原文链接，页面标注「内容来自公开题解，版权归原作者」；题解不能直接当标准答案，须经核验。
6. **非官方声明**：JudgePanel 与 AnswerReference 均明示「练习用例 / 练习参考答案，非蓝桥官方评测数据或标准答案」。

---

## 6. 语言与编译器版本

| 语言 | 执行器 | 说明 |
|---|---|---|
| `cpp` | Wandbox | 公共 API，运行时选择该语言最新稳定编译器（前端单测锁定「newest stable compiler」选择行为）；编译错误原文回传 |
| `c` | Wandbox | 同上（C11 口径） |
| `java` | Wandbox | 源码适配为 `prog.java`，处理 `public class` 差异，不影响其他语言 |
| `python` | 本地 Pyodide 0.27.7 | WebAssembly 本地运行，不依赖 Wandbox；运行时文件由 `compat.mjs` 拷到产物 `assets/python-0.27.7/` |
| `csharp` | 旧单样例链路 | `C# (Mono)` 不在 `JUDGE_LANGUAGES`（分点仅 cpp/c/java/python），未配置分点时走旧 Wandbox 链路 |

- Wandbox 编译器版本由服务端动态决定，**不锁定具体 g++/javac 小版本**；若未来接入自建后端，可在 `runners/judge0.ts` 固定镜像版本。
- 公共 Wandbox API 存在限流/不稳定风险：runner 串行执行以保证稳定，错误经 `RunnerOutcome.error/compilerError` 明确展示；Python 走本地 Pyodide 可作为无网络时的兜底（首次需加载 wasm 运行时）。

---

## 7. 记录、错题本与草稿兼容

### 7.1 练习记录（`practice.attempt.<UUID>`）

- 分点结果复用既有 `practice.attempt.<id>` 键，`id = crypto.randomUUID()`（`PracticeDesk.vue`），**不新增存储前缀**。
- `Attempt` 在旧字段基础上新增可选字段：`score / maxScore / caseResults / judgeConfigVersion / judgeEngine`；旧记录缺省这些字段仍可正常读取（`practice.ts` 的 `validAttempt` 与 `attempts()` 兼容）。
- `runtime.ts` 的 `allowed()` 用 `historyKey = /^practice\.attempt\.[a-f0-9-]{36}$/` 放行该前缀，**无需修改白名单**；若未来改用独立 `practice.judge.*` 前缀，才需在 `allowed()` 加白名单并补测试（`judge/storage.ts` 顶部注释已说明）。
- `saveAttempt` 经 `StudyRecords.merge` 写入 IndexedDB 并维护 localStorage 镜像；`backup.ts` 对 `practice.attempt.*` 做导入校验与跨标签合并（`updated` 较新者胜）。

### 7.2 错题本收录口径（`isMistakeAttempt`）

- 整题 `outcome='wrong'` 自动收录；或
- `outcome='mismatch'` 且带 `caseResults`、`0 < score < maxScore`（**部分分但未满分**）自动收录。
- 旧单样例 mismatch（无 `caseResults/score`）维持原行为；`CE` / `SE` 不自动收录（编译错误与中止不计入错题）。

### 7.3 草稿键兼容

- 蓝桥草稿键 `lq.code.<id>.<cpp|c|java|py>`（python→`py`），与旧 `exam.js` 历史裸键同构；`PracticeDesk.readDraft()` 直接 `localStorage.getItem` 读取，不依赖 `practice.draft.*` 元数据。
- `backup.ts` 白名单放行 `lq.code.*` 与 `practice.code.*`；切语言按对应键恢复，重做（retry）使用独立键。
- `browser-judge.mjs` 覆盖「预置 `lq.code.1882.java` → 切 Java 恢复草稿」的 E2E。

---

## 8. Service Worker 与缓存

站点只有**一套** Service Worker：`web/public/sw.js`（缓存名 `zyyc-web-public-7`），Astro 构建输出到 `/sw.js`，由 `web/src/layouts/Site.astro` 注册。旧静态站根 `sw.js`（`zyyc-static-*`）已在阶段 7 移除，不再双轨并存。

| SW | 缓存名 | 服务对象 | 关键策略 |
|---|---|---|---|
| `web/public/sw.js`（构建产物 `/sw.js`） | `zyyc-web-public-7` | Astro 新站（全站唯一） | **无 install 预缓存**；页面导航缓存优先 + 后台静默更新；其他资源 network race（慢于 3s 先用缓存）；`/_astro/` 不可变缓存；JSON 响应校验；最多 160 条；activate 回收旧版 `zyyc-web-public-*` 与旧根站遗留 `zyyc-static-*`，保留无关第三方缓存 |

- 全站唯一 SW 由 `web/src/layouts/Site.astro` 注册 `/sw.js`；旧站 `assets/js/site.js` 的 SW 注册块已在阶段 7 移除，根目录不再保留 `sw.js`，`package-site.cjs` 根文件白名单同步删除该项。
- 注册唯一性、旧根缓存与旧版新缓存回收、无关缓存保留、弱网 stalled 回退、离线回访与学习记录不丢，由 `web/tests/browser-cache.mjs` 端到端覆盖（隔离 origin 直接提供产物 SW，其余路径转发 astro preview）。
- `web/tests/cache.test.mjs` 从 `web/public/sw.js` 源码正则读取版本号，**bump 版本无需改测试**；activate 清理规则（同时回收 `zyyc-static-*` 与旧 `zyyc-web-public-*`）由该单测断言。
- 题目分片文件名是 `<id>.js`（**无内容 hash**）：更新后 SW 以网络优先 / 后台刷新获取新分片；弱网下可能短暂使用旧缓存，下次刷新即更新。若改了 SW 逻辑，必须同步 bump `CACHE` 版本；客户端不更新时可硬刷新或在 Application → Service Workers 手动更新。

---

## 9. 构建、CI 与部署

### 9.1 本地生产构建（Node ≥ 24）

```powershell
# Windows PowerShell，本机用 NVM 的 Node v24.24.0（Doubao 自带 v22 会导致 astro 报错，需前置 PATH）
$env:PATH = "D:\yg\knowcamp\tools\NVM\nodejs;" + $env:PATH
cd web
npm run build      # clean.mjs → astro build（outDir=.cache/web-site）→ scripts/compat.mjs
npm run preview    # 本地预览 .cache/web-site（astro preview）
```

`compat.mjs` 负责：打包旧站到 `.cache/web-compat` 并以 `force:false` 合并进 `.cache/web-site`（Astro 已生成的 `sw.js` 等不被覆盖）；同步 `problems/lanqiao/data/q`、`data/judge`、`data/answers`、`articles/upstream/_media`；把 `web/src/records/runtime.ts` 编译为 `assets/records/study-store.js` 并注入所有 HTML；拷贝 Pyodide 运行时到 `assets/python-0.27.7/`。**新增数据目录时必须在 `compat.mjs` 增加对应的 `cpSync` 清单。**

### 9.2 CI（`.github/workflows/site.yml`，push `main` 触发）

1. `node assets/notices/_build/archive.cjs --check`
2. `node --test tests/*.test.cjs`（根测试）
3. `web/` 下 `npm ci && npm run check && npm run build && npm test`
4. 安装 Playwright Chromium 并 `npm run test:browser`
5. `deploy-state.cjs` 判断是否需要部署；需要时上传 `.cache/web-site` 为 Pages artifact 并部署到 GitHub Pages。

> 当前改造在分支 `feat/judge-scoring`，**未 push、未合并 main**；真正上线需沐子确认后 push 到 `main` 由 CI 自动部署。阶段 7 期间的本地验证均在 `.cache/web-site` 生产产物上完成。

### 9.3 提交约定

遵循仓库 `AGENTS.md`：临时产物（脚本/截图/日志/缓存）统一放 `.cache/`（gitignore，不提交、不部署）；正式源码按目录归位；提交前 `git status --short` 精确 `git add`，**不用 `git add -A`**；沐子明确说「提交」后才 commit，不自动 push。

---

## 10. 灰度现状与批量铺开计划

### 10.1 已完成的「灰度」（实际已超过 3–5 题）

- **编程分点**：`check_judge.py` 948 个 judge 分片 / 1030 个测试点（1027 sample + 1882 的 3 个 generated），覆盖率 68.1%；**所有有公开样例的编程题已 100% 覆盖**。
- **填空答案**：`check_answers.py` 423 个答案分片 / 1856 条来源 / 433 目标题，覆盖率 97.7%；结果填空 346/346 全覆盖，代码补全 77/84。
- **E2E 回归**：`browser-judge.mjs` 覆盖 1882 全 AC 100 / 部分分 50 / 逐点记录回放 / 刷新持久化 / CE 块 / 旧草稿恢复；临时回归覆盖 lq464 代码补全卡片、lq1018 多源答案、lq647 单源警示。
- **综合 E2E**：`browser-practice.mjs` 覆盖练习台桌面/移动交互、旧 Python 单链路（停止 / 5s 超时 / 64KiB 截断 / 自定义 stdin，P9420）、复盘与错题本、AI 诊断 mock、备份 v3 导入导出、题解懒加载与 native 竞赛/算法页；已纳回 `run-browser.mjs` 串行编排（`npm run test:browser` 共 6 脚本）。

### 10.2 剩余缺口（不编造、不强行升级）

- 编程题：12 道无公开样例，需可运行参考解后由 `gen_judge_cases.py` / `build_judge_samples.py` 补点。
- 代码补全：6 题整题无候选 + lq494 无本地题解；4 个 `compile-failed` 组（lq434/lq469/lq472/lq493）与 3 个 `compiled-unmatched` 组（lq478/lq479/lq492）保留红/琥珀徽章，不强行升级。
- 选择 1 题（真题无结构化选项）、兜底填空 2 题后置；结果填空已 100%。
- 自造边界/压力点生成器 `gen_judge_cases.py` 待建（期望必须来自可运行参考解/暴力解）。

### 10.3 批量命令（本地采集、人工确认后提交）

```powershell
# 编程分点：先 --dry-run 预览，再落盘；--refresh 重建纯 sample 分片（保护手工点）
python problems/lanqiao/source/build/build_judge_samples.py --all --dry-run
python problems/lanqiao/source/build/build_judge_samples.py --all
python problems/lanqiao/source/build/check_judge.py

# 填空/代码补全答案：--ids 试点，--refresh 重建管线分片（manual/authorized 保护）
python problems/lanqiao/source/build/build_answers.py --ids lq1018,lq410
python problems/lanqiao/source/build/build_answers.py --all
python problems/lanqiao/source/build/check_answers.py
```

---

## 11. 可选后端方案（当前无服务器，暂缓）

未来若沐子提供 VPS（如 `git.zyyc.cc` 或其他主机），可在**不改 `engine.ts`** 的前提下接入服务端沙箱：

1. 用 Docker Compose 部署 Judge0 或 Piston，暴露 `/api/judge`（硬超时、内存限制、隐藏用例、可选持久化）。
2. 新增 `web/src/data/judge/runners/judge0.ts`，实现 `CaseRunner` 同一契约（`RunCaseRequest → RunnerOutcome`），在 `runners/index.ts` 按配置/环境路由；`SubmissionResult.engine` 已含 `'judge0'`。
3. 密钥、限流、鉴权与隐藏用例管理放在后端；前端只负责提交代码与渲染逐点结果。
4. 接入后仍需保留 Wandbox/Pyodide 作为无后端兜底，并补 runner 单测与 E2E。

**当前决策（2026-12-22）：无服务器，阶段 7 不实施后端，纯前端方案交付。**

---

## 12. 故障排查

| 现象 | 排查方向 |
|---|---|
| 分点面板不出现 | 该题无 `data/judge/<id>.js` 或 catalog 未收录；`load.ts` 加载失败会静默回退旧链路。检查文件存在、Network 404、SW 旧缓存（硬刷新 / 升级 CACHE） |
| Wandbox 报错 / 限流 / CE | 公共 API 不稳定，串行 + 重试；CE 块展示 g++/javac 原文；可切换 Python（本地 Pyodide） |
| Python 加载慢 / 超时 | 首次需加载 Pyodide wasm；旧链路约 5s 超时、64KiB 输出截断；停止按钮触发 abort，未执行点记 `SE` |
| 记录未同步 / 错题本缺失 | StudyRecords 状态为 `degraded:*`（IndexedDB 异常）；attempt id 必须是 UUID；仅 `wrong` 或「部分分未满分」进错题本，CE/SE 不进 |
| 答案徽章为红/琥珀 | `single-*` 为单源参考、`conflict` 为多源冲突、`compile-failed/unmatched` 为核验未通过，均非权威，不强行升级 |
| SW 不更新 | 确认 `CACHE` 已 bump、浏览器硬刷新；Application → Service Workers → Update；`browser-cache.mjs` 可复现注册/缓存清理/弱网/离线 |
| 构建后分片缺失 | 确认 `compat.mjs` 同步清单含 `data/judge`、`data/answers`；`npm run build` 后核对 `.cache/web-site/problems/lanqiao/data/` 数量与源一致 |

---

## 13. 测试与验收命令

```powershell
# web 前端（Node ≥24，本机先前置 NVM PATH）
cd web
npm test                 # node --test tests/*.test.mjs，阶段 6 基线 109/109
npm run check            # astro check + vue-tsc，0 错误
npm run build            # 284 页 + compat 同步
npm run test:browser     # build + 6 个 Playwright E2E（browser/records/cache/judge/practice/learning-ai）

# 根测试与归档
node --test tests/*.test.cjs                                   # 220 tests / 214 pass / 6 skip（联网 live 测试默认 skip；阶段 7 删除 legacy sw-cache 测试）
node assets/notices/_build/archive.cjs --check                 # 赛事/公告归档一致性

# Python 数据管线
python problems/lanqiao/source/build/test_build_judge_samples.py   # 19/19
python problems/lanqiao/source/build/test_build_answers.py          # 49/49
python problems/lanqiao/source/build/check_judge.py                # 948 分片 / 1030 点 / 68.1%
python problems/lanqiao/source/build/check_answers.py              # 423 分片 / 1856 来源 / 97.7%
```

> 上述数字为 2026-12-22 阶段 7（SW 单一化）验收基线；数据管线更新后以脚本实际输出为准。

---

## 附录：关键文件清单

- 评测引擎：`web/src/data/judge/{types,schema,normalize,score,engine,load,storage}.ts`
- 执行器：`web/src/data/judge/runners/{types,index,wandbox,pyodide}.ts`
- 前端 UI：`web/src/components/JudgePanel.vue`、`AnswerReference.vue`、`web/src/components/PracticeDesk.vue`
- 记录兼容：`web/src/records/{practice,backup,runtime}.ts`
- 答案加载：`web/src/data/answers/{types,schema,load}.ts`
- 数据分片：`problems/lanqiao/data/judge/`、`problems/lanqiao/data/answers/`
- 数据管线：`problems/lanqiao/source/build/{build_judge_samples,check_judge,build_answers,check_answers}.py`
- 构建部署：`web/scripts/compat.mjs`、`web/package.json`、`.github/workflows/site.yml`
- 缓存：`web/public/sw.js`（全站唯一 SW，`zyyc-web-public-7`，构建为 `/sw.js`）
- 计划与阶段记录：`docs/judge-overhaul-plan.md`
