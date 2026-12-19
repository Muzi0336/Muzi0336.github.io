---
title: "C# 类型系统"
track: "csharp"
order: 3
lang: "zh-CN"
source:
  name: "Microsoft Learn（C# / .NET）"
  url: "https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/"
  revision: "page@2026-12-14"
  license: "CC-BY-4.0"
  attribution: "Microsoft 与 .NET 文档贡献者；代码示例按 MIT 许可另行标注"
  modified: true
  fetchedAt: "2026-12-19T15:03:35.975Z"
---
## C# 类型系统

小窍门

**开发软件的新手？** 首先开始 [学习入门](https://learn.microsoft.com/zh-cn/dotnet/csharp/tour-of-csharp/tutorials/) 教程。 它们会逐步引导你编写程序，并在过程中介绍各种类型。

**是否在其他语言中有经验？** 如果已经了解类型系统，请快速浏览值与引用的区别以及选择类型种类指南，然后跳转到有关特定类型的文章。

C# 是强类型语言。 每个变量、常量和表达式都有一个类型。 编译器通过检查代码中的每个操作是否对所涉及的类型有效来强制实施 *类型安全性* 。 例如，可以添加两个`int`值，但不能添加一个`int`值和一个`bool`值。

```
int a = 5;
int b = a + 2; // OK

bool test = true;

// Error. Operator '+' cannot be applied to operands of type 'int' and 'bool'.
// int c = a + test;
```

注释

与 C 和 C++ 不同，在 C# `bool` 中无法转换为 `int`。

在代码运行之前，类型安全性会在编译时捕获错误。 编译器还会将类型信息作为元数据嵌入可执行文件中，公共语言运行时 （CLR） 在运行时使用它进行额外的安全检查。

### 使用类型声明变量

声明变量时，可以显式指定其类型，或者使用 `var` 来让编译器根据赋值内容推断其类型：

```
// Explicit type:
int count = 10;
double temperature = 36.6;

// Compiler-inferred type:
var name = "C#";
var items = new List<string> { "one", "two", "three" };
```

方法参数和返回值也有类型。 以下方法采用`string`和`int`，并返回`string`。

```
static string GetGreeting(string name, int visitCount)
{
    return visitCount switch
    {
        1 => $"Welcome, {name}!",
        _ => $"Welcome back, {name}! Visit #{visitCount}."
    };
}
```

声明变量后，无法更改其类型或分配与声明类型不兼容的值。 可以将值转换为其他类型的值。 编译器执行不会自动丢失数据的 *隐式转换* 。 *显式转换*（强制转换）要求你在代码中指明转换。 有关详细信息，请参阅 [强制转换和类型转换](https://learn.microsoft.com/zh-cn/dotnet/csharp/programming-guide/types/casting-and-type-conversions)。

### 内置类型和自定义类型

C# 为常见数据提供[内置类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/built-in-types)：整数、浮点数、`bool`浮点数和`char``string`。 每个 C# 程序都可以使用这些内置类型，而无需任何额外的引用。

除了内置类型之外，还可以使用多个构造创建自己的类型：

- [**类**](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/classes) - 用于建模行为和复杂对象的引用类型。 支持继承、多态性和 [封闭层次结构](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/classes#closed-hierarchies)。
- [**结构**](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/structs) – 小型轻量数据的值类型。 每个变量都有自己的副本。
- [**记录**](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/records) – 具有编译器生成的相等性、`ToString`，并可通过 `with` 表达式进行非破坏性改动的类或结构。
- [**接口**](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/interfaces) — 定义任何类或结构都可实现的成员的约定。
- [**枚举**](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/enums) - 命名的整数常量集，例如星期几或文件访问模式。
- [**元组**](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/value-tuples) — 轻量级结构类型，用于对相关值进行分组，而无需定义具名类型。
- [**泛型**](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/generics) — 类型参数化构造，如 `List<T>` 和 `Dictionary<TKey, TValue>` 等，可在为不同类型重用相同逻辑的同时提供类型安全性。

### 值类型和引用类型

C# 中的每个类型都是 *值类型* 或 *引用类型*。 此区别决定了变量存储数据的方式和分配的工作原理。

**值类型**直接存储其数据。 将值类型分配给新变量时，运行时将复制数据。 对一个变量的更改不会影响另一个变量。 结构、枚举和内置数值类型都是值类型。

**引用类型** 持有对托管堆上对象的引用。 将引用类型分配给新变量时，这两个变量都指向同一对象。 通过一个变量进行的更改通过另一个变量可见。 类、数组、委托和字符串是引用类型。

以下示例显示了差异。 第一个块显示记录结构的定义，该结构 `Coords` 是值类型。 第二个块显示值类型和引用类型的不同行为。

```
public readonly record struct Coords(int X, int Y);
```

```
// Value type: each variable holds its own copy
var point1 = new Coords(3, 4);
var point2 = point1;
Console.WriteLine($"point1: ({point1.X}, {point1.Y})");
Console.WriteLine($"point2: ({point2.X}, {point2.Y})");
// point1 and point2 are independent copies

// Reference type: both variables refer to the same object
var list1 = new List<int> { 1, 2, 3 };
var list2 = list1;
list2.Add(4);
Console.WriteLine($"list1 count: {list1.Count}"); // 4 — same object
```

所有类型最终派生自 [System.Object](https://learn.microsoft.com/zh-cn/dotnet/api/system.object)。 值类型派生自 [System.ValueType](https://learn.microsoft.com/zh-cn/dotnet/api/system.valuetype)，而 [System.ValueType](https://learn.microsoft.com/zh-cn/dotnet/api/system.valuetype) 又派生自 。 此统一层次结构称为 [通用类型系统](https://learn.microsoft.com/zh-cn/dotnet/standard/base-types/common-type-system) （CTS）。 有关继承的详细信息，请参阅 [“继承](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/object-oriented/inheritance)”。

### 可变性、不可变性和 `readonly`

*可变性*和*不可变性*这两个概念用于描述某一类型的实例在初始化后其状态是否可以更改，而`readonly`则是一个语言关键字，用于限制变量和成员可被修改的方式：

- **实例状态（可变与不可变）**：

  - **可变**：构造后可以修改其字段或属性的实例。 具有 `set` 属性或可写字段的类型是可变的。
  - **不可变**：构造后其状态无法更改的实例。 不可变性可以是浅层或深层。 *浅不可变性* 意味着无法重新分配实例的字段和属性。 诸如 [仅初始化属性](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/init) 和 `readonly` 字段之类的语言特性可实现浅不可变性，但持有可变对象的字段（例如 `List<T>` 或数组）仍然允许更改该对象的内容。 *深度不可变*意味着每个实例字段和属性也都是不可变的，因此多个线程无需加锁即可并发读取该实例。
- **表达式、变量和 `readonly`**：C# 将 *表达式* （可以读取的值，不能分配给）与 *变量* （可以分配给的存储位置）区分开来。 [`readonly`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/readonly) 修饰符用于限制变量何时可以写入：[`readonly` 字段](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/readonly#readonly-field-example)只能在声明时或构造函数中赋值；通过 [`readonly struct`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/struct#readonly-struct)、[`readonly` 结构成员](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/readonly#readonly-instance-members)，或者 [`in`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/method-parameters#in-parameter-modifier) 或 [`ref readonly`](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/readonly#ref-readonly-return-example) 引用访问的变量，不能通过该变量改动或重新赋值。 请注意，`readonly` 限制的是变量本身，而不是它所持有的可变的引用类型的内容。
- **值类型和副本**：由于值类型（包括结构体、枚举以及诸如 `int` 这样的基元类型）都是按值传递和赋值的，因此更改副本不会影响原始值。 还可以使用 [`with` 表达式](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/operators/with-expression) 生成结构的已修改副本，而无需更改源值。 声明 `readonly struct` 时，所有实例字段都必须是 `readonly`，这样编译器就可以跳过防御性复制。
- **记录（`record`）**：[记录类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/records) 不强制实现不可变性，但它们本身也不违背不可变性。 编译器合成的成员都不会修改状态。 在 `readonly record struct` 或 `record class` 中，位置参数会生成仅含 `init` 访问器、并可与 `with` 表达式自然配合使用的属性；在 `record struct` 中，它们会生成可读写属性。 但是，开发人员仍可以在记录上声明可变的 `set` 属性、字段或变动方法。

### 选择哪种类型

当您定义一个新类型时，您选择的种类决定了代码的行为方式。 使用以下准则做出初始决策：

- **元组** - 不需要命名类型或行为的值的临时分组。
- **`struct`** 或 **`record struct`** - 小型数据（大约 64 字节或更少）、值语义或不可变性。 记录结构添加基于值的相等性和 `with` 表达式。
- **`record class`** — 主要是数据，具有基于值的相等性、`ToString` 以及非破坏性突变。 支持继承。
- **`class`** — 复杂行为、多态性或可变状态。 大多数自定义类型都是类。 使用 `closed class` 或 `closed record class` 定义一组封闭的子类型，以便进行详尽的模式匹配。
- **`interface`** – 可由不相关类型实现的一种约定。 定义功能而不是标识。
- **`enum`** — 一组固定的命名常量，例如状态代码或选项。

多个选项通常是合理的。

#### 类型比较矩阵

下表汇总了 `class`、`struct`、`record class` 和 `record struct` 的主要默认特征和差异：

| Feature | `class` | `struct` | `record class` （`record`） | `record struct` |
| --- | --- | --- | --- | --- |
| **Category** | 引用类型（在堆上分配） | 值类型（内联存储） | 引用类型（在堆上分配） | 值类型（内联存储） |
| **默认相等性** | 引用相等（[ReferenceEquals](https://learn.microsoft.com/zh-cn/dotnet/api/system.object.referenceequals)） | 由 [Equals](https://learn.microsoft.com/zh-cn/dotnet/api/system.valuetype.equals) 实现的值相等性 | 编译时生成的合成值相等性 | 编译时生成的合成值相等性 |
| **继承** | 单个类继承;多个接口 | 无 struct 继承；多个接口 | 单个记录类继承;多个接口 | 无 struct 继承；多个接口 |
| **非破坏性变化 (`with`)** | 不支持 | 通过 `with` 表达式提供支持 | 通过 `with` 表达式提供支持 | 通过 `with` 表达式提供支持 |

此外，`record` 类型（`record class` 和 `record struct`）包含编译器生成的 `ToString` 替代，用于设置类型名称以及公共属性和字段值的格式。 选择类型时，请参阅[类](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/classes)、[结构](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/structs)和[记录](https://learn.microsoft.com/zh-cn/dotnet/csharp/fundamentals/types/records)以获取更多详细信息。

### 编译时类型和运行时类型

变量可以在编译时和运行时具有不同的类型。 *编译时类型*是源代码中声明或推断的类型。 *运行时类型*是变量引用的实例的实际类型。 运行时类型必须与编译时类型相同，或者是派生自它或实现它的类型。 仅当从运行时类型到编译时类型（例如标识、引用、装箱或数字转换）存在隐式转换时，分配才有效。

```
// Compile-time and run-time types match:
string message = "Hello, world!";

// Compile-time type differs from run-time type:
object boxed = "This is a string at run time";
IEnumerable<char> characters = "abcdefghijklmnopqrstuvwxyz";
```

在前面的示例中， `boxed` 具有一种编译时类型， `object` 但运行时类型为 `string`。 工作分配的工作原理是 `string` 派生自 `object`. 同样，`characters` 具有编译时类型 `IEnumerable<char>`，并且该赋值是可行的，因为 `string` 实现了该接口。 编译时类型决定重载决策和可用转换。 运行时类型控制虚拟方法调度、 `is` 表达式和 `switch` 表达式。

### 另见

- [值类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/builtin-types/value-types)
- [引用类型](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/keywords/reference-types)
- [常规类型系统](https://learn.microsoft.com/zh-cn/dotnet/standard/base-types/common-type-system)

### C# 语言规范

有关详细信息，请参阅 [C# 语言规范](https://learn.microsoft.com/zh-cn/dotnet/csharp/language-reference/language-specification/readme)。 语言规范是 C# 语法和用法的明确来源。
