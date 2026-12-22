# 朝云暮辞 · 学习档案

静态学习站点，根目录只保留门户、旧地址兼容文件和部署配置；Service Worker 统一在 `web/public/sw.js` 维护。
内容按 `articles/`、`problems/`、`tools/` 分类，共享资源进入 `assets/`。

## 目录

```text
/
├── index.html / contests.html / knowledge.html / ai.html
├── 404.html / settings.html / CNAME / .nojekyll
├── articles/                 教程、课程与笔记
├── problems/                 题库、真题与题目详情
├── tools/                    访客学习工具及旧地址入口
├── assets/
│   ├── css/ js/ images/ fonts/
│   ├── ai/ content/ hints/ records/
│   ├── contests/             结构化赛事档案
│   └── notices/              通知索引、详情页与构建脚本
├── tests/                    Node 验证脚本
└── .github/workflows/        Pages 构建部署
```

## 通知与赛事

- `assets/notices/_build/sync.cjs` 从批准的官方来源采集通知并写入归档。
- `assets/notices/_build/archive.cjs` 重建赛事档案和公开索引。
- `assets/notices/index.json` 是访客页面读取的派生缓存，只包含
  `{ contests, notices }`；生成后保留在工作区，供本地直接验收。
- `assets/notices/detail.html` 通过索引中的 `id` 和阶段锚点展示通知详情。
- 结构化赛事档案位于 `assets/contests/`，通知历史位于
  `assets/notices/archive/`。

## 本地检查

```powershell
node assets/notices/_build/archive.cjs
node --test tests/*.test.cjs
node .github/scripts/package-site.cjs
```

默认使用生产模式：只打包 Git 跟踪的站点文件和明确生成的通知索引/归档。
本地查看实际工作树内容时可追加 `--worktree`。

需要联网刷新官方来源时，先运行：

```powershell
node assets/notices/_build/sync.cjs
```

发布目录固定为 `.cache/pages-site/`。打包器扫描实际工作树的站点目录，因此新移入
的课程和模块无需逐项登记；测试、构建脚本、笔记、`_build`、旧赛事覆盖层和错误
嵌套归档会被排除。发布标记写入产物内的 `assets/data/release.json`。

## 部署

站点域名：`https://js.zyyc.cc`。`.github/workflows/site.yml` 只做自动部署，在推送或合并到 `main` 时：

1. 检查公告归档与索引一致性并运行全部测试。
2. 执行 Web 检查、生产构建与浏览器测试。
3. 所有检查通过后上传产物并部署 Pages。

公告采集不在 Actions 中运行，改为本地手动执行 `node assets/notices/_build/sync.cjs`，
重建索引并人工审核后再提交。
详情见 [docs/contest-sync.md](docs/contest-sync.md)。仓库 Pages 设置应选择 `Source: GitHub Actions`，
自定义域名设为 `js.zyyc.cc`，同时配置 DNS 指向 `Muzi0336.github.io`。
原始赛事官网清单位于 `assets/data/赛事官网清单.xlsx`，数据源备份位于 `assets/data/contest-sources-backup.xlsx`。

## License

MIT License
