---
title: "类与对象"
track: "csharp"
order: 5
lang: "zh-CN"
source:
  name: "Microsoft Learn（C# / .NET）"
  url: "https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/classes/"
  revision: "page@2026-12-04"
  license: "CC-BY-4.0"
  attribution: "Microsoft 与 .NET 文档贡献者；代码示例按 MIT 许可另行标注"
  modified: true
  fetchedAt: "2026-12-19T15:35:47.740Z"
---
## 类成员和实例

Tip

本文是已了解至少一种编程语言并正在学习 C# 的开发人员的 **“基础知识** ”部分的一部分。 如果你不熟悉编程，请先 [学习入门](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tutorials/) 教程。

**来自另一种语言？** C# 实例和静态成员的作用与[Java实例和类成员](https://docs.oracle.com/javase/tutorial/java/javaOO/classvars.html)类似：它们允许你处理单个对象或整个类型。

本部分基于 [类类型的概述](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/classes) 来了解类成员存储状态、提供操作和控制访问权限的方式。

以下示例演示了可以添加到类的不同类型的成员的示例：

```
public class VisitCounter
{
    private int count;
    private static int total;

    public void AddVisit()
    {
        count++;
        total++;
    }

    public int GetCount() => count;

    public static int GetTotal() => total;

    public static int GetTotalExcluding(VisitCounter counter) =>
        total - counter.count;
}
```

通过声明类型的 *成员*（即描述其数据、操作和嵌套类型的类型内声明）来定义类型的行为。 在 `VisitCounter` 中，*字段*`count` 和 `total` 存储数据。 诸如 `GetCount`、 和 `GetTotal` 这样的 `AddVisit` 提供针对该数据的操作。 在 `public int GetCount() => count;` 中，速记 `=> count` 表示该方法返回值，即 `count`。 *字段*和*方法*都是可以在类中定义的*成员*类型。 类支持许多其他类型的成员，包括属性、构造函数和事件。 [类参考](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/class)描述完整的声明语法。

*实例*是该类类型的单个对象。 它的*实例状态*是存储在该对象中的数据，例如计数器的`count`。 *实例成员*属于单个对象：`count`、`AddVisit`和`GetCount`都针对同一个计数器。 *静态成员* 属于该类型：`total` 和 `GetTotal` 跟踪跨所有计数器实例的访问次数。

`private`和`public`关键字是[访问修饰符](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/classes/access-modifiers)。 *访问修饰符* 控制哪些代码可以访问成员。

### 实例状态和共享状态

当每个对象都有自己的状态时，请使用实例成员。 每个 `VisitCounter` 对象都有自己的 `count` 字段。 使用静态成员存储共享状态或提供与类型单个实例不关联的操作。 静态字段 `total` 存储所有 `VisitCounter` 实例共享的一个值。 更多详细信息，请参阅[`static`参考](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/static)。

以下代码演示了 `VisitCounter` 的多个实例，以及实例计数与总值之间的关系：

```
Console.WriteLine(VisitCounter.GetTotal()); // => 0
var first = new VisitCounter();
var second = new VisitCounter();

first.AddVisit();
Console.WriteLine(first.GetCount()); // => 1
Console.WriteLine(second.GetCount()); // => 0
Console.WriteLine(VisitCounter.GetTotal()); // => 1

second.AddVisit();
second.AddVisit();
Console.WriteLine(first.GetCount()); // => 1
Console.WriteLine(second.GetCount()); // => 2
Console.WriteLine(VisitCounter.GetTotal()); // => 3
```

在本示例结束时，`first` 被访问了一次，`second` 被访问了两次，因此它们的 `GetCount` 调用报告为 `1` 和 `2`。 静态成员 `GetTotal` 将所有三次访问报告为 `3`。

通过对象引用（例如 `first`）访问实例成员。 通过类型名称访问静态成员，如中所示 `VisitCounter.GetTotal()`。 即使在创建任何对象之前，也可以使用静态成员，正如返回 `0` 演示的初始调用一样。

在实例方法中，可以直接使用实例和静态成员。 例如，`AddVisit` 会更新当前计数器的 `count` 和共享的 `total`。 静态方法没有当前实例，因此如果没有对象引用，它就无法访问实例成员。 `GetTotal` 可能是 `static` 因为它只需要静态字段。 相比之下，静态方法 `GetTotalExcluding` 使用提供的 `counter` 引用来计算总计而不访问一个计数器：

```
public static int GetTotalExcluding(VisitCounter counter) =>
    total - counter.count;
```

在示例中的三次访问后，`VisitCounter.GetTotalExcluding(first)` 返回 `first`：即共享总计 `1` 减去 `3` 的计数 `2`。

正如你在[赋值共享引用](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/classes#assignment-shares-a-reference)中所学到的，赋值会复制对现有对象的引用。 如果给 `first` 另起一个名称，`alias`，则仍有两个计数器，而不是三个：

```
var alias = first;
alias.AddVisit();
Console.WriteLine(first.GetCount()); // => 2
Console.WriteLine(ReferenceEquals(first, alias)); // => True
Console.WriteLine(first == second); // => False
```

`alias`和`first`都引用同一个计数器，因此，通过`alias`访问会将`first.GetCount()`增加到`2`。 对于一个未自定义相等性的普通类，`==` 比较的是引用，而不是字段内容。 有关具有编译器生成的值相等性和复制支持的以数据为中心的类，请参阅 [Records](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/records)。

### 静态类

有时你需要一组相关的操作，而不需要任何对象来表示它们。 例如，可以使用 [Math](https://learn.microsoft.com/zh-cn/dotnet/api/system.math) 在不创建 `Math` 对象的情况下执行计算：

```
Console.WriteLine(Math.Abs(-5)); // => 5
```

为此，请声明一个 *静态类*，即通过类型而不是实例使用其成员的类。 使用 `static class` 进行声明。 静态类不能声明实例成员或实例构造函数，也不能创建实例的实例或从中派生另一个类。 在非静态类中 `VisitCounter`，可以将实例成员与静态成员组合在一起。 有关初始化规则和专用静态存储，请参阅 [静态类和静态类成员](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/static-classes-and-static-class-members)。

### 嵌套类型

*嵌套类型*是在另一种类型内声明的类型。 当通常仅在其包含类型的上下文中需要某个类型时使用嵌套。 例如，可以在 `Notebook` 内部声明 `Entry`，以使该辅助类型与使用它的类放在一起：

```
public class Notebook
{
    private class Entry
    {
        public string Text = "";
    }

    private readonly Entry entry = new Entry();

    public void Write(string text) => entry.Text = text;

    public string Read() => entry.Text;
}
```

在`Entry`内部声明`Notebook`定义了该类型；它不会创建该类型的任何对象。 若要创建 `Entry` 对象， `Notebook` 字段初始值设定项将为该笔记本创建一个 `Entry` 对象，并将其分配给 `entry` 该字段。

嵌套将类型的名称置于其包含类型内。 有关更多声明示例，请参阅 [嵌套类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/nested-types)。

### 继续了解其他成员

请参阅以下文章，继续了解类的下一部分内容：

- [字段和常量](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/classes/fields-constants)解释存储的状态、默认值、`readonly`和编译时常量。
- [属性](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/properties) 解释通过访问器公开值的成员。
- [方法](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/methods) 说明了参数、返回值和调用。
- [构造函数](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/constructors) 说明对象如何从其初始状态开始。
- [对象和集合初始值设定项](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/object-and-collection-initializers) 说明了调用方如何提供初始成员值。
- [继承](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/object-oriented/inheritance)解释基类、派生类和继承的成员。

类还可以声明 [事件](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/events/)、 [索引器](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/indexers/)、 [运算符](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/operators/operator-overloading)和 [终结器](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/finalizers)。 如果需要这些成员，而不是将它们添加到每个类，请参阅这些文章。
