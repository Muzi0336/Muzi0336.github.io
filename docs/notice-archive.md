# 赛事公告档案

## 真源边界

- `assets/contests/*.json` 保存赛事、赛道、资源链接和本赛事 `automation` 配置，不保存
  `schedule`、日期或 `events`。公开索引和 Pages 产物不包含 `automation`。
- `assets/notices/archive/*.md` 是公告真源，目录只允许直属 Markdown 文件。
- `assets/notices/index.json` 是唯一派生缓存，由 `buildIndex()` 生成，不手工维护。
- 旧 `contest-catalog.js`、`contest-updates.json` 只用于一次性迁移，不进入运行链路。

## 时间语义

- `publishedAt`：官方页面公布的发布时间，可以为空。
- `archivedAt`：本站收录或迁入日期，必填；历史导入统一为 `2026-11-29`。
- `recordedAt`：后续修订写入时间，可以为空。
- 本站时间不得当成官方发布时间，也不得作为具体阶段的核验依据。

## Markdown 工作流

每个 Markdown 顶部是可读标题、摘要和阶段，底部是唯一权威的
`json notice-archive` 块。维护者只编辑该结构化块，不手工同步可读正文：

```powershell
node assets/notices/_build/archive.cjs --render
node assets/notices/_build/archive.cjs --check
```

`--render` 从结构化块重渲染标题、摘要、阶段、依据与修订；`--check`
会拒绝正文与元数据不一致、缺失 `archivedAt`、非法 ID、断档修订或无效关系。

## 收录边界

- 每个赛事优先保留一份官网完整赛程；只有补充精确报名、提交、考试或决赛时间时才增加单独通知。
- 宣传招募、承办单位招募、承办院校校内安排、月度模拟赛、同内容规程复刻和地区赛转载不进入档案。
- 高校页面与转载页不作为每日来源；已经参与核验的历史日期保留在对应官网公告 revision 中。
- 相同 PDF/DOCX 以 SHA-256 识别。已有成功解析摘要时，后续采集中只记为 `unchanged`，
  不重复 OCR、正文抽取或 AI 分析；摘要变化时才重新解析。
- 只有旧目录依据、无法由官网当前页面复核的记录保持 `needs-review`，不得进入倒计时。

## 阶段与证据

- 只有 `official-structured` 阶段可以进入有效赛程并倒计时。
- `legacy-reference`、`unknown`、`notice-metadata` 保留供历史查看，状态必须为
  `needs-review` 且 `countdownEligible: false`。
- 附件公告只保留官方来源、发布时间、已知赛道和核查理由，不从官网首页替附件推断阶段。
- 有效赛程由索引构建时的当前 `active` 阶段合成。撤回或待查阶段不会污染首页与赛事目录。
- HTML、PDF、DOCX、图片和 OCR/AI 证据可在阶段中保存 `excerpt`、`page`、`image`、
  `extraction`、`verification`；日期必须有原文证据，缺失时保持待审核。
- AI 字段只有在此前提取的对应页、DOCX 段落或图片 OCR 文本中真实包含同一 `excerpt`
  时才可写入；纯视觉、无 OCR 文本或无法绑定页码/段落/图片的结果不得确认。
- 年度、地区、组别和阶段信息保存在 revision/phase 的 `scope` 中，不匹配的赛道组合
  不得自动进入有效赛程。
- 字段事实按 `contestId + trackId + phase + field` 保存；同一通知中 A/B 赛道或省赛/国赛
  的同名字段不会互相覆盖。
- 无 AI 时，PDF 页、DOCX 段落和图片 OCR 文本中的完整年月日会按明确语义生成事实；缺年、
  范围不清、赛道不明或同日事实冲突时保持待审核。

## 关系与撤回

关系支持 `withdraws`、`supersedes`、`corrects`、`amends`、`relates-to`。
只有来源公告为 `active` 且关系为 `resolved` 时才影响索引；`needs-review` 或
`withdrawn` 来源不改变赛程。关系可用 `phaseId` 或 `phaseIds` 定向停用阶段，
未定向时才处理整条目标公告。历史修订永久保留。

## API

`assets/notices/_build/archive.cjs` 导出：

`parseNoticeMarkdown`, `serializeNoticeMarkdown`, `readNoticeArchive`,
`renderNoticeArchiveFile`, `writeNoticeArchive`, `mergeNoticeArchive`,
`contentHashForRevision`, `loadContestDocs`, `loadNoticeRecords`,
`buildIndex`, `validateIndex`, `writeIndex`。

`buildIndex()` 返回 `{ contests, notices }`，其中赛事对象已移除内部 `automation`。
公告 ID 约束为
`^[a-z0-9][a-z0-9._-]{0,127}$`，阶段 ID 约束为
`^[a-z0-9][a-z0-9._-]{0,159}$`。详情链接统一为
`assets/notices/detail.html?id=<公告ID>#<阶段ID>`。

采集 adapter 负责把采集结果转换成上述记录格式；`archive.cjs` 负责校验、修订合并、
Markdown 序列化和索引生成。
