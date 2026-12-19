---
title: "flex：弹性布局简写"
track: "css"
order: 4
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:25.669Z"
---
## 尝试一下

```
flex: 1;
```

```
flex: 2;
```

```
flex: 1 30px;
```

```
flex: 1 1 100px;
```

```
<section class="default-example" id="default-example">
  <div class="transition-all" id="example-element">Change me</div>
  <div>flex: 1</div>
  <div>flex: 1</div>
</section>
```

```
.default-example {
  border: 1px solid #c5c5c5;
  width: auto;
  max-height: 300px;
  display: flex;
}

.default-example > div {
  background-color: rgba(0, 0, 255, 0.2);
  border: 3px solid blue;
  margin: 10px;
  flex-grow: 1;
  flex-shrink: 1;
  flex-basis: 0;
}

#example-element {
  background-color: rgba(255, 0, 200, 0.2);
  border: 3px solid rebeccapurple;
}
```

## 成分属性

此属性是以下 CSS 属性的简写：

- [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow)
- [`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink)
- [`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis)

## 语法

```
/* 关键字值 */
flex: auto;
flex: initial;
flex: none;

/* 单值，无单位数字：flex-grow
flex-basis 此时等于 0。 */
flex: 2;

/* 单值，宽度/高度：flex-basis */
flex: 10em;
flex: 30px;
flex: min-content;

/* 双值：flex-grow | flex-basis */
flex: 1 30px;

/* 双值：flex-grow | flex-shrink */
flex: 2 2;

/* 三值：flex-grow | flex-shrink | flex-basis */
flex: 2 2 10%;

/* 全局值 */
flex: inherit;
flex: initial;
flex: revert;
flex: revert-layer;
flex: unset;
```

可以使用一个，两个或三个值来指定 `flex` 属性。

- **单值语法**：值必须是以下之一：

  - 一个 [`<flex-grow>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow) 的有效值：此时简写会扩展为 `flex: <flex-grow> 1 0`。
  - 一个 [`<flex-basis>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis) 的有效值：此时简写会扩展为 `flex: 1 1 <flex-basis>`。
  - 关键字 `none` 或者全局关键字之一。
- **双值语法**：

  - 第一个值必须是一个 [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow) 的有效值。
  - 第二个值必须是以下之一：

    - 一个 [`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink) 的有效值：此时简写会扩展为 `flex: <flex-grow> <flex-shrink> 0`。
    - 一个 [`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis) 的有效值：此时简写会扩展为 `flex: <flex-grow> 1 <flex-basis>`。
- **三值语法**：值必须按照以下顺序指定：

  1. 一个 [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow) 的有效值。
  2. 一个 [`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink) 的有效值。
  3. 一个 [`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis) 的有效值。

### 取值

**`initial`**

元素会根据自身宽高设置尺寸。它会缩短自身以适应 flex 容器，但不会伸长并吸收 flex 容器中的额外自由空间来适应 flex 容器。相当于将属性设置为"`flex: 0 1 auto`"。

**`auto`**

元素会根据自身的宽度与高度来确定尺寸，但是会伸长并吸收 flex 容器中额外的自由空间，也会缩短自身来适应 flex 容器。这相当于将属性设置为 "`flex: 1 1 auto`".

**`none`**

元素会根据自身宽高来设置尺寸。它是完全非弹性的：既不会缩短，也不会伸长来适应 flex 容器。相当于将属性设置为"`flex: 0 0 auto`"。

**`<'flex-grow'>`**

定义 flex 项目的 [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow) 。负值无效。省略时默认值为 1。 (初始值为 `0`)

**`<'flex-shrink'>`**

定义 flex 元素的 [`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink) 。负值无效。省略时默认值为`1`。 (初始值为 `1`)

**`<'flex-basis'>`**

定义 flex 元素的 [`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis) 属性。若值为`0`，则必须加上单位，以免被视作伸缩性。省略时默认值为 0。(初始值为 auto)

### 描述

大多数情况下，开发者需要将 `flex` 设置为以下值之一： `auto`，`initial`，`none`，或一个无单位正数。要查看这些值的效果，请尝试调整以下 flex 容器的大小：

```
<div class="flex-container">
  <div class="item auto">auto</div>
  <div class="item auto">auto</div>
  <div class="item auto">auto</div>
</div>

<div class="flex-container">
  <div class="item auto">auto</div>
  <div class="item initial">initial</div>
  <div class="item initial">initial</div>
</div>

<div class="flex-container">
  <div class="item auto">auto</div>
  <div class="item auto">auto</div>
  <div class="item none">none</div>
</div>

<div class="flex-container">
  <div class="item initial">initial</div>
  <div class="item none">none</div>
  <div class="item none">none</div>
</div>

<div class="flex-container">
  <div class="item four">4</div>
  <div class="item two">2</div>
  <div class="item one">1</div>
</div>
```

```
* {
  box-sizing: border-box;
}

.flex-container {
  background-color: #f4f7f8;
  resize: horizontal;
  overflow: hidden;
  display: flex;
  margin: 1em;
}

.item {
  margin: 1em;
  padding: 0.5em;
  width: 110px;
  min-width: 0;
  background-color: #1b5385;
  color: white;
  font-family: monospace;
  font-size: 13px;
}

.initial {
  flex: initial;
}

.auto {
  flex: auto;
}

.none {
  flex: none;
}

.four {
  flex: 4;
}

.two {
  flex: 2;
}

.one {
  flex: 1;
}
```

默认情况下，元素不会缩短至小于内容框尺寸，若想改变这一状况，请设置元素的[`min-width`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/min-width) 与 [`min-height`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/min-height)属性。

## 形式定义

| [初始值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#initial_value) | 该简写所对应的每个属性： [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow): `0`[`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink): `1`[`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis): `auto` |
| --- | --- |
| 适用元素 | flex items, including in-flow pseudo-elements |
| [是否是继承属性](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Inheritance) | 否 |
| [计算值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#computed_value) | 该简写所对应的每个属性： [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow): as specified[`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink): as specified[`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis): as specified, but with relative lengths converted into absolute lengths |
| [动画类型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Animations/Animatable_properties) | 该简写所对应的每个属性： [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow): a [number](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/number#interpolation)[`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink): a [number](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/number#interpolation)[`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis): a [length](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length#interpolation), [percentage](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/percentage#interpolation) or calc(); |

## 形式语法

```
flex =   none                                                |  [ <'flex-grow'> <'flex-shrink'>? || <'flex-basis'> ]  <flex-grow> =   <number [0,∞]>  <flex-shrink> =   <number [0,∞]>  <flex-basis> =   content    |  <'width'>  <width> =   auto             |  <box-size>       |  <anchor-size()>  <box-size> =   <length-percentage [0,∞]>                 |  stretch                                   |  contain                                   |  min-content                               |  max-content                               |  fit-content                               |  stretch( <length-percentage [0,∞]> )      |  fit-content( <length-percentage [0,∞]> )  |  <calc-size()>                             <anchor-size()> =   anchor-size( [ <anchor-name> || <anchor-size> ]? , <length-percentage>? )  <length-percentage> =   <length>      |  <percentage>  <calc-size()> =   calc-size( <calc-size-basis> , <calc-sum> )  <anchor-name> =   <dashed-ident>  <anchor-size> =   width        |  height       |  block        |  inline       |  self-block   |  self-inline  <calc-size-basis> =   <size-keyword>  |  <calc-sum>      |  <calc-size()>   |  any             <calc-sum> =   <calc-product> [ [ '+' | '-' ] <calc-product> ]*  <calc-product> =   <calc-value> [ [ '*' | / ] <calc-value> ]*  <calc-value> =   <number>        |  <dimension>     |  <percentage>    |  <calc-keyword>  |  ( <calc-sum> )  <calc-keyword> =   e          |  pi         |  infinity   |  -infinity  |  NaN
```

此语法反映了基于 [CSS Anchor Positioning Module Level 1](https://drafts.csswg.org/css-anchor-position-1/), [CSS Box Sizing Module Level 3](https://drafts.csswg.org/css-sizing-3/), [CSS Box Sizing Module Level 4](https://drafts.csswg.org/css-sizing-4/), [CSS Flexible Box Layout Module Level 2](https://drafts.csswg.org/css-flexbox-2/), [CSS Values and Units Module Level 4](https://drafts.csswg.org/css-values-4/) 的最新标准。并非所有浏览器都已实现全部内容。有关支持信息，请参阅浏览器兼容性。

#### HTML

```
<div id="flex-container">
  <div class="flex-item" id="flex">Flex box (click to toggle raw box)</div>
  <div class="raw-item" id="raw">Raw box</div>
</div>
```

#### CSS

```
#flex-container {
  display: flex;
  flex-direction: row;
}

#flex-container > .flex-item {
  flex: auto;
}

#flex-container > .raw-item {
  width: 5rem;
}
```

```
var flex = document.getElementById("flex");
var raw = document.getElementById("raw");
flex.addEventListener("click", function () {
  raw.style.display = raw.style.display == "none" ? "block" : "none";
});
```

```
#flex-container {
  width: 100%;
  font-family: Consolas, Arial, sans-serif;
}

#flex-container > div {
  border: 1px solid #f00;
  padding: 1rem;
}

#flex-container > .raw-item {
  border: 1px solid #000;
}
```

## 规范

| 规范 |
| --- |
| [CSS Flexible Box Layout Module Level 1 # flex-property](https://drafts.csswg.org/css-flexbox/#flex-property) |

| [初始值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#initial_value) | 该简写所对应的每个属性： [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow): `0`[`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink): `1`[`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis): `auto` |
| --- | --- |
| 适用元素 | flex items, including in-flow pseudo-elements |
| [是否是继承属性](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Inheritance) | 否 |
| [计算值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#computed_value) | 该简写所对应的每个属性： [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow): as specified[`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink): as specified[`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis): as specified, but with relative lengths converted into absolute lengths |
| [动画类型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Animations/Animatable_properties) | 该简写所对应的每个属性： [`flex-grow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-grow): a [number](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/number#interpolation)[`flex-shrink`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-shrink): a [number](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/number#interpolation)[`flex-basis`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/flex-basis): a [length](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length#interpolation), [percentage](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/percentage#interpolation) or calc(); |

## 参见

- CSS Flexbox 指南：*[Flexbox 基本概念](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Flexible_box_layout/Basic_concepts)*
- CSS Flexbox 指南：*[控制 Flex 子元素在主轴上的比例](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Flexible_box_layout/Controlling_flex_item_ratios)*
