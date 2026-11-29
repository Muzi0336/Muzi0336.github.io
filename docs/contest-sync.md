# 赛事通知同步与部署

## 数据流

1. `assets/notices/_build/sync.cjs` 采集蓝桥杯、计算机能力挑战赛等已批准来源。
2. 采集结果写入 `assets/notices/archive/`，按通知保留修订历史。
3. `assets/notices/_build/archive.cjs` 读取结构化赛事与通知归档，生成
   `assets/notices/index.json`。
4. 首页、竞赛志和详情页只读取公开索引；详情页为
   `assets/notices/detail.html?id=<noticeId>#<stageId>`。

公开索引必须只包含两个数组：

```json
{
  "contests": [],
  "notices": []
}
```

索引是可运行派生缓存，生成后保留在工作区。不要把索引放到 `.cache/`，否则本地
页面验收与 CI 发布会出现“文件存在但未跟踪”的差异。

## 官方来源

- 蓝桥杯个人赛：
  <https://dasai.lanqiao.cn/pages/v7/dasai/competition/individual_competition.html>
- 全国高校计算机能力挑战赛：
  <https://www.ncccu.org.cn/>
- 挑战赛新闻索引：
  <https://www.ncccu.org.cn/index/Cms/category.html>

附件页、PDF 和图片不会自动猜测日期；无法确认的内容保留为人工核对项。
`assets/contests/*.json` 是人工配置、只读输入，不由同步任务改写或提交。

## 发布规则

`.github/scripts/package-site.cjs` 的生产模式只复制：

- 根目录站点入口、`sw.js`、`CNAME`、`.nojekyll` 和平台验证文件。
- `assets/`、`articles/`、`problems/`、`tools/` 中已跟踪的运行文件。
- 明确生成物：`assets/notices/index.json` 和
  `assets/notices/archive/*.md`。

生产模式不会打包任意未跟踪文件。`--worktree` 模式用于本地查看实际工作树输出，
会纳入尚未提交的新课程模块，但仍排除测试、`_build`、`source`、笔记、日志、
截图、旧赛事覆盖层和错误嵌套归档。发布产物还会生成 `assets/data/release.json`，
记录提交哈希和索引摘要。

`deploy-state.cjs` 在定时任务中比较公开索引和发布标记。索引不同、页面提交落后、
标记缺失或网络不可用时都会重试部署；普通 push 和手动运行始终部署。

## 本地验收

```powershell
node assets/notices/_build/sync.cjs
node assets/notices/_build/archive.cjs --check
node --test tests/*.test.cjs
node .github/scripts/package-site.cjs
```

需要本地更新归档时，去掉 `archive.cjs --check` 中的 `--check`。

## GitHub Actions

工作流位于 `.github/workflows/deploy-pages.yml`，使用官方 Pages actions 和
`GITHUB_TOKEN`，不需要额外 Secrets。变更时只暂存
`assets/notices/archive/*.md` 和 `assets/notices/index.json`，避免把人工配置和
无关文件带进同步提交。

请保持仓库 Pages 的自定义域为 `git.zyyc.cc`。启用 Actions 部署前，在
`Settings -> Pages -> Build and deployment -> Source` 手动选择
`GitHub Actions`；本仓库脚本不会修改远程 Pages 设置。
