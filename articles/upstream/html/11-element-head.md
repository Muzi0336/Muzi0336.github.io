---
title: "head：文档元数据容器"
track: "html"
order: 11
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/head"
  revision: "page@2026-12-18"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:20.318Z"
---
## 属性

该元素包含[全局属性](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes)。

**`profile`**

由[空白字符](https://developer.mozilla.org/zh-CN/docs/Glossary/Whitespace)分隔的一个或多个元数据配置文件的 [URI](https://developer.mozilla.org/zh-CN/docs/Glossary/URI)。

## 示例

```
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width" />
    <title>文档标题</title>
  </head>
</html>
```

## 技术概要

| [内容分类](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories) | 无 |
| --- | --- |
| 允许的内容 | 如果文档是 [`<iframe>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/iframe) [`srcdoc`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/iframe#srcdoc) 文档，或者标题信息可从更高级别的协议（如 HTML 电子邮件中的主题行）中获得，则允许包含零个或多个元数据内容元素。   否则，可包含一个或多个元数据内容元素，其中 [`<title>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/title) 元素恰好有一个。 |
| 标签省略 | 如果 `<head>` 元素内的第一个内容是一个元素，则可以省略开始标记。  如果 `<head>` 元素后的第一个内容不是空格符或注释，则可以省略结束标记。 |
| 允许的父元素 | 一个 [`<html>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/html) 元素，作为它的第一个子元素。 |
| 隐式 ARIA 角色 | [没有相应的角色](https://www.w3.org/TR/html-aria/#dfn-no-corresponding-role) |
| 允许的 ARIA 角色 | 没有允许的 `role` |
| DOM 接口 | [`HTMLHeadElement`](https://developer.mozilla.org/zh-CN/docs/Web/API/HTMLHeadElement) |

## 规范

| 规范 |
| --- |
| [HTML # the-head-element](https://html.spec.whatwg.org/multipage/semantics.html#the-head-element) |

## 参见

- 可用于 `<head>` 内部的元素：

  - [`<title>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/title)
  - [`<base>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/base)
  - [`<link>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/link)
  - [`<style>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/style)
  - [`<meta>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/meta)
  - [`<script>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/script)
  - [`<noscript>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/noscript)
  - [`<template>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/template)
