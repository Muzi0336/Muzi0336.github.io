---
title: "color：文字颜色"
track: "css"
order: 2
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/color"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:03:11.629Z"
---
## 尝试一下

```
color: rebeccapurple;
```

```
color: #00a400;
```

```
color: rgb(214, 122, 127);
```

```
color: hsl(30deg 82% 43%);
```

```
color: hsla(237deg 74% 33% / 61%);
```

```
color: hwb(152deg 0% 58% / 70%);
```

```
<section id="default-example">
  <div class="example-container">
    <p id="example-element">
      London. Michaelmas term lately over, and the Lord Chancellor sitting in
      Lincoln's Inn Hall. Implacable November weather.
    </p>
  </div>
</section>
```

```
#example-element {
  font-size: 1.5em;
}

.example-container {
  background-color: white;
  padding: 10px;
}
```

对于在 HTML 中使用颜色的概述，请参考[使用 CSS 为 HTML 元素应用颜色](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Colors/Applying_color)。

## 语法

```
/* 关键字值 */
color: currentcolor;

/* <named-color> 值 */
color: red;
color: orange;
color: tan;
color: rebeccapurple;

/* <hex-color> 值 */
color: #090;
color: #009900;
color: #090a;
color: #009900aa;

/* <rgb()> 值 */
color: rgb(34, 12, 64, 0.6);
color: rgba(34, 12, 64, 0.6);
color: rgb(34 12 64 / 0.6);
color: rgba(34 12 64 / 0.3);
color: rgb(34 12 64 / 60%);
color: rgba(34.6 12 64 / 30%);

/* <hsl()> 值 */
color: hsl(30, 100%, 50%, 0.6);
color: hsla(30, 100%, 50%, 0.6);
color: hsl(30 100% 50% / 0.6);
color: hsla(30 100% 50% / 0.6);
color: hsl(30 100% 50% / 60%);
color: hsla(30.2 100% 50% / 60%);

/* <hwb()> 值 */
color: hwb(90 10% 10%);
color: hwb(90 10% 10% / 0.5);
color: hwb(90deg 10% 10%);
color: hwb(1.5708rad 60% 0%);
color: hwb(0.25turn 0% 40% / 50%);

/* 全局值 */
color: inherit;
color: initial;
color: revert;
color: revert-layer;
color: unset;
```

`color` 属性被指定为 [`<color>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/color_value) 类型的单值。

注意值必须是一致的 [`color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/color) 值。它不可以是 [`<gradient>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/gradient)（实际上为 [`<image>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/image) 类型之一）。

### 值

**[`<color>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/color_value)**

设置元素的文本和装饰部分的颜色。

**[`currentcolor`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/color_value#currentcolor_%E5%85%B3%E9%94%AE%E5%AD%97)**

将颜色设置为元素的 `color` 属性值。但是，如果设置为 `color` 的值，`currentcolor` 将被视为 `inherit`。

## 无障碍考虑

有一点很重要，要确保文本颜色与文本所在背景之间的对比度足够高，以便低视力的人群能够阅读页面内容。

颜色的对比度是通过比较文本和背景颜色值的亮度确定的。要符合当前的 [Web 内容无障碍指南（WCAG）](https://www.w3.org/WAI/intro/wcag)，文本至少要有 4.5:1 的比例，大文本（比如标题）至少要有 3:1 的比例。具有[加粗](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/font-weight)和至少 18.66px 大小，或者具有至少 24px 大小的文本称为大文本。

- [WebAIM：颜色对比度检查器](https://webaim.org/resources/contrastchecker/)
- [MDN 理解 WCAG，指南 1.4 解释](https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Understanding_WCAG/Perceivable#Guideline_1.4_Make_it_easier_for_users_to_see_and_hear_content_including_separating_foreground_from_background)
- [理解成功标准 1.4.3 | W3C 理解 WCAG 2.0](https://www.w3.org/TR/UNDERSTANDING-WCAG20/visual-audio-contrast-contrast.html)

## 形式定义

| [初始值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#initial_value) | `canvastext` |
| --- | --- |
| 适用元素 | 所有元素和文本. It also applies to [`::first-letter`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Selectors/::first-letter) and [`::first-line`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Selectors/::first-line). |
| [是否是继承属性](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Inheritance) | 是 |
| [计算值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#computed_value) | 颜色计算值 |
| [动画类型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Animations/Animatable_properties) | 按计算值的类型 |

## 形式语法

```
color =   <color>
```

此语法反映了基于 [CSS Color Module Level 4](https://drafts.csswg.org/css-color-4/) 的最新标准。并非所有浏览器都已实现全部内容。有关支持信息，请参阅浏览器兼容性。

### 使文本为红色

以下方式可以使得文本显示为红色：

```
p {
  color: red;
}
p {
  color: #f00;
}
p {
  color: #ff0000;
}
p {
  color: rgb(255, 0, 0);
}
p {
  color: rgb(100%, 0%, 0%);
}
p {
  color: hsl(0, 100%, 50%);
}

/* 50% 透明 */
p {
  color: #ff000080;
}
p {
  color: rgba(255, 0, 0, 0.5);
}
p {
  color: hsla(0, 100%, 50%, 0.5);
}
```

## 规范

| 规范 |
| --- |
| [CSS Color Module Level 4 # the-color-property](https://drafts.csswg.org/css-color/#the-color-property) |
| [Scalable Vector Graphics (SVG) 2 # ColorProperty](https://w3c.github.io/svgwg/svg2-draft/painting.html#ColorProperty) |

## 参见

- 颜色 [`<color>`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Values/color_value) 数据类型
- 其他颜色相关属性：[`background-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/background-color)、[`border-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border-color)、[`outline-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/outline-color)、[`text-decoration-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/text-decoration-color)、[`text-emphasis-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/text-emphasis-color)、[`text-shadow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/text-shadow)、[`caret-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/caret-color)、[`column-rule-color`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/column-rule-color) 和 [`print-color-adjust`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/print-color-adjust)
- [使用 CSS 为 HTML 元素应用颜色](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Colors/Applying_color)
