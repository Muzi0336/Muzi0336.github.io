---
title: "margin：外边距"
track: "css"
order: 7
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:33.650Z"
---
## 尝试一下

```
margin: 1em;
```

```
margin: 5% 0;
```

```
margin: 10px 50px 20px;
```

```
margin: 10px 50px 20px 0;
```

```
margin: 0;
```

```
<section id="default-example">
  <div id="container">
    <div class="row"></div>
    <div class="row transition-all" id="example-element"></div>
    <div class="row"></div>
  </div>
</section>
```

```
#container {
  width: 300px;
  height: 200px;
  display: flex;
  align-content: flex-start;
  flex-direction: column;
  justify-content: flex-start;
}

.row {
  height: 33.33%;
  display: inline-block;
  border: solid #ce7777 10px;
  background-color: #2b3a55;
  flex-shrink: 0;
}

#example-element {
  border: solid 10px #ffbf00;
  background-color: #2b3a55;
}
```

## 组成属性

此属性是以下 CSS 属性的简写：

- [`margin-top`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-top)
- [`margin-right`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-right)
- [`margin-bottom`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-bottom)
- [`margin-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-left)

## 语法

```
/* 应用于所有边 */
margin: 1em;
margin: -3px;

/* 上边下边 | 左边右边 */
margin: 5% auto;

/* 上边 | 左边右边 | 下边 */
margin: 1em auto 2em;

/* 上边 | 右边 | 下边 | 左边 */
margin: 2px 1em 0 auto;

/* 全局值 */
margin: inherit;
margin: initial;
margin: unset;
```

`margin` 属性接受 1~4 个值。每个值可以是 [`<length>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/length)，[`<percentage>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/percentage)，或 `auto`。取值为负时元素会比原来更接近临近元素。

- 当只指定**一个**值时，该值会统一应用到**全部四个边**的外边距上。
- 指定**两个**值时，第一个值会应用于**上边和下边**的外边距，第二个值应用于**左边和右边**。
- 指定**三个**值时，第一个值应用于**上边**，第二个值应用于**右边和左边**，第三个则应用于**下边**的外边距。
- 指定**四个**值时，依次（顺时针方向）作为**上边**，**右边**，**下边**，和**左边**的外边距。

### 可取值

****[`<length>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/length)****

以固定值为外边距。

**[`<percentage>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/percentage)**

相对于[包含块](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Display/Containing_block)的*宽度*，以百分比值为外边距。

**`auto`**

让浏览器自己选择一个合适的外边距。有时，在一些特殊情况下，该值可以使元素居中。

### 语法格式

```
margin =   <'margin-top'>{1,4}  <margin-top> =   <length-percentage>  |  auto                 |  <anchor-size()>      <length-percentage> =   <length>      |  <percentage>  <anchor-size()> =   anchor-size( [ <anchor-name> || <anchor-size> ]? , <length-percentage>? )  <anchor-name> =   <dashed-ident>  <anchor-size> =   width        |  height       |  block        |  inline       |  self-block   |  self-inline
```

此语法反映了基于 [CSS Anchor Positioning Module Level 1](https://drafts.csswg.org/css-anchor-position-1/), [CSS Box Model Module Level 4](https://drafts.csswg.org/css-box-4/), [CSS Values and Units Module Level 4](https://drafts.csswg.org/css-values-4/) 的最新标准。并非所有浏览器都已实现全部内容。有关支持信息，请参阅浏览器兼容性。

#### HTML

```
<div class="center">此元素会被居中。</div>

<div class="outside">此元素会显示在包含块之外。</div>
```

#### CSS

```
.center {
  margin: auto;
  background: lime;
  width: 66%;
}

.outside {
  margin: 3rem 0 0 -3rem;
  background: cyan;
  width: 66%;
}
```

### 更多的例子

```
margin: 5%; /* 所有边：5% 的外边距 */

margin: 10px; /* 所有边：10px 的外边距 */

margin: 1.6em 20px; /* 上边和下边：1.6em 的外边距 */
/* 左边和右边：20px 的外边距  */

margin: 10px 3% -1em; /* 上边：10px 的外边距 */
/* 左边和右边：3% 的外边距   */
/* 下边：     -1em 的外边距 */

margin: 10px 3px 30px 5px; /* 上边：10px 的外边距 */
/* 右边：3px 的外边距  */
/* 下边：30px 的外边距 */
/* 左边：5px 的外边距  */

margin: 2em auto; /* 上边和下边：2em 的外边距 */
/* 水平方向居中            */

margin: auto; /* 上边和下边：无外边距 */
/* 水平方向居中        */
```

### 水平居中

在现代浏览器中实现水平居中，可以使用 [`display`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/display)`: flex;` [`justify-content`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/justify-content)`: center;`。

不过，在 IE8-9 这样的不支持弹性盒布局的旧式浏览器中，上述代码并不会生效。此时要实现在父元素中居中，可使用 `margin: 0 auto;`。

### 外边距重叠

上下元素的下上外边距有时会重叠，实际空出的空间长度变为两外边距中的较长值。查看[外边距重叠](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Box_model/Margin_collapsing)可找到更多信息。

## 规范

| 规范 |
| --- |
| [CSS Box Model Module Level 3 # margin](https://drafts.csswg.org/css-box/#margin) |

| [初始值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#initial_value) | 该简写所对应的每个属性： [`margin-bottom`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-bottom): `0`[`margin-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-left): `0`[`margin-right`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-right): `0`[`margin-top`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-top): `0` |
| --- | --- |
| 适用元素 | all elements, except elements with table [`display`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/display) types other than `table-caption`, `table` and `inline-table`. It also applies to [`::first-letter`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Selectors/::first-letter). |
| [是否是继承属性](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Inheritance) | 否 |
| Percentages | refer to the width of the containing block |
| [计算值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#computed_value) | 该简写所对应的每个属性： [`margin-bottom`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-bottom): the percentage as specified or the absolute length[`margin-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-left): the percentage as specified or the absolute length[`margin-right`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-right): the percentage as specified or the absolute length[`margin-top`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-top): the percentage as specified or the absolute length |
| [动画类型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Animations/Animatable_properties) | a [length](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length#interpolation) |

## 参阅

- [CSS 基础框盒模型介绍](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Box_model/Introduction)
- [外边距重叠](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Box_model/Margin_collapsing)
- [`margin-top`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-top)、[`margin-right`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-right)、[`margin-bottom`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-bottom) 和 [`margin-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-left)
- 逻辑相关的属性：[`margin-block-start`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-block-start)、[`margin-block-end`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-block-end)、[`margin-inline-start`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-inline-start) 和 [`margin-inline-end`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-inline-end) 与其简称 [`margin-block`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-block) 和 [`margin-inline`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin-inline)
