---
title: "border：边框简写"
track: "css"
order: 9
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:39.797Z"
---
## 尝试一下

```
border: solid;
```

```
border: dashed red;
```

```
border: 1rem solid;
```

```
border: thick double #32a1ce;
```

```
border: 4mm ridge rgba(211, 220, 50, 0.6);
```

```
<section class="default-example" id="default-example">
  <div class="transition-all" id="example-element">
    This is a box with a border around it.
  </div>
</section>
```

```
#example-element {
  background-color: #eee;
  color: #8b008b;
  padding: 0.75em;
  width: 80%;
  height: 100px;
}
```

和所有的简写属性一样，如果有缺省值会被设置成对应属性的初始值。同时需要注意设置 border 对[`border-image`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border-image)属性的影响，虽然 border 属性不能设置这个属性，但会把该属性重置为初始值 none。这使得我们可以用 border 属性去重置整个样式表中的 border 设置。因为 W3C 计划在未来的标准中保留该属性，因此建议使用该属性重置边框设定。

**备注：**虽然[`border-width`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border-width)、[`border-style`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border-style)和 [`border-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border-color) 简写属性接受最多 4 个参数来为不同的边设置宽度、风格和颜色，但 border 属性只接受三个参数，分别是宽度、风格和颜色，所以这样会使得四条边的边框相同。

### Borders vs. outlines

边界（`border`）和轮廓（`outline`）很相似。然而轮廓在以下方面与边界不同：

- 轮廓不占据空间，他们在元素内容之外绘制。
- 根据规范，轮廓不必为矩形，尽管通常是矩形。

## 语法

```
/* style */
border: solid;

/* width | style */
border: 2px dotted;

/* style | color */
border: outset #f33;

/* width | style | color */
border: medium dashed green;

/* Global values */
border: inherit;
border: initial;
border: unset;
```

可以使用下面列出的一个，两个或三个值来指定 `border` 属性。值的顺序无关紧要。

**备注：**如果边框的样式未定义，它将不可见。这是因为样式默认为 none。

### 取值

**border-width**

请看 [`border-width`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border-width).

**border-style**

请看 [`border-style`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border-style).

**border-color**

[`<color>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/color_value) 可以确定 border 的颜色。如果这个值没有设置，它的默认值是元素的 [`color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/color) 属性值（是文字颜色而非背景色）。请看 [`border-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border-color)。

### 形式语法

```
border =   <line-width>  ||  <line-style>  ||  <color>       <line-width> =   <length [0,∞]>  |  hairline        |  thin            |  medium          |  thick           <line-style> =   none    |  hidden  |  dotted  |  dashed  |  solid   |  double  |  groove  |  ridge   |  inset   |  outset
```

此语法反映了基于 [CSS Borders and Box Decorations Module Level 4](https://drafts.csswg.org/css-borders-4/) 的最新标准。并非所有浏览器都已实现全部内容。有关支持信息，请参阅浏览器兼容性。

#### HTML

```
<div>I have a border, an outline, AND a box shadow! Amazing, isn't it?</div>
```

#### CSS

```
div {
  border: 0.5rem outset pink;
  outline: 0.5rem solid khaki;
  box-shadow: 0 0 0 2rem skyblue;
  border-radius: 12px;
  font: bold 1rem sans-serif;
  margin: 2rem;
  padding: 1rem;
  outline-offset: 0.5rem;
}
```

## 规范

| 规范 |
| --- |
| [CSS Backgrounds and Borders Module Level 3 # propdef-border](https://drafts.csswg.org/css-backgrounds/#propdef-border) |
