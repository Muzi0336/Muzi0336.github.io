---
title: "值类型"
track: "csharp"
order: 7
lang: "zh-CN"
source:
  name: "Microsoft Learn（C# / .NET）"
  url: "https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/value-types"
  revision: "page@2026-10-04"
  license: "CC-BY-4.0"
  attribution: "Microsoft 与 .NET 文档贡献者；代码示例按 MIT 许可另行标注"
  modified: true
  fetchedAt: "2026-12-19T15:35:50.299Z"
---
## 值类型（C# 参考）

值类型和[引用类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/reference-types)是 C# 类型的两个主要类别。 值类型的变量包含类型的实例。 此行为不同于引用类型的变量，该变量包含对该类型的实例的引用。 默认情况下，在 [赋值](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/operators/assignment-operator)时，将参数传递给方法并返回方法结果，可以复制变量值。 对于值类型变量，可以复制相应的类型实例。 以下示例演示了该行为：

```
using System;

public struct MutablePoint
{
    public int X;
    public int Y;

    public MutablePoint(int x, int y) => (X, Y) = (x, y);

    public override string ToString() => $"({X}, {Y})";
}

public class Program
{
    public static void Main()
    {
        var p1 = new MutablePoint(1, 2);
        var p2 = p1;
        p2.Y = 200;
        Console.WriteLine($"{nameof(p1)} after {nameof(p2)} is modified: {p1}");
        Console.WriteLine($"{nameof(p2)}: {p2}");

        MutateAndDisplay(p2);
        Console.WriteLine($"{nameof(p2)} after passing to a method: {p2}");
    }

    private static void MutateAndDisplay(MutablePoint p)
    {
        p.X = 100;
        Console.WriteLine($"Point mutated in a method: {p}");
    }
}
// Expected output:
// p1 after p2 is modified: (1, 2)
// p2: (1, 200)
// Point mutated in a method: (100, 200)
// p2 after passing to a method: (1, 200)
```

如前面的示例所示，对值类型变量的操作只影响存储在变量中的值类型实例。

如果值类型包含引用类型的数据成员，则复制值类型实例时，仅复制对引用类型的实例的引用。 副本和原始值类型实例都具有对同一引用类型实例的访问权限。 以下示例演示了该行为：

```
using System;
using System.Collections.Generic;

public struct TaggedInteger
{
    public int Number;
    private List<string> tags;

    public TaggedInteger(int n)
    {
        Number = n;
        tags = new List<string>();
    }

    public void AddTag(string tag) => tags.Add(tag);

    public override string ToString() => $"{Number} [{string.Join(", ", tags)}]";
}

public class Program
{
    public static void Main()
    {
        var n1 = new TaggedInteger(0);
        n1.AddTag("A");
        Console.WriteLine(n1);  // output: 0 [A]

        var n2 = n1;
        n2.Number = 7;
        n2.AddTag("B");

        Console.WriteLine(n1);  // output: 0 [A, B]
        Console.WriteLine(n2);  // output: 7 [A, B]
    }
}
```

注意

若要使代码更不易出错、更可靠，请定义并使用不可变的值类型。 本文仅为演示目的使用可变值类型。

### 值类型的种类以及类型约束

值类型可以是下列类型之一：

- 一种 [结构类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/struct)，用于封装数据和相关功能。
- [枚举类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/enum)，该类型由一组命名常量定义，并表示选项或选项的组合。
- [联合声明](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/union)，它定义一组封闭的事例类型，值可以表示。

[可为 null 值类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/nullable-value-types)`T?` 表示其基础值类型 `T` 的所有值及额外的 [null](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/null) 值。 不能分配给 `null` 值类型的变量，除非它是可以为 null 的值类型。

使用 [`struct` 约束](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/generics/constraints-on-type-parameters) 指定类型参数是不可为 null 的值类型。 结构类型和枚举类型都满足 `struct` 约束。 在基类约束（称为[枚举约束](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/generics/constraints-on-type-parameters#enum-constraints)）中用于`System.Enum`指定类型参数是枚举类型。

### 内置值类型

C# 提供以下内置值类型，也称为“简单类型”：

- [整型数值类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/integral-numeric-types)
- [浮点型数值类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/floating-point-numeric-types)
- [bool](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/bool)，表示布尔值
- [char](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/char)，表示 Unicode UTF-16 字符

所有简单类型都是结构类型。 它们与其他结构类型不同，因为它们允许某些附加操作：

- 可以使用文字为简单类型提供值。 例如， `'A'` 是类型的 `char`文字， `2001` 是类型的 `int`文本，是类型的文本，是 `12.34m` 该类型的 `decimal`文本。
- 可以使用 [const](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/const) 关键字声明简单类型的常量。 例如，可以定义 `const decimal = 12.34m`。 不能声明其他结构类型的常量。
- 常数表达式的操作数都是简单类型的常数，在编译时进行评估。

[值元组是值类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/value-tuples)，而不是简单类型。

### C# 语言规范

有关更多信息，请参阅 [C# 语言规范](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/language-specification/readme)的以下部分：

- [值类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/language-specification/types#83-value-types)
- [简单类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/language-specification/types#835-simple-types)
- [变量](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/language-specification/variables)

### 另请参阅

- [System.ValueType](https://learn.microsoft.com/zh-cn/dotnet/api/system.valuetype)
- [引用类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/reference-types)
