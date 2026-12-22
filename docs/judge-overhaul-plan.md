# 蓝桥真题「分点得分」评测改造计划

- 生成日期：2026-12-21
- 工作分支：`feat/judge-scoring`（从 `main` 切出）
- 状态：**阶段 0–4 已完成并提交（`2e522b7`、`c45ae1f`）；阶段 5a/5b（编程题分点数据管线）已完成并通过验收（948 分片 / 1030 点 / 覆盖率 68.1%，`check_judge.py` 全绿、Python 单测 19/19、前端 judge 单测 40/40）；阶段 5c 答案管线 + C5 前端已完成：结果填空 **346/346 全覆盖**（254 verified-run + 80 verified-cross + 2 single-run + 4 single-cross + 4 cross-run + 2 manual）+ 代码补全 77 分片（增量 B 回填编译运行核验后：fill-verified 58 / fill-cross 5 / fill-single 5 / fill-conflict 9；组级 verified 74、compiled-stdin 12、compile-failed 4、missing-slot 5、compiled 3），共 **423 分片 / 1856 来源、覆盖率 97.7%**，`check_answers.py` 全绿、Python 单测 49/49、answer 前端单测 10/10、`npm run check` 0 错误、`npm run build` 284 页；阶段 5a/5b/5c 已提交（`f88a494`）；阶段 6 测试与质量已完成并通过全量验收（web 109/109、根 227/221/6skip、Python 49+19、check_answers 423/1856/97.7%（C2 前 335/1398/77.4%）、check_judge 948/1030/68.1%、archive 73/201/201、npm check 0 错、build 284 页、test:browser 5 脚本全绿），本轮 4 个 `web/tests/` 文件 + 本计划文档改动待沐子确认后提交；~~C2 补抓（88 题，需 cookie）~~ 已完成（洛谷专栏通道，结果填空 346/346）、code-fill 剩余 7 题（6 无候选 + lq494 无源）；阶段 7 已完成代码与文档：生产构建与 compat 核对、StudyRecords 复核（复用 `practice.attempt.*`，无需改 runtime）、`docs/judge-system.md`、**SW 统一为 `web/public/sw.js` 唯一（沐子拍板删除根 `sw.js` 与 legacy 迁移 E2E，新 SW activate 回收 `zyyc-static-*`，`browser-cache.mjs` 重写为单一 SW 回归）**、无服务器后端暂缓（纯前端交付）；最终全套验收后提交**（分支 `feat/judge-scoring`，未 push、未合并 main）
- 负责人：沐子（决策/验收）＋ 豆包（执行/汇报）
- 汇报机制：**每完成一个阶段 → 跑该阶段验收清单 → 向沐子汇报 → 收到「同意」后才进入下一阶段**；未获同意不跨阶段推进。

---

## 0. 背景与修正基线（已与沐子确认）

1. **蓝桥云课练习平台 = 官方比赛方式**：同一套评测语义——编译后**逐测试用例独立运行、按点计分**，过几个点得几个点的分；`pass_rate:100` 只是全对时的汇总值，**不是「全过才给分」**。练习与正式赛差异仅在**用例集、每点分值、时限/内存、题目总分**等配置，不是两套引擎。
2. **目标语言收敛为 4 种**：C++17（g++）、C11（gcc）、Java 11、Python 3。PyPy3 / Go / JavaScript 不投入；现有 `csharp` 适配器保留不删，但不进蓝桥主线。
3. **本站复刻「评测机制」而非调用蓝桥 API**：静态站不合法、不稳定地依赖官方 opcenter；在浏览器（可选自建后端）复刻「编译 → 逐点运行 → 比对 → 计分 → 汇总」，使用本站自建用例与分值，UI 明确标注「练习用例，非官方隐藏数据，成绩仅供练习」。

> 官方规则依据：蓝桥杯官网通知《软件赛竞赛规则及说明》「编程大题：多个评测数据，每个评测数据有对应分数，输出匹配即得该点分数」；英文规则 PDF 含 partition score ranges（分区评分）；高校转发规则含「多个测试用例单独计分，通过则该用例得分」「C/C++ main 返回 0、Java 无 package 且主类 Main」等约束。

---

## 1. 目标评测模型（单一引擎，对标官方）

### 1.1 评测管线

```
代码 + 语言 + JudgeConfig（用例集/分值/时限/内存/checker）
  → 编译阶段：按语言选编译器；CE 则整题 0 分，原样回传 stderr
  → 逐测试点独立运行：stdin 喂入，限时/限内存，捕获 stdout/stderr/退出码/用时/内存
  → 输出判定：二元 AC / 非 AC（不做相似度给分）；checker 按题选择
  → 逐点计分：AC 得该点 score，WA/TLE/MLE/RE 得 0；CE 全 0
  → 汇总：totalScore = Σ 各点得分（默认 sum；可选 partition 分区加权）
  → 持久化 + 分点 UI：总分、用例表、状态、用时/内存、编译错误、历史回放
```

### 1.2 状态机

| 状态 | 含义 | 该点得分 |
|---|---|---|
| `AC` | 输出与期望匹配 | 该点 `score` |
| `WA` | 运行成功但输出不符（含多余输出、空白/换行不符） | 0 |
| `TLE` | 超时被终止 | 0 |
| `MLE` | 超内存被终止 | 0 |
| `RE` | 运行时错误（非 0 退出、异常、Java 主类错误等） | 0 |
| `CE` | 编译错误（整题短路，所有点 0，回传编译器 stderr） | 0 |
| `SE` | 评测引擎/网络/服务异常（不计入用户失分，可重试） | — |

### 1.3 判题规则（UI/模板对齐官方）

- 严格输出格式：多余空格、换行、调试输出都判 WA；默认 checker 做行尾空白 / CRLF / 末尾空行规范化，不做模糊匹配。
- 浮点题可选 `numeric`（容差）、多解题可选 `tokenset`（无序 token 集合）；蓝桥多数题用 `exact` / `whitespace`。
- C/C++：`main` 返回值必须 0（否则 RE）；Java：无 package、主类必须 `Main`（Wandbox 已自动去 `public`）；Python：仅标准库。
- 超时/内存：练习平台实测 2s/256M，正式赛按题面 `timeLimit`/`memLimit`；前端 Wandbox/Pyodide 仅软超时（AbortController），硬沙箱留待可选后端。

### 1.4 数据结构（TS 为准，新旧版共用）

```ts
// web/src/data/judge/types.ts
type JudgeStatus = 'AC'|'WA'|'TLE'|'MLE'|'RE'|'CE'|'SE';
type CheckerKind = 'exact'|'whitespace'|'numeric'|'tokenset';
interface TestCase {
  id: string; input: string; expected: string;
  score: number;                 // 该点分值（默认 100/用例数，或按分区加权）
  visible: boolean;               // 公开样例=true；自造/隐藏=false
  kind: 'sample'|'normal'|'boundary'|'stress';
  timeLimitMs?: number; memLimitMb?: number;
  checker?: CheckerKind; tolerance?: number;
  source: 'sample'|'generated'|'authorized'|'manual';
}
interface JudgeConfig {
  problemId: string;
  kind: 'program'|'result-fill'|'code-fill';
  languages: Array<'cpp'|'c'|'java'|'python'>;
  totalScore: number;             // 默认 100
  scoring: 'sum'|'partition';
  timeLimitMs: number; memLimitMb: number;
  checker: CheckerKind;
  testCases: TestCase[];
  note?: string;                 // 用例来源/可信度/非官方声明
  version: number;
}
interface CaseResult {
  caseId: string; status: JudgeStatus; score: number;
  timeMs?: number; memoryKb?: number;
  output?: string; error?: string;
}
interface SubmissionResult {
  id: string; problemId: string; language: string; code: string;
  totalScore: number; maxScore: number; status: JudgeStatus;
  cases: CaseResult[]; compilerError?: string;
  submittedAt: number; engine: 'wandbox'|'pyodide'|'judge0';
  configVersion: number;
}
```

---

## 2. 仓库现状与切入点（阶段 0 已核对到文件/函数）

| 现状 | 位置 | 改造约束 |
|---|---|---|
| 新版练习台单次运行 | `web/src/components/PracticeDesk.vue:508 verify()`：Python 走 `runPython`，编译型走 `runWandbox`，仅 `normalize(output)!==expected` 判 `mismatch/sample/match/run` | 升级为批量用例 + 逐点计分；保留手动 stdin、AI 诊断、attempts 流程 |
| 记录 schema 严格校验 | `web/src/records/practice.ts:28 Attempt`、`:49 validAttempt()` | 新增 `score/maxScore/caseResults` 必须同步扩展类型与校验，否则 `attempts()` 抛「练习记录格式无效」 |
| 持久化白名单 | `web/src/records/runtime.ts:30 allowed()` | 复用 `practice.attempt.<uuid>` 则无需改；若新增 `practice.judge.*` 前缀必须加白名单 |
| 语言表已含 4 语言 | `practice.ts:1 languages`（cpp/c/python/java/csharp） | 主线 4 种；csharp 保留不主推 |
| 蓝桥题目适配 | `web/src/data/question.ts:49 adapt()`、`web/src/data/lq.ts buildLqInfo()` | JudgeConfig 按 `lq::<id>` 注入；**阶段 3 需对齐新入口 `lanqiao-unit.ts`** |
| 旧版编辑器只编辑 | `problems/lanqiao/assets/exam.js:361 LQ.mountEditor`，`editorLangs` 仅 cpp/c/py（缺 Java） | 线上 Astro 页在 `#practice-host` 存在时跳过它；阶段 4 仅补 Java 草稿键兼容，不重写引擎 |
| 新旧共存挂载 | `web/src/pages/[...secondary].astro:23,131` 对 `problem.html/q.html` 注入 `#practice-host`；旧 `problem.html:511/524/608` 检测后跳过旧编辑器并派发 `practice-ready`；`PracticeDesk.vue:220-228` 监听并 `start()` | 主战场 = Astro PracticeDesk + 新增 judge 模块 |
| 部署合并 | `web/astro.config.mjs`（outDir `.cache/web-site`）+ `web/scripts/compat.mjs`（打包旧站→合并→同步 `data/q`→注入 study-store→拷 Pyodide） | 新增 judge 数据目录需在 compat 同步清单加一行；SW 缓存版本同步 |
| 已有测试可扩展 | `web/tests/wandbox.test.mjs`、`practice.test.mjs`、`lq-adapt.test.mjs`、`browser-practice.mjs`、`run-browser.mjs` | 扩展现有文件，不重复新建 |
| 数据层无评测字段 | `problems/lanqiao/data/q/<id>.js` 仅 `samples`；`data/README.md:111-138` | JudgeConfig 独立分片 `data/judge/`，不污染 q 题面分片（防 `build_cloud.py` 重建覆盖） |

### 2.1 阶段 0 实测：工作区在途改动（非本任务产生，保留不提交）

切到 `feat/judge-scoring` 后 `git status` 显示：

- `M web/src/data/question.ts`（+15/-3）：`Question` 补 `diffRaw/diffFrom/pct/pctFrom/num/images/refs/slot/paperRefs/papers/rawTitle/trackFrom` 字段；`adapt(q, linksOverride?)` 增加可选 prev/next 覆盖参数。
- `?? web/src/data/lanqiao-unit.ts`（13.3KB）：**蓝桥题目页新数据入口**，直接加载 `data/q/<id>.js`（必要时回退 catalog + 整年分片），不再依赖旧 `problem.html` 写入 `window.practiceQuestion`；含 `LanqiaoUnit/LanqiaoNav/SolutionItem/PaperMeta` 类型。
- `?? web/src/data/site-markdown.ts`（6.6KB）：从 `assets/content/markdown.js` 迁移的 TS 版 Markdown 渲染，供练习台独立渲染题面。

处置原则：**不回退、不覆盖、不代提交**；阶段 1 只新增文件（零冲突）；阶段 3 改 `PracticeDesk.vue`/`question.ts` 前先与 `lanqiao-unit.ts` 新入口对齐，JudgeConfig 注入挂到 `LanqiaoUnit.q`。

---

## 3. 阶段点总览

| 阶段 | 名称 | 核心产出 | 验收方式 | 依赖 |
|---|---|---|---|---|
| 0 | 基线保护与入口厘清 | 分支、git 状态盘点、practice-host 映射、试点 lq97 | 本文件 + 阶段 0 汇报 | — |
| 1 | 评测数据 Schema 与校验 | `web/src/data/judge/types.ts`、`data/judge/<id>.js`、`check_judge.py`、schema 测试 | 校验脚本 + 单测绿 | 0 |
| 2 | 前端分点评测引擎 | `web/src/data/judge/`（normalize/runners/engine/score/storage） | mock 单测覆盖全路径 + `npm run check` | 1 |
| 3 | 集成 PracticeDesk + 分点 UI | `JudgePanel.vue`、Attempt 扩展、verify 批量分点、历史回放 | lq97 浏览器四路径 E2E | 2 |
| 4 | 旧版入口与草稿兼容 | practice-host 嵌入/跳转确认、exam.js 补 Java、旧草稿不丢 | 旧 URL 可进入、草稿保留 | 3 |
| 5 | 用例与分值数据管线 | samples 批量导入、自造用例、分值模型、catalog 覆盖率 | check_judge 全绿 + 首批代表题 | 1 |
| 6 | 测试与质量保障 | 单元/回归/E2E/数据校验、构建与 archive 自检 | 全测试 + build + 自检清单 | 3,5 |
| 7 | 部署、文档与灰度 | compat 同步、SW、docs、可选后端、灰度 3–5 题 | 生产构建 + 灰度验收 | 6 |

> 阶段 5（数据管线）与阶段 3/4 可并行推进，但验收以阶段 1 schema 为前提。

---

## 4. 各阶段详细任务与验收清单

### 阶段 0 · 基线保护与入口厘清（当前）

**任务**
- [x] 从 `main` 创建并切换 `feat/judge-scoring`。
- [x] `git status --short` / `git diff` 盘点工作区，识别 3 个在途改动并保留。
- [x] 厘清 `#practice-host` 注入与新旧 DOM 融合机制（`[...secondary].astro` + `PracticeDesk.vue` + 旧 `problem.html`）。
- [x] 选定试点题 `lq97`（k倍区间，已在蓝桥实测过 7 用例与 C++/Java/Python 行为）。
- [x] 本计划落盘 `docs/judge-overhaul-plan.md`。
- [x] 沐子确认 3 个在途改动的处置（保留在工作区 / 自行提交 / 其他）。——并行重构线已由 `331036f`/`2cd124c` 提交，阶段 3 提交后工作区干净。

**验收标准**
- 分支存在且当前在 `feat/judge-scoring`；未丢失任何用户改动。
- 入口映射结论明确：线上蓝桥题目页由 Astro PracticeDesk 接管评测，旧 exam.js 编辑器在 `#practice-host` 存在时不挂载。
- 试点题与阶段 1 首个 JudgeConfig 确定。

**汇报要点**：分支名、工作区改动清单与处置、practice-host 结论、试点、下一步（阶段 1）。

---

### 阶段 1 · 评测数据 Schema 与校验（1–2 天）

**任务**
- [ ] 新建 `web/src/data/judge/types.ts`：§1.4 全部类型 + 状态/checker 常量。
- [ ] 新建 `problems/lanqiao/data/judge/<id>.js`：`window.LQ_JUDGE[id] = { config }`，按需懒加载。
- [ ] 新建 `problems/lanqiao/data/judge/catalog.js`：轻量索引（题 id、用例数、总分、来源、更新时间）。
- [ ] 新建 `problems/lanqiao/source/build/check_judge.py`：schema、input/expected 配对、score 合计=totalScore、id 唯一、时限/内存合理、problemId 对应 `q/<id>.js`、source 合法。
- [ ] 新建 `web/tests/judge-schema.test.mjs`（与 TS 类型同构，node:test）。
- [ ] 为 `lq97` 手写首份 JudgeConfig（公开样例 + 2–3 个自造边界用例，总分 100，样例点均分）。
- [ ] 更新 `problems/lanqiao/data/README.md`：judge 分片字段、分值口径、非官方声明。

**验收命令**
```powershell
node --test web/tests/judge-schema.test.mjs
python problems/lanqiao/source/build/check_judge.py
```

**验收标准**：两条命令通过；`lq97` 分片可被 `window.LQ_JUDGE` 读取；README 字段说明更新；不修改 `data/q/` 题面分片。

**汇报要点**：新增文件清单、lq97 配置摘要（用例数/分值/来源）、校验结果、是否进入阶段 2。

---

### 阶段 2 · 前端分点评测引擎（3–5 天）

**新增 `web/src/data/judge/`**

| 文件 | 职责 |
|---|---|
| `normalize.ts` | CRLF→LF、行尾空白、末尾空行规范化；`compareOutput(actual, expected, checker, tolerance)` 二元判定 |
| `runners/wandbox.ts` | 复用 `../wandbox.ts` 的 `runWandbox/pickCompiler/prepareSource`，包统一 `run()`，补超时 Abort、错误归类、输出截断 |
| `runners/pyodide.ts` | 复用现有 `runPython`（`PracticeDesk.vue:526` 引用，定位 `web/src/data/python.ts`），统一 stdin/超时/stdout |
| `runners/index.ts` | cpp/c/java→wandbox，python→pyodide；返回 `{status,output,error,timeMs,memoryKb}`；串行+限流 |
| `engine.ts` | `runJudge(config, code, lang, signal, onProgress)`：CE 短路 → 逐点执行 → 逐点结果 → 汇总 |
| `score.ts` | `aggregate(caseResults, config)`：sum/partition；CE 整题 0；总分/满分/等级 |
| `storage.ts` | 复用 `practice.attempt.<uuid>` 存 SubmissionResult（优先），或独立键（需改 runtime 白名单） |

**关键实现点**
- 软超时：AbortController + 竞速；UI 标注「前端超时为练习级，硬沙箱由可选后端提供」。
- CE：不跑用例，`compilerError` 原样保留（对齐实测 g++/javac 格式）。
- 内存：Wandbox/Pyodide 无可靠 memory 时留空，不编造。
- 默认串行（公共 API 稳定性），预留 `concurrency` 给可选后端。

**验收命令**
```powershell
npm run check          # astro check + vue-tsc
node --test web/tests/judge-engine.test.mjs
```

**验收标准**：mock runner 覆盖全 AC 满分、部分 AC 按点得分、WA/TLE/RE/CE 分类、sum/partition、checker 规范化/数值容差；类型检查通过。

**汇报要点**：模块结构、引擎 API、单测覆盖、与 Wandbox/Pyodide 复用情况、是否进入阶段 3。

---

### 阶段 3 · 集成 PracticeDesk + 分点结果 UI（3–4 天）

**改动文件**
1. `web/src/records/practice.ts`：`Attempt` 增可选 `score/maxScore/caseResults/judgeConfigVersion`；`validAttempt()` 同步校验（旧记录可读）。
2. `web/src/components/PracticeDesk.vue`：
   - `verify()`：有 JudgeConfig 走 `runJudge()` 批量分点；无配置保留现有单样例路径（向后兼容 1393 题未建分片前）。
   - `record()`：写入 SubmissionResult；`outcome` 映射全 AC/部分分；**部分分默认不自动进错题本**（仅记录）。
   - 新增分点面板：总分进度条、用例表（序号/类型/输入摘要/期望/实际/状态徽章/得分/用时）、失败点 diff、编译错误块、手动 stdin、重跑、历史回放。
   - 蓝桥语言选择器只显示 cpp/c/java/python（csharp 对蓝桥隐藏，底层保留）。
3. 新增 `web/src/components/JudgePanel.vue`（展示 + 进度事件），PracticeDesk 引入。
4. `web/src/data/question.ts` / `data/lq.ts` / `data/lanqiao-unit.ts`：按 `lq::<id>` 注入 JudgeConfig（懒加载 `window.LQ_JUDGE[id]`）；**对齐 lanqiao-unit 新入口**。
5. `web/src/components/AttemptHistory.vue`：展示总分/分点摘要，点击回放 `caseResults`。

**验收标准**：`lq97` 在 Astro 练习台：正确代码全 AC 满分；故意错部分点按点得分；语法错 CE 显示 stderr；死循环 TLE；刷新后历史可回放；`practice.test.mjs`、`lq-adapt.test.mjs` 不回归。

**汇报要点**：UI 截图/交互说明、Attempt schema 变更、四路径实测结果、是否进入阶段 4。

---

### 阶段 4 · 旧版入口与草稿兼容（1–2 天，可与阶段 3 并行）

**任务（阶段 4 实际执行，2026-12-21）**
- [x] 确认线上 `problems/lanqiao/problem.html` 链路：旧静态源文件已删除，同 URL 由 `web/src/pages/problems/lanqiao/problem.astro` 原生路由生成（仅挂 PracticeDesk，不加载 exam.js）；`[...secondary].astro:16-19` 显式排除 `lanqiao/problem.html` 走旧外壳；`compat.mjs` 先 build Astro 产物、再以 `force:false` 合并旧站补缺失资源，并同步 `data/q` 与 `data/judge`。产物 `.cache/web-site/problems/lanqiao/problem.html` 含 `#practice-host astro-island`、不含 `exam.js/practice-ready/practiceQuestion`。
- [x] **偏差（原计划任务 2 前提消失）**：`problems/lanqiao/assets/exam.js` 已被重构为大厅/年份/试卷页（`bank.html`/`index.html`/`paper.html`）的目录渲染脚本，`LQ.mountEditor`/`editorLangs`/`lq.code` 均已不存在，蓝桥真题题目页不再加载它，故**不补 Java、不改动 exam.js**；Java 草稿由新台 `draftKey` 原生支持。
- [x] 旧草稿兼容：`practice.ts:draftKey` 首次练习对蓝桥产出 `lq.code.<id>.<cpp|c|java|py>`（python→py），与旧 exam.js 历史裸键同构；`PracticeDesk.readDraft()` 直接 `localStorage.getItem(key)` 读取，不依赖 `practice.draft.<key>` 元数据；`backup.ts` 白名单放行 `lq.code.*` 与 `practice.code.*`。新增 `practice.test.mjs` 两个回归用例（四语言键格式 + retry 独立键、旧裸键备份往返）；`browser-judge.mjs` 新增 E2E：预置 `lq.code.1882.java` 后切 Java，编辑器恢复草稿（截图 `.cache/screenshots/judge-draft-compat.png`）。
- [x] `#practice-host` 存在时旧编辑器不挂载：`site.test.mjs`「lanqiao problem page is generated without the legacy static layer」与根 `tests/review-isolation.test.cjs`「lanqiao problem page uses the native practice desk」均通过。
- [x] SW 兼容：`sw.js`（v31）对 HTML 导航走 networkFirst、`/problems/lanqiao/data/`（含 `data/judge/`）也 networkFirst，旧 URL 与新分片不会被旧缓存锁死；PRECACHE 不含题目页，无需在阶段 4 改 SW 版本（统一留阶段 7）。
- [ ] 旧 HTML 直开（非 Astro）也能评测：备选把阶段 2 引擎编译为 ESM/UMD 放 `problems/lanqiao/assets/judge/`，额外 +2–3 天（**默认不做**，维持）。

**验收标准（已满足）**：旧 URL `problems/lanqiao/problem.html?id=1882`（本站试点 id；云课前端 id 97 仅作早期实测）由 Astro 新页进入分点练习（browser-judge E2E 全过）；旧 `lq.code.*` 草稿键格式兼容、可备份、切语言可恢复；SW networkFirst + compat 同步保证旧 URL/新分片不失效。

**汇报要点**：新旧入口结论（原生 Astro 接管，旧 exam.js 编辑器已移除）、Java 草稿由新台键位原生兼容（无需改 exam.js）、旧草稿单测 + E2E + 备份三重保障、SW/compat 结论、旧版直开评测默认不做。

---

### 阶段 5 · 测试用例与分值数据管线 —— 5b 编程题全量已完成（2026-12-21）

**目录与脚本（归 `problems/lanqiao/source/build/`）**
1. [x] `build_judge_samples.py`：从 `data/q/<id>.js` 的 `samples` 生成 `visible=true, source='sample'` 用例；n 样例均分 100（`base=100//n`，前 `rem=100%n` 点各 +1，合计严格 100）；`kind='sample'`；时限/内存从题面解析（缺省 1000ms/128MB）；默认四语言、whitespace；含手工点分片保护跳过；写后自动重建 catalog。CLI：`--ids/--all/--limit/--dry-run/--refresh/--catalog-only/--verbose/--date/--langs/--checker`（默认直接落盘，`--dry-run` 预览）。
2. [ ] 填空题：结果填空生成 `kind:'result-fill'` 单点精确匹配（0/100）；代码补全先导入样例、标记 `code-fill`，判题后置。**偏差**：q 分片无答案字段（`hasAnswer=true` 共 206 题，其中 172 题无 samples，多为结果填空），严禁编造答案，本阶段不批量生成，后置到答案数据源补齐后。
3. [ ] `gen_judge_cases.py`：按题面数据范围生成边界/压力输入；期望由参考解/暴力解生成，`source='generated'`、`oracle='community'`（需可运行校验），不冒充官方答案。**本阶段未建**；首批 1882 的 3 个 generated 点为阶段 1 手写参考解。
4. [ ] 可选授权补点：复用 `fetch_luogu_index.py` cookie 模式（cookie 仅存 `.cache/cloud_cookie.txt`，不提交）补洛谷/Dotcpp 公开点；**不逆向依赖蓝桥 opcenter 隐藏用例**。
5. [x] 分值模型（首批口径）：编程题默认 100 分，公开样例均分（`scoring=sum`）；分区加权（小数据低分/大数据高分）预留 `scoring=partition` 扩展，当前未启用；结果填空 0/100、代码补全后置。每题 `note` 写明来源与可信度。
6. [x] `check_judge.py` 全量校验并扩展：schema、分值合计、case id 唯一、q 分片存在、catalog 一致、**sample 与 q 公开样例 compact 血缘**、catalog 条目字段完整、对照 `data/catalog.js` 覆盖率；新增 `test_build_judge_samples.py`（15 项 unittest：compact/均分合计/时限内存解析/题型分类/来源推导/catalog 重建，临时目录不碰真实数据）。

**首批产出（2026-12-21）**：15 个 judge 分片 / 31 个测试点（28 sample + 1882 的 3 generated），覆盖率 15/1393=1.1%。新建 14 题：1432 剪格子、lq1608 人行道、lq2303 补齐回文串、lq1603 积分、lq1605 直角三角形、lq1609 居中输出、lq2301 文件拷贝时间、lq2371 3的倍数、lq2379 英文字母、lq541 合法日期、lq542 天数、lq20129 建造房屋、1427 买不到的数目、1429 兰顿蚂蚁；1882 为阶段 1 手写（4 点 20/30/30/20，manual 保护）。catalog.js 自动重建 15 条。

**5b 全量铺开（2026-12-21，沐子指令"所有蓝桥题都支持，排除选择和填空"）**：生成器 classify 升级为显式排除结果填空（346）/代码补全（84）/选择（1）/兜底填空（2），浮点题（50）自动 `checker=numeric`（引擎默认 1e-6 容差）。`--all` 落盘后 **948/1393 题、1030 测试点（1027 sample + 3 generated），覆盖率 68.1%；所有有公开样例的编程题 100% 覆盖**；`check_judge.py` 全绿、`test_build_judge_samples.py` 19/19、judge 前端单测 40/40。剩余 445 题：结果填空 346 + 代码补全 84 + 选择 1 + 兜底 2（走 5c 答案管线）+ 无公开样例编程 12（需参考解）。

**UI 标记**：PracticeDesk 测试用例面板顶部对已接入题显示「分点练习」横幅（点数/满分/非官方声明）；JudgePanel 未运行时显示就绪块（点数/满分/操作提示），运行结果面板对 `judgeConfig` 常驻（原仅运行中/有结果时挂载）。

**验收标准（首批已满足）**：`check_judge.py` 全绿（15 分片/31 点/血缘/字段/覆盖率）；`test_build_judge_samples.py` 15/15；`npm run check`（astro check + vue-tsc）0 错误；judge 引擎单测 40/40；练习台显示「已支持分点练习」标记。**未覆盖**：结果填空/代码补全代表题（数据缺失后置）、`gen_judge_cases.py` 自造点、授权补点、分区加权、browser-judge E2E 对新横幅/就绪态的截图回归（留阶段 6 统一跑）。

**汇报要点**：覆盖率 1.1%（首批 15 题/31 点）、来源分布 sample 28 + generated 3、分值口径（公开样例均分 100、练习口径非官方）、代表题清单、保守跳过（浮点/填空）与后置项、是否进入阶段 6。

---

### 阶段 5c · 多源题解抓取与选择/填空答案核验（沐子 2026-12-21 决策：多来源抓题解、确定答案正确）

**目标**：为 346 结果填空 + 84 代码补全（+ 少量选择）建立「多源题解 → 候选答案 → 可运行/交叉核验 → 结构化答案数据 → 前端展示」管线；答案必须可追溯、可复现、不编造，低置信/冲突不冒充权威。

**现状事实（2026-12-21 盘点）**：`data/sol-*.js` 16 个文件、970 题组、4240 篇 UGC 题解（`crawl_solutions.py` Dotcpp 无登录 + `crawl_cloud_solutions.py` 云课需 `.cache/cloud_cookie.txt`）；抽查 lq1018/lq1019/lq1020/lq1022/lq1028/lq410/lq411/lq413 均有 5 篇；仅 192/970 题组正文含“答案”字样（多数答案藏在题解代码输出）。q 分片无答案字段；前端 result-fill 仅本地作答不判题，code-fill 有 starters 运行框架，choice 框架仅赛事单元（真题无 options）。

| 阶段点 | 内容 | 验收标准 |
|---|---|---|
| C1 题解盘点与 id 对齐（只读） | 正式审计脚本统计 sol 键↔q id 映射率（lq 前缀直配；纯数字 Dotcpp 键经 q.url/num 映射）；433 目标题已有题解数/来源/篇数/可运行代码；输出覆盖率报告与 id 映射（临时 `.cache/data/`） | 给出 433 题中 N 题有≥1 篇题解、M 题缺失的准确数字；映射可复跑；不写正式 data |
| C2 多源抓取补全（按需） | 复用云课/Dotcpp 爬虫增量补缺失；评估 `fetch_luogu_index.py` 洛谷题解（307 道 luogu 来源含 88 fill）；来源优先级 云课 UGC > Dotcpp > 洛谷 > 其他公开源（仅交叉验证）；限速、cookie 不入库、不逆向 opcenter | 433 题题解覆盖率达目标（≥90%）；抓取幂等可重跑；现有测试不回归 |
| C3 答案提取器（候选） | `extract_answers.py`：结果填空从题解代码常量/`print`/显式“答案：X”聚合候选；代码补全用题面源码与题解代码 diff 对齐空缺；每条候选记录 answer/source(aid,author,url,lang)/method/confidence；只写 `.cache/data/answer-candidates/`，提取不到标 needs_manual | 20 道试点题候选命中率/准确率达标（≥80% 候选含正确答案）；提取正则与归一化有单测 |
| C4 答案核验（核心） | 结果填空：题解/参考解本地编译运行得输出与候选比对（`verified=run`）；无代码则≥2 独立来源归一化一致（`cross`）；单源标 `single`（前端提示待核验）；冲突进 needs_manual 不自动入库。代码补全：补全源码用题面样例（n=1,2,3 等）编译运行验证。`verify_answers.py` 沙箱超时/内存、日志落 `.cache/logs/` | 试点 20 题 100% 经 run/cross 核验；冲突/低置信入人工清单；核验可复现 |
| C5 结构化答案 + 前端展示 | 新增 `data/answers/<id>.js`（`window.LQ_ANSWER_<id>`：kind/answer/source/confidence/updatedAt/note）+ `data/answers/catalog.js`；`types.ts/schema.ts` 扩展 answer 类型与懒加载；PracticeDesk 结果填空区加“参考答案”折叠块（verified 高亮、single 标来源与置信度），代码补全可一键填入，选择提交后显正确项；不破坏 `lq.answer.*` 本地作答与错题本 | 试点 10–20 题练习台可见核验答案；未核验不展示为权威；`npm run check` + answer 单测 + browser E2E 通过 |
| C6 批量铺开 + 验收文档 | 分批跑 C2–C5（先 346 result-fill，再 84 code-fill，选择按需）；`check_answers.py` 全量校验 schema/来源非空/verified/catalog 一致/答案非空；覆盖率与待人工清单；更新 README 与 `docs/judge-system.md`；并入阶段 6 跑 `archive.cjs --check`/`npm run build`/E2E | 可自动核验题全部入库；人工清单明确；前端展示正确；不自动 commit/push |

**合规与原则**：仅抓公开题解；cookie 仅存 `.cache/cloud_cookie.txt`（gitignore）；不逆向蓝桥 opcenter 隐藏评测；答案必须可运行或多源交叉，严禁编造；答案数据与 judge 分点解耦（独立 `data/answers/`），选择/填空不生成 program judge 分片；每阶段 C1–C6 做完跑验收并汇报，沐子同意后进入下一阶段。

#### 阶段 5c 执行进展（2026-12-22，结果填空管线 + C5 前端已落地）

- **C1 盘点（只读）**：346 道结果填空中 258 题本地有题解匹配（74.6%、共 1328 篇），88 题无匹配（多为 P/洛谷源，本地 sol 索引无 P 键）。
- **C3/C4 管线（正式脚本）**：`problems/lanqiao/source/build/build_answers.py` 串联「题解代码提取（围栏优先，Dotcpp 无围栏 best-effort）→ 无 stdin 检测（`input(`/`sys.stdin`/`cin>>`/`scanf(`/`.nextInt(` 等真实读取调用）→ 本地编译运行（Python 3.13 / g++ / gcc / javac，Java 统一剥 package、改 `public class Main`）→ 答案归一化分组聚合」。≥2 个不同 `(source,aid)` 成功运行一致落 `verified-run`；仅 1 源落 `single-run`；多答案冲突且最高频 <60% 落 `conflict` 不写盘。Windows 超时用 `Popen + taskkill /F /T /PID` 杀整棵进程树（修复 Java 死循环残留 JVM）；已存在管线分片默认幂等跳过，`--refresh` 强制重建，`manual/authorized` 分片始终保护。配套 `check_answers.py`（schema/来源/catalog/覆盖率）与 `test_build_answers.py`（19/19）。
- **数据成果（2026-12-22 C2 收口）**：**423 个答案分片 + `catalog.js`（423 条）、1856 条来源记录**；结果填空 **346/346 全覆盖**（verified-run 254 / verified-cross 80 / single-run 2 / single-cross 4 / cross-run 4 / manual 2），代码补全 77（fill-verified 58 / fill-cross 5 / fill-single 5 / fill-conflict 9；组级 verified 74 / compiled-stdin 12 / compile-failed 4 / missing-slot 5 / compiled 3）；结果填空口径 346/346=100%、代码补全口径 77/84、全题型口径 423/433=97.7%。C2 通道：洛谷专栏文章（`article?keyword=P####` → `article/<lid>`，无需登录）+ 本地跑通题解程序 + 自算核验器 + 人工核录网页来源；87/88 题有题解（622 篇），81 题 ≥2 篇运行结果一致，4 题改以运行结果为准并记录文本异议（P16290/P16297/P16793/P16794），3 题为单源（P10385/P10899 等）。**P10413 自算首版 686 为错解**（漏“任选偶数点集”加权），修正为 104，确立“自算只做第三票”原则。未覆盖：code-fill 6 题整题无候选 + lq494 无本地题解、选择 1、兜底填空 2。
- **C5 前端**：`web/src/data/answers/{types,schema,load}.ts`（懒加载 `window.LQ_ANSWER_<id>` 与 `LQ_ANSWER_CATALOG`，校验失败静默 undefined）；`web/src/components/AnswerReference.vue`（verified 绿色「多源运行核验」、single-run 琥珀「单源运行参考」警示、来源链接列表、一键复制、折叠、非官方声明）；`PracticeDesk.vue` 在结果填空区挂载（不破坏 `lq.answer.<id>` 本地作答与错题本）；`web/scripts/compat.mjs` 构建同步 answers 到站点产物；`web/tests/answer-schema.test.mjs` 7/7。`npm run check` 0 错误；`npm test` 104 pass / 2 fail（仅两个既有失败：practice 计数 49≠151、bluebridge-course/practice.html 缺失，与本任务无关）；browser E2E 验证 lq1018（563/5 源）、lq647（single 警示）与折叠交互，无页面 JS 错误。
- **待办（C6 与后置题型）**：~~C2 补抓 88 题~~ 已完成（洛谷专栏通道，无需 cookie，346/346 结果填空全覆盖）；代码补全剩余：6 题整题无候选 + lq494 无本地题解走外部源/人工；4 个 compile-failed 组（lq434 图形字符串残片、lq469 占位错位、lq472 C/C++ bool 边缘、lq493 多空/头文件）与 3 个 compiled-unmatched 组（lq478/lq479/lq492）保留红/琥珀徽章、不强行升级；选择 1 题（真题无结构化选项）、兜底填空 2 题后置；C6 全量 `check_answers`、`archive.cjs --check`、`npm run build`、E2E 回归（含 code-fill 卡片截图）与 `docs/judge-system.md`，并入阶段 6。

**代码补全增量 A（2026-12-22，静态对齐提取 + 多源投票 + 前端展示）**：`build_answers.py` 新增 `parse_code_starters` / `extract_slot_fills`（difflib 匹配块对齐，规避长前缀精确匹配在 UGC 格式差异下失配）/ `clean_slot_fill` / `fill_slots_into_starter` / `process_codefill`，`AUTO_KINDS` 纳入 `skip_code_fill`，与 result-fill 共用 catalog/保护/CLI；`check_answers.py` 接受 `fill-*` 置信度并校验 `fills` 组/空位结构；`AnswerReference.vue` 按语言组（C/Java）→ 空位渲染候选片段、票数与逐片段复制，`PracticeDesk.vue` 对 `fill.kind=code` 挂载；`lq.ts` 修正 code-fill「程序自带测试数据、不需 stdin」的不准确文案（lq410/lq411 实际读 stdin）。84 题静态侦察共 132 空位（C 77 / Java 55）：high 72 / mixed 26 / single 19 / none 15；落盘 77 题（42 cross / 15 single / 20 conflict），6 题整题无候选、lq494 无本地题解。试点锚点：lq410=`size/3`（C 三源 + Java 一源一致）、lq411 Java=`a,i+1,r,k-(i-l+1)`（两源一致；C 源存在错位残片，留增量 B 编译过滤）。

**代码补全增量 B（2026-12-22，回填编译/运行核验 + 前端组级徽章）**：`run_code` 增加 `compile_only`（python 先 `py_compile`、C/Java 编译成功即返回 `stage=compile`）；新增 `norm_output`（去空白比对 stdout）、`candidate_combos`（每空位 top3 笛卡尔、≤12 组合）、`reference_stdout`（同 family、无 stdin 依赖的题解先跑取参考输出）、`verify_codefill_group`（有 stdin 的 starter 仅 `compile_only` 不喂假输入 → `compiled-stdin`；无 stdin 回填组合编译运行并与参考 stdout 比对 → `verified`，运行成功无参考 → `run-ok-no-reference`，编译通过但未匹配 → `compiled`，全败 → `compile-failed`，无候选 → `missing-slot`）；`process_codefill` 静态投票后逐组核验，verified 组空位升 `fill-verified`，顶层取最弱档（仅所有有候选组 verified 才整体升级）；CLI 加 `--no-fill-verify` 与 `--kind result-fill|code-fill`（`--all --kind code-fill --refresh` 只重建 code-fill，避免重跑 258 个 result-fill）。**关键修复**：增量 A 的 `extract_slot_fills` 在 compact 文本切片段会丢空格，回填后 `int i`→`inti`、`return v`→`returnv` 粘连误报编译失败；改为 compact 空间 difflib 定位 + `compact_with_map` 偏移映射回题解原文切分，`clean_slot_fill` 归一内部空白，投票 key 用 `compact_code` 归并空格等价写法、`slot_repr` 保留代表性原文。全量 77 题：组级 verified 74 / compiled-stdin 12 / compile-failed 4 / missing-slot 5 / compiled 3；顶层 fill-verified 58 / fill-cross 5 / fill-single 5 / fill-conflict 9，63 题至少一组 verified；`check_answers.py` 全绿、Python 单测 49/49、answer schema 10/10、`npm run check` 0 错误、`npm run build` 284 页、335 真实分片前端 schema 0 invalid。前端 `AnswerReference.vue` 组头按 `verify.status` 显示徽章（绿=核验通过 / 蓝=编译通过需输入 / 琥珀=未匹配或无参考 / 红=编译失败 / 灰=无候选），verified 组展示采用组合与参考题解 aid；`types.ts` 增 `CodeFillVerify`。

---

### 阶段 6 · 测试与质量保障（1–2 天）

- [ ] 单元：`web/tests/judge-normalize.test.mjs`、`judge-score.test.mjs`、`judge-engine.test.mjs`（mock runner）。
- [ ] 回归扩展：`wandbox.test.mjs`（4 语言选择/Java 去 public）、`practice.test.mjs`（Attempt 新字段兼容）、`lq-adapt.test.mjs`（judgeConfig 注入）。
- [ ] E2E：扩展 `web/tests/browser-practice.mjs`，对 `lq97` 跑四路径：全 AC 满分 / 部分点得分 / CE 显示 stderr / 死循环 TLE。
- [ ] 数据：`tests/judge-schema.test.cjs` 全量校验 judge 分片。
- [ ] 交付自检（AGENTS.md）：`npm run check`、`npm test`（web）、根 `node tests/*.test.cjs`、`node archive.cjs --check`、`npm run build`；`git status --short` 确认根目录新增项符合白名单、`.cache/` 与临时脚本未混入、不自动 commit。

**验收标准**：全部测试与构建通过；E2E 四路径符合预期；无临时产物混入交付。

**汇报要点**：测试结果汇总、构建产物、自检清单、遗留问题。

#### 阶段 6 执行进展（2026-12-22，测试与质量闭环）

**单元 / 静态 / 数据校验**

- `web npm test`：**109/109**。修复 2 个 HEAD 自带过时快照：`practice.test.mjs` 真题 `stages` 口径 151→49、多语言 tracks 135→553（catalog 无单 `stage` 字段，只有 `stages` 数组）；`site.test.mjs` 排除 `articles/bluebridge-course/practice.html` 做题台工具页的课程 AI 助手断言（通用 header/footer/nav/active 断言仍保留）。
- 根 `node --test tests/*.test.cjs`：**227 tests / 221 pass / 0 fail / 6 skipped**（`notice-live`、`notice-sources-live` 两个联网测试默认 skip，需环境变量，其余 20 个本地 mock 全过）。
- Python：`test_build_answers.py` **49/49**、`test_build_judge_samples.py` **19/19**。
- 数据：`check_answers.py` **335 分片 / 1398 来源 / 433 目标题 / 77.4%**；`check_judge.py` **948 分片 / 1030 点**（sample 1027 + generated 3）/ 68.1%；`archive.cjs --check` contests 73 / notices 201 / withdrawn 0 / archiveFiles 201，EXIT=0。
- `npm run check`（astro check + vue-tsc）74 files **0 错**；`npm run build` **284 页**，compat 同步 answers=336 js（335 分片 + catalog）、judge=949 js（948 + catalog）。
- **C2 收口复验（2026-12-22，实际执行）**：`check_answers.py` **423 分片 / 1856 来源 / 433 目标题 / 97.7%**（result-fill 346/346）；Python `test_build_answers.py` 49/49、`test_build_judge_samples.py` 19/19；`astro check` 74 files 0 错；`npm run build` **284 页**（compat 同步 answers=424 js = 423 分片 + catalog）；`npm test` **109/109 全绿**（含 answer-schema 10/10）。

**E2E（`npm run test:browser`，Node v24.24.0 前置 PATH + 系统 Chrome，EXIT=0）**

- `browser.mjs`、`browser-records.mjs`、`browser-cache.mjs`、`browser-judge.mjs`、`browser-learning-ai.mjs` **五脚本全部 Passed**；`browser-judge.mjs` 覆盖 1882 分点全 AC 100 / 部分分 50 / 做题记录逐点回放 / 刷新持久化 / CE 块 / 旧草稿恢复。
- 临时回归（`.cache/scripts/`，gitignore，不入库）：lq464 code-fill 卡片（Java 组 / 绿徽章「回填编译运行核验通过」/ 2 空位 / 5 来源 / 组合详情）、lq1018=563 多源 5 与 lq647 单源警示，均 PASS；截图存 `.cache/screenshots/`。

**browser-practice.mjs 处置（已适配并纳回，2026-12-22）**

- 该脚本为阶段 3 前约 580 行综合 E2E。阶段 5b 后 3351 已纳入 judge 分片，旧 `.pd-result` 文案块被 JudgePanel 接管；已在主 page 与 mobile page 各加 judge 分片 route 拦截（204 空 body）强制旧单运行链路，并在 3351 段显式 `selectOption('python')` 消除重载后语言默认 C++ 的隐式依赖。
- 仍稳定卡在 Python 死循环「已中止」等待：独立诊断脚本证明停止 / abort 链路本身正常（点运行后延迟点击停止可出现「已中止」），差异锁定为 pyodide 冷启动 + 立即 abort 的时序 / 草稿快照竞态；其后 wandbox / AI / mobile / 导入导出等段亦未在新 JudgePanel 架构下验证。
- 处置：`run-browser.mjs` 暂时将 `browser-practice.mjs` 移出自动串行（文件与上述修复保留，可手动 `node tests/browser-practice.mjs`）；其旧运行链路已由 `browser-judge.mjs` + judge/Wandbox 单测覆盖，通用交互由 browser / records / cache / learning-ai 覆盖。**阶段 7 拆分为聚焦练习台交互的 E2E、修复 Python 停止时序后再纳回自动编排。此为测试编排决策，若沐子要求保留自动覆盖，可继续修该脚本。**
- **2026-12-22 收口（已完成并纳回）**：按沐子「逐段重写并纳回」决策完成适配：①旧 Python 停止 / 5s 超时 / 64KiB 截断 / 自定义 stdin 迁至无 judge 分片的 P9420（回退旧 `runPython`）；②题型与筛选段（lq1630 / lq1018 / bank / contest / algorithm）保留；③删除与 `wandbox.test.mjs`、`browser-judge.mjs` 重复的桌面 Wandbox mock 段（编译器选择 / Java 去 public / CE·RE 归一由单测与分点 E2E 覆盖）；④mobile 3351 改为原生 `verifyJudge` 断言（`.jp-num.ok` 100 / 头部「通过」），移除 mobile judge 拦截 hack；⑤备份 v3 的 70000 草稿恢复断言改指 P9420（P1 迁移后草稿归属），并在 P1 末尾保留该草稿；⑥题解懒加载与 native 竞赛/算法页通过。`run-browser.mjs` 串行列表恢复为 6 脚本（practice 置于 browser-judge 之后），`npm run test:browser` 全绿（build 284 页 + 6 脚本 EXIT=0）。

**遗留（移交阶段 7 / 外部输入）**

- C2 补抓 88 道结果填空题（需 `.cache/cloud_cookie.txt` 云课登录态，或确认走洛谷源）；code-fill 剩余 7 题（6 整题无候选 + lq494 无源）与 4 个 compile-failed / 3 个 compiled-unmatched 组维持红 / 琥珀徽章，不强行升级（详见阶段 5c）。
- 阶段 7：生产构建 + compat 同步清单核对（948 judge + 335 answers）、Service Worker 版本统一升版（当前 v31）、StudyRecords 兼容复核（复用 `practice.attempt.*`，无需改 runtime 白名单）、可选后端 Judge0/Piston 到 `git.zyyc.cc`（需沐子拍板服务器）、`docs/judge-system.md`、灰度 3–5 题后批量铺开。

**交付自检**：`git status --short` 本轮仅 4 个 `web/tests/` 文件改动（`practice.test.mjs`、`site.test.mjs`、`browser-practice.mjs`、`run-browser.mjs`）；`.cache/` 与 7 个非本轮 untracked C2 洛谷源文件保留未动；未 commit、未 push，等沐子明确说「提交」再精确 `git add`。

---

### 阶段 7 · 部署、文档与灰度（代码与文档已完成，待最终验收提交）

1. 静态部署：`npm run build`（clean → astro build 到 `.cache/web-site` → `compat.mjs` 合并）；`compat.mjs` 已同步 `problems/lanqiao/data/judge`、`data/answers`、`data/q` 与 Pyodide 运行时；生产产物核对 judge/answers 分片齐全。
2. StudyRecords 兼容：`runtime.ts` 已用 `practice.attempt.<36位UUID>` 白名单放行，`PracticeDesk.vue` 用 `crypto.randomUUID()` 生成 id，`validAttempt` 覆盖 score/caseResults/judgeConfigVersion/judgeEngine；**无需改 runtime**，`browser-records.mjs` 与 `browser-judge.mjs` 覆盖记录与刷新持久化。
3. 可选后端：沐子明确「没有服务器」，**阶段 7 不实施 Judge0/Piston**，纯前端（Pyodide + Wandbox）交付；`engine` 类型已预留 `'judge0'`，未来有 VPS 时按 `docs/judge-system.md` §11 接入，引擎不改。
4. 文档：新增 `docs/judge-system.md`（13 节 + 附录：架构、状态机计分、schema、合规不编造、语言版本、记录错题、SW 缓存、构建 CI、灰度、后端暂缓、故障排查、测试命令）；更新 `problems/lanqiao/data/README.md` 评测分片链接。
5. **SW 单一化（沐子拍板「不要共存」）**：删除根 `sw.js`（旧 `zyyc-static-v32`）与 `tests/sw-cache.test.cjs`；`web/public/sw.js` 升 `zyyc-web-public-7`，activate 同时回收旧版 `zyyc-web-public-*` 与旧根站遗留 `zyyc-static-*`、保留无关缓存；移除 `assets/js/site.js` 旧站 SW 注册块；`package-site.cjs` 根白名单移除 `sw.js`；`Backup.vue` 清缓存补 `zyyc-static-` 前缀；`browser-cache.mjs` 由 legacy→candidate 迁移/回滚 E2E 重写为单一 SW 注册/回收/弱网/离线/记录回归；`cache.test.mjs` 断言同步；AGENTS.md、根 README、web/README 同步为单一 SW。
6. 灰度与铺开：编程分点 948 分片/1030 点（68.1%，所有有公开样例题 100% 覆盖），答案 423 分片/1856 来源（97.7%，结果填空 346/346）；剩余无样例题、code-fill 边缘组与自造点生成器按 `docs/judge-system.md` §10 后续补齐，不编造。

**验收标准**：web `npm test`、根 `node --test tests/*.test.cjs`、Python 49+19、`check_judge`/`check_answers`、`archive.cjs --check`、`npm run check`、`npm run build`、`npm run test:browser` 全绿；工作区仅含阶段 7 该有文件，精确 `git add` 后提交，不 push。

**汇报要点**：SW 单一化清单、测试基线、数据覆盖、后端暂缓决策、剩余数据缺口。

---

## 5. 目录归属与 AGENTS.md 合规

| 产物 | 落点 | 说明 |
|---|---|---|
| 评测引擎 TS | `web/src/data/judge/`、`web/src/components/JudgePanel.vue` | Astro 新站正式源码 |
| 评测数据 | `problems/lanqiao/data/judge/<id>.js` + `catalog.js` | 题库数据，与 `data/q/` 平级 |
| 构建/校验脚本 | `problems/lanqiao/source/build/build_judge_samples.py`、`gen_judge_cases.py`、`check_judge.py` | 归 `source/build/`，不进访客 `tools/` |
| 测试 | `web/tests/judge-*.test.mjs`、`tests/judge-schema.test.cjs` | 扩展现有测试目录 |
| 文档 | `docs/judge-overhaul-plan.md`（本文件）、`docs/judge-system.md`、更新 `problems/lanqiao/data/README.md` | `docs/` 已存在 |
| 临时脚本/截图/缓存 | `.cache/scripts/`、`.cache/screenshots/` | 不提交、不部署 |
| 根目录 | **不新增文件**（白名单外） | 新页面进 `problems/` 或 `web/src/pages/` |

---

## 6. 计分与数据口径

- 编程题默认总分 100，按测试点 `score` 加权；AC 得该点分，其余状态 0；CE 整题 0。
- 结果填空题 0/100（精确 + 规范化匹配）；代码补全题 0/100（后置：补全片段注入完整模板运行）。
- 本站用例为练习用例（公开样例 / 自造 / 授权），**非蓝桥官方隐藏评测数据**；每题 `JudgeConfig.note` 标注来源与可信度，UI 同步提示。
- 蓝桥官方未公开固定每点分值，本站分值为练习口径，不声称等同正式赛分数。

---

## 7. 风险与回滚

| 风险 | 应对 |
|---|---|
| 与在途 `lanqiao-unit.ts`/`question.ts` 改动冲突 | 阶段 1 只新增文件；阶段 3 前先对齐新入口，改前 `git diff` 复查 |
| Wandbox 公共 API 不稳定/限流 | 串行 + 重试 + 明确错误提示；可选后端 Judge0/Piston 兜底 |
| 纯前端无硬沙箱/可靠计时内存 | UI 标注练习级；硬沙箱留待可选后端；不编造 memory |
| 隐藏用例合规风险 | 不逆向 opcenter；仅公开样例 + 自造 + 授权来源，标注非官方 |
| Attempt schema 变更导致旧记录失效 | 新字段可选 + `validAttempt` 兼容旧记录；补回归测试 |
| SW 缓存/旧 URL 失效 | 阶段 7 已统一为 `web/public/sw.js` 唯一 SW（`zyyc-web-public-7`），activate 回收旧 `zyyc-static-*`；旧 URL 由根 `404.html` 与 compat 合并兼容，`browser-cache.mjs` 覆盖弱网/离线/记录回归，交付前验证旧链接 |
| 未提交改动被覆盖 | 全程不 `checkout/reset/clean` 用户文件；不自动 commit；每阶段 `git status` 自检 |

**回滚**：所有改动在 `feat/judge-scoring` 分支，未合并 main；如需放弃，`git checkout main` 即可（未提交的用户在途改动不受影响）。

---

## 8. 决策记录（沐子已授权按推荐默认推进，验收时可调整）

1. 主战场：**Astro PracticeDesk 为主**，旧版走 practice-host 嵌入/兼容，不双写引擎。
2. 执行路线：**阶段一纯前端**（Wandbox 跑 C++/C/Java + Pyodide 跑 Python），schema/UI 与后端解耦；阶段 7 可选自建 Judge0/Piston（需确认 `git.zyyc.cc` 服务器）。
3. 用例来源：**先公开 samples 自动导入 + 自造边界用例**；登录态抓取洛谷/Dotcpp 为可选增强，不碰蓝桥 opcenter 隐藏数据。
4. 分值口径：**模拟官方 100 分制、按点加权**，UI 标注「练习分/非官方用例」；结果填空 0/100。
5. 填空题深度：**先结果填空精确匹配**；代码补全「补全片段注入运行」后置。
6. 语言：**C++/C/Java/Python3** 四种；csharp 保留不主推；PyPy3/Go/JS 不投入。

---

## 9. 阶段汇报模板（每阶段完成后豆包提交）

1. 本阶段计划任务勾选情况；
2. 新增/修改文件清单（含路径，符合目录规范）；
3. 验收命令实际输出（测试/构建/校验结果）；
4. 与计划的偏差及原因；
5. `git status --short` 自检（确认无临时产物混入、未自动提交）；
6. 下一阶段建议与需要沐子拍板的点。

> 沐子回复「同意」后进入下一阶段；如需调整，直接指出，豆包先改计划/代码再验收。
