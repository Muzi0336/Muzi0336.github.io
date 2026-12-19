---
title: "box-sizing：盒模型尺寸计算"
track: "css"
order: 11
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/box-sizing"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:46.529Z"
---
## 尝试一下

```
box-sizing: content-box;
width: 100%;
```

```
box-sizing: content-box;
width: 100%;
border: solid #5b6dcd 10px;
padding: 5px;
```

```
box-sizing: border-box;
width: 100%;
border: solid #5b6dcd 10px;
padding: 5px;
```

```
<section id="default-example">
  <div id="example-element-parent">
    <p>Parent container</p>
    <div class="transition-all" id="example-element">
      <p>Child container</p>
    </div>
  </div>
</section>
```

```
#example-element-parent {
  width: 220px;
  height: 200px;
  border: solid 10px #ffc129;
  margin: 0.8em;
}

#example-element {
  height: 60px;
  margin: 2em auto;
  background-color: rgba(81, 81, 81, 0.6);
}

#example-element > p {
  margin: 0;
}
```

在 [CSS 盒子模型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Box_model/Introduction)的默认定义里，你对一个元素所设置的 [`width`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/width) 与 [`height`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/height) 只会应用到这个元素的内容区。如果这个元素有任何的 [`border`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/border) 或 [`padding`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/padding) ，绘制到屏幕上时的盒子宽度和高度会加上设置的边框和内边距值。这意味着当你调整一个元素的宽度和高度时需要时刻注意到这个元素的边框和内边距。当我们实现响应式布局时，这个特点尤其烦人。

box-sizing 属性可以被用来调整这些表现：

- `content-box` 是默认值。如果你设置一个元素的宽为 100px，那么这个元素的内容区会有 100px 宽，并且任何边框和内边距的宽度都会被增加到最后绘制出来的元素宽度中。
- `border-box` 告诉浏览器：你想要设置的边框和内边距的值是包含在 width 内的。也就是说，如果你将一个元素的 width 设为 100px，那么这 100px 会包含它的 border 和 padding，内容区的实际宽度是 width 减去 (border + padding) 的值。大多数情况下，这使得我们更容易地设定一个元素的宽高。

**备注：**对于新的 web 站点，你可能希望首先将 box-sizing 设置为 border-box，如下所示：

```
* {
  box-sizing: border-box;
}
```

这使得处理元素大小的工作变得容易得多，并且通常消除了在布局内容时可能遇到的许多陷阱。然而，在某些情况下，你应谨慎使用这个属性。例如：你正在编写一个将由其他人使用的共享组件库，如果他们网站的其余部分没有设置此值，他们可能会发现很难使用你的组件库。

## 语法

`box-sizing` 属性被指定为下面列表中的关键字。

### 属性值

**`content-box`**

默认值，标准盒子模型。[`width`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/width) 与 [`height`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/height) 只包括内容的宽和高，不包括边框（border），内边距（padding），外边距（margin）。注意：内边距、边框和外边距都在这个盒子的外部。比如说，`.box {width: 350px; border: 10px solid black;}` 在浏览器中的渲染的实际宽度将是 370px。

尺寸计算公式：

- `width` = 内容的宽度
- `height` = 内容的高度

宽度和高度的计算值都不包含内容的边框（border）和内边距（padding）。

**`border-box`**

[`width`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/width) 和 [`height`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/height) 属性包括内容，内边距和边框，但不包括外边距。这是当文档处于 Quirks 模式 时 Internet Explorer 使用的[盒模型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Box_model/Introduction)。注意，填充和边框将在盒子内 , 例如， `.box {width: 350px; border: 10px solid black;}` 导致在浏览器中呈现的宽度为 350px 的盒子。内容框不能为负，并且被分配到 0，使得不可能使用 border-box 使元素消失。

尺寸计算公式：

- `width` = border + padding + 内容的宽度
- `height` = border + padding + 内容的高度

### 形式语法

```
box-sizing =   content-box  |  border-box
```

此语法反映了基于 [CSS Box Sizing Module Level 3](https://drafts.csswg.org/css-sizing-3/) 的最新标准。并非所有浏览器都已实现全部内容。有关支持信息，请参阅浏览器兼容性。

## 示例

本例显示了不同的 `box-sizing` 值如何改变两个原本相同的元素的渲染尺寸。

### HTML

```
<div class="content-box">Content box</div>
<br />
<div class="border-box">Border box</div>
```

### CSS

```
div {
  width: 160px;
  height: 80px;
  padding: 20px;
  border: 8px solid red;
  background: yellow;
}

.content-box {
  box-sizing: content-box;
  /* Total width: 160px + (2 * 20px) + (2 * 8px) = 216px
     Total height: 80px + (2 * 20px) + (2 * 8px) = 136px
     Content box width: 160px
     Content box height: 80px */
}

.border-box {
  box-sizing: border-box;
  /* Total width: 160px
     Total height: 80px
     Content box width: 160px - (2 * 20px) - (2 * 8px) = 104px
     Content box height: 80px - (2 * 20px) - (2 * 8px) = 24px */
}
```

## 规范

| 规范 |
| --- |
| [CSS Box Sizing Module Level 3 # box-sizing](https://drafts.csswg.org/css-sizing/#box-sizing) |

| [初始值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#initial_value) | `content-box` |
| --- | --- |
| 适用元素 | all elements that accept width or height |
| [是否是继承属性](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Inheritance) | 否 |
| [计算值](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Cascade/Property_value_processing#computed_value) | as specified |
| [动画类型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Animations/Animatable_properties) | 离散值 |

## 参见

- [CSS 框盒模型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Box_model/Introduction)
