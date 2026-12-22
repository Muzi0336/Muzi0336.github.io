---
name: contest-data-maintenance
description: 维护本站赛事目录与公告档案：并行核对官方来源补录赛道和 2026/2027 赛程，清理无用数据与缓存，生成 Excel 数据源备份，修复目录状态判定，或删除整项赛事。适用于用户要求补充比赛、查数据来源、清理数据、校准状态、做备份时。
metadata:
  version: 1.0.0
---

# 赛事目录维护与状态修复

面向本仓库 `assets/contests`、`assets/notices`、`~/.dsh/skills` 所属的学习站点。一次维护通常同时涉及：补赛道与年度时间、证据归档、派生索引、测试、数据源备份和 UI 状态。按下面的工作流组合执行。

## 1. 先确认边界与真相源

- 开始前查看 `git status --short`、最近提交，以及根/上级 `AGENTS.md`。工作区常有用户或其他会话的未提交改动；只改自己负责的路径，最终只暂存本次范围内的文件。
- **未明确授权时不要 commit、push、创建 PR 或改 Pages 部署。** 用户只说“提交”时只 commit；只有明确说“推送”才 push。域名/部署不属于本 Skill。
- 真相源：
  - `assets/contests/<contestId>.json`：人工赛事配置。`tracks` 只能放赛道定义，**不能写 schedule/events**。
  - `assets/contests/_catalog/catalog.json`：目录条目。缺少赛事配置文件时 `mergeCatalogContests` 会自动生成占位赛事，所以删赛事必须同时改这里。
  - `assets/notices/archive/<noticeId>.md`：公告真源。结构元数据在 `json notice-archive` 块，阅读版正文在块外。
  - `assets/notices/index.json`、`assets/notices/index/{contests,notices}/`、`assets/notices/materials/`：都是派生内容，不手改；由 `node assets/notices/_build/archive.cjs` 重建。
- 关键 API（`assets/notices/_build/archive.cjs`）：`buildIndex({root})`、`readNoticeArchive(file)`、`writeNoticeArchive(root, record)`、`contentHashForRevision(revision)`、`PHASES`。写入时优先通过它生成/校验，不直接拼 Markdown。

## 2. 并行调研与补录赛道/时间

### 2.1 找缺口

用脚本读派生索引或 `buildIndex` 输出每条赛道的 `schedule.events` 数量，找 `0` 条事件的赛道；同时看每个赛道是否只有月份文本或仍待公布。不要只扫 `status` 字段。

### 2.2 子代理分工

- 用户要求并行或任务量大时，拆成互不重叠的 4–8 项小任务，经公共团队任务板领取。任务标题按「序号. 任务名」递增编号，序号取本板已用最大值 +1，不复用旧号。
- 所有子代理必须显式选择当前可用的 DeepSeek 模型；没有时告知用户，不擅自换模型。
- 每组 4–8 个赛事；第一批可用 8 个并发，遇 429/QUOTA 中断时保留已写内容，把剩余工作拆成更小任务派新代理，主代理也直接补做。收到报告时向用户报进度，不轮询任务板。
- 只让子代理改分配到的赛事 JSON 和新增公告；索引重建、测试、automation 迁移由主代理最后统一做，避免冲突。

### 2.3 证据规则

- 官网优先；主办方/组委会官网、官方报名/赛事平台、官方盖章 PDF、官方公众号原文可直接用。高校官网转发的组委会原文、承办校官方报道可作为补充但标人工复核风险；第三方媒体、培训机构、个人博客、搜索摘要不算证据。
- 每条进入时间线的 active 阶段都要 `evidence.locator` + `label`；带日期阶段必须有 `excerpt`，为官方原文中真实连续出现的文字（含年月日）。扫描 PDF/图片用 `kind:"ocr"` 或 `"official-image"`，给 `page`/`image`；只到月份/旬/拟定日期的只能写 `text`，不写 `date/start/end/at`，不编钟点。
- 校级/省级/分赛区通知不能冒充全国赛；拟定/暂定/计划日期不写成确定日期或 `countdownEligible:true`。官方没发布就留空或写待公布文本，并记录查过的官方渠道。
- 阶段 `phase`：`registration` / `submission` / `competition` / `national` / `announcement`；状态 `active` 才进入公开时间线，不确定的保留 `needs-review`（不会进时间线）。`excerpt` 的日期要能通过 `archive.cjs` 校验。

### 2.4 写入 payload

在 `.cache/research/` 写 JSON，调用可复用模板脚本（可把 `scripts/apply-research.cjs` 拷到仓库 `.cache/scripts/` 运行，脚本按自身路径推算仓库根）：

```powershell
node .cache/scripts/apply-research.cjs .cache/research/<task>-<contestId>.json
```

payload 形状：

```json
{
  "contestId": "catalog-analysis-2023-main-063",
  "contestPatch": { "status": "...", "summary": "...", "stats": ["2026–2027"] },
  "notices": [
    {
      "id": "<contestId>-supplement-2026-xxx",
      "title": "官方通知标题",
      "url": "https://官方通知URL",
      "sourceTitle": "官方站点/单位",
      "sourceUrl": "https://官方站点/",
      "publishedAt": "2026-xx-xx",
      "status": "active",
      "summary": "事实摘要",
      "scope": { "season": "2026", "region": "全国", "group": "", "stage": "全部阶段" },
      "phases": [
        {
          "trackId": "csec-2026-cpu",
          "phase": "competition",
          "label": "初赛",
          "status": "active",
          "date": "2026-08-05",
          "countdownEligible": false,
          "evidence": {
            "kind": "official-notice",
            "locator": "https://官方URL",
            "label": "官方通知原文",
            "excerpt": "官方原文连续摘录，含日期"
          }
        }
      ]
    }
  ]
}
```

- `id` 必须新唯一；不会覆盖已有公告。每份公告至少一个 phase。`start/end/at/date/text` 五选一/合理组合；纯日期用 `date`，日期区间用 `start/end`，单一截止时刻用 `at`。
- 补录要先读该赛事已有公告/id，避免重复；发现新官方通知优先追加新公告，不改旧公告历史。
- 给已有空赛道补录时，不要另行篡改 `tracks`；补录后所有旧赛道定义即可生成 `schedule.events`。只有确需改赛道名/说明才更新 tracks，并保持 id 不变。
- 官方文本若存在冲突（例如主通知说 A 日、后续通知改 B 日），以最新正式通知为准，在公告 summary 说明冲突，不把暂定阶段写成确定。

### 2.5 automation 同步

补录/替换真实赛道后，确保 `automation.sources[].extract.matchTargets/rules[].trackId`、`trackTargets`、`coverage[].trackId` 都指向存在的真实 trackId，无旧 `*-status` 残留：

```powershell
# 可用 scripts/migrate-automation.cjs（从 .cache/scripts 调用）
node .cache/scripts/migrate-automation.cjs
```

迁移后做去重（同一 `contestId:trackId` 不能重复）并核对 coverage 的 `sourceIds` 都存在于 `automation.sources`（否则 `loadSourceConfig()` 报 unknown source）。错误来源（指向别赛事/第三方）应停用或清除其 enabled/coverage，不能继续自动采集。`automation` 最终不进公开 Pages 产物（打包器会剥离），但源仓库需保持合法。

## 3. 清理无用数据与缓存

### 3.1 判定标准

- **有用公告 = 最新 revision 至少有一个 `status:"active"` 的 phase。** 无 active 阶段的旧抓取元数据、往届参考、重复/悬空阶段、未采用待审核材料、不进入公开时间线的记录删除。
- 保留的公告若混有非 active 阶段，追加一个新 revision 只保留 active phases（不手改旧 revision），`contentHash` 用 `contentHashForRevision` 重算。
- 删除公告 md 后重建索引，`archive.cjs` 的 `pruneMaterials` 会清理不再引用的 `materials/*.json`，`index/**` 也会移除旧派生文件。

### 3.2 标准命令

```powershell
node .cache/scripts/prune-unused.cjs        # 模板见 scripts/prune-unused.cjs
node assets/notices/_build/archive.cjs
node assets/notices/_build/archive.cjs --check
node assets/notices/_build/catalog-audit.cjs --output .cache/notices/catalog-gaps.json
```

- 不要误删竞赛配置 `assets/contests/*.json`（它们是卡片/赛道定义真源，哪怕还没有可用日期也要保留，除非用户明确要求删除整个比赛）。
- `.cache` 是临时目录：可删除研究缓存、测试构建副本、Playwright、旧报告、截图等释放空间，但保留 `docs/` 等正式文件与用户未授权删除的其他路径。注意 `.cache/node_modules` 可能是指向外部的 junction：只 `rmdir` 链接本身，不删除外部目标。pip 临时目录若继承 DENY ACL 删不掉，记录残留大小即可，不要强改权限。

## 4. 数据源审计与 Excel 备份

- 可读审计文档：`docs/contest-source-audit.md`。分类：A 官方网页/结构化平台（可年度自动，需维护年份选择器）；B 官方页面/官方附件（PDF/OCR/图片，可年度但维护重）；C 依赖高校转发/镜像（年度自动不稳定，人工复核）；无有用时间数据（待官方发布）。
- Excel 备份：`assets/data/contest-sources-backup.xlsx`，生成脚本模板 `scripts/build-source-backup.py` + `scripts/finish-source-backup.py`（先跑 build 再跑 finish）。工作表：
  1. 说明
  2. 赛事数据源总览（每赛事一行：状态、赛道数/有数据赛道、公告数、active 阶段、年份、证据类型、域名、分类、年度复用判断、摘要）
  3. 公告证据明细（每条有用公告一行，证据链接/域名/阶段）
  4. 证据链接清单（每赛事+定位 URL 一行）
  5. 来源域名汇总
  6. 自动采集来源（automation.sources）
  7. 采集赛道映射（coverage）
  8. 赛道入口与来源
  9. 原始赛事配置备份（JSON 分段，可无损还原）
- 每次增删赛事/公告后重新生成工作簿；`finish-source-backup.py` 会校验原始配置 JSON 拼接回读与源文件相等。仅 active 公告出现在证据明细（needs-review 阶段不计入）。
- 该备份是数据源快照，不改变业务真相源；生成后核对其中已删除赛事无残留、补录赛事有数据。

## 5. 状态判定修复（目录页显示待定/已结束）

真相源脚本 `assets/notices/contest-schedule.js`（最终真相是代码；修改前先读实际函数）。排查顺序：

1. **先复现**：用 `buildIndex` 或读 `assets/notices/index.json`，对每个有 events 的 track 调 `schedule.getState(track, now)`，统计 label 分布，找有日期却“待公布/待确定”的赛道。用固定 `now` 测试多个时间点。
2. **定位常见根因**：
   - `eventState` 把无精确日期仅月份文本一律 `pendingEventState` → “公示待公布”，即使月份区间已过。
   - `pendingEventState` 默认 label 一律“公示待公布”，没区分比赛/报名/提交/公示。
   - `textMonthWindow` 只认 `数字+月`，不认 `11—12月`、`4—9月`、无年份的 `5月底前`。
   - 已结束精确决赛后，残留的无日期报名/初赛/说明文本仍把状态压成待公布。
3. **修复要点**：
   - 文本月份窗口接受单月、范围（`— / – / - / ~ / 至 / 到`），并用同一 schedule 相邻事件日期/文本中的年份或默认赛季年份补足无年份月份。
   - 按阶段语义返回状态：比赛文字窗（before=备赛中, in=比赛中, after=过期）；报名/提交窗（before=即将开始, in=报名中/提交中, after=过期）；公示/获奖文字窗：日期不够精确时未来保持待公布，窗口结束后不再阻塞已结束状态。
   - `pendingEventState` 按阶段与关键词生成标签：`比赛时间待公布` / `全国总决赛待公布` / `获奖公示待公布` / `报名时间待公布` / `提交时间待公布` 等；公示类仍保“公示待公布”。
   - 对已完赛的 track，较早轮次的未定报名/初赛不要覆盖已结束；无时间依据的纯说明性公告不要拖住已结束赛季。
   - 修改状态显示脚本时同步 bump `web/public/sw.js` 的 `CACHE = "zyyc-web-public-N"`（当前版本以文件为准），避免浏览器用旧脚本；`web/tests/cache.test.mjs` 从源码正则校验版本与 activate 清理逻辑。根目录旧 `sw.js`（`zyyc-static-*`）已在阶段 7 删除，不再维护。
4. **回归测试**：在 `tests/contest-schedule.test.cjs` 加本月区间/无年份/已过期/未定早期阶段/说明公告/标签文案测试；跑全套 schedule、notices、archive、portal 与 web `cache.test.mjs` / `browser-cache.mjs` 测试。
5. **重算全量状态**：再用固定 `now` 跑所有 tracks，确认无“有精确过期日期却待公布”的赛道；真实未公布（2027 细则未出、官方写时间待定）可以保留待公布，不得强行设为已结束。

## 6. 删除整项赛事

用户要求删除某比赛（例如“河北大数据”）时，必须同时处理：

1. 删除 `assets/contests/<contestId>.json`。
2. 从 `assets/contests/_catalog/catalog.json` 对应 document 的 `entries` 删除该条目；否则 `mergeCatalogContests` 会按目录重新生成占位赛事，删除不生效。
3. 若该赛事有公告档案/派生索引/材料，一并清理或重建；`node assets/notices/_build/archive.cjs` 生成的索引会自动剔除已删赛事和旧索引文件。
4. 更新硬编码目录数量的测试期望（如 `tests/contest-catalog.test.cjs` 的 entries/rows/disabled counts，`tests/contest-schedule.test.cjs` 的 contests.length），跑测试。
5. 更新 `docs/contest-source-audit.md` 与 `assets/data/contest-sources-backup.xlsx`，确保备份/审计不再包含已删除赛事。
6. `rg` 全仓检查残留引用（除 `.git`、`.cache`、`node_modules`）；完成标准：归档检查通过，索引无该赛事，相关测试通过，备份无该名称。

## 7. 统一收尾检查清单

```powershell
node assets/notices/_build/archive.cjs --check
node assets/notices/_build/catalog-audit.cjs --output .cache/notices/catalog-gaps.json
node tests/contest-schedule.test.cjs
node tests/notice-archive.test.cjs
node tests/contest-catalog.test.cjs
node tests/contest-notices.test.cjs
node tests/contest-sync.test.cjs
node tests/portal-notices.test.cjs
# 根 sw-cache.test.cjs 已随根 sw.js 删除；SW 测试在 web/ 下：cd web; npm test（cache.test.mjs）、npm run test:browser（browser-cache.mjs）
python .cache/scripts/build-source-backup.py
python .cache/scripts/finish-source-backup.py
```

- `archive.cjs --build/--check` 输出 contests / notices / archiveFiles 必须一致（本项目最终为 73 / 201 / 201，以当前数据为准）。
- `catalog-audit` 的 `placeholder` 应为 0；`missing-events` 是官方未发布或无可用原文的空赛道，不得用编造日期填平。
- 本机沙箱有时禁止 Node 子进程 `spawnSync git/PDF` 报 EPERM：用文件沙箱允许的环境/现有权限执行，不把环境失败当代码失败；`web` 浏览器测试若缺 Chromium 如实记录未跑。
- 暂存只包含本次范围文件，用 `git diff --cached --name-only` 检查不混入其他会话的 `knowledge.html`/`web`/`articles` 改动。
- 提交信息遵循 `范围: 一句话` + 四段顺序（一、新增 / 二、改进 / 三、修复 / 四、其他；无内容段删；每条用 `-` 一行）。用户明确让提交才 commit；不自动 push/部署。
- 最终回报：结果数据（赛事/赛道/公告数、状态分布）、补录或删除清单、未解决阻塞、验证命令结果、尚未提交/推送状态。

## 8. 本次完整案例

见 [references/case-2026-12.md](references/case-2026-12.md)：从最初“补 2026/2027 赛道与时间”请求、8+6 个 DeepSeek 子代理并行、数据清理、来源审计、九工作表备份、状态判定修复、补录 17 条空赛道，到删除河北大数据比赛与提交 `23e848e` 的完整过程与数字。域名/部署工作按用户指示不在本 Skill 范围内。
