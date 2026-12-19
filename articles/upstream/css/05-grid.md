---
title: "grid：网格布局简写"
track: "css"
order: 5
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:28.088Z"
---
## 尝试一下

```
grid: auto-flow / 1fr 1fr 1fr;
```

```
grid: auto-flow dense / 40px 40px 1fr;
```

```
grid: repeat(3, 80px) / auto-flow;
```

```
<section class="default-example" id="default-example">
  <div class="example-container">
    <div class="transition-all" id="example-element">
      <div>One</div>
      <div>Two</div>
      <div>Three</div>
    </div>
  </div>
</section>
```

```
#example-element {
  border: 1px solid #c5c5c5;
  display: grid;
  grid-gap: 10px;
  width: 200px;
}

#example-element :nth-child(1) {
  background-color: rgba(0, 0, 255, 0.2);
  border: 3px solid blue;
}

#example-element :nth-child(2) {
  background-color: rgba(255, 0, 200, 0.2);
  border: 3px solid rebeccapurple;
  grid-column: auto / span 3;
  grid-row: auto / span 2;
}

#example-element :nth-child(3) {
  background-color: rgba(94, 255, 0, 0.2);
  border: 3px solid green;
  grid-column: auto / span 2;
}
```

**备注：**你仅可在一个 `grid` 属性中声明显式或隐式网格。与其他简写属性同样，若有次级属性未被声明，其将使用初始值。另外，尽管此简写声明无法设置网格的槽（gutter），槽会被该声明重置。

## 语法

```
/* <'grid-template'> values */
grid: none;
grid: "a" 100px "b" 1fr;
grid: [linename1] "a" 100px [linename2];
grid: "a" 200px "b" min-content;
grid: "a" minmax(100px, max-content) "b" 20%;
grid: 100px / 200px;
grid: minmax(400px, min-content) / repeat(auto-fill, 50px);

/* <'grid-template-rows'> /
   [ auto-flow && dense? ] <'grid-auto-columns'>? values */
grid: 200px / auto-flow;
grid: 30% / auto-flow dense;
grid: repeat(3, [line1 line2 line3] 200px) / auto-flow 300px;
grid: [line1] minmax(20em, max-content) / auto-flow dense 40%;

/* [ auto-flow && dense? ] <'grid-auto-rows'>? /
   <'grid-template-columns'> values */
grid: auto-flow / 200px;
grid: auto-flow dense / 30%;
grid: auto-flow 300px / repeat(3, [line1 line2 line3] 200px);
grid: auto-flow dense 40% / [line1] minmax(20em, max-content);

/* Global values */
grid: inherit;
grid: initial;
grid: unset;
```

### 值

**`<'grid-template'>`**

定义了 [`grid-template`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template)，其包含 [`grid-template-columns`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-columns)，[`grid-template-rows`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-rows) 和 [`grid-template-areas`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-areas)。

**`<'grid-template-rows'> / [ auto-flow && dense? ] <'grid-auto-columns'>?` 通过 [`grid-template-rows`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-rows) 属性显式设置行轨道来设置自动流（[`grid-template-columns`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-columns) 属性设为 `none`），并通过 [`grid-auto-columns`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-columns) 明确该如何自动重复列轨道（同时[`grid-auto-rows`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-rows)属性设为 auto）。[`grid-auto-flow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-flow) 属性也被相应的设置为 `column`，并可附有 dense。**

所有其余 `grid` 次级属性被重置为初始值。

**`[ auto-flow && dense? ] <'grid-auto-rows'>? / <'grid-template-columns'>`**

通过 [`grid-template-columns`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-columns) 属性显式设置列轨道来设置自动流（[`grid-template-rows`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-rows) 属性设为 `none`），并通过 [`grid-auto-rows`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-rows) 明确该如何自动重复行轨道（同时[`grid-auto-columns`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-columns)属性设为 `auto`）。[`grid-auto-flow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-flow) 属性也被相应的设置为 `row`，并可附有 dense。 所有其余 `grid` 次级属性被重置为初始值。

### 标准语法

```
grid =   <'grid-template'>                                   |  <'grid-template-rows'> / [ auto-flow && dense? ] <'grid-auto-columns'>?  |  [ auto-flow && dense? ] <'grid-auto-rows'>? / <'grid-template-columns'>  <grid-template> =   none                                                |  [ <'grid-template-rows'> / <'grid-template-columns'> ]  |  [ <line-names>? <string> <track-size>? <line-names>? ]+ [ / <explicit-track-list> ]?  <grid-template-rows> =   none                       |  <track-list>               |  <auto-track-list>          |  subgrid <line-name-list>?  <grid-auto-columns> =   <track-size>+  <grid-auto-rows> =   <track-size>+  <grid-template-columns> =   none                       |  <track-list>               |  <auto-track-list>          |  subgrid <line-name-list>?  <line-names> =   '[' <custom-ident>* ']'  <track-size> =   <track-breadth>                                   |  minmax( <inflexible-breadth> , <track-breadth> )  |  fit-content( <length-percentage [0,∞]> )          <explicit-track-list> =   [ <line-names>? <track-size> ]+ <line-names>?  <track-list> =   [ <line-names>? [ <track-size> | <track-repeat> ] ]+ <line-names>?  <auto-track-list> =   [ <line-names>? [ <fixed-size> | <fixed-repeat> ] ]* <line-names>? <auto-repeat> [ <line-names>? [ <fixed-size> | <fixed-repeat> ] ]* <line-names>?  <line-name-list> =   [ <line-names> | <name-repeat> ]+  <track-breadth> =   <length-percentage [0,∞]>  |  <flex [0,∞]>               |  min-content                |  max-content                |  auto                       <inflexible-breadth> =   <length-percentage [0,∞]>  |  min-content                |  max-content                |  auto                       <length-percentage> =   <length>      |  <percentage>  <track-repeat> =   repeat( [ <integer [1,∞]> ] , [ <line-names>? <track-size> ]+ <line-names>? )  <fixed-size> =   <fixed-breadth>                                   |  minmax( <fixed-breadth> , <track-breadth> )       |  minmax( <inflexible-breadth> , <fixed-breadth> )  <fixed-repeat> =   repeat( [ <integer [1,∞]> ] , [ <line-names>? <fixed-size> ]+ <line-names>? )  <auto-repeat> =   repeat( [ auto-fill | auto-fit ] , [ <line-names>? <track-size> ]+ <line-names>? )  <name-repeat> =   repeat( [ <integer [1,∞]> | auto-fill ] , <line-names>+ )  <integer> =   <number-token>  <fixed-breadth> =   <length-percentage [0,∞]>
```

此语法反映了基于 [CSS Grid Layout Module Level 2](https://drafts.csswg.org/css-grid-2/), [CSS Grid Layout Module Level 3](https://drafts.csswg.org/css-grid-3/), [CSS Values and Units Module Level 4](https://drafts.csswg.org/css-values-4/) 的最新标准。并非所有浏览器都已实现全部内容。有关支持信息，请参阅浏览器兼容性。

### HTML

```
<div id="container">
  <div></div>
  <div></div>
  <div></div>
  <div></div>
  <div></div>
  <div></div>
  <div></div>
  <div></div>
</div>
```

### CSS

```
#container {
  display: grid;
  grid: repeat(2, 60px) / auto-flow 80px;
}

#container > div {
  background-color: #8ca0ff;
  width: 50px;
  height: 50px;
}
```

## 规范

| 规范 |
| --- |
| [CSS Grid Layout Module Level 2 # grid-shorthand](https://drafts.csswg.org/css-grid/#grid-shorthand) |

## 参见

- 相关 CSS 属性：[`grid-template`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template), [`grid-template-rows`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-rows), [`grid-template-columns`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-columns), [`grid-template-areas`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-template-areas), [`grid-auto-columns`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-columns), [`grid-auto-rows`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-rows), [`grid-auto-flow`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Properties/grid-auto-flow)
- *网格布局指南：[Line-based placement with CSS Grid](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Grid_layout/Line-based_placement)*
- *网格布局指南：[Grid template areas - Grid definition shorthands](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Guides/Grid_layout/Grid_template_areas#grid_definition_shorthands)*
