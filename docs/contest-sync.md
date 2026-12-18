# 赛事通知同步与审核发布

## 数据流

1. `assets/notices/_build/sync.cjs` 读取全局 `source-config.json` 与各
   `assets/contests/*.json` 的 `automation` 配置，只采集已批准 HTTPS 来源。赛事来源直接
   归入对应赛事配置，不再使用 `source-overlays.json`。
2. HTML、PDF、DOCX、官网图片和内嵌图片先进入 `.cache/notices/raw/`；正式归档只保存
   结构化字段、原文摘录、页码/图片位置、附件摘要和核验状态。
3. 确定性解析优先；PDF 生产路径始终使用 `pdfinfo`/`pdftotext` 获取真实页数。空白或疑似
   乱码页才用 `pdftoppm` 渲染并 OCR。缺依赖或页数/像素超限时显式失败，不把 PDF stream
   顺序当成官方页码。
4. DOCX 正文与内嵌图片分别提取；已有正文仍会 OCR 图片。复杂文档可经可配置 API 提取。
   AI/OCR 输出必须绑定对应页、段落或图片 OCR 原文，文档内容始终是不可信数据。
5. PDF/DOCX 下载后先计算 SHA-256；档案中已有相同摘要且成功解析过时，只标记
   `unchanged`，不再重复抽取正文、OCR 或 AI。
6. `assets/notices/_build/archive.cjs` 生成 `index.json` 清单和按赛事、公告拆分的索引。
   完整正文按 SHA-256 存入 `assets/notices/materials/`，相同内容复用一份，详情按需加载。

`assets/contests/*.json` 是每项赛事的人工配置真源：网站字段、抓取来源、赛道匹配和
来源覆盖都放在同一文件。`assets/notices/archive/*.md` 是公告真源，`index.json`
是派生缓存。三者不能由临时候选 JSON 代替。

`assets/contests/_catalog/catalog.json` 保存用户提供的 2023 竞赛目录、观察目录与
2026 河北省竞赛活动清单。生成索引时，已配置赛事按人工映射复用现有条目；全国赛河北
赛区/选拔赛直接并入对应全国赛事别名，不生成地区子项或独立条目；河北自行举办且面向
学生的赛事单列。
教师赛、非竞赛活动与含“校赛/校内/院赛”的条目不会进入学生竞赛目录。

`assets/notices/_build/catalog-audit.cjs` 审计目录、现有采集中间层与来源缺口，输出
`.cache/notices/catalog-gaps.json`。GitHub Actions 每次采集都会运行该审计，并将结果合入
唯一的 `contest-sync-report` artifact，保留 60 天；新增官网来源后，目录项从“官网来源未配置”转入
启用或禁用来源状态。
审计同时统计赛道日期完整度、通知阶段定位、日期摘录缺口，以及 primary/secondary/repost
来源数量，便于区分“赛事信息完整”和“只有目录条目”。

## 证据与冲突

- 每个字段保留来源 URL、原文 `excerpt`、`page` 或 `image`；AI/OCR 证据额外标记提取方式。
- 交叉核验按赛事、赛道、年度、地区、组别、阶段联合分组；只有两个以上独立来源族给出
  相同值时才标记 `confirmed`。同族重复站点不算独立核验。
- 每日自动采集先完成全部官网主源；备用源仅在覆盖不足、失败、冲突或显式核验时调度。
  已由历史多来源核验过的日期保留在公告档案中，不因停止重复抓取而删除。
- NCCCu 主源按标题规则过滤宣传大使、承办单位、承办院校、模拟赛、规程复刻、报名提醒、
  校内通知及地区赛/省赛转载；只保留官网完整赛程，以及另有精确时间补充的国赛/决赛或考试通知。
- 三创赛与 NCCCu 的标题过滤会同时排除校赛、校内、院赛、学院赛、承办单位/院校和
  邀请函等非学生竞赛材料；通用采集层再做一次校级标题兜底。
- 官网主源能给出完整字段时单源即可发布；缺失、冲突或只有附件的通知进入待审核，
  不从地区赛、高校页面或同名附件猜测全国日期。
- 同内容转载按来源族和主来源优先级去重，转载 URL 保留在审核报告中。
- 来源规则给出的显式赛道匹配优先于正文关键词推断；推断结果也不会跨赛事族合并，
  避免“设计赛”等短别名把公告串到其他比赛。
- 近期列表把进行中、7 天内节点放在主列；7–30 天节点进入右侧滚动卡片，并在桌面端
  悬停/聚焦时暂停。比赛日期范围内统一显示“比赛中”，报名和提交窗口分别显示
  “报名中”“提交中”，公示窗口使用“晋级公示中/获奖公示中/公示中”。
- 唯一精确的更正/撤回标题可解析到目标公告；歧义关系仍为 `pending-review`。
- 下载、解析或 OCR 失败不会覆盖已有确认日期；失败状态只写 `.cache`，不生成仅含时间戳的 PR。

## 来源与安全

每个 `assets/contests/*.json` 的 `automation.sources` 定义该赛事来源族、可信级别、
允许主机、附件主机和页数/大小/超时上限；`automation.trackTargets` 定义赛道别名；
`automation.coverage` 定义启用状态、来源和边界说明；`automation.collectionOrder`
保留跨赛事的顺序采集优先级。全局
`assets/notices/_build/source-config.json` 只保留版本、跨源核验和范围词典。
下载仅允许 HTTPS 和配置内主机，每次重定向重新校验，限制响应大小、页数、附件数量与
执行时间。默认拒绝带凭据 URL、私网 IP 字面量和非允许主机。

通用 HTML 适配器由 `parser: "html"` 配置：正文起止标记限定范围，标题/发布时间用正则提取，
`rules` 逐字段绑定赛事、赛道、阶段和日期正则；适合固定官方公告页，不用于任意 URL 发现。

来源状态（`approved/disabled`）与抓取状态（`ok/partial/error`）分开写入
`.cache/notices/source-status.json`，后者不进入正式归档。

## AI 与 OCR

可选 Secrets：`NOTICE_AI_API_URL`、`NOTICE_AI_API_KEY`、`NOTICE_AI_MODEL`、
`NOTICE_AI_ALLOWED_HOSTS`。密钥只注入只读采集 job，不写入仓库或日志。
`NOTICE_OCR_COMMAND` 可替换 OCR 命令；未配置 AI 时按普通解析运行。

AI 生成的目标赛事/赛道必须存在于对应赛事的 `automation.trackTargets`，字段必须与阶段兼容。`excerpt` 必须在
对应输入页、DOCX 段落或图片 OCR 文本中真实出现；纯视觉无法复核的图片证据不写入字段，
只保留待审核理由。

常规链路不依赖 AI：HTML 配置规则、PDF/DOCX 文本、图片 OCR 文本先由确定性规则提取完整
年月日和明确的开始/截止/考试语义，再按赛道与阶段生成 `factRecords`。缺少年份、范围歧义、
赛道歧义或同文冲突只保留待审核，不猜测。只有规则未产生结构化事实时才允许调用已配置 AI；
未设置任何 AI 环境变量时仍可完成采集、多来源比对、归档和 PR 报告。

## 发布流程

在 `main` 手动运行 `.github/workflows/site.yml`，选择所需的采集批次。采集 job 仅 `contents: read`；
PR job 独立拥有 `contents: write` 和 `pull-requests: write`，只提交
`assets/notices/archive/*.md` 与 `assets/notices/index.json`，并更新固定审核分支
`automation/notice-sync` 的 PR。patch 生成器会把允许路径中的未跟踪新归档先标记为
intent-to-add，再生成可应用补丁。

推送或合并到 `main` 后自动执行归档检查、测试、Web 构建和浏览器测试，全部成功才部署 Pages；
也可手动选择 `deploy` 重新部署。自动采集仍只创建人工审核 PR，不直接写 `main`，不定时采集。
构建使用 `contents: read`，只有部署 job 获得 Pages 写入权限。Actions 依赖固定到 commit SHA。

仓库设置需启用 `Settings -> Actions -> General -> Allow GitHub Actions to create and approve pull requests`
和 `Settings -> Pages -> Build and deployment -> Source -> GitHub Actions`。保持自定义域为
`js.zyyc.cc`。域名 DNS 须指向本站 GitHub Pages，并在仓库 Pages 设置中同步配置该自定义域名。

## 本地验收

```powershell
node assets/notices/_build/archive.cjs --check
node assets/notices/_build/catalog-audit.cjs --output .cache/notices/catalog-gaps.json
node --test tests/*.test.cjs
node .github/scripts/package-site.cjs
```

需要更新索引时运行 `node assets/notices/_build/archive.cjs`。临时下载、OCR、日志和报告
必须位于仓库 `.cache/`，不得把 `_build`、测试、原始文档或截图加入 Pages 产物。
生产打包会移除 `assets/contests/*.json` 的 `automation` 属性，避免把内部抓取规则和
固定来源配置发布到 Pages 产物；仓库文件仍保留完整配置供工作流读取。
