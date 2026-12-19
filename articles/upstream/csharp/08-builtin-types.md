---
title: "内置类型"
track: "csharp"
order: 8
lang: "zh-CN"
source:
  name: "Microsoft Learn（C# / .NET）"
  url: "https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/built-in-types"
  revision: "page@2026-10-04"
  license: "CC-BY-4.0"
  attribution: "Microsoft 与 .NET 文档贡献者；代码示例按 MIT 许可另行标注"
  modified: true
  fetchedAt: "2026-12-19T15:35:50.559Z"
---
## 内置类型 （C# 参考）

下表列出了 C# 内置 [值](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/value-types) 类型：

| C# 类型关键字 | .NET 类型 |
| --- | --- |
| [`bool`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/bool) | [System.Boolean](https://learn.microsoft.com/zh-cn/dotnet/api/system.boolean) |
| [`byte`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.Byte](https://learn.microsoft.com/zh-cn/dotnet/api/system.byte) |
| [`sbyte`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.SByte](https://learn.microsoft.com/zh-cn/dotnet/api/system.sbyte) |
| [`char`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/char) | [System.Char](https://learn.microsoft.com/zh-cn/dotnet/api/system.char) |
| [`decimal`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/floating-point-numeric-types) | [System.Decimal](https://learn.microsoft.com/zh-cn/dotnet/api/system.decimal) |
| [`double`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/floating-point-numeric-types) | [System.Double](https://learn.microsoft.com/zh-cn/dotnet/api/system.double) |
| [`float`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/floating-point-numeric-types) | [System.Single](https://learn.microsoft.com/zh-cn/dotnet/api/system.single) |
| [`int`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.Int32](https://learn.microsoft.com/zh-cn/dotnet/api/system.int32) |
| [`uint`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.UInt32](https://learn.microsoft.com/zh-cn/dotnet/api/system.uint32) |
| [`nint`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.IntPtr](https://learn.microsoft.com/zh-cn/dotnet/api/system.intptr) |
| [`nuint`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.UIntPtr](https://learn.microsoft.com/zh-cn/dotnet/api/system.uintptr) |
| [`long`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.Int64](https://learn.microsoft.com/zh-cn/dotnet/api/system.int64) |
| [`ulong`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.UInt64](https://learn.microsoft.com/zh-cn/dotnet/api/system.uint64) |
| [`short`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.Int16](https://learn.microsoft.com/zh-cn/dotnet/api/system.int16) |
| [`ushort`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types) | [System.UInt16](https://learn.microsoft.com/zh-cn/dotnet/api/system.uint16) |

下表列出了 C# 内置 [引用](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/reference-types) 类型：

| C# 类型关键字 | .NET 类型 |
| --- | --- |
| [`object`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/reference-types#the-object-type) | [System.Object](https://learn.microsoft.com/zh-cn/dotnet/api/system.object) |
| [`string`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/reference-types#the-string-type) | [System.String](https://learn.microsoft.com/zh-cn/dotnet/api/system.string) |
| [`delegate`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/reference-types#the-delegate-type) | [System.Delegate](https://learn.microsoft.com/zh-cn/dotnet/api/system.delegate) |
| [`dynamic`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/reference-types#the-dynamic-type) | [System.Object](https://learn.microsoft.com/zh-cn/dotnet/api/system.object) |

C# 语言参考记录了最近发布的 C# 语言版本。 它还包含即将发布的语言版本公共预览版中功能的初始文档。

本文档标识了在语言的最后三个版本或当前公共预览版中首次引入的任何功能。

小窍门

若要查找 C# 中首次引入功能时，请参阅 [有关 C# 语言版本历史记录](https://learn.microsoft.com/zh-cn/dotnet/csharp/whats-new/csharp-version-history)的文章。

在前面的表中，左侧列中的大多数 C# 类型关键字都是相应 .NET 类型的别名。 它们是可互换的。 例如，以下声明声明相同类型的变量：

```
int a = 123;
System.Int32 b = 123;
```

类型 `dynamic` 类似于 `object`. 主要差异在于：

- 表达式上的 `dynamic` 作在运行时绑定，而不是在编译时绑定。
- 不能使用 `new dynamic()`。
- 无法从 `dynamic` 类型派生类型。

关键字 `delegate` 是一个内置引用类型关键字，用于声明派生自 [System.Delegate](https://learn.microsoft.com/zh-cn/dotnet/api/system.delegate)的类型。 与其他内置类型关键字不同， `delegate` 不是特定 .NET 类型的别名。 而是声明派生自抽象 `System.Delegate` 类型的自定义类型。 同样，表示运行时绑定行为， `dynamic` 而不是作为特定 .NET 类型的直接别名。

关键字 [`void`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/void) 表示缺少类型。 将其用作不返回值的方法的返回类型。

C# 语言包括用于 [System.Span&lt;T>](https://learn.microsoft.com/zh-cn/dotnet/api/system.span-1) 和 [System.ReadOnlySpan&lt;T>](https://learn.microsoft.com/zh-cn/dotnet/api/system.readonlyspan-1) 类型的专用规则。 这些类型不归类为内置类型，因为没有与这些类型相对应的 C# 关键字。 C# 语言定义从数组类型和字符串类型到 &lt;a0/> 的隐式转换。 这些转换将类型集成到 `Span` 更自然的编程方案中。 以下转换定义为 *隐式跨度转换*：

- 从具有元素类型 `E` 到 的任何单维数组 `System.Span<E>`
- 从具有元素类型`E`的任何单维数组到`System.ReadOnlySpan<U>``E`协变转换或标识转换到`U`
- 从到`System.Span<E>``System.ReadOnlySpan<U>`，当`E`具有协变转换或标识转换到`U`
- 从到`System.ReadOnlySpan<E>``System.ReadOnlySpan<U>`，当`E`具有协变转换或标识转换到`U`
- 从`string`到`System.ReadOnlySpan<char>`

编译器永远不会忽略任何用户定义的转换，其中存在适用的 *隐式范围转换* 。 隐式范围转换可以应用于 [扩展成员](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/extension-methods)的接收方参数。 接收方参数由 [`extension`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/extension) 扩展成员中的关键字指定。 接收方参数是使用 `this` 修饰符的扩展方法的第一个参数。 对于方法组转换，不考虑隐式范围转换。

### 另请参阅

- [使用语言关键字而不是框架类型名称（样式规则IDE0049）](https://learn.microsoft.com/zh-cn/dotnet/fundamentals/code-analysis/style-rules/ide0049)
- [C# 类型的默认值](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/default-values)
