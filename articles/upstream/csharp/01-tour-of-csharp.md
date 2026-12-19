---
title: "C# 导览"
track: "csharp"
order: 1
lang: "zh-CN"
source:
  name: "Microsoft Learn（C# / .NET）"
  url: "https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/overview"
  revision: "page@2026-09-29"
  license: "CC-BY-4.0"
  attribution: "Microsoft 与 .NET 文档贡献者；代码示例按 MIT 许可另行标注"
  modified: true
  fetchedAt: "2026-12-19T15:04:58.629Z"
---
## C# 语言介绍

本文简要概述了 C# 语言。 无论你是编写第一个程序还是一位经验丰富的开发人员探索 C# ，你都会在这里找到关键概念和功能。

提示

**编程新手？** 浏览本文以大概了解，然后开始 [初学者教程](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tutorials/)，动手写代码。

**来自 Java、JavaScript 或 Python？** 阅读本文旁边的 [Java](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tips-for-java-developers)、 [JavaScript](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tips-for-javascript-developers) 或 [Python](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tips-for-python-developers) 开发人员的提示。

**经验丰富但对 C# 仍然新手的开发人员？** 本文介绍 C# 的独特之处。 请参阅 [使用 C# 构建的内容](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/what-you-can-build) ，以查找符合目标的工作负荷。

C# 语言是适用于 [.NET](https://learn.microsoft.com/zh-cn/dotnet/csharp/) 平台（免费的跨平台开源开发环境）的最流行语言。 C# 程序可以在许多不同的设备上运行，从物联网 (IoT) 设备到云以及介于两者之间的任何设备。 可为手机、台式机、笔记本电脑和服务器编写应用。 有关应用程序类型的概述，请参阅 [可以使用 C# 生成的内容](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/what-you-can-build) 。

C# 是一种跨平台的通用语言，可以让开发人员在编写高性能代码时提高工作效率。 C# 在生态系统和许多 [工作负载](https://learn.microsoft.com/zh-cn/dotnet/standard/glossary#workload)方面具有广泛的支持。 基于面向对象的原则，它融合了其他范例中的许多功能，尤其是函数编程。 低级功能支持高效方案，无需编写不安全的代码。 大多数运行时和库都是用 C# 编写的，C# 中的进步通常有利于所有 .NET 开发人员。

C# 属于 C 语言家族。 如果使用 C、C++、JavaScript、TypeScript 或 Java，则 C[# 语法](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/)很熟悉。 与 C 和 C++ 一样，分号 （`;`） 定义语句的末尾。 C# 标识符区分大小写。 C# 使用相同的大括号， `{` 以及 `}`控件语句（如 `if`、 `else`和 `switch`）循环构造（如 `for` 和 `while`）。 C# 还具有适用于任何集合类型的 `foreach` 语句。

### 世界您好

“Hello， World”程序传统上引入了编程语言。 下面是 C# 中的程序：

```
// This line prints "Hello, World"
Console.WriteLine("Hello, World");
```

以 `//` 开头的行是单行注释。 C# 单行注释以 `//` 开头，持续到当前行的末尾。 C# 还支持多行注释。 多行注释以 `/*` 开头，以 `*/` 结尾。 位于 `System` 命名空间中的 `Console` 类的 `WriteLine` 方法用于生成程序的输出。 标准类库提供此类，默认情况下，每个 C# 程序都会自动引用这些库。 另一种程序形式要求你声明程序入口点所在的类和方法。 使用顶级语句时，编译器会合成这些元素。

此替代格式仍然有效，并且包含所有 C# 程序中的许多基本概念。 许多现有的 C# 示例使用以下等效格式：

```
using System;
﻿namespace TourOfCsharp;

class Program
{
    static void Main()
    {
        // This line prints "Hello, World"
        Console.WriteLine("Hello, World");
    }
}
```

前面的“Hello, World”程序以 `using` 指令开头，该指令用于引用 `System` 命名空间。 命名空间提供了一种用于组织 C# 程序和库的分层方法。 命名空间包含类型和其他命名空间。 例如，命名空间 `System` 包含许多类型，例如 `Console` 程序中引用的类，以及许多其他命名空间，例如 `IO` 和 `Collections`。 借助引用给定命名空间的 `using` 指令，可以非限定的方式使用作为相应命名空间成员的类型。 由于使用 `using` 指令，因此程序可以使用 `Console.WriteLine` 作为 `System.Console.WriteLine` 的简写。 在前面的示例中，该命名空间是[隐式](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/using-directive#the-global-modifier)包含的。

注释

前面的程序声明 `Program` 具有单个成员的类：名为 `Main` 的方法。 许多现有的 C# 示例和教程都使用此格式。 按照约定，如果没有顶级语句，则名为 `Main` 静态方法作为 C# 程序的 [入口点](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/program-structure/main-command-line) 。 这两种格式都编译为同一代码。 无需使用这种文件格式——文件应用和高级别语句是更简单的起步方法。

### 基于文件的应用

C# 是 *一种已编译* 的语言。 在大多数 C# 程序中，使用 [`dotnet build`](https://learn.microsoft.com/zh-cn/dotnet/core/tools/dotnet-build) 命令将一组源文件编译为二进制包。 然后，使用 [`dotnet run`](https://learn.microsoft.com/zh-cn/dotnet/core/tools/dotnet-run) 命令运行程序。 可以简化此过程，因为 `dotnet run` 会在必要时先编译程序然后运行。 这些工具支持丰富的配置选项和命令行参数语言。 . `dotnet` NET SDK 中包含的命令行接口（CLI）提供了许多 [工具来](https://learn.microsoft.com/zh-cn/dotnet/core/tools/) 生成和修改 C# 文件。

从 C# 14 和 .NET 10 开始，可以创建 *基于文件的应用*，从而简化 C# 程序的生成和运行。 使用 `dotnet run` 命令运行包含在单个 `*.cs` 文件中的程序。 例如，如果以下代码存储在名为 `hello-world.cs` 的文件中，可以通过键入 `dotnet run hello-world.cs` 来运行它。

```
#!/usr/bin/env dotnet

Console.WriteLine("Hello, World!");
```

程序的第一行包含 Unix 操作系统的 `#!` 序列 (shebang)。 这样就可以在对文件设置 *执行* 权限`+x`时直接使用文件名称执行文件。 例如，可以直接从命令行运行 C# 文件：

```
./hello-world.cs
```

这些程序的源必须是单个文件，否则所有 C# 语法都有效。 可以将基于文件的应用用于小型命令行实用工具、原型或其他试验。

### 熟悉的 C# 功能

C# 对于初学者而言很容易上手，但同时也为经验丰富的专业应用程序开发人员提供了高级功能。 你很快就能提高工作效率。 你可以根据应用程序的需要学习更专业的技术。

C# 应用受益于运行时的 [自动内存管理](https://learn.microsoft.com/zh-cn/dotnet/standard/automatic-memory-management)。 C# 应用还可以使用 .NET SDK 提供的丰富[运行时库](https://learn.microsoft.com/zh-cn/dotnet/standard/runtime-libraries-overview)。 有些组件独立于平台，例如文件系统库、数据集合与数学库。 其他工作负荷特定于单个 [工作负荷](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/what-you-can-build)，例如 ASP.NET 核心 Web 库或 .NET MAUI UI 库。 [NuGet](https://nuget.org/) 上的一个丰富的开放源代码生态系统可增强作为运行时一部分的库。 这些库提供更多可用的组件。

C# 是一种强类型语言。 声明的每个变量都有一个在编译时已知的类型。 编译器或编辑工具会告诉你是否错误地使用了该类型。 可以在运行程序之前修复这些错误。 以下[基础数据类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/)内置于语言和运行时中：值类型（例如 `int`、`double`、`char`）、引用类型（例如 `string`）、数组和其他集合。 编写程序时，你会创建自己的类型。 这些类型可以是值的 `struct` 类型，也可以是定义面向对象的行为的 `class` 类型。 可以将 `record` 修饰符添加到 `struct` 或 `class` 类型，以便编译器合成用于执行相等性比较的代码。 还可以创建 `interface` 定义，用于定义实现该接口的类型必须提供的协定或一组成员。 还可以定义泛型类型和方法。 [泛型](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/generics)使用类型参数为使用的实际类型提供占位符。

编写代码时，可以将函数（也称为[方法](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/methods)）定义为 `struct` 和 `class` 类型的成员。 这些方法定义类型的行为。 可以使用不同数量或类型的参数重载方法。 方法可以选择性地返回一个值。 除了方法之外，C# 类型还可以带有[属性](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/classes-and-structs/properties)，即由称作访问器的函数支持的数据元素。 C# 类型可以定义[事件](https://learn.microsoft.com/zh-cn/dotnet/csharp/events-overview)，从而允许类型向订阅者通知重要操作。 C# 支持面向对象的技术，例如 `class` 类型的继承和多形性。

C# 应用使用[异常](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/exceptions/)来报告和处理错误。 如果使用C++或 Java，则这种做法很熟悉。 当无法执行预期的操作时，代码会引发异常。 其他代码（无论位于调用堆栈上面的多少个级别）可以选择性地使用 `try` - `catch` 块进行恢复。

提示

若要详细了解类型、方法和异常，请访问 [C# 基础知识](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/program-structure/) 部分。 它涵盖 [类型系统](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/)、 [面向对象的编程](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/object-oriented/)和深度 [异常处理](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/exceptions/) 。

### 独特的 C# 功能

你可能不太熟悉 C# 的某些元素。

C# 提供[模式匹配](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/functional/pattern-matching)。 这些表达式使你能够检查数据并根据其特征做出决策。 模式匹配为基于数据的控制流提供了极好的语法。 以下代码演示如何使用模式匹配语法来表达布尔 and、or 和 xor 运算的方法：

```
public static bool Or(bool left, bool right) =>
    (left, right) switch
    {
        (true, true) => true,
        (true, false) => true,
        (false, true) => true,
        (false, false) => false,
    };

public static bool And(bool left, bool right) =>
    (left, right) switch
    {
        (true, true) => true,
        (true, false) => false,
        (false, true) => false,
        (false, false) => false,
    };
public static bool Xor(bool left, bool right) =>
    (left, right) switch
    {
        (true, true) => false,
        (true, false) => true,
        (false, true) => true,
        (false, false) => false,
    };
```

可以使用 `_` 作为任何值的总括简化模式匹配表达式。 以下示例演示如何简化 and 方法：

```
public static bool ReducedAnd(bool left, bool right) =>
    (left, right) switch
    {
        (true, true) => true,
        (_, _) => false,
    };
```

前面的示例还声明 *元组*、轻型数据结构。 *元组*是具有可选名称和单个类型的有序固定长度值序列。 将序列括在 `(` 和 `)` 标签中。 声明 `(left, right)` 定义一个元组，其中包含两个布尔值： `left` 和 `right`。 每个 switch 臂都声明元组值，例如 `(true, true)`。 元组提供方便的语法来声明具有任何类型的多个值的单个值。

*集合表达式* 提供用于提供集合值的通用语法。 在字符之间`[``]`写入值或表达式，编译器将该表达式转换为所需的集合类型：

```
int[] numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
List<string> names = ["Alice", "Bob", "Charlie", "David"];

IEnumerable<int> moreNumbers = [.. numbers, 11, 12, 13];
IEnumerable<string> empty = [];
```

前面的示例显示了可以使用集合表达式初始化的不同集合类型。 一个示例使用 `[]` 空集合表达式来声明空集合。 另一个示例使用 `..`*spread 元素* 展开集合并将其所有值添加到集合表达式。

可以使用 *索引* 和 *范围* 表达式从可索引集合中检索一个或多个元素：

```
string second = names[1]; // 0-based index
string last = names[^1]; // ^1 is the last element
int[] smallNumbers = numbers[0..5]; // elements at indexes 0 to 4
```

`^` 索引表示*从末尾*而不是从头开始。 `^0` 元素位于集合的末尾之后，因此 `^1` 是最后一个元素。 在范围表达式 `..` 中表示要包含的元素范围。 范围从第一个索引开始，并包含所有元素，直到最后一个索引处的元素（但不包括该元素）。

有关索引和范围表达式的详细信息，请参阅 [“浏览索引和范围”](https://learn.microsoft.com/zh-cn/dotnet/csharp/tutorials/ranges-indexes) 一文。

[语言集成查询 (LINQ)](https://learn.microsoft.com/zh-cn/dotnet/csharp/linq/) 提供一种基于模式的通用语法来查询或转换任何数据集合。 LINQ 统一了查询内存中集合、结构化数据（例如 XML 或 JSON）、数据库存储，甚至基于云的数据 API 的语法。 你只需学习一套语法即可搜索和操作数据，无论其存储在何处。 以下查询查找平均学分大于 3.5 的所有学生：

```
var honorRoll = from student in Students
                where student.GPA > 3.5
                select student;
```

上面的查询适用于 `Students` 表示的许多存储类型。 它可以是对象的集合、数据库表、云存储 Blob 或 XML 结构。 相同的查询语法适用于所有存储类型。

使用[基于任务的异步编程模型](https://learn.microsoft.com/zh-cn/dotnet/csharp/asynchronous-programming/)，可以编写看起来像是同步运行的代码，即使它是异步运行的。 它利用 `async` 和 `await` 关键字来描述异步方法，以及表达式何时进行异步计算。 以下示例等待异步 Web 请求。 异步操作完成后，该方法返回响应的长度：

```
public static async Task<int> GetPageLengthAsync(string endpoint)
{
    var client = new HttpClient();
    var uri = new Uri(endpoint);
    byte[] content = await client.GetByteArrayAsync(uri);
    return content.Length;
}
```

C# 还支持使用 `await foreach` 语句来迭代由异步操作支持的集合，例如 GraphQL 分页 API。 以下示例以块的形式读取数据，并返回一个迭代器，该迭代器提供对每个可用元素的访问：

```
public static async IAsyncEnumerable<int> ReadSequence()
{
    int index = 0;
    while (index < 100)
    {
        int[] nextChunk = await GetNextChunk(index);
        if (nextChunk.Length == 0)
        {
            yield break;
        }
        foreach (var item in nextChunk)
        {
            yield return item;
        }
        index++;
    }
}
```

调用方可以使用 `await foreach` 语句遍历集合：

```
await foreach (var number in ReadSequence())
{
    Console.WriteLine(number);
}
```

最后，作为.NET生态系统的一部分，可以将[Visual Studio](https://visualstudio.microsoft.com/vs)或[Visual Studio Code](https://code.visualstudio.com/)与 [C# 开发工具包](https://code.visualstudio.com/docs/csharp/get-started)配合使用。 这些工具提供了对 C# 的丰富理解，包括你编写的代码。 它们还提供调试功能。

提示

若要详细了解模式匹配、LINQ 和异步编程，请参阅 [功能技术](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/functional/pattern-matching)、 [LINQ 概述](https://learn.microsoft.com/zh-cn/dotnet/csharp/linq/)和 [异步编程](https://learn.microsoft.com/zh-cn/dotnet/csharp/asynchronous-programming/) 部分。

### 后续步骤

本文提供了 C# 语言的快速教程。 根据您的经验，接下来可以去的地方是：

- **开始编码**：逐步学习 [C# 初学者教程](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tutorials/) 。
- **更深入**：访问 [C# 基础知识](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/program-structure/) 部分，详细了解类型系统、面向对象的编程和错误处理。
- **构建内容**：探索 [可使用 C# 构建的内容](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/what-you-can-build) ，以查找感兴趣的想法。
- **来自另一种语言？** 阅读适用于 [Java](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tips-for-java-developers)、[JavaScript](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tips-for-javascript-developers) 或 [Python](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tips-for-python-developers) 开发人员的指南。
- **生成基于文件的应用**：了解如何为小型程序和原型 [生成基于文件的应用](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/tutorials/file-based-programs) 。
