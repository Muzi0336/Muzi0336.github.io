# 上游教程导入

本目录保存**从原始发布方导入的教程正文**，替代了早先只保留目录的外链索引（`articles/w3ccoo/` 已整体移除）：这里的内容有明确许可证，可以本地阅读。

当前已扩到**每门课 12 篇**（`html`、`css`、`javascript`、`python`、`c`、`cpp`、`csharp`，共 84 篇正文），全链路「抓取 → 清洗 → 目录 → 许可 → 页面 → 校验」已跑通；后续按批次继续加篇只需在转换器配置里追加条目。

## 上游与许可

| 课程 | 上游 | 正文语言 | 许可证 | 处理方式 |
| --- | --- | --- | --- | --- |
| `html`、`css`、`javascript` | MDN Web Docs | 中文优先，缺译回退英文 | CC BY-SA 2.5+ | 全文导入，署名 Mozilla Contributors |
| `python` | Python 官方文档 | 中文优先，缺译回退英文 | PSF-2.0（示例代码 0BSD） | 全文导入，保留 PSF 版权与许可全文 |
| `c`、`cpp` | cppreference | 英文 | CC BY-SA 3.0（并列 GFDL） | 全文导入；中文站拒绝脚本抓取，只取英文原站 |
| `csharp` | Microsoft Learn（C# / .NET） | 中文优先，缺译回退英文 | 文档 CC BY 4.0、代码示例 MIT | 全文导入，正文与示例分别标注 |
| `java` | dev.java（Oracle） | — | 未发现开放转载许可 | **只外链**，不保存正文 |

每条正文的 `frontmatter.source` 记录上游名称、原文 URL、页面版本、许可证、署名文字与抓取时间；`_licenses/<来源>.txt` 保存许可证头信息与条款全文。仓库根目录的 MIT License **不覆盖**这些内容。

## 目录结构

```text
articles/upstream/
├── catalog.json               # 汇总目录，站点构建读取它
├── README.md
├── _licenses/
│   ├── mdn.txt
│   ├── python.txt
│   ├── cppreference.txt
│   └── dotnet.txt
├── _media/                    # 正文图片（按课程/章节归档）+ manifest.json
│   ├── manifest.json          # 每张图的原始地址、体积、许可证与署名
│   └── csharp/async/01-synchronous-breakfast.png
├── html/
│   ├── index.json             # 单课目录（课程、上游、章节）
│   ├── 01-html-overview.md
│   └── …
└── java/                      # 只有 index.json，无正文
```

图片由导入脚本下载到 `_media/<课程>/<章节>/`，正文里只保留站内路径 `/articles/upstream/_media/…`；站点构建时 `web/scripts/compat.mjs` 会把该目录同步进产物，所以不依赖 `package-site` 的 git 追踪清单也能访问。只有课程配置 `assetHosts` 里列出的域名会被下载（MDN `developer.mozilla.org`/`mdn.github.io`、Python `docs.python.org`、cppreference `en.cppreference.com`、Learn `learn.microsoft.com`），其它域名保留外链并在日志里提示，避免把来源不明的素材搬进仓库。

正文 Markdown 带 frontmatter：

```yaml
---
title: "a：锚元素"
track: "html"
order: 2
lang: "zh-CN"                  # 实际抓到的语言，中英并存时以此标注
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/a"
  revision: "page@2026-12-18"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors…"
  modified: true
  fetchedAt: "2026-12-19T15:01:08.016Z"
---
```

## 运行

```powershell
cd web
node scripts/import-upstream.mjs                  # 全部课程
node scripts/import-upstream.mjs html python      # 只跑指定课程
node scripts/import-upstream.mjs html --force     # 忽略 .cache 快照重抓
```

原始页面快照写入 `.cache/tutorial-import/`（不提交、不部署）；提交的只有清洗后的 Markdown、目录与许可文件。转换器按上游拆分：`web/scripts/upstream/mdn.mjs`、`python.mjs`、`cppreference.mjs`、`dotnet.mjs`，公共逻辑在 `lib.mjs`。

## 已知限制

- **版本固定**：MDN、cppreference 没有按页拉取仓库提交，`revision` 记录的是响应头 `last-modified`；要进一步固定版本，应改成抓取上游 Git 仓库的指定提交。
- **中文覆盖**：MDN、Python、Microsoft Learn 缺译页面回退英文，`lang` 字段会如实标注；cppreference 中文站对脚本返回 403，暂时只有英文。
- **图片**：正文图片已下载入仓（当前 5 张，合计约 480 KB），`_media/manifest.json` 记录每张图的原始地址、体积、许可证与署名；图片版权随上游文档，仓库 MIT License 不覆盖。下载失败或域名不在白名单时保留外链，日志会提示。
- **发布**：`package-site` 按 `git ls-files` 取文件，`_media/` 需随正文一起提交才会进入正式部署；本地构建靠 `compat.mjs` 同步，不受影响。
- **外链课程**：`java` 只有目录条目和外链，等选定明确许可的开源教材后再进入全文链路。
- **旧外链索引已移除**：`articles/w3ccoo/` 的目录数据、抓取脚本、页面与测试都已删除，入口改到 `/tutorials/`；站点唯一 Service Worker 为 `web/public/sw.js`（构建为 `/sw.js`），更新缓存策略时 bump 其 `CACHE` 版本，旧客户端会丢弃缓存的索引页。
