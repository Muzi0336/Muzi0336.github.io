---
title: "全局属性"
track: "html"
order: 12
lang: "zh-CN"
source:
  name: "MDN Web Docs"
  url: "https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-2.5-or-later"
  attribution: "Mozilla Contributors（MDN Web Docs），示例代码另按页面标注的 CC0 条款"
  modified: true
  fetchedAt: "2026-12-19T15:34:22.451Z"
---
## 全局属性列表

**[`accesskey`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/accesskey)**

为当前元素提供一个生成键盘快捷键的提示。该属性由一个空格分隔的字符列表组成。浏览器应该使用计算机键盘布局上存在的第一个字符。

**[`autocapitalize`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/autocapitalize)**

控制用户的文本输入是否和如何自动大写，它可以有以下的值：

- `off` 或 `none`，不应用自动大写（所有字母都默认为小写字母）。
- `on` 或 `sentences`，每个句子的第一个字母默认为大写字母，所有其他字母都默认为小写字母。
- `words`，每个单词的第一个字母默认为大写字母，所有其他字母都默认为小写字母。
- `characters`，所有的字母都应该默认为大写。

**[`autofocus`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/autofocus)**

表示一个元素将在页面加载时自动聚焦，或者在其所属的 [`<dialog>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/dialog) 显示时被聚焦。该属性是一个布尔值，初始化为 false。

**[`class`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/class)**

一个以空格分隔的元素的类名列表，它允许 CSS 和 Javascript 通过[类选择器](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Selectors/Class_selectors)或 DOM 方法 [`Document.getElementsByClassName()`](https://developer.mozilla.org/zh-CN/docs/Web/API/Document/getElementsByClassName) 来选择和访问特定的元素。

**[`contenteditable`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/contenteditable)**

一个[枚举](https://developer.mozilla.org/zh-CN/docs/Glossary/Enumerated)属性，表示元素是否可被用户编辑。如果可以，浏览器会调整元素的部件以允许编辑。该属性必须是下列值之一：

- `true` 或者*空字符串*，表明元素是可被编辑的；
- `false`，表明元素不能被编辑。

**[`data-*`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/data-*)**

形成一类属性，称为自定义数据属性，允许在 [HTML](https://developer.mozilla.org/zh-CN/docs/Web/HTML) 和其 [DOM](https://developer.mozilla.org/zh-CN/docs/Glossary/DOM) 表示之间交换专有信息，可由脚本使用。所有这些自定义数据属性都可以通过所属元素的 [`HTMLElement`](https://developer.mozilla.org/zh-CN/docs/Web/API/HTMLElement) 接口来访问。通过 [`HTMLElement.dataset`](https://developer.mozilla.org/zh-CN/docs/Web/API/HTMLElement/dataset) 属性可以访问它们。

**[`dir`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/dir)**

一个指示元素中文本方向的枚举属性。它的取值如下：

- `ltr`，指从*左*到*右*，用于那种从左向右书写的语言（比如英语）；
- `rtl`，指从*右*到*左*，用于那种从右向左书写的语言（比如阿拉伯语）；
- `auto`，指由用户代理决定方向。它在解析元素中字符时会运用一个基本算法，直到发现一个具有强方向性的字符，然后将这一方向应用于整个元素。

**[`draggable`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/draggable)**

一种枚举属性，指示是否可以使用 [Drag and Drop API](https://developer.mozilla.org/zh-CN/docs/Web/API/HTML_Drag_and_Drop_API) 拖动元素。它可以有以下的值：

- `true`, 这表明元素可被拖动；
- `false`, 这表明元素不可被拖动。

**[`enterkeyhint`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/enterkeyhint)**

提示在虚拟键盘上为回车键呈现什么动作标签（或图标）。

**[`exportparts`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/exportparts)**

用于将隐藏部分从一个嵌套的影子树（shadow tree）中过渡性地导出到一个包含该树的常规树（light tree）中。

**[`hidden`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/hidden)**

一个枚举的属性，表示该元素还没有，或者不再*相关*。例如，它可以用来隐藏页面中的元素，这些元素在登录过程完成之前不能使用。浏览器不会渲染这样的元素。这个属性不能用来隐藏可以合法显示的内容。

**[`id`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/id)**

定义唯一标识符（ID），该标识符在整个文档中必须是唯一的。其目的是在链接（使用片段标识符），脚本或样式（使用 CSS）时标识元素。

**[`inert`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/inert)**

一个布尔值，使浏览器忽略该元素的用户输入事件。在有点击事件的情况下很有用。

**[`inputmode`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/inputmode)**

向浏览器提供有关在编辑此元素或其内容时要使用的虚拟键盘配置类型的提示。主要用于 [`<input>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/input) 元素，但在 `contenteditable` 模式下可用于任何元素。

**[`is`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/is)**

允许指定标准 HTML 元素的行为如同已注册的自定义内置元素一样（有关更多详细信息，请参阅[使用自定义元素](https://developer.mozilla.org/zh-CN/docs/Web/API/Web_components/Using_custom_elements)）。

**备注：**`item*` 属性是 [WHATWG HTML 微数据特性](https://html.spec.whatwg.org/multipage/microdata.html#microdata)的一部分。

**[`itemid`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/itemid)**

项的唯一全局标识符。

**[`itemprop`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/itemprop)**

用于向项添加属性。每个 HTML 元素都可以指定一个 `itemprop` 属性，其中 `itemprop` 由一个名称和值对组成。

**[`itemref`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/itemref)**

只有不是具有 `itemscope` 属性的元素的后代，它的属性才可以与使用 `itemref` 项目相关联。它提供了元素 ID 列表（而不是 `itemid`）以及文档中其他位置的其他属性。

**[`itemscope`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/itemscope)**

`itemscope`（通常）与 [`itemtype`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/itemtype) 一起使用，以指定包含在关于特定项目代码块中的 HTML。`itemscope` 创建数据项并定义与之关联的 `itemtype` 的范围。`itemtype` 是描述项及其属性上下文的词汇表（例如 [schema.org](https://schema.org/)）的有效 URL。

**[`itemtype`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/itemtype)**

指定将用于在数据结构中定义 `itemprops`（项属性）的词汇表的 URL。[`itemscope`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/itemscope) 用于设置数据结构中按 `itemtype` 设置的词汇表的生效范围。

**[`lang`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/lang)**

帮助定义元素的语言：不可编辑元素所在的语言，或者应该由用户编写的可编辑元素的语言。该属性包含一个“语言标记”（由用连字符分隔的“语言子标记”组成），格式在 [RFC 5646: Tags for Identifying Languages（也称为 BCP 47）](https://datatracker.ietf.org/doc/html/rfc5646) 中定义。**xml:lang** 优先于它。

**[`nonce`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/nonce)**

一个加密的 nonce（“只使用一次的数字”），可以被[内容安全策略](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Guides/CSP)使用，以确定是否允许进行给定的获取。

**[`part`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/part)**

元素的部件名称的空格分隔列表。Part 名称允许 CSS 通过 [`::part`](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference/Selectors/::part) 伪元素选择和设置影子树中的特定元素。

**[`popover`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/popover)**

用于将某个元素指定为弹出式元素（详见 [Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API)）。弹出式元素通过 `display: none` 隐藏，直到通过调用/控制元素（即 `<button>` 或 `<input type="button">` 带有 [`popovertarget`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/button#popovertarget) 属性）或 [`HTMLElement.showPopover()`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/showPopover) 调用而打开。

**[`role`](https://developer.mozilla.org/zh-CN/docs/Web/Accessibility/ARIA/Reference/Roles)**

Role 定义了内容的语义，允许屏幕阅读器和其他工具以符合用户对该类型对象的期望的方式来展示和支持与该对象的互动。`roles` 以 `role="role_type"` 的形式添加到 HTML 元素中，其中 `role_type` 是 ARIA 规范中的一个角色名称。

**[`slot`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/slot)**

将影子 DOM 影子树中的一个空槽分配给一个元素：具有 `slot` 属性的元素被分配给由 [`<slot>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/slot) 元素创建的空槽，其 [`name`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/slot#name) 属性的值与 `slot` 属性的值匹配。

**[`spellcheck`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/spellcheck)**

枚举属性，定义是否可以检查元素是否存在拼写错误。它可能具有以下值：

- `true` 或空字符串，表示如果可能，应检查元素是否存在拼写错误；
- `false`，表示不应检查元素的拼写错误。

**[`style`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/style)**

含有要应用于元素的 [CSS](https://developer.mozilla.org/zh-CN/docs/Web/CSS) 样式声明。请注意，建议在单独的文件中定义样式。该属性和 [`<style>`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Elements/style) 元素主要用于快速添加样式，例如用于测试目的。

**[`tabindex`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/tabindex)**

整数属性，指示元素是否可以获取输入焦点（可聚焦），是否应该参与顺序键盘导航，如果是，则表示哪个位置。它可以接受下列值之一：

- *负值*表示该元素应该是可聚焦的，但不应通过顺序键盘导航到达;
- `0` 表示元素应通过顺序键盘导航可聚焦和可到达，但其相对顺序由平台约定定义;
- *正值*意味着元素应该可以通过顺序键盘导航进行聚焦和访问；元素聚焦的顺序是 **tabindex** 的增加值。如果多个元素共享相同的 `tabindex`，则它们的相对顺序遵循它们在文档中的相对位置。

**[`title`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/title)**

包含表示与其所属元素相关信息的文本。这些信息通常可以作为提示呈现给用户，但不是必须的。

**[`translate`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/translate)**

枚举属性，用于指定在页面本地化时是否转换元素的属性值及其 [`Text`](https://developer.mozilla.org/zh-CN/docs/Web/API/Text) 节点子节点的值，或者是否保持它们不变。它可以具有以下值：

- 空字符串和 `yes`，表示元素将被翻译。
- `no`，表示该元素不会被翻译。

**[`virtualkeyboardpolicy`](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Reference/Global_attributes/virtualkeyboardpolicy)**

一个[枚举](https://developer.mozilla.org/zh-CN/docs/Glossary/Enumerated)属性，用于控制屏幕上的虚拟键盘行为，如平板电脑、手机或其他设备上的硬件键盘可能无法使用的元素，也使用 `contenteditable` 属性。

- `auto` 或一个*空字符串*，当元素被聚焦或点击时自动显示虚拟键盘。
- `manual`，它将焦点和元素上的点击与虚拟键盘的状态解耦。

## 规范

| 规范 |
| --- |
| [HTML # attr-translate](https://html.spec.whatwg.org/multipage/dom.html#attr-translate) |
| [HTML # the-title-attribute](https://html.spec.whatwg.org/multipage/dom.html#the-title-attribute) |
| [HTML # attr-enterkeyhint](https://html.spec.whatwg.org/multipage/interaction.html#attr-enterkeyhint) |
| [HTML # the-id-attribute](https://html.spec.whatwg.org/multipage/dom.html#the-id-attribute) |
| [HTML # the-dir-attribute](https://html.spec.whatwg.org/multipage/dom.html#the-dir-attribute) |
| [HTML # the-draggable-attribute](https://html.spec.whatwg.org/multipage/dnd.html#the-draggable-attribute) |
| [HTML # attr-data-*](https://html.spec.whatwg.org/multipage/dom.html#attr-data-*) |
| [HTML # the-hidden-attribute](https://html.spec.whatwg.org/multipage/interaction.html#the-hidden-attribute) |
| [HTML # attr-nonce](https://html.spec.whatwg.org/multipage/urls-and-fetching.html#attr-nonce) |
| [HTML # attr-contenteditable-plaintextonly](https://html.spec.whatwg.org/multipage/interaction.html#attr-contenteditable-plaintextonly) |
| [HTML # the-style-attribute](https://html.spec.whatwg.org/multipage/dom.html#the-style-attribute) |
| [HTML # attr-tabindex](https://html.spec.whatwg.org/multipage/interaction.html#attr-tabindex) |
| [HTML # attr-is](https://html.spec.whatwg.org/multipage/custom-elements.html#attr-is) |
| [HTML # heading-levels-&-offsets](https://html.spec.whatwg.org/multipage/sections.html#heading-levels-&-offsets) |
| [HTML # classes](https://html.spec.whatwg.org/multipage/dom.html#classes) |
| [HTML # attr-slot](https://html.spec.whatwg.org/multipage/dom.html#attr-slot) |
| [HTML # the-inert-attribute](https://html.spec.whatwg.org/multipage/interaction.html#the-inert-attribute) |
| [HTML # attr-lang](https://html.spec.whatwg.org/multipage/dom.html#attr-lang) |
| [HTML # attr-autocapitalize](https://html.spec.whatwg.org/multipage/interaction.html#attr-autocapitalize) |
| [HTML # the-accesskey-attribute](https://html.spec.whatwg.org/multipage/interaction.html#the-accesskey-attribute) |
| [HTML # attr-autocorrect](https://html.spec.whatwg.org/multipage/interaction.html#attr-autocorrect) |
| [HTML # the-popover-attribute](https://html.spec.whatwg.org/multipage/popover.html#the-popover-attribute) |
| [HTML # attr-inputmode](https://html.spec.whatwg.org/multipage/interaction.html#attr-inputmode) |
| [HTML # inert-subtrees](https://html.spec.whatwg.org/multipage/interaction.html#inert-subtrees) |
| [HTML # attr-spellcheck](https://html.spec.whatwg.org/multipage/interaction.html#attr-spellcheck) |
| [HTML # attr-popover-hint](https://html.spec.whatwg.org/multipage/popover.html#attr-popover-hint) |
| [HTML # attr-contenteditable](https://html.spec.whatwg.org/multipage/interaction.html#attr-contenteditable) |
| [HTML # the-autofocus-attribute](https://html.spec.whatwg.org/multipage/interaction.html#the-autofocus-attribute) |
| [HTML # writing-suggestions](https://html.spec.whatwg.org/multipage/interaction.html#writing-suggestions) |
| [CSS Shadow Module Level 1 # element-attrdef-html-global-exportparts](https://drafts.csswg.org/css-shadow/#element-attrdef-html-global-exportparts) |
| [CSS Shadow Module Level 1 # part-attr](https://drafts.csswg.org/css-shadow/#part-attr) |
| [Element Timing API # dom-element-elementtiming](https://w3c.github.io/element-timing/#dom-element-elementtiming) |
| [Container Timing API # dom-htmlelement-containertimingignore](https://w3c.github.io/container-timing/#dom-htmlelement-containertimingignore) |
| [Container Timing API # dom-htmlelement-containertiming](https://w3c.github.io/container-timing/#dom-htmlelement-containertiming) |
| [CSS Style Attributes # style-attribute](https://drafts.csswg.org/css-style-attr/#style-attribute) |
| [DOM # ref-for-dom-element-slot①](https://dom.spec.whatwg.org/#ref-for-dom-element-slot%E2%91%A0) |
| [VirtualKeyboard API # dom-elementcontenteditable-virtualkeyboardpolicy](https://w3c.github.io/virtual-keyboard/#dom-elementcontenteditable-virtualkeyboardpolicy) |

## 参见

- 允许查询大多数全局属性的 [`Element`](https://developer.mozilla.org/zh-CN/docs/Web/API/Element) 接口。
