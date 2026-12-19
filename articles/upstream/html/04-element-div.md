---
title: "div：内容分区元素"
track: "html"
order: 4
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/div"
  revision: "page@2026-12-18"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:06.133Z"
---
## 尝试一下

```
<div class="warning">
  <img
    src="/shared-assets/images/examples/leopard.jpg"
    alt="An intimidating leopard." />
  <p>Beware of the leopard</p>
</div>
```

```
.warning {
  border: 10px ridge #f00;
  background-color: #ff0;
  padding: 0.5rem;
  display: flex;
  flex-direction: column;
}

.warning img {
  width: 100%;
}

.warning p {
  font: small-caps bold 1.2rem sans-serif;
  text-align: center;
}
```

作为一个“纯粹的”容器，`<div>` 元素本身并不表示任何内容。相反，它用于组织内容，以便通过使用 [`class`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes#class) 或 [`id`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes#id) 属性轻松应用样式，标记文档中以不同语言编写的部分（使用 [`lang`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes#lang) 属性）等等。

## 属性

这个元素包含[全局属性](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes)。

**备注：**请勿再使用已过时的 `align` 属性；相反，你应该使用 CSS 属性或技术，例如 [CSS 网格布局](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Grid_layout)或 [CSS 弹性盒子](https://developer.mozilla.org/zh-CN/docs/Learn_web_development/Core/CSS_layout/Flexbox)来对齐和定位页面上的 `<div>` 元素。

## 使用说明

- 只有当没有其他合适的语义元素（例如 [`<article>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/article) 或 [`<nav>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/nav)）时，才应使用 `<div>` 元素。

### 一个简单示例

```
<div>
  <p>这里可以是任何内容。例如 &lt;p&gt;、&lt;table&gt;。你说什么就是什么！</p>
</div>
```

### 一个样式化示例

此示例通过使用 CSS 将样式应用于 `<div>` 来创建一个阴影盒子。注意在 `<div>` 上使用 [`class`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes#class) 属性将名为 `"shadowbox"` 的样式应用于元素中。

#### HTML

```
<div class="shadowbox">
  <p>这是一张非常有趣的说明，陈列在一个可爱的影盒里。</p>
</div>
```

#### CSS

```
.shadowbox {
  width: 15em;
  border: 1px solid #333;
  box-shadow: 8px 8px 5px #444;
  padding: 8px 12px;
  background-image: linear-gradient(180deg, #fff, #ddd 40%, #ccc);
}
```

## 无障碍考虑

`<div>` 元素具有[一个隐含角色 `generic`](https://www.w3.org/TR/wai-aria-1.2/#generic)，而不是 none。这可能会影响某些 ARIA 组合声明，这些声明希望具有特定角色的直接后代元素能正常运行。

## 技术概要

| [内容分类](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories) | [流式内容](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories#f%E6%B5%81%E5%BC%8F%E5%86%85%E5%AE%B9)、[可感知内容](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories#%E5%8F%AF%E6%84%9F%E7%9F%A5%E5%86%85%E5%AE%B9)。 |
| --- | --- |
| 允许的内容 | [流式内容](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories#%E6%B5%81%E5%BC%8F%E5%86%85%E5%AE%B9)。 或者（在 [WHATWG](https://developer.mozilla.org/zh-CN/docs/Glossary/WHATWG) HTML 中）：如果父级是 [`<dl>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/dl) 元素：一个或多个 [`<dt>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/dt) 元素，后面跟一个或多个 [`<dd>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/dd) 元素，可选择与 [`<script>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/script) 和 [`<template>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/template) 元素混合使用。 |
| 标签省略 | 不允许，开始标签和结束标签都不能省略。 |
| 允许的父元素 | 任何接受[流式内容](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories#%E6%B5%81%E5%BC%8F%E5%86%85%E5%AE%B9)的元素。 或者（在 WHATWG HTML 中）：[`<dl>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/dl) 元素。 |
| 隐含的 ARIA 角色 | `generic` |
| 允许的 ARIA 角色 | 任意 |
| DOM 接口 | [`HTMLDivElement`](https://developer.mozilla.org/zh-CN/docs/Web/API/HTMLDivElement) |

## 规范

| 规范 |
| --- |
| [HTML # the-div-element](https://html.spec.whatwg.org/multipage/grouping-content.html#the-div-element) |

## 参见

- 语义分区元素：[`<section>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/section)、[`<article>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/article)、[`<nav>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/nav)、[`<header>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/header)、[`<footer>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/footer)
- [`<span>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/span) 元素用于对短语内容进行样式设置
