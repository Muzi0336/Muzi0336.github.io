---
title: "ul：无序列表元素"
track: "html"
order: 6
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/ul"
  revision: "page@2026-12-18"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:08.033Z"
---
## 尝试一下

```
<ul>
  <li>Milk</li>
  <li>
    Cheese
    <ul>
      <li>Blue cheese</li>
      <li>Feta</li>
    </ul>
  </li>
</ul>
```

```
li {
  list-style-type: circle;
}

li li {
  list-style-type: square;
}
```

## 属性

此元素包含[全局属性](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes)。

**`compact`**

此布尔属性提示列表是否需要被渲染为更紧凑的样式。[用户代理](https://developer.mozilla.org/zh-CN/docs/Glossary/User_agent)决定如何解释这个属性，且并非所有浏览器都支持它。

**警告：**请不要使用这个属性，它已经被弃用了：请使用 [CSS](https://developer.mozilla.org/zh-CN/docs/Web/CSS) 来更改样式。如果想达到与 `compact` 属性相同的效果，将 CSS 属性 [`line-height`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/line-height) 的值设为 `80%` 即可。

**`type`**

用于设置列表的着重号样式，定义于 HTML3.2 和过渡版本 HTML 4.0/4.01 中的可用值有：

- `circle`
- `disc`
- `square`

存在第四种定义于 WebTV 接口的着重号样式，但并不是所有浏览器都支持：`triangle`。

如果未设置此 HTML 属性且没有 [CSS](https://developer.mozilla.org/zh-CN/docs/Web/CSS) [`list-style-type`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/list-style-type) 属性作用于这个元素，用户代理会决定使用哪种着重号样式，一般来说这也和嵌套的层级数有关。

**警告：**请不要使用这个属性，它已经被弃用了：请使用 [CSS](https://developer.mozilla.org/zh-CN/docs/Web/CSS) [`list-style-type`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/list-style-type) 属性作为代替。

## 使用说明

- `<ul>` 元素用来将没有数字顺序的一组数据进行分组，并且它们的数字顺序是没有意义的。举个例子，无序列表的列表项通常通过一个字符进行装饰，这些字符的形式可以是点，圆乃至方形。虽然这个字符没有直接在页面上定义，但是可以用与之相关的 CSS 对其进行操作，例如使用 [`list-style-type`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/list-style-type) 属性。
- `<ul>` 和 [`<ol>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/ol) 元素可以嵌套任意深度。此外，嵌套列表可以不受限制地在 `<ol>` 和 `<ul>` 之间交替使用。
- [`<ol>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/ol) 和 `<ul>` 元素二者都代表一组数据，不过它们彼此是有区别的，[`<ol>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/ol) 元素中的顺序是有意义的。如果想确定到底需要使用哪一个列表元素，可以试着去改变数据的顺序。如果想表达的语义改变了，就需要使用 [`<ol>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/ol) 元素，否则该使用 `<ul>` 元素。

### 简单的示例

```
<ul>
  <li>第一项</li>
  <li>第二项</li>
  <li>第三项</li>
</ul>
```

### 嵌套列表

```
<ul>
  <li>第一项</li>
  <li>
    第二项
    <!-- 注意，关闭的 </li> 标签没有放置在这里！-->
    <ul>
      <li>第二项第一子项</li>
      <li>
        第二项第二子项
        <!-- 第二个嵌套的无序列表也一样！-->
        <ul>
          <li>第二项第二子项第一子子项</li>
          <li>第二项第二子项第二子子项</li>
          <li>第二项第二子项第三子子项</li>
        </ul>
      </li>
      <!-- 为包含第三个无序列表的 li 关闭 </li> 标签 -->
      <li>第二项第三子项</li>
    </ul>
    <!-- 关闭的 </li> 标签在这里！ -->
  </li>
  <li>第三项</li>
</ul>
```

### 无序列表中的有序列表

```
<ul>
  <li>第一项</li>
  <li>
    第二项
    <!-- 注意，关闭的 </li> 标签没有放置在这里！ -->
    <ol>
      <li>第二项第一子项</li>
      <li>第二项第二子项</li>
      <li>第二项第三子项</li>
    </ol>
    <!-- 关闭的 </li> 标签在这里 -->
  </li>
  <li>第三项</li>
</ul>
```

## 技术概要

| [内容分类](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories) | [流式内容](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories#%E6%B5%81%E5%BC%8F%E5%86%85%E5%AE%B9)，如果 `<ul>` 元素的子元素包含至少一个 [`<li>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/li) 元素，则为[可感知内容](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories#%E5%8F%AF%E6%84%9F%E7%9F%A5%E5%86%85%E5%AE%B9)。 |
| --- | --- |
| 允许的内容 | 0 或多个 [`<li>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/li) 元素、[`<script>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/script) 和 [`<template>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/template) 元素。 |
| 标签省略 | 不允许，开始标签和结束标签都不能省略。 |
| 允许的父元素 | 任何接受[流式内容](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Guides/Content_categories#%E6%B5%81%E5%BC%8F%E5%86%85%E5%AE%B9)的元素。 |
| 隐含的 ARIA 角色 | `list` |
| 允许的 ARIA 角色 | [`directory`](https://developer.mozilla.org/zh-CN/docs/Web/Accessibility/ARIA/Reference/Roles/directory_role)、[`group`](https://developer.mozilla.org/zh-CN/docs/Web/Accessibility/ARIA/Reference/Roles/group_role)、[`listbox`](https://developer.mozilla.org/zh-CN/docs/Web/Accessibility/ARIA/Reference/Roles/listbox_role)、[`menu`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/menu_role)、[`menubar`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/menubar_role)、[`none`](https://developer.mozilla.org/zh-CN/docs/Web/Accessibility/ARIA/Reference/Roles/none_role)、[`presentation`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/presentation_role)、[`radiogroup`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/radiogroup_role)、[`tablist`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tablist_role)、[`toolbar`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/toolbar_role)、[`tree`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tree_role) |
| DOM 接口 | [`HTMLUListElement`](https://developer.mozilla.org/zh-CN/docs/Web/API/HTMLUListElement) |

## 规范

| 规范 |
| --- |
| [HTML # the-ul-element](https://html.spec.whatwg.org/multipage/grouping-content.html#the-ul-element) |

## 参见

- 其他列表相关的 HTML 元素：[`<ol>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/ol)、[`<li>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/li) 和 [`<menu>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/menu)
- 可能对 `<ul>` 元素的样式特别有用的 CSS 属性：

  - [`list-style`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/list-style) 属性，用于选择显示序数的方法。
  - [CSS 计数器](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Counter_styles/Using_counters)，用于操作复杂的嵌套列表。
  - [`line-height`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/line-height) 属性，用于模拟过时的 `compact` 属性。
  - [`margin`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin) 属性，用于控制列表的缩进。
