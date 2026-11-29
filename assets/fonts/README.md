# 站点字体

- **Maple Mono**：代码、快捷键、代码编辑器。
- **LXGW WenKai / 霞鹜文楷**：正文、标题和界面文字。

## 来源

- Maple Mono v7.9：https://github.com/subframe7536/maple-font
- LXGW WenKai v1.530：https://github.com/lxgw/LxgwWenKai

两个字体都使用 SIL Open Font License 1.1；许可证文件已放在本目录。
`lxgw/files/` 中是霞鹜文楷官方 webfont 的按 Unicode 范围拆分子集，只保留了 Regular 字重。

## 加载策略

- `assets/css/fonts.css` 直接声明正文和代码 face。
- 字体文件优先从阿里云 `registry.npmmirror.com` 镜像加载，本地字体文件作为断网或镜像失败时的回退。
- 正文、代码均使用 `font-display: swap`，字体到达后立即切换，不会因慢网一直停留在系统回退字体。
- 四个门户页预连接镜像站并预载常用 ASCII/中文子集 `119`，减少首屏字体发现延迟。
