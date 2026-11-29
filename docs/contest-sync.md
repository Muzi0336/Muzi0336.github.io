# 赛事通知同步与审核发布

## 数据流

1. `assets/notices/_build/sync.cjs` 读取 `source-config.json`，只采集已批准 HTTPS 来源。
2. HTML、PDF、DOCX、官网图片和内嵌图片先进入 `.cache/notices/raw/`；正式归档只保存
   结构化字段、原文摘录、页码/图片位置、附件摘要和核验状态。
3. 确定性解析优先；缺失的复杂文档可经可配置 API 或本机 OCR 提取。AI/OCR 输出必须通过
   schema、日期和逐字证据校验，文档内容始终是不可信数据，不能触发工具或改变规则。
4. `assets/notices/_build/archive.cjs` 生成 `assets/notices/index.json`。页面只读取该索引。

`assets/contests/*.json` 是人工配置输入。`assets/notices/archive/*.md` 是公告真源，
`index.json` 是派生缓存。三者不能由临时候选 JSON 代替。

## 证据与冲突

- 每个字段保留来源 URL、原文 `excerpt`、`page` 或 `image`；AI/OCR 证据额外标记提取方式。
- 多官方来源一致时标记 `confirmed`；冲突值不进入有效赛程，并保留 `needs-review`。
- 同内容转载按来源族和主来源优先级去重，转载 URL 保留在审核报告中。
- 唯一精确的更正/撤回标题可解析到目标公告；歧义关系仍为 `pending-review`。
- 下载、解析或 OCR 失败不会覆盖已有确认日期；失败状态只写 `.cache`，不生成仅含时间戳的 PR。

## 来源与安全

`assets/notices/_build/source-config.json` 定义来源族、可信级别、允许主机、附件主机和页数/
大小/超时上限。下载仅允许 HTTPS 和配置内主机，每次重定向重新校验，限制响应大小、页数、
附件数量与执行时间。默认拒绝带凭据 URL、私网 IP 字面量和非允许主机。

来源状态（`approved/disabled`）与抓取状态（`ok/partial/error`）分开写入
`.cache/notices/source-status.json`，后者不进入正式归档。

## AI 与 OCR

可选 Secrets：`NOTICE_AI_API_URL`、`NOTICE_AI_API_KEY`、`NOTICE_AI_MODEL`、
`NOTICE_AI_ALLOWED_HOSTS`。密钥只注入只读采集 job，不写入仓库或日志。
`NOTICE_OCR_COMMAND` 可替换 OCR 命令；未配置 AI 时按普通解析运行。

## 发布流程

`.github/workflows/collect-notices.yml` 每小时或手动运行。采集 job 仅 `contents: read`；
PR job 独立拥有 `contents: write` 和 `pull-requests: write`，只提交
`assets/notices/archive/*.md` 与 `assets/notices/index.json`，并更新固定审核分支
`automation/notice-sync` 的 PR。

`.github/workflows/deploy-pages.yml` 仅在审核 PR 合并到 `main` 或人工触发时部署，
不再定时采集，不写 `main`，使用 `contents: read`。Actions 依赖固定到 commit SHA。

仓库设置需启用 `Settings -> Actions -> General -> Allow GitHub Actions to create and approve pull requests`
和 `Settings -> Pages -> Build and deployment -> Source -> GitHub Actions`。保持自定义域为
`git.zyyc.cc`。

## 本地验收

```powershell
node assets/notices/_build/archive.cjs --check
node --test tests/*.test.cjs
node .github/scripts/package-site.cjs
```

需要更新索引时运行 `node assets/notices/_build/archive.cjs`。临时下载、OCR、日志和报告
必须位于仓库 `.cache/`，不得把 `_build`、测试、原始文档或截图加入 Pages 产物。
