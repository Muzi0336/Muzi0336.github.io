# 朝云暮辞 · 站点源码

Astro 静态生成页面，Vue 3 只接管筛选、轮换与备份等交互。预览和线上根路径都是 `/`，不是 `/web/`。本目录是正式根站点源码，构建产物 `.cache/web-site/` 由部署工作流上传到 GitHub Pages。

## 本地构建

Node 24，在本目录执行：

```sh
npm ci
npm run check
npm run build
npm test
npm run test:browser
npm run preview -- --port 4423
```

预览提供完整的 `.cache/web-site/`，含公开白名单内的兼容页面、旧题页、中文路径及本地图片。仅运行 Astro 开发服务不包含这些材料。不要手工修改产物。构建会先清理旧的 `.cache/web-site/`，避免旧页面和旧静态资源混入产物。浏览器测试前设置 `BROWSER_PATH` 为本机 Chromium/Chrome 路径，或使用已安装的 Playwright Chromium；`test:browser` 会先重新构建，再自动启动并关闭独立预览，运行页面、记录和缓存三组回归。测试资料和截图均写入根 `.cache/`。

## 维护与内容更新

- 页面和栏目：`src/pages/`；公共导航、版式和排版分别在 `src/layouts/`、`src/styles/`。
- 首页近期提醒、赛事全库与分页从 `assets/notices/index.json` 及对应分片构建。日期状态复用旧站赛程规则。`data/timeline.json` 仅在需要更新时间线时请求；全库筛选索引在首次输入时请求。
- 更新赛事走本地手动采集（`assets/notices/_build/sync.cjs` 后接 `archive.cjs`），人工确认后再提交；不编辑派生分片。Actions 只在推送或合并到 `main` 时自动构建、跑完整测试并部署 Pages，不再提供手动 `check`/`deploy` 入口。
- 旧教程按原目录顺序由 `src/data/guides.ts` 编目；教程、题库和卷面统一通过 `src/data/standalone.ts` 读取原正文与脚本，复用站点布局并保留 URL。新笔记放 `src/pages/articles/notes/*.md`，使用同目录示例的 `layout/title/type/topic/course/chapter` 元数据，自动进入研习录。
- 学习记录：`src/records/`。候选产物在所有页面脚本前加载统一存储层；旧题页保留同步读写，变更先进入本机持久待办，再事务写入 IndexedDB。保留 localStorage 兼容镜像，首次迁移不删除旧数据。并发对象修改按字段合并，删除优先于基于旧值的修改，草稿冲突副本随 v2 备份导出。
- v1/v2 导入先预览，确认时重新读取最新记录；恢复点与合并结果在同一数据库事务提交。专业与三组轮换偏好纳入备份，AI 配置和密钥排除。此阶段仍保留旧题页兼容镜像，并非取消 localStorage。
- 温故集使用 Vue 搜索、分类与复习状态筛选，每页 30 条，沿用 1/3/7 天复习进度；操作不加载整套题库。完整旧错题工作台在 `/tools/mistakes/classic.html`。
- 缓存只处理同源公开资源；安装时不下载题库，不强行接管已打开的旧页面。版本清理只涉及候选站自己的缓存；缓存读取失败继续走网络，已访问内容在网络卡住 3 秒后回退，JSON 校验后再缓存。清网页缓存不清个人学习数据。

## 根目录部署

1. 将旧题页、复习进度、代码草稿、专业与轮换偏好接到统一记录接口；验证重复迁移、删除、并发修改、导入冲突和配额回滚。
2. 逐页比对旧查询参数、锚点、无脚本入口、校内课程、赛事公告和备考资料；对比弱网首屏字节、首次与回访时间，单列国内真实链路实测。
3. 新站唯一 Service Worker（`web/public/sw.js`，构建输出为 `/sw.js`）的注册、旧缓存回收、弱网回退与离线回访由 `web/tests/browser-cache.mjs` 端到端覆盖，缓存策略与版本由 `web/tests/cache.test.mjs` 覆盖；正式路径仍须验收多标签页、首访离线及发布回退。保持 `404.html`、`CNAME` 与验证文件的位置。
4. 正式部署使用本目录构建产物，唯一 Service Worker 为 `web/public/sw.js`（构建到 `/sw.js`）。旧根目录仅作为 `CNAME`、验证文件和静态资源的公开兼容输入，由 `scripts/compat.mjs` 合并进产物；根目录不再保留 `sw.js`，不得发布 `.cache/`、维护脚本、依赖目录和用户数据。
