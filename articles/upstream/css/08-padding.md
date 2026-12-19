---
title: "padding：内边距"
track: "css"
order: 8
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:35.723Z"
---
## 尝试一下

```
padding: 1em;
```

```
padding: 10% 0;
```

```
padding: 10px 50px 20px;
```

```
padding: 10px 50px 30px 0;
```

```
padding: 0;
```

```
<section id="default-example">
  <div class="transition-all" id="example-element">
    <div class="box">
      Far out in the uncharted backwaters of the unfashionable end of the
      western spiral arm of the Galaxy lies a small unregarded yellow sun.
    </div>
  </div>
</section>
```

```
#example-element {
  border: 10px solid #ffc129;
  overflow: hidden;
  text-align: left;
}

.box {
  border: dashed 1px;
}
```

一个元素的内边距区域指的是其内容与其边框之间的空间。

**备注：**内边距创建元素内部的额外空间。相反，[`margin`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/margin) 创建元素*外部*的额外空间。

## 属性构成

该属性是以下属性的简写：

- [`padding-top`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-top)
- [`padding-right`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-right)
- [`padding-bottom`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-bottom)
- [`padding-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-left)

## 语法

```
/* 应用于所有边 */
padding: 1em;

/* 上边下边 | 左边右边 */
padding: 5% 10%;

/* 上边 | 左边右边 | 下边 */
padding: 1em 2em 2em;

/* 上边 | 右边 | 下边 | 左边 */
padding: 5px 1em 0 2em;

/* 全局值 */
padding: inherit;
padding: initial;
padding: revert;
padding: revert-layer;
padding: unset;
```

`padding` 属性接受 1~4 个值。每个值可以是 [`<length>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/length) 或 [`<percentage>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/percentage)。取值不能为负。

- 当只指定**一个**值时，该值会统一应用到**全部四个边**的内边距上。
- 指定**两个**值时，第一个值会应用于**上边和下边**的内边距，第二个值应用于**左边和右边**。
- 指定**三个**值时，第一个值应用于**上边**，第二个值应用于**右边和左边**，第三个则应用于**下边**的内边距。
- 指定**四个**值时，这些值依次作为**上边**、**右边**、**下边**和**左边**的内边距（顺时针方向）。

### 取值

**[`<length>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/length)**

作为定值的内边距尺寸。必须是非负值。

**[`<percentage>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/percentage)**

相对于[包含块](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Display/Containing_block)的行内尺寸（水平语言中的*宽度*，由 [`writing-mode`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/writing-mode) 定义）的百分比。必须是非负值。

## 形式定义

| [初始值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#initial_value) | 该简写所对应的每个属性： [`padding-bottom`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-bottom): `0`[`padding-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-left): `0`[`padding-right`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-right): `0`[`padding-top`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-top): `0` |
| --- | --- |
| 适用元素 | all elements, except `table-row-group`, `table-header-group`, `table-footer-group`, `table-row`, `table-column-group` and `table-column`. It also applies to [`::first-letter`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Selectors/::first-letter) and [`::first-line`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Selectors/::first-line). |
| [是否是继承属性](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Inheritance) | 否 |
| Percentages | refer to the width of the containing block |
| [计算值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#computed_value) | 该简写所对应的每个属性： [`padding-bottom`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-bottom): the percentage as specified or the absolute length[`padding-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-left): the percentage as specified or the absolute length[`padding-right`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-right): the percentage as specified or the absolute length[`padding-top`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-top): the percentage as specified or the absolute length |
| [动画类型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Animations/Animatable_properties) | a [length](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length#interpolation) |

## 形式语法

```
padding =   <'padding-top'>{1,4}  <padding-top> =   <length-percentage [0,∞]>  <length-percentage> =   <length>      |  <percentage>
```

此语法反映了基于 [CSS Box Model Module Level 4](https://drafts.csswg.org/css-box-4/), [CSS Values and Units Module Level 4](https://drafts.csswg.org/css-values-4/) 的最新标准。并非所有浏览器都已实现全部内容。有关支持信息，请参阅浏览器兼容性。

#### HTML

```
<h4>此元素有合适的内边距。</h4>
<h3>此元素的内边距很大！</h3>
```

#### CSS

```
h4 {
  background-color: lime;
  padding: 20px 50px;
}

h3 {
  background-color: cyan;
  padding: 110px 50px 50px 110px;
}
```

### 以像素和百分比为单位设置内边距

```
padding: 5%; /* 所有边：5% 的内边距 */

padding: 10px; /* 所有边：10px 的内边距 */

padding: 10px 20px; /* 上边和下边：10px 的内边距 */
/* 左边和右边：20px 的内边距 */

padding: 10px 3% 20px; /* 上边：10px 的内边距 */
/* 左边和右边：3% 的内边距 */
/* 下边：20px 的内边距 */

padding: 1em 3px 30px 5px; /* 上边：1em 的内边距*/
/* 右边：3px 的内边距*/
/* 下边：30px 的内边距*/
/* 左边：5px 的内边距*/
```

## 规范

| 规范 |
| --- |
| [CSS Box Model Module Level 3 # padding-shorthand](https://drafts.csswg.org/css-box/#padding-shorthand) |

## 参见

- [CSS 基本盒模型介绍](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Box_model/Introduction)
- [`padding-top`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-top)、[`padding-right`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-right)、[`padding-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-left) 和 [`padding-left`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-left)。
- 映射的逻辑属性：[`padding-block-start`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-block-start)、[`padding-block-end`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-block-end)、[`padding-inline-start`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-inline-start) 和 [`padding-inline-end`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-inline-end) 以及简写属性 [`padding-block`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-block) 和 [`padding-inline`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding-inline)
