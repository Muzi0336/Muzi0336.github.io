---
title: "内置类型"
track: "python"
order: 12
lang: "zh-CN"
source:
  name: "Python 官方文档"
  url: "https://docs.python.org/zh-cn/3/builtins/stdtypes.html"
  revision: "page@2026-12-19"
  license: "PSF-2.0"
  attribution: "Python Software Foundation，示例代码另按 0BSD 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:35:15.408Z"
---
## 内置类型

以下部分描述了解释器中内置的标准类型。

主要内置类型有数字、序列、映射、类、实例和异常。

有些多项集类是可变的。它们用于添加、移除或重排其成员的方法将原地执行，并不返回特定的项，绝对不会返回多项集实例自身而是返回 `None`。

有些操作受多种对象类型的支持；特别地，实际上所有对象都可以比较是否相等、检测逻辑值，以及转换为字符串（使用 [`repr()`](https://docs.python.org/zh-cn/3/builtins/functions.html#repr) 函数或略有差异的 `str()` 函数）。后一个函数是在对象由 [`print()`](https://docs.python.org/zh-cn/3/builtins/functions.html#print) 函数输出时被隐式地调用的。

### 逻辑值检测

任何对象都可以进行逻辑值的检测，以便在 [`if`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#if) 或 [`while`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#while) 作为条件或是作为下文所述布尔运算的操作数来使用。

在默认情况下，一个对象会被视为具有真值，除非其所属的类在该对象上调用时，定义了 [`__bool__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__bool__) 方法返回 `False` 或 [`__len__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__len__) 方法返回零。 [1] 如果其中某一方法被调用时引发了异常，该异常将被传播并且该对象将不具有真值 (例如 [`NotImplemented`](https://docs.python.org/zh-cn/3/builtins/constants.html#NotImplemented))。 以下基本完整地列出了具有假值的内置对象：

- 被定义为假值的常量: `None` 和 `False`
- 任何数值类型的零: `0`, `0.0`, `0j`, `Decimal(0)`, `Fraction(0, 1)`
- 空的序列和多项集: `''`, `()`, `[]`, `{}`, `set()`, `range(0)`

产生布尔值结果的运算和内置函数总是返回 `0` 或 `False` 作为假值，`1` 或 `True` 作为真值，除非另行说明。 （重要例外：布尔运算 `or` 和 `and` 总是返回其中一个操作数。）

### 布尔运算 --- `and`, `or`, `not`

这些属于布尔运算，按优先级升序排列：

| 运算 | 结果： | 备注 |
| --- | --- | --- |
| `x or y` | 如果 *x* 为真值，则 *x*，否则 *y* | (1) |
| `x and y` | 如果 *x* 为假值，则返回 *x*，否则返回 *y* | (2) |
| `not x` | 如果 *x* 为假值，则为 `True`，否则为 `False` | (3) |

备注：

1. 这是个短路运算符，因此只有在第一个参数为假值时才会对第二个参数求值。
2. 这是个短路运算符，因此只有在第一个参数为真值时才会对第二个参数求值。
3. `not` 的优先级比非布尔运算符低，因此 `not a == b` 会被解读为 `not (a == b)` 而 `a == not b` 会引发语法错误。

### 比较运算

在 Python 中有八种比较运算符。它们的优先级相同（比布尔运算的优先级高）。比较运算可以任意串连；例如，`x < y <= z` 等价于 `x < y and y <= z`，前者的不同之处在于 *y* 只被求值一次（但在两种情况下当 `x < y` 结果为假值时 *z* 都不会被求值）。

此表格汇总了比较运算：

| 运算 | 含义 |
| --- | --- |
| `<` | 严格小于 |
| `<=` | 小于或等于 |
| `>` | 严格大于 |
| `>=` | 大于或等于 |
| `==` | 等于 |
| `!=` | 不等于 |
| `is` | 对象标识 |
| `is not` | 否定的对象标识 |

除非另有指明，不同类型的对象绝对不会相等。`==` 运算符总是会被定义但对某些类型来说（例如类对象）它就等价于 [`is`](https://docs.python.org/zh-cn/3/reference/expressions.html#is)。 `<`, `<=`, `>` 和 `>=` 运算符仅在有意义的场合下才会被定义；例如，当有一个参数为复数时这些运算会引发 [`TypeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#TypeError) 异常。

具有不同标识的类的实例比较结果通常为不相等，除非类定义了 [`__eq__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__eq__) 方法。

一个类的实例不能与相同类的其他实例或其他类型的对象进行排序，除非定义该类定义了足够多的方法，包括 [`__lt__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__lt__), [`__le__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__le__), [`__gt__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__gt__) 以及 [`__ge__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__ge__) (而如果你想实现常规意义上的比较操作，通常只要有 `__lt__()` 和 [`__eq__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__eq__) 就可以了)。

[`is`](https://docs.python.org/zh-cn/3/reference/expressions.html#is) 和 [`is not`](https://docs.python.org/zh-cn/3/reference/expressions.html#is-not) 运算符无法自定义；并且它们可以被应用于任意两个对象而不会引发异常。

还有两种具有相同语法优先级的运算 [`in`](https://docs.python.org/zh-cn/3/reference/expressions.html#in) 和 [`not in`](https://docs.python.org/zh-cn/3/reference/expressions.html#not-in)，它们被 [iterable](https://docs.python.org/zh-cn/3/glossary.html#term-iterable) 或实现了 [`__contains__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__contains__) 方法的类型所支持。

### 数字类型 --- [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int), [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float), [`complex`](https://docs.python.org/zh-cn/3/builtins/functions.html#complex)

存在三种不同的数字类型：*整数*, *浮点数* 和 *复数*。此外，布尔值属于整数的子类型。整数具有无限的精度。 浮点数通常使用 C 中的 double 来实现；有关你的程序运行所在机器上浮点数的精度和内部表示法可在 [`sys.float_info`](https://docs.python.org/zh-cn/3/library/sys.html#sys.float_info) 中查看。复数包含实部和虚部，分别以一个浮点数表示。要从一个复数 *z* 中提取这两个部分，可使用 `z.real` 和 `z.imag`。 （标准库包含附加的数字类型，如表示有理数的 [`fractions.Fraction`](https://docs.python.org/zh-cn/3/library/fractions.html#fractions.Fraction) 以及以用户定制精度表示浮点数的 [`decimal.Decimal`](https://docs.python.org/zh-cn/3/library/decimal.html#decimal.Decimal)。）

数字是由数字字面值或内置函数与运算符的结果来创建的。不带修饰的整数字面值（包括十六进制、八进制和二进制数）会生成整数。 包含小数点或幂运算符的数字字面值会生成浮点数。在数字字面值末尾加上 `'j'` 或 `'J'` 会生成虚数（实部为零的复数），你可以将其与整数或浮点数相加来得到具有实部和虚部的复数。

构造函数 [`int()`](https://docs.python.org/zh-cn/3/builtins/functions.html#int)、 [`float()`](https://docs.python.org/zh-cn/3/builtins/functions.html#float) 和 [`complex()`](https://docs.python.org/zh-cn/3/builtins/functions.html#complex) 可以用来构造特定类型的数字。

Python 完整支持混合算术运算：当一个双目算术运算符的操作数具有不同的内置数字类型时，“较窄类型”的操作数会被加宽为与另一个操作数的类型：

- 如果两个参数均为复数，则不会执行任何转换；
- 如果任一参数为复数或浮点数，另一参数将被转换为浮点数；
- 否则，两者应该都为整数，不需要进行转换。

与复数和实数的算术运算是根据通常的数学法则来定义的，例如:

```
x + complex(u, v) = complex(x + u, v)
x * complex(u, v) = complex(x * u, x * v)
```

不同类型数值之间的比较行为就如同对这些数字的实际值进行比较。 [2]

所有数字类型（复数除外）都支持下列运算 (有关运算优先级，请参阅 [运算符优先级](https://docs.python.org/zh-cn/3/reference/expressions.html#operator-summary))：

| 运算 | 结果： | 备注 | 完整文档 |
| --- | --- | --- | --- |
| `x + y` | *x* 和 *y* 的和 |  |  |
| `x - y` | *x* 和 *y* 的差 |  |  |
| `x * y` | *x* 和 *y* 的乘积 |  |  |
| `x / y` | *x* 和 *y* 的商 |  |  |
| `x // y` | *x* 和 *y* 的商数 | (1)(2) |  |
| `x % y` | `x / y` 的余数 | (2) |  |
| `-x` | *x* 取反 |  |  |
| `+x` | *x* 不变 |  |  |
| `abs(x)` | *x* 的绝对值或大小 |  | [`abs()`](https://docs.python.org/zh-cn/3/builtins/functions.html#abs) |
| `int(x)` | 将 *x* 转换为整数 | (3)(6) | [`int()`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) |
| `float(x)` | 将 *x* 转换为浮点数 | (4)(6) | [`float()`](https://docs.python.org/zh-cn/3/builtins/functions.html#float) |
| `complex(re, im)` | 一个带有实部 *re* 和虚部 *im* 的复数。*im* 默认为 0。 | (6) | [`complex()`](https://docs.python.org/zh-cn/3/builtins/functions.html#complex) |
| `c.conjugate()` | 复数 *c* 的共轭 |  |  |
| `divmod(x, y)` | `(x // y, x % y)` | (2) | [`divmod()`](https://docs.python.org/zh-cn/3/builtins/functions.html#divmod) |
| `pow(x, y)` | *x* 的 *y* 次幂 | (5) | [`pow()`](https://docs.python.org/zh-cn/3/builtins/functions.html#pow) |
| `x ** y` | *x* 的 *y* 次幂 | (5) |  |

备注：

1. 也称为整数除法。对于 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 类型的操作数，结果的类型为 `int`。对于 [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float) 类型的操作数，结果的类型为 `float`。总的说来，结果是一个整数，但结果的类型不一定为 `int`。 结果总是向负无穷的方向舍入: `1//2` 为 `0`，`(-1)//2` 为 `-1`，`1//(-2)` 为 `-1`，`(-1)//(-2)` 为 `0`。
2. 不可用于复数。而应在适当条件下使用 [`abs()`](https://docs.python.org/zh-cn/3/builtins/functions.html#abs) 转换为浮点数。
3. 从 [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float) 转换为 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 将会执行截断，丢弃掉小数部分。请参阅 [`math.floor()`](https://docs.python.org/zh-cn/3/library/math.html#math.floor) 和 [`math.ceil()`](https://docs.python.org/zh-cn/3/library/math.html#math.ceil) 函数了解替代的转换方式。
4. float 也接受字符串 "nan" 和附带可选前缀 "+" 或 "-" 的 "inf" 分别表示非数字 (NaN) 以及正或负无穷。
5. Python 将 `pow(0, 0)` 和 `0 ** 0` 定义为 `1`，这是编程语言的普遍做法。
6. 接受的数字字面值包括数码 `0` 到 `9` 或任何等效的 Unicode 字符（具有 `Nd` 特征属性的代码点）。

   请参阅 [Unicode 标准](https://unicode.org/Public/UNIDATA/extracted/DerivedNumericType.txt) 了解具有 `Nd` 特征属性的码位完整列表。

所有 [`numbers.Real`](https://docs.python.org/zh-cn/3/library/numbers.html#numbers.Real) 类型 ([`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 和 [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float)) 还包括下列运算：

| 运算 | 结果： |
| --- | --- |
| [`math.trunc(x)`](https://docs.python.org/zh-cn/3/library/math.html#math.trunc) | *x* 截断为 [`Integral`](https://docs.python.org/zh-cn/3/library/numbers.html#numbers.Integral) |
| [`round(x, n)`](https://docs.python.org/zh-cn/3/builtins/functions.html#round) | *x* 舍入到 *n* 位小数，半数值会舍入到偶数。如果省略 *n*，则默认为 0。 |
| [`math.floor(x)`](https://docs.python.org/zh-cn/3/library/math.html#math.floor) | &lt;= *x* 的最大 [`Integral`](https://docs.python.org/zh-cn/3/library/numbers.html#numbers.Integral) |
| [`math.ceil(x)`](https://docs.python.org/zh-cn/3/library/math.html#math.ceil) | >= *x* 的最小 [`Integral`](https://docs.python.org/zh-cn/3/library/numbers.html#numbers.Integral) |

有关更多的数字运算请参阅 [`math`](https://docs.python.org/zh-cn/3/library/math.html#module-math) 和 [`cmath`](https://docs.python.org/zh-cn/3/library/cmath.html#module-cmath) 模块。

#### 整数类型的按位运算

按位运算只对整数有意义。计算按位运算的结果，就相当于使用无穷多个二进制符号位对二的补码执行操作。

二进制按位运算的优先级全都低于数字运算，但又高于比较运算；一元运算 `~` 具有与其他一元算术运算 (`+` and `-`) 相同的优先级。

此表格是以优先级升序排序的按位运算列表：

| 运算 | 结果： | 备注 |
| --- | --- | --- |
| `x \| y` | *x* 和 *y* 按位 *或* | (4) |
| `x ^ y` | *x* 和 *y* 按位 *异或* | (4) |
| `x & y` | *x* 和 *y* 按位 *与* | (4) |
| `x << n` | *x* 左移 *n* 位 | (1)(2) |
| `x >> n` | *x* 右移 *n* 位 | (1)(3) |
| `~x` | *x* 逐位取反 |  |

备注：

1. 负的移位数是非法的，会导致引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。
2. 左移 *n* 位等价于乘以 `pow(2, n)`。
3. 右移 *n* 位等价于除以 `pow(2, n)`，作向下取整除法。
4. 使用带有至少一个额外符号扩展位的有限个二进制补码表示（有效位宽度为 `1 + max(x.bit_length(), y.bit_length())` 或以上）执行这些计算就足以获得相当于有无数个符号位时的同样结果。

#### 整数类型的附加方法

int 类型实现了 [`numbers.Integral`](https://docs.python.org/zh-cn/3/library/numbers.html#numbers.Integral) [abstract base class](https://docs.python.org/zh-cn/3/glossary.html#term-abstract-base-class)。 此外，它还提供了其他几个方法：

**int.bit_length()**

返回以二进制表示一个整数所需要的位数，不包括符号位和前面的零:

```
>>> n = -37
>>> bin(n)
'-0b100101'
>>> n.bit_length()
6
```

更准确地说，如果 `x` 非零，则 `x.bit_length()` 是使得 `2**(k-1) <= abs(x) < 2**k` 的唯一正整数 `k`。同样地，当 `abs(x)` 小到足以具有正确的舍入对数时，则 `k = 1 + int(log(abs(x), 2))`。如果 `x` 为零，则 `x.bit_length()` 返回 `0`。

等价于:

```
def bit_length(self):
    s = bin(self)       # 二进制表示形式:  bin(-37) --> '-0b100101'
    s = s.lstrip('-0b') # 移除开头的零和负号
    return len(s)       # len('100101') --> 6
```

在 3.1 版本加入.

**int.bit_count()**

返回整数的绝对值的二进制表示中 1 的个数。也被称为 population count。示例:

```
>>> n = 19
>>> bin(n)
'0b10011'
>>> n.bit_count()
3
>>> (-n).bit_count()
3
```

等价于:

```
def bit_count(self):
    return bin(self).count("1")
```

在 3.10 版本加入.

**int.to_bytes(*length=1*, *byteorder='big'*, ***, *signed=False*)**

返回表示一个整数的字节数组。

```
>>> (1024).to_bytes(2, byteorder='big')
b'\x04\x00'
>>> (1024).to_bytes(10, byteorder='big')
b'\x00\x00\x00\x00\x00\x00\x00\x00\x04\x00'
>>> (-1024).to_bytes(10, byteorder='big', signed=True)
b'\xff\xff\xff\xff\xff\xff\xff\xff\xfc\x00'
>>> x = 1000
>>> x.to_bytes((x.bit_length() + 7) // 8, byteorder='little')
b'\xe8\x03'
```

整数会使用 *length* 个字节来表示，默认为 1。如果整数不能用给定的字节数来表示则会引发 [`OverflowError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#OverflowError)。

*byteorder* 参数确定用于表示整数的字节序，默认为 `"big"`。 如果 *byteorder* 为 `"big"`，则最高位字节将放在字节数组的开头。 如果 *byteorder* 为 `"little"`，则最高位字节将放在字节数组的末尾。

*signed* 参数确定是否使用二的补码来表示整数。如果 *signed* 为 `False` 并且给出的是负整数，则会引发 [`OverflowError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#OverflowError)。 *signed* 的默认值为 `False`。

默认值可用于方便地将整数转为一个单字节对象:

```
>>> (65).to_bytes()
b'A'
```

但是，当使用默认参数时，请不要试图转换大于 255 的值否则会引发 [`OverflowError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#OverflowError)。

等价于:

```
def to_bytes(n, length=1, byteorder='big', signed=False):
    if byteorder == 'little':
        order = range(length)
    elif byteorder == 'big':
        order = reversed(range(length))
    else:
        raise ValueError("byteorder must be either 'little' or 'big'")

    return bytes((n >> i*8) & 0xff for i in order)
```

在 3.2 版本加入.

在 3.11 版本发生变更: 添加了 `length` 和 `byteorder` 的默认参数值。

**classmethod int.from_bytes(*bytes*, *byteorder='big'*, ***, *signed=False*)**

返回由给定字节数组所表示的整数。

```
>>> int.from_bytes(b'\x00\x10', byteorder='big')
16
>>> int.from_bytes(b'\x00\x10', byteorder='little')
4096
>>> int.from_bytes(b'\xfc\x00', byteorder='big', signed=True)
-1024
>>> int.from_bytes(b'\xfc\x00', byteorder='big', signed=False)
64512
>>> int.from_bytes([255, 0, 0], byteorder='big')
16711680
```

*bytes* 参数必须为一个 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 或是生成字节的可迭代对象。

*byteorder* 参数确定用于表示整数的字节顺序，默认为 `"big"`。 如果 *byteorder* 为 `"big"`，则最高位字节放在字节数组的开头。 如果 *byteorder* 为 `"little"`，则最高位字节放在字节数组的末尾。 要请求主机系统上的原生字节顺序，请使用 [`sys.byteorder`](https://docs.python.org/zh-cn/3/library/sys.html#sys.byteorder) 作为字节顺序值。

*signed* 参数指明是否使用二的补码来表示整数。

等价于:

```
def from_bytes(bytes, byteorder='big', signed=False):
    if byteorder == 'little':
        little_ordered = list(bytes)
    elif byteorder == 'big':
        little_ordered = list(reversed(bytes))
    else:
        raise ValueError("byteorder must be either 'little' or 'big'")

    n = sum(b << i*8 for i, b in enumerate(little_ordered))
    if signed and little_ordered and (little_ordered[-1] & 0x80):
        n -= 1 << 8*len(little_ordered)

    return n
```

在 3.2 版本加入.

在 3.11 版本发生变更: 添加了 `byteorder` 的默认参数值。

**int.as_integer_ratio()**

返回一对整数，其比率正好等于原整数并且分母为正数。整数的比率总是用这个整数本身作为分子并以 `1` 作为分母。

在 3.8 版本加入.

**int.is_integer()**

返回 `True`。存在于兼容 `float.is_integer()` 的鸭子类型。

在 3.12 版本加入.

#### 浮点类型的附加方法

float 类型实现了 [`numbers.Real`](https://docs.python.org/zh-cn/3/library/numbers.html#numbers.Real) [abstract base class](https://docs.python.org/zh-cn/3/glossary.html#term-abstract-base-class)。float 还具有以下附加方法。

**classmethod float.from_number(*x*)**

返回基于一个数字 *x* 所构造的浮点数的类方法。

如果参数是整数或浮点数，则返回一个具有相同值（在 Python 浮点精度范围内）的浮点数。如果参数超出了 Python 浮点数的取值范围，则会引发 [`OverflowError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#OverflowError).

对于一个普通 Python 对象 `x`，`float.from_number(x)` 会委托给 `x.__float__()`。如果 [`__float__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__float__) 未定义则将回退至 [`__index__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__index__)。

在 3.14 版本加入.

**float.as_integer_ratio()**

返回一对整数，其比率正好等于原浮点数。该比率为最简形式且分母为正值。无穷大会引发 [`OverflowError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#OverflowError) 而 NaN 则会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError).

**float.is_integer()**

如果 float 实例可用有限位整数表示则返回 `True`，否则返回 `False`:

```
>>> (-2.0).is_integer()
True
>>> (3.2).is_integer()
False
```

两个方法均支持与十六进制数字符串之间的转换。由于 Python 浮点数在内部存储为二进制数，因此浮点数与 *十进制数* 字符串之间的转换往往会导致微小的舍入错误。而十六进制数字符串却允许精确地表示和描述浮点数。这在进行调试和数值工作时非常有用。

**float.hex()**

以十六进制字符串的形式返回一个浮点数表示。对于有限浮点数，这种表示法将总是包含前导的 `0x` 和尾随的 `p` 加指数。

**classmethod float.fromhex(*s*)**

返回以十六进制字符串 *s* 表示的浮点数的类方法。字符串 *s* 可以带有前导和尾随的空格。

请注意 `float.hex()` 是实例方法，而 `float.fromhex()` 是类方法。

十六进制字符串采用的形式为:

```
[sign] ['0x'] integer ['.' fraction] ['p' exponent]
```

其中可选的 `sign` 可以是 `+` 或 `-`，`integer` 和 `fraction` 是十六进制数码组成的字符串，而 `exponent` 是带有可选的前缀符号的十进制整数。 大小写没有影响，在 integer 或 fraction 中至少要有一个十六进制数码。 此语法类似于 C99 标准的 6.4.4.2 节中描述的语法，也类似于 Java 1.5 以上版本使用的语法。 具体而言， `float.hex()` 可以在 C 或 Java 代码中用作十六进制浮点数字面值，而由code, and hexadecimal strings produced by C 的 `%a` 格式字符或 Java 的 `Double.toHexString` 所产生的十六进制数字符串也可被 `float.fromhex()` 所接受。

请注意 exponent 是十进制数而非十六进制数，它给出要与系数相乘的 2 的幂次。例如，十六进制数字符串 `0x3.a7p10` 表示浮点数 `(3 + 10./16 + 7./16**2) * 2.0**10` 即 `3740.0`:

```
>>> float.fromhex('0x3.a7p10')
3740.0
```

对 `3740.0` 应用反向转换会得到另一个代表相同数值的十六进制数字符串:

```
>>> float.hex(3740.0)
'0x1.d380000000000p+11'
```

#### 复数类型的附加方法

`complex` 类型实现了 [`numbers.Complex`](https://docs.python.org/zh-cn/3/library/numbers.html#numbers.Complex) [abstract base class](https://docs.python.org/zh-cn/3/glossary.html#term-abstract-base-class)。 `complex` 还具有以下附加方法。

**classmethod complex.from_number(*x*)**

将数字转换为复数的类方法。

对于一个普通 Python 对象 `x`，`complex.from_number(x)` 会委托给 `x.__complex__()`。 如果 [`__complex__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__complex__) 未定义则将回退至 [`__float__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__float__)。如果 `__float__()` 未定义则将回退至 [`__index__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__index__)。

在 3.14 版本加入.

#### 数字类型的哈希运算

对于可能为不同类型的数字 `x` 和 `y`，要求当 `x == y` 时必定有 `hash(x) == hash(y)` (详情参见 [`__hash__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__hash__) 方法的文档)。为了便于在各种数字类型 (包括 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int), [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float), [`decimal.Decimal`](https://docs.python.org/zh-cn/3/library/decimal.html#decimal.Decimal) 和 [`fractions.Fraction`](https://docs.python.org/zh-cn/3/library/fractions.html#fractions.Fraction)) 上实现并保证效率，Python 对数字类型的哈希运算是基于为任意有理数定义统一的数学函数，因此该运算对 `int` 和 `fractions.Fraction` 的全部实例，以及 `float` 和 `decimal.Decimal` 的全部有限实例均可用。从本质上说，此函数是通过以一个固定质数 `P` 进行 `P` 降模给出的。`P` 的值在 Python 中可以 [`sys.hash_info`](https://docs.python.org/zh-cn/3/library/sys.html#sys.hash_info) 的 [`modulus`](https://docs.python.org/zh-cn/3/library/sys.html#sys.hash_info.modulus) 属性的形式被访问。

目前所用的质数设定，在 C long 为 32 位的机器上 `P = 2**31 - 1` 而在 C long 为 64 位的机器上 `P = 2**61 - 1`。

详细规则如下所述：

- 如果 `x = m / n` 是一个非负的有理数且 `n` 不可被 `P` 整除，则定义 `hash(x)` 为 `m * invmod(n, P) % P`，其中 `invmod(n, P)` 是对 `n` 模 `P` 取反。
- 如果 `x = m / n` 是一个非负的有理数且 `n` 可被 `P` 整除（但 `m` 不能）则 `n` 不能对 `P` 降模，以上规则不适用；在此情况下则定义 `hash(x)` 为常数值 `sys.hash_info.inf`。
- 如果 `x = m / n` 是一个负的有理数则定义 `hash(x)` 为 `-hash(-x)`。如果结果哈希值为 `-1` 则将其替换为 `-2`。
- 特殊值 `sys.hash_info.inf` 和 `-sys.hash_info.inf` 分别用于正无穷或负无穷的哈希值。
- 对于一个 [`complex`](https://docs.python.org/zh-cn/3/builtins/functions.html#complex) 值 `z`，会通过计算 `hash(z.real) + sys.hash_info.imag * hash(z.imag)` 将实部和虚部的哈希值结合起来，并进行降模 `2**sys.hash_info.width` 以使其处于 `range(-2**(sys.hash_info.width - 1), 2**(sys.hash_info.width - 1))` 范围之内。 同样地，如果结果为 `-1` 则将其替换为 `-2`。

为了阐明上述规则，这里有一些等价于内置哈希算法的 Python 代码示例，可用于计算有理数、[`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float) 或 [`complex`](https://docs.python.org/zh-cn/3/builtins/functions.html#complex) 的哈希值:

```
import sys, math

def hash_fraction(m, n):
    """Compute the hash of a rational number m / n.

    Assumes m and n are integers, with n positive.
    Equivalent to hash(fractions.Fraction(m, n)).

    """
    P = sys.hash_info.modulus
    # 移除 P 的公因数。 （如果 m 和 n 互质则不需要。）
    while m % P == n % P == 0:
        m, n = m // P, n // P

    if n % P == 0:
        hash_value = sys.hash_info.inf
    else:
        # 费马小定理: pow(n, P-1, P) 等于 1，
        # 则 pow(n, P-2, P) 等于 n 除以 P 的余数的倒数。
        hash_value = (abs(m) % P) * pow(n, P - 2, P) % P
    if m < 0:
        hash_value = -hash_value
    if hash_value == -1:
        hash_value = -2
    return hash_value

def hash_float(x):
    """Compute the hash of a float x."""

    if math.isnan(x):
        return object.__hash__(x)
    elif math.isinf(x):
        return sys.hash_info.inf if x > 0 else -sys.hash_info.inf
    else:
        return hash_fraction(*x.as_integer_ratio())

def hash_complex(z):
    """Compute the hash of a complex number z."""

    hash_value = hash_float(z.real) + sys.hash_info.imag * hash_float(z.imag)
    # 带正负号的约减求余运算 2**sys.hash_info.width
    M = 2**(sys.hash_info.width - 1)
    hash_value = (hash_value & (M - 1)) - (hash_value & M)
    if hash_value == -1:
        hash_value = -2
    return hash_value
```

### 布尔类型 - [`bool`](https://docs.python.org/zh-cn/3/builtins/functions.html#bool)

代表真值的布尔对象。 [`bool`](https://docs.python.org/zh-cn/3/builtins/functions.html#bool) 类型只有两个常量实例: `True` 和 `False`。

内置函数 [`bool()`](https://docs.python.org/zh-cn/3/builtins/functions.html#bool) 可将任意值转换为布尔值，如果该值可以被解读为逻辑值的话（参见上面的 逻辑值检测 小节）。

对于逻辑运算，请使用 布尔运算符 `and`, `or` 和 `not`。当于两个布尔值应用按位运算符 `&`, `|`, `^` 时，它们将返回一个等价于逻辑运算 "与", "或", "异或" 的布尔值。 但是，更推荐使用逻辑运算符 `and`, `or` 和 `!=` 而不是 `&`, `|` 和 `^`。

自 3.12 版本弃用: 使用按位取反运算符 `~` 已被弃用并将在 Python 3.16 中引发错误。

[`bool`](https://docs.python.org/zh-cn/3/builtins/functions.html#bool) 是 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 的子类 (参见 数字类型 --- int, float, complex)。 在许多数字场景下，`False` 和 `True` 的行为分别与整数 0 和 1 类似。但是，不建议这样使用；请使用 [`int()`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 显式地执行转换。

### 迭代相关的类型

Python 支持在容器中进行迭代的概念。这是通过使用两个单独方法来实现的；它们被用于允许用户自定义类对迭代的支持。 将在下文中详细描述的序列总是支持迭代方法。

#### 可迭代对象

容器对象要提供 [iterable](https://docs.python.org/zh-cn/3/glossary.html#term-iterable) 支持，必须定义一个方法：

**container.__iter__()**

返回一个 [iterator](https://docs.python.org/zh-cn/3/glossary.html#term-iterator) 对象。该对象需要支持下文所述的迭代器协议。 如果容器支持不同的迭代类型，则可以提供额外的方法来专门地请求不同迭代类型的迭代器。 （支持多种迭代形式的对象的例子有同时支持广度优先和深度优先遍历的树结构。）此方法对应于 Python/C API 中 Python 对象类型结构体的 [`tp_iter`](https://docs.python.org/zh-cn/3/c-api/typeobj.html#c.PyTypeObject.tp_iter) 槽位。

#### 迭代器

迭代器对象自身需要支持以下两个方法，它们共同组成了 *迭代器协议*:

**iterator.__iter__()**

返回 [iterator](https://docs.python.org/zh-cn/3/glossary.html#term-iterator) 对象本身。这是同时允许容器和迭代器配合 [`for`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#for) 和 [`in`](https://docs.python.org/zh-cn/3/reference/expressions.html#in) 语句使用所必须的。此方法对应于 Python/C API 中 Python 对象类型结构体的 [`tp_iter`](https://docs.python.org/zh-cn/3/c-api/typeobj.html#c.PyTypeObject.tp_iter) 槽位。

**iterator.__next__()**

从 [iterator](https://docs.python.org/zh-cn/3/glossary.html#term-iterator) 中返回下一项。如果已经没有可返回的项，则会引发 [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration) 异常。此方法对应于 Python/C API 中 Python 对象类型结构体的 [`tp_iternext`](https://docs.python.org/zh-cn/3/c-api/typeobj.html#c.PyTypeObject.tp_iternext) 槽位。

Python 定义了几种迭代器对象以支持对一般和特定序列类型、字典和其他更特别的形式进行迭代。 除了迭代器协议的实现，特定类型的其他性质对迭代操作来说都不重要。

一旦迭代器的 `__next__()` 方法引发了 [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration)，它必须一直对后续调用引发同样的异常。不遵循此行为特性的实现将无法正常使用。

#### 生成器类型

Python 的 [生成器](https://docs.python.org/zh-cn/3/glossary.html#term-generator) -- 或更准确地说，是 [生成器函数](https://docs.python.org/zh-cn/3/glossary.html#term-generator-function) 和 [生成器迭代器](https://docs.python.org/zh-cn/3/glossary.html#term-generator-iterator) -- 提供了一种实现迭代器协议的便捷方式。

包含了一个或多个 [yield 表达式](https://docs.python.org/zh-cn/3/reference/expressions.html#yieldexpr) 的函数就是 [generator function](https://docs.python.org/zh-cn/3/glossary.html#term-generator-function)。 例如:

```
>>> def generator_function():
...     print("generator starting")
...     yield 123
...     print("generator at line 4")
...     yield 456
...     print("generator ending")
```

Generator functions behave as regular [user-defined functions](https://docs.python.org/zh-cn/3/reference/datamodel.html#user-defined-funcs) (for example, they have the same attributes), except that calling a generator function returns a [generator iterator](https://docs.python.org/zh-cn/3/glossary.html#term-generator-iterator):

```
>>> generator_iterator = generator_function()
>>> generator_iterator
<generator object generator_function at ...>
```

The iterator then allows control over the execution of the underlying function. Initially, the function is *suspended*. Execution starts when a *consumer* asks the iterator to produce the next value, for example using the [`next()`](https://docs.python.org/zh-cn/3/builtins/functions.html#next) function (which calls the generator's `__next__()` method). The execution starts at the beginning of the function body and proceeds to the first `yield` expression. The expression after the `yield` keyword is evaluated and returned to the consumer (here, the caller of `next`):

```
>>> first_value = next(generator_iterator)
generator starting
>>> print(first_value)
123
```

At this point, execution of the generator function is *suspended* again. By *suspended*, we mean that all local execution state is retained, including the current bindings of local variables, the "instruction pointer" (index of the `yield` expression at which execution is suspended), the internal evaluation stack, and the state of any exception handling.

When the iterator is asked to produce another value, execution is *resumed*: the function proceeds from the `yield` expression where it was suspended and continues until the next `yield` expression is encountered:

```
>>> second_value = next(generator_iterator)
generator at line 4
>>> print(second_value)
456
```

If the generator function returns before a `yield` expression is encountered (either with a [`return`](https://docs.python.org/zh-cn/3/reference/simple_stmts.html#return) statement, or implicitly at the end of the function), the generator iterator becomes [exhausted](https://docs.python.org/zh-cn/3/glossary.html#term-exhausted). All further attempts to get the next value from it will raise a [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration) exception:

```
>>> third_value = next(generator_iterator)
Traceback (most recent call last):
  ...
StopIteration
>>> third_value = next(generator_iterator)
Traceback (most recent call last):
  ...
StopIteration
```

Commonly, an iterator is consumed via a [`for`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#for) loop, which implicitly calls [`next()`](https://docs.python.org/zh-cn/3/builtins/functions.html#next) repeatedly, and handles [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration):

```
>>> for value in generator_function():
...     print("value from generator:", value)
generator starting
value from generator: 123
generator at line 4
value from generator: 456
generator ending
```

备注

In this example, the `generator_function()` call creates a new iterator with its own local execution state. The exhausted `generator_iterator` from earlier examples is not reused.

生成器函数的一个常见用途是实现自定义可迭代对象的 [`__iter__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__iter__) 方法。例如:

```
>>> class CardDeck:
...     def __iter__(self):
...         yield 'three of clubs'
...         yield 'ace of hearts'

>>> list(CardDeck())
['three of clubs', 'ace of hearts']
```

参见

**[**PEP 255**](https://peps.python.org/pep-0255/) - 简单生成器**

在 Python 中加入生成器和 [`yield`](https://docs.python.org/zh-cn/3/reference/expressions.html#yield) 语句的提议。

##### Generator finalization

If a generator iterator is not resumed before it is destroyed ([garbage collected](https://docs.python.org/zh-cn/3/glossary.html#term-garbage-collection)), its `close()` method will be called, raising a [`GeneratorExit`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#GeneratorExit) at the `yield` expression where the function is suspended. If that `yield` expression is in a [`try`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#try) construct, pending [`finally`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#finally) clauses execute.

CPython 实现细节

In the following example, `iterator` is garbage collected immediately after the `del iterator` statement, triggering the `finally` block:

```
>>> def gen():
...     try:
...         yield 123
...     finally:
...         print('shutting down')
...
>>> iterator = gen()
>>> next(iterator)
123
>>> del iterator
shutting down
```

On non-CPython implementations, or future versions of CPython, garbage collection (and thus printing the message) may happen at any later point, or even not at all.

After `close()` raises `GeneratorExit`, the underlying function must not yield. If it does, [`RuntimeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#RuntimeError) is raised instead of suspending the function:

```
>>> def gen():
...     try:
...         yield 123
...     except GeneratorExit:
...         pass  # ignore the exception
...     yield 456
...
>>> iterator = gen()
>>> next(iterator)
123
>>> iterator.close()
Traceback (most recent call last):
File "<python-input-4>", line 1, in <module>
   iterator.close()
   ~~~~~~~~^^
RuntimeError: generator ignored GeneratorExit
```

##### Generator iterator methods

生成器迭代器实现了 iterator protocol。对其执行迭代操作将驱动底层生成器函数的执行。

**generator.__next__()**

Starts the execution of a generator function or resumes it at the [yield expression](https://docs.python.org/zh-cn/3/reference/expressions.html#yieldexpr) where the function is currently suspended. The `yield` expression (if any) evaluates to `None`. The execution then continues to the next `yield` expression, where the generator is suspended again, and the value of the expression after the `yield` keyword is returned to `__next__()`'s caller. If the generator exits without yielding another value, `__next__()` raises a [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration) exception, signalling that iteration has completed.

该方法通常以隐式方式调用，例如通过 [`for`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#for) 循环或内置的 [`next()`](https://docs.python.org/zh-cn/3/builtins/functions.html#next) 函数。

Generator iterators have a few more methods than generic iterators. These can be used to control the execution of the underlying generator function:

**generator.send(*value*)**

将某个值“发送”到生成器函数中：*value* 参数将作为当前 yield 表达式的结果。

否则，该方法的行为与 `__next__()` 相同：它会恢复底层函数，随后返回下一个产生的值，或抛出 [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration)。

When `send()` is called to start the generator, it must be called with `None` as the argument, because there is no current yield expression that could receive the value.

**generator.throw(*value*)**

**generator.throw(*type*[, *value*[, *traceback*]])**

在生成器当前处于暂停状态的位置抛出异常。

否则，该方法的行为与 `__next__()` 类似：它会恢复底层函数，随后返回下一个被生成的值，或抛出 [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration)。如果生成器函数未能捕获所传递的异常，或抛出了不同的异常，则该异常将传播至调用者。

When `throw()` is called to start the generator, the generator is immediately [exhausted](https://docs.python.org/zh-cn/3/glossary.html#term-exhausted), the underlying function is not executed, and the thrown exception is propagated to `throw()`'s caller.

在典型使用场景下，它在调用时将传入单个参数，即异常实例，类似于使用 [`raise`](https://docs.python.org/zh-cn/3/reference/simple_stmts.html#raise) 关键字的方式。

但是为了向下兼容，也支持第二种签名方式，遵循来自旧版本 Python 的惯例。 *type* 参数应为一个异常类，而 *value* 应为一个异常实例。 如果未提供 *value*，则将调用 *type* 构造器来获取一个实例。 如果提供了 *traceback*，它将被设置到异常上，否则任何存储在 *value* 中的现有 [`__traceback__`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#BaseException.__traceback__) 属性都会被清空。

在 3.12 版本发生变更: 第二个签名 (type[, value[, traceback]]) 已被弃用并可能在未来的 Python 版本中移除。

**generator.close()**

在生成器函数当前处于暂停状态的位置引发 [`GeneratorExit`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#GeneratorExit) 异常（相当于调用 `throw(GeneratorExit)`）。

Then, if the generator function has already exited (due to an exception or normal return), or raises [`GeneratorExit`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#GeneratorExit) (including by not catching the exception), `close()` returns [`None`](https://docs.python.org/zh-cn/3/builtins/constants.html#None). If the generator yields a value, a [`RuntimeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#RuntimeError) is raised. If the generator raises any other exception, it is propagated to the caller. If a generator returns a value upon being closed, that value is returned by `close()`.

当生成器迭代器在退出前被垃圾回收时，`close()` 会自动被调用。

在 3.13 版本发生变更: 如果生成器在关闭时返回某个值，则该值由 `close()` 返回；此前，它返回的是 `None`。

当其中一种生成器方法（`__next__()`、`send()`、`throw()` 或 `close()`）正在执行时，调用其中任意一种方法都会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError) 异常。

参见

**[**PEP 342**](https://peps.python.org/pep-0342/) - 通过增强型生成器实现协程**

The proposal to add `send()`, `throw()` and `close()`, making generators usable as simple coroutines.

##### 异步生成器迭代器

本小节介绍异步生成器迭代器的各个方法，这些方法用于控制异步生成器函数的执行。

**async agen.__anext__()**

返回一个 [可等待对象](https://docs.python.org/zh-cn/3/glossary.html#term-awaitable)；该对象运行时将开始执行异步生成器函数，或在函数当前处于暂停状态的 [yield expression](https://docs.python.org/zh-cn/3/reference/expressions.html#yieldexpr) 处恢复执行。当使用 `__anext__()` 方法恢复异步生成器函数时，当前 yield 表达式在返回的 awaitable 中始终会求值为 [`None`](https://docs.python.org/zh-cn/3/builtins/constants.html#None)；该 awaitable 运行时将继续执行到下一个 yield 表达式。[`yield`](https://docs.python.org/zh-cn/3/reference/expressions.html#yield) 关键字之后的表达式值，即为完成后的协程所抛出的 [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration) 异常的值。如果异步生成器在未再次产生任何值的情况下退出，则该 awaitable 将抛出 [`StopAsyncIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopAsyncIteration) 异常，以此表明异步迭代已完成。

该方法通常由 [`async for`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#async-for) 循环或内置的 [`anext()`](https://docs.python.org/zh-cn/3/builtins/functions.html#anext) 函数隐式调用。

异步生成器-迭代器比通用异步迭代器多提供几种方法，可用于控制底层生成器函数的执行：

**async agen.asend(*value*)**

返回一个可等待对象；当它被运行时，会向底层异步生成器函数“发送”一个值：*value* 参数将成为当前 yield 表达式的结果。

否则，该方法的行为类似于 `__anext__()`：当返回的可等待对象运行时，它会恢复底层函数，随后要么将下一个产生的值作为所抛出的 [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration) 的值返回，要么抛出 [`StopAsyncIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopAsyncIteration)。

当调用 `asend()` 以启动异步生成器时，必须以 [`None`](https://docs.python.org/zh-cn/3/builtins/constants.html#None) 作为参数进行调用，因为不存在能够接收该值的 yield 表达式。

**async agen.athrow(*value*)**

**async agen.athrow(*type*[, *value*[, *traceback*]])**

返回一个可等待对象；当它被运行时，会在底层异步生成器函数当前暂停的位置抛出异常。

否则，该方法的行为类似于 `__anext__()`：当返回的可等待对象运行时，它会恢复底层函数（并抛出异常），随后要么将下一个产生的值作为所抛出 [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration) 的值返回，要么抛出 [`StopAsyncIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopAsyncIteration)。如果底层函数未能捕获所传入的异常，或抛出了不同的异常，那么当可等待对象运行时，该异常将传播给可等待对象的调用者。

当调用 `athrow()` 以启动生成器时，一旦 awaitable 运行（即，随后从 `__anext__()` 获取的结果在运行时会抛出 [`StopAsyncIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopAsyncIteration)），生成器就会退出，且抛出的异常会传递回 awaitable 的调用者。

在典型使用场景下，它在调用时将传入单个参数，即异常实例，类似于使用 [`raise`](https://docs.python.org/zh-cn/3/reference/simple_stmts.html#raise) 关键字的方式。

异常实例会按照与 `generator.throw()` 相同的方式由三个参数创建。

在 3.12 版本发生变更: 第二个签名 (type[, value[, traceback]]) 已被弃用并可能在未来的 Python 版本中移除。

**async agen.aclose()**

返回一个可等待对象；当它被运行时，会在底层异步生成器函数当前挂起的位置抛出 [`GeneratorExit`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#GeneratorExit) （相当于调用 `athrow(GeneratorExit)`）。

If the asynchronous generator function then exits gracefully, is already closed, or raises [`GeneratorExit`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#GeneratorExit) (by not catching the exception), then the returned awaitable will raise a [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration) exception. Awaitables returned by subsequent calls to `__anext__()` or `asend()` will raise a [`StopAsyncIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopAsyncIteration) exception.

如果异步生成器产生了一个值，则可等待对象将抛出 [`RuntimeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#RuntimeError)；如果异步生成器抛出任何其他异常，该异常将传播给可等待对象的调用者。

如果异步生成器因异常或正常退出而已经退出，那么进一步调用 `aclose()` 将返回一个不执行任何操作的可等待对象。

### 序列类型 --- `list`, `tuple`, `range`

有三种基本序列类型：list, tuple 和 range 对象。为处理 二进制数据 和 文本字符串 而特别定制的附加序列类型会在专门的小节中描述。

#### 通用序列操作

大多数序列类型，包括可变类型和不可变类型都支持下表中的操作。 [`collections.abc.Sequence`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Sequence) ABC 被提供用来更容易地在自定义序列类型上正确地实现这些操作。

此表按优先级升序列出了序列操作。在表格中，*s* 和 *t* 是具有相同类型的序列，*n*, *i*, *j* 和 *k* 是整数而 *x* 是任何满足 *s* 所规定的类型和值限制的任意对象。

`in` 和 `not in` 操作具有与比较操作相同的优先级。`+` (拼接) 和 `*` (重复) 操作具有与对应数值运算相同的优先级。 [3]

请参阅 [内置类型操作的时间复杂度](https://docs.python.org/zh-cn/3/builtins/time-complexity.html#time-complexity) 了解各种序列操作的时间成本。

| 运算 | 结果： | 备注 |
| --- | --- | --- |
| `x in s` | 如果 *s* 中的某项等于 *x* 则结果为 `True`，否则为 `False` | (1) |
| `x not in s` | 如果 *s* 中的某项等于 *x* 则结果为 `False`，否则为 `True` | (1) |
| `s + t` | *s* 与 *t* 相拼接 | (6)(7) |
| `s * n` 或 `n * s` | 相当于 *s* 与自身进行 *n* 次拼接 | (2)(7) |
| `s[i]` | *s* 的第 *i* 项，起始为 0 | (3)(8) |
| `s[i:j]` | *s* 从 *i* 到 *j* 的切片 | (3)(4) |
| `s[i:j:k]` | *s* 从 *i* 到 *j* 步长为 *k* 的切片 | (3)(5) |
| `len(s)` | *s* 的长度 |  |
| `min(s)` | *s* 的最小项 |  |
| `max(s)` | *s* 的最大项 |  |

相同类型的序列也支持比较。特别地，tuple 和 list 的比较是通过比较对应元素的字典顺序。 这意味着想要比较结果相等，则每个元素比较结果都必须相等，并且两个序列长度必须相同。 （完整细节请参阅语言参考的 [比较运算](https://docs.python.org/zh-cn/3/reference/expressions.html#comparisons) 部分。）

可变序列的正向和逆向迭代器使用一个索引来访问值。即使底层序列被改变该索引也将持续向前（或向后）步进。迭代器只有在遇到 [`IndexError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#IndexError) 或 [`StopIteration`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#StopIteration) 时才会终结（或是当索引降至零以下）。

备注：

1. 虽然 `in` 和 `not in` 操作在通常情况下仅被用于简单的成员检测，某些专门化序列 (例如 `str`, `bytes` 和 `bytearray`) 也使用它们进行子序列检测:

   ```
   >>> "gg" in "eggs"
   True
   ```
2. 小于 `0` 的 *n* 值会被当作 `0` 来处理 (生成一个与 *s* 同类型的空序列)。请注意序列 *s* 中的项并不会被拷贝；它们会被多次引用。这一点经常会令 Python 编程新手感到困扰；例如:

   ```
   >>> lists = [[]] * 3
   >>> lists
   [[], [], []]
   >>> lists[0].append(3)
   >>> lists
   [[3], [3], [3]]
   ```

   具体的原因在于 `[[]]` 是一个包含了一个空列表的单元素列表，所以 `[[]] * 3` 结果中的三个元素都是对这一个空列表的引用。修改 `lists` 中的任何一个元素实际上都是对这一个空列表的修改。你可以用以下方式创建以不同列表为元素的列表:

   ```
   >>> lists = [[] for i in range(3)]
   >>> lists[0].append(3)
   >>> lists[1].append(5)
   >>> lists[2].append(7)
   >>> lists
   [[3], [5], [7]]
   ```

   进一步的解释可以在 FAQ 条目 [如何创建多维列表？](https://docs.python.org/zh-cn/3/faq/programming.html#faq-multidimensional-list) 中查看。
3. 如果 *i* 或 *j* 为负值，则索引顺序是相对于序列 *s* 的末尾：索引号会被替换为 `len(s) + i` 或 `len(s) + j`。但要注意 `-0` 仍然为 `0`。
4. *s* 的从 *i* 到 *j* 的切片被定义为由索引号 *k* 使得 `i <= k < j` 的条目组成的序列。

   - 如果 *i* 被省略或为 `None`，则使用 `0`。
   - 如果 *j* 被省略或为 `None`，则使用 `len(s)`。
   - 如果 *i* 或 *j* 小于 `-len(s)`，则使用 `0`。
   - 如果 *i* 或 *j* 大于 `len(s)`，则使用 `len(s)`。
   - 如果 *i* 大于等于 *j*，则切片将为空。
5. *s* 从 *i* 到 *j* 步长为 *k* 的切片被定义为所有满足 `0 <= n < (j-i)/k` 的索引号 `x = i + n*k` 的项组成的序列。换句话说，索引号为 `i`, `i+k`, `i+2*k`, `i+3*k`，以此类推，当达到 *j* 时停止 (但一定不包括 *j*)。当 *k* 为正值时，*i* 和 *j* 会被减至不大于 `len(s)`。当 *k* 为负值时，*i* 和 *j* 会被减至不大于 `len(s) - 1`。如果 *i* 或 *j* 被省略或为 `None`，它们会成为“终止”值 (是哪一端的终止值则取决于 *k* 的符号)。请注意，*k* 不可为零。如果 *k* 为 `None`，则当作 `1` 处理。

1. 拼接不可变序列总是会生成新的对象。这意味着通过重复拼接来构建序列的运行时开销将会基于序列总长度的乘方。 想要获得线性的运行时开销，你必须改用下列替代方案之一：

   - 如果拼接 `str` 对象，你可以构建一个列表并在最后使用 `str.join()` 或是写入一个 [`io.StringIO`](https://docs.python.org/zh-cn/3/library/io.html#io.StringIO) 实例并在结束时获取它的值
   - 如果拼接 `bytes` 对象，你可以类似地使用 `bytes.join()` 或 [`io.BytesIO`](https://docs.python.org/zh-cn/3/library/io.html#io.BytesIO)，或者你也可以使用 `bytearray` 对象进行原地拼接。 `bytearray` 对象是可变的，并且具有高效的重分配机制
   - 如果拼接 `tuple` 对象，请改为扩展 `list` 类
   - 对于其它类型，请查看相应的文档
2. 某些序列类型 (例如 `range`) 仅支持遵循特定模式的项序列，因此并不支持序列拼接或重复。
3. 如果 *i* 超出了序列范围则会引发 [`IndexError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#IndexError)。

序列方法

序列类型还支持下列方法：

**sequence.count(*value*, */*)**

返回 *value* 在 *sequence* 中出现的总次数。

**sequence.index(*value*[, *start*[, *stop*]])**

返回 *value* 在 *sequence* 中首次出现所在的索引号。

如果 *value* 不存在于 *sequence* 中则会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。

*start* 或 *stop* 参数允许对序列的一部分进行高效搜索，从 *start* 开始到 *stop* 结束。这大致等价于 `start + sequence[start:stop].index(value)`，但不会拷贝任何数据。

小心

不是所有序列都支持传入 *start* 和 *stop* 参数。

#### 不可变序列类型

不可变序列类型普遍实现而可变序列类型未实现的唯一操作就是对 [`hash()`](https://docs.python.org/zh-cn/3/builtins/functions.html#hash) 内置函数的支持。

这种支持允许不可变类型，例如 `tuple` 实例被用作 `dict` 键，以及存储在 `set` 和 `frozenset` 实例中。

尝试对包含有不可哈希值的不可变序列进行哈希运算将会导致 [`TypeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#TypeError)。

#### 可变序列类型

以下表格中的操作是在可变序列类型上定义的。 [`collections.abc.MutableSequence`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.MutableSequence) ABC 被提供用来更容易地在自定义序列类型上正确实现这些操作。

表格中的 *s* 是可变序列类型的实例，*t* 是任意可迭代对象，而 *x* 是符合对 *s* 所规定类型与值限制的任何对象 (例如，`bytearray` 仅接受满足 `0 <= x <= 255` 值限制的整数)。

| 运算 | 结果： | 备注 |
| --- | --- | --- |
| `s[i] = x` | 将 *s* 的第 *i* 项替换为 *x* |  |
| `del s[i]` | 移除 *s* 的 *i* 号项。 |  |
| `s[i:j] = t` | 将 *s* 从 *i* 到 *j* 的切片替换为可迭代对象 *t* 的内容 |  |
| `del s[i:j]` | 从列表中移除切片 `s[i:j]` 的元素（等同于执行 `s[i:j] = []` 操作） |  |
| `s[i:j:k] = t` | 将 `s[i:j:k]` 的元素替换为 *t* 的元素 | (1) |
| `del s[i:j:k]` | 从列表中移除 `s[i:j:k]` 的元素 |  |
| `s += t` | 用 *t* 的内容扩展 *s* (基本上等同于 `s[len(s):len(s)] = t`) |  |
| `s *= n` | 使用 *s* 的内容重复 *n* 次来对其进行更新 | (2) |

备注：

1. 如果 *k* 不等于 `1`，则 *t* 必须与它所替换的切片具有相同的长度。
2. *n* 值为一个整数，或是一个实现了 [`__index__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__index__) 的对象。 *n* 值为零或负数将清空序列。 序列中的项不会被拷贝；它们会被多次引用，正如 通用序列操作 中有关 `s * n` 的说明。

可变序列方法

可变序列类型还支持下列方法：

**sequence.append(*value*, */*)**

将 *value* 添加到序列的末尾。 这等价于 `seq[len(seq):len(seq)] = [value]` 的写法。

**sequence.clear()**

在 3.3 版本加入.

移除 *sequence* 中的所有条目。这等价于 `del sequence[:]`。

**sequence.copy()**

在 3.3 版本加入.

创建 *sequence* 的浅拷贝。这等价于 `sequence[:]`。

提示

`copy()` 方法不是 [`MutableSequence`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.MutableSequence) [`ABC`](https://docs.python.org/zh-cn/3/library/abc.html#abc.ABC) 的一部分，但大多数实体可变序列类型都提供此方法。

**sequence.extend(*iterable*, */*)**

使用 *iterable* 的内容扩展 *sequence*。大体上，这与 `seq[len(seq):len(seq)] = iterable` 相同。

**sequence.insert(*index*, *value*, */*)**

将 *value* 在给定的 *index* 位置插入到 *sequence* 中。这等价于 `sequence[index:index] = [value]`.

**sequence.pop(*index=-1*, */*)**

提取位于 *index* 上的条目并从 *sequence* 中将其移除。 在默认情况下，将移除并返回 *sequence* 中的最后一个条目。

**sequence.remove(*value*, */*)**

从 *sequence* 中移除满足 `sequence[i] == value` 的第一个条目。

如果 *value* 不存在于 *sequence* 中则会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。

**sequence.reverse()**

原地反转 *sequence* 的条目。此方法会在反转大尺寸序列时保持空间经济性。为提醒用户此操作是通过间接影响进行的，它的返回值为 `None`.

#### 列表

列表是可变序列，通常用于存放同类项目的集合（其中精确的相似程度将根据应用而变化）。

**class list(*iterable=()*, */*)**

可以用多种方式构建列表：

- 使用一对方括号来表示空列表: `[]`
- 使用方括号，其中的项以逗号分隔: `[a]`, `[a, b, c]`
- 使用列表推导式: `[x for x in iterable]`
- 使用类型的构造器: `list()` 或 `list(iterable)`

构造器将构造一个列表，其中的项与 *iterable* 中的项具有相同的的值与顺序。 *iterable* 可以是序列、支持迭代的容器或其它可迭代对象。 如果 *iterable* 已经是一个列表，将创建并返回其副本，类似于 `iterable[:]`。例如，`list('abc')` 返回 `['a', 'b', 'c']` 而 `list( (1, 2, 3) )` 返回 `[1, 2, 3]`。 如果没有给出参数，构造器将创建一个空列表 `[]`。

其它许多操作也会产生列表，包括 [`sorted()`](https://docs.python.org/zh-cn/3/builtins/functions.html#sorted) 内置函数。

列表是对应其条目类型的 [泛型](https://docs.python.org/zh-cn/3/library/typing.html#generics) 对象。

列表实现了所有 一般 和 可变 序列的操作。 列表还额外提供了以下方法：

**sort(***, *key=None*, *reverse=False*)**

此方法会对列表进行原地排序，只使用 `<` 来进行各项间比较。异常不会被屏蔽 —— 如果有任何比较操作失败，整个排序操作将失败（而列表可能会处于被部分修改的状态）。

`sort()` 接受两个仅限以关键字形式传入的参数 ([仅限关键字参数](https://docs.python.org/zh-cn/3/glossary.html#keyword-only-parameter)):

*key* 指定带有一个参数的函数，用于从每个列表元素中提取比较键 (例如 `key=str.lower`)。 对应于列表中每一项的键会被计算一次，然后在整个排序过程中使用。默认值 `None` 表示直接对列表项排序而不计算一个单独的键值。

可以使用 [`functools.cmp_to_key()`](https://docs.python.org/zh-cn/3/library/functools.html#functools.cmp_to_key) 将 2.x 风格的 *cmp* 函数转换为 *key* 函数。

*reverse* 为一个布尔值。如果设为 `True`，则每个列表元素将按反向顺序比较进行排序。

当排序大尺寸序列时此方法会原地修改该序列以保证空间经济性。为提醒用户此操作是通过间接影响进行的，它并不会返回排序后的序列（请使用 [`sorted()`](https://docs.python.org/zh-cn/3/builtins/functions.html#sorted) 显式地请求一个新的已排序列表实例）。

`sort()` 方法确保是稳定的。如果一个排序确保不会改变比较结果相等的元素的相对顺序就称其为稳定的 --- 这有利于进行多重排序（例如先按部门、再按薪级排序）。

有关排序示例和简要排序教程，请参阅 [Sorting techniques](https://docs.python.org/zh-cn/3/howto/sorting.html#sortinghowto)。

在一个列表被排序期间，尝试改变甚至进行检测也会造成未定义的影响。Python 的 C 实现会在排序期间将列表显示为空，如果发现列表在排序期间被改变将会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。

参见

有关 `list` 对象的线程安全性保证的详情，请参阅 [列表对象的线程安全性](https://docs.python.org/zh-cn/3/builtins/threadsafety.html#thread-safety-list)。

#### 元组

元组是不可变序列，通常用于储存异构数据的多项集（例如由 [`enumerate()`](https://docs.python.org/zh-cn/3/builtins/functions.html#enumerate) 内置函数所产生的二元组）。 元组也被用于需要同构数据的不可变序列的情况（例如允许存储到 `set` 或 `dict` 的实例）。

**class tuple(*iterable=()*, */*)**

可以用多种方式构建元组：

- 使用一对圆括号来表示空元组: `()`
- 使用一个后缀的逗号来表示单元组: `a,` 或 `(a,)`
- 使用以逗号分隔的多个项: `a, b, c` 或 `(a, b, c)`
- 使用内置的 `tuple()`: `tuple()` 或 `tuple(iterable)`

构造器将构造一个元组，其中的项与 *iterable* 中的项具有相同的值与顺序。 *iterable* 可以是序列、支持迭代的容器或其他可迭代对象。 如果 *iterable* 已经是一个元组，会不加改变地将其返回。例如，`tuple('abc')` 返回 `('a', 'b', 'c')` 而 `tuple( [1, 2, 3] )` 返回 `(1, 2, 3)`。如果没有给出参数，构造器将创建一个空元组 `()`。

请注意决定生成元组的其实是逗号而不是圆括号。圆括号只是可选的，生成空元组或需要避免语法歧义的情况除外。例如，`f(a, b, c)` 是在调用函数时附带三个参数，而 `f((a, b, c))` 则是在调用函数时附带一个三元组。

元组实现了所有 一般 序列的操作。

元组是与其内容类型对应的 [泛型](https://docs.python.org/zh-cn/3/library/typing.html#generics) 对象。 要了解详情，请参阅 [关于对元组标注的类型文档](https://docs.python.org/zh-cn/3/library/typing.html#annotating-tuples)。

对于通过名称访问相比通过索引访问更清晰的异构数据多项集，[`collections.namedtuple()`](https://docs.python.org/zh-cn/3/library/collections.html#collections.namedtuple) 可能是比简单元组对象更为合适的选择。

#### range 对象

`range` 类型表示不可变的数字序列，通常用于在 [`for`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#for) 循环中循环指定的次数。

**class range(*stop*, */*)**

**class range(*start*, *stop*, *step=1*, */*)**

range 构造器的参数必须为整数（可以是内置的 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 或任何实现了 [`__index__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__index__) 特殊方法的对象）。如果省略 *step* 参数，则默认为 `1`。如果省略 *start* 参数，则默认为 `0`。如果 *step* 为零，则会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。

如果 *step* 为正值，确定 range `r` 内容的公式为 `r[i] = start + step*i` 其中 `i >= 0` 且 `r[i] < stop`。

如果 *step* 为负值，确定 range 内容的公式仍然为 `r[i] = start + step*i`，但限制条件改为 `i >= 0` 且 `r[i] > stop`.

如果 `r[0]` 不符合值的限制条件，则该 range 对象为空。range 对象确实支持负索引，但是会将其解读为从正索引所确定的序列的末尾开始索引。

元素绝对值大于 [`sys.maxsize`](https://docs.python.org/zh-cn/3/library/sys.html#sys.maxsize) 的 range 对象是被允许的，但某些特性 (例如 [`len()`](https://docs.python.org/zh-cn/3/builtins/functions.html#len)) 可能引发 [`OverflowError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#OverflowError).

一些 range 对象的例子:

```
>>> list(range(10))
[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
>>> list(range(1, 11))
[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
>>> list(range(0, 30, 5))
[0, 5, 10, 15, 20, 25]
>>> list(range(0, 10, 3))
[0, 3, 6, 9]
>>> list(range(0, -10, -1))
[0, -1, -2, -3, -4, -5, -6, -7, -8, -9]
>>> list(range(0))
[]
>>> list(range(1, 0))
[]
```

range 对象实现了 一般 序列的所有操作，但拼接和重复除外（这是由于 range 对象只能表示符合严格模式的序列，而重复和拼接通常都会违反这样的模式）。

**start**

*start* 形参的值 (如果该形参未提供则为 `0`)

**stop**

*stop* 形参的值

**step**

*step* 形参的值 (如果该形参未提供则为 `1`)

`range` 类型相比常规 `list` 或 `tuple` 的优势在于一个 `range` 对象总是占用固定数量的（较小）内存，不论其所表示的范围有多大（因为它只保存了 `start`, `stop` 和 `step` 值，并会根据需要计算具体单项或子范围的值）。

range 对象实现了 [`collections.abc.Sequence`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Sequence) ABC，提供如包含检测、元素索引查找、切片等特性，并支持负索引 (参见 序列类型 --- list, tuple, range):

```
>>> r = range(0, 20, 2)
>>> r
range(0, 20, 2)
>>> 11 in r
False
>>> 10 in r
True
>>> r.index(10)
5
>>> r[5]
10
>>> r[:5]
range(0, 10, 2)
>>> r[-1]
18
```

使用 `==` 和 `!=` 检测 range 对象是否相等是将其作为序列来比较。也就是说，如果两个 range 对象表示相同的值序列就认为它们是相等的。 （请注意比较结果相等的两个 range 对象可能会具有不同的 `start`, `stop` 和 `step` 属性，例如 `range(0) == range(2, 1, 3)` 而 `range(0, 3, 2) == range(0, 4, 2)`。）

在 3.2 版本发生变更: 实现 Sequence ABC。支持切片和负数索引。使用 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 对象在固定时间内进行成员检测，而不是逐一迭代所有项。

在 3.3 版本发生变更: 定义 '==' 和 '!=' 以根据 range 对象所定义的值序列来进行比较（而不是根据对象的标识）。

增加了 `start`, `stop` 和 `step` 属性。

参见

- [linspace recipe](https://code.activestate.com/recipes/579000-equally-spaced-numbers-linspace/) 演示了如何实现一个惰性求值版本的适合浮点数应用的 range 对象。

### 文本和二进制序列类型方法摘要

下表按类别总结了文本和二进制序列类型方法。

| 类别 | `str` 方法 | `bytes` 和 `bytearray` 方法 |  |  |
| --- | --- | --- | --- | --- |
| 格式化 | `str.format()` |  |  |  |
| `str.format_map()` |  |  |  |  |
| [f-字符串](https://docs.python.org/zh-cn/3/reference/lexical_analysis.html#f-strings) |  |  |  |  |
| printf 风格的字符串格式化 | printf 风格的字节串格式化 |  |  |  |
| 搜索和替换 | `str.find()` | `str.rfind()` | `bytes.find()` | `bytes.rfind()` |
| `str.index()` | `str.rindex()` | `bytes.index()` | `bytes.rindex()` |  |
| `str.startswith()` | `bytes.startswith()` |  |  |  |
| `str.endswith()` | `bytes.endswith()` |  |  |  |
| `str.count()` | `bytes.count()` |  |  |  |
| `str.replace()` | `bytes.replace()` |  |  |  |
| 拆分与合并 | `str.split()` | `str.rsplit()` | `bytes.split()` | `bytes.rsplit()` |
| `str.splitlines()` | `bytes.splitlines()` |  |  |  |
| `str.partition()` | `bytes.partition()` |  |  |  |
| `str.rpartition()` | `bytes.rpartition()` |  |  |  |
| `str.join()` | `bytes.join()` |  |  |  |
| 字符串分类 | `str.isalpha()` | `bytes.isalpha()` |  |  |
| `str.isdecimal()` |  |  |  |  |
| `str.isdigit()` | `bytes.isdigit()` |  |  |  |
| `str.isnumeric()` |  |  |  |  |
| `str.isalnum()` | `bytes.isalnum()` |  |  |  |
| `str.isidentifier()` |  |  |  |  |
| `str.islower()` | `bytes.islower()` |  |  |  |
| `str.isupper()` | `bytes.isupper()` |  |  |  |
| `str.istitle()` | `bytes.istitle()` |  |  |  |
| `str.isspace()` | `bytes.isspace()` |  |  |  |
| `str.isprintable()` |  |  |  |  |
| 大小写操作 | `str.lower()` | `bytes.lower()` |  |  |
| `str.upper()` | `bytes.upper()` |  |  |  |
| `str.casefold()` |  |  |  |  |
| `str.capitalize()` | `bytes.capitalize()` |  |  |  |
| `str.title()` | `bytes.title()` |  |  |  |
| `str.swapcase()` | `bytes.swapcase()` |  |  |  |
| 填充与去除 | `str.ljust()` | `str.rjust()` | `bytes.ljust()` | `bytes.rjust()` |
| `str.center()` | `bytes.center()` |  |  |  |
| `str.expandtabs()` | `bytes.expandtabs()` |  |  |  |
| `str.strip()` | `bytes.strip()` |  |  |  |
| `str.lstrip()` | `str.rstrip()` | `bytes.lstrip()` | `bytes.rstrip()` |  |
| `str.removeprefix()` | `bytes.removeprefix()` |  |  |  |
| `str.removesuffix()` | `bytes.removesuffix()` |  |  |  |
| 转写和编码格式 | `str.translate()` | `bytes.translate()` |  |  |
| `str.maketrans()` | `bytes.maketrans()` |  |  |  |
| `str.encode()` |  |  |  |  |
|  | `bytes.decode()` |  |  |  |

### 文本序列类型 --- `str`

在 Python 中处理文本数据是使用 `str` 对象，也称为 *字符串*。字符串是由 Unicode 码位构成的不可变 序列。字符串字面值有多种不同的写法：

- 单引号: `'允许包含有 "双" 引号'`
- 双引号: `"允许嵌入 '单' 引号"`
- 三重引号: `'''三重单引号'''`, `"""三重双引号"""`

使用三重引号的字符串可以跨越多行 —— 其中所有的空白字符都将包含在该字符串字面值中。

作为单一表达式组成部分，之间只由空格分隔的多个字符串字面值会被隐式地转换为单个字符串字面值。 也就是说，`("spam " "eggs") == "spam eggs"`。

请参阅 [字符串与字节串字面量](https://docs.python.org/zh-cn/3/reference/lexical_analysis.html#strings) 了解有关各种字符串字面值形式的更多信息，包括所支持的 [转义序列](https://docs.python.org/zh-cn/3/reference/lexical_analysis.html#escape-sequences)，以及禁用大多数转义序列处理的 `r` ("raw") 前缀。

字符串也可以通过使用 `str` 构造器从其他对象创建。

由于不存在单独的“字符”类型，对字符串做索引操作将产生一个长度为 1 的字符串。也就是说，对于一个非空字符串 *s*, `s[0] == s[0:1]`。

不存在可变的字符串类型，但是 `str.join()` 或 [`io.StringIO`](https://docs.python.org/zh-cn/3/library/io.html#io.StringIO) 可以被用来根据多个片段高效率地构建字符串。

在 3.3 版本发生变更: 为了与 Python 2 系列的向下兼容，再次允许字符串字面值使用 `u` 前缀。它对字符串字面值的含义没有影响，并且不能与 `r` 前缀同时出现。

**class str(***, *encoding='utf-8'*, *errors='strict'*)**

**class str(*object*)**

**class str(*object*, *encoding*, *errors='strict'*)**

**class str(*object*, ***, *errors*)**

返回 *object* 的 字符串 版本。如果未提供 *object* 则返回空字符串。在其他情况下 `str()` 的行为取决于 *encoding* 或 *errors* 是否有给出，具体见下。

如果 *encoding* 或 *errors* 均未给出，则 `str(object)` 将返回 [`type(object).__str__(object)`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__str__)，这是 *object* 的“非正式”而适合显示的字符串表示形式。对于字符串对象，这就是该字符串本身。如果 *object* 没有 `__str__()` 方法，则 `str()` 将回退为返回 [`repr(object)`](https://docs.python.org/zh-cn/3/builtins/functions.html#repr)。

如果 *encoding* 或 *errors* 至少给出其中之一，则 *object* 应该是一个 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) (例如 `bytes` 或 `bytearray`)。在此情况下，如果 *object* 是一个 `bytes` (或 `bytearray`) 对象，则 `str(bytes, encoding, errors)` 等价于 `bytes.decode(encoding, errors)`。否则的话，会在调用 `bytes.decode()` 之前获取缓冲区对象下层的 bytes 对象。请参阅 二进制序列类型 --- bytes, bytearray, memoryview 与 [缓冲协议](https://docs.python.org/zh-cn/3/c-api/buffer.html#bufferobjects) 了解有关缓冲区对象的信息。

将一个 `bytes` 对象传入 `str()` 而不给出 *encoding* 或 *errors* 参数的操作属于第一种情况， 将返回非正式的字符串表示（另请参阅 Python 的 [`-b`](https://docs.python.org/zh-cn/3/using/cmdline.html#cmdoption-b) 命令行选项）。例如:

```
>>> str(b'Zoot!')
"b'Zoot!'"
```

有关 `str` 类及其方法的更多信息，请参阅下面的 文本序列类型 --- str 和 字符串的方法 小节。 要输出格式化字符串，请参阅 [f-字符串](https://docs.python.org/zh-cn/3/reference/lexical_analysis.html#f-strings) 和 [格式字符串语法](https://docs.python.org/zh-cn/3/library/string.html#formatstrings) 小节。此外还可以参阅 [文本处理服务](https://docs.python.org/zh-cn/3/library/text.html#stringservices) 小节。

#### 字符串的方法

字符串实现了所有 一般 序列的操作，还额外提供了以下列出的一些附加方法。

字符串还支持两种字符串格式化样式，一种提供了很大程度的灵活性和可定制性 (参阅 `str.format()`, [格式字符串语法](https://docs.python.org/zh-cn/3/library/string.html#formatstrings) 和 [自定义字符串格式化](https://docs.python.org/zh-cn/3/library/string.html#string-formatting)) 而另一种是基于 C `printf` 样式的格式化，它可处理的类型范围较窄，并且更难以正确使用，但对于它可处理的情况往往会更为快速 (printf 风格的字符串格式化).

标准库的 [文本处理服务](https://docs.python.org/zh-cn/3/library/text.html#textservices) 部分涵盖了许多其他模块，提供各种文本相关工具（例如包含于 [`re`](https://docs.python.org/zh-cn/3/library/re.html#module-re) 模块中的正则表达式支持）。

**str.capitalize()**

返回一个字符串副本，使其第一个字符为大写，其余字符均为小写。例如：

```
>>> 'PYTHON IS AMAZING'.capitalize()
'Python is amazing'
>>> 'ǋemačka starts With a non-ASCII digraph'.capitalize()
'ǋemačka starts with a non-ascii digraph'
```

另请参阅 `title()`。

在 3.8 版本发生变更: 第一个字符现在被放入了 titlecase 而不是 uppercase。这意味着复合字母类字符将只有首个字母改为大写，而再不是全部字符大写。

**str.casefold()**

返回原字符串消除大小写的副本。消除大小写的字符串可用于忽略大小写的匹配。

消除大小写类似于转为小写但是更为彻底因为它会移除字符串中的所有大小写变化形式。 例如，德语小写字母 `'ß'` 相当于 `"ss"`。 由于它已经是小写了，`lower()` 不会对 `'ß'` 做改变；而 `casefold()` 会将其转为 `"ss"`。 例如：

```
>>> 'straße'.lower()
'straße'
>>> 'straße'.casefold()
'strasse'
```

大小写折叠算法在 [Unicode 标准 3.13.3 'Default Case Folding' 中描述](https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-3/#G53253)。

在 3.3 版本加入.

**str.center(*width*, *fillchar=' '*, */*)**

返回长度为 *width* 的居中字符串。使用指定的 *fillchar* 填充空位（默认为 ASCII 空格）。如果 *width* 小于等于 `len(s)` 则返回原字符串。例如:

```
>>> 'Python'.center(10)
'  Python  '
>>> 'Python'.center(10, '-')
'--Python--'
>>> 'Python'.center(4)
'Python'
```

**str.count(*sub*[, *start*[, *end*]])**

返回子字符串 *sub* 在 [*start*, *end*] 范围内非重叠出现的次数。可选参数 *start* 与 *end* 会被解读为切片表示法。

如果 *sub* 为空，则返回字符之间的空字符串数，即字符串的长度加一。例如:

```
>>> 'spam, spam, spam'.count('spam')
3
>>> 'spam, spam, spam'.count('spam', 5)
2
>>> 'spam, spam, spam'.count('spam', 5, 10)
1
>>> 'spam, spam, spam'.count('eggs')
0
>>> 'spam, spam, spam'.count('')
17
```

**str.encode(*encoding='utf-8'*, *errors='strict'*)**

返回编码为 `bytes` 的字符串。

*encoding* 默认为 `'utf-8'`；请参阅 [标准编码](https://docs.python.org/zh-cn/3/library/codecs.html#standard-encodings) 了解其他可能的值。

*errors* 控制如何处理编码错误。如为 `'strict'` (默认值)，则会引发 [`UnicodeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#UnicodeError)。其他可能的值有 `'ignore'`, `'replace'`, `'xmlcharrefreplace'`, `'backslashreplace'` 以及通过 [`codecs.register_error()`](https://docs.python.org/zh-cn/3/library/codecs.html#codecs.register_error) 注册的任何其他名称。请参阅 [错误处理方案](https://docs.python.org/zh-cn/3/library/codecs.html#error-handlers) 了解详情。

出于性能原因，*errors* 的值不会被执行有效性检查除非真的发生了编码错误、启用了 [Python 开发模式](https://docs.python.org/zh-cn/3/library/devmode.html#devmode) 或是使用了 [调试编译版](https://docs.python.org/zh-cn/3/using/configure.html#debug-build)。例如:

```
>>> encoded_str_to_bytes = 'Python'.encode()
>>> type(encoded_str_to_bytes)
<class 'bytes'>
>>> encoded_str_to_bytes
b'Python'
```

在 3.1 版本发生变更: 加入了对关键字参数的支持。

在 3.9 版本发生变更: 现在会在 [Python 开发模式](https://docs.python.org/zh-cn/3/library/devmode.html#devmode) 和 [调试模式](https://docs.python.org/zh-cn/3/using/configure.html#debug-build) 下检查 *errors* 参数的值。

**str.endswith(*suffix*[, *start*[, *end*]])**

如果字符串以指定的 *suffix* 结束则返回 `True`，否则返回 `False`。 *suffix* 也可以是一个由供查找的后缀组成的元组。如果有可选项 *start*，测试将从该位置开始。如果有可选项 *end*，将在该位置停止比较。使用 *start* 和 *end* 等价于 `str[start:end].endswith(suffix)`。例如:

```
>>> 'Python'.endswith('on')
True
>>> 'a tuple of suffixes'.endswith(('at', 'in'))
False
>>> 'a tuple of suffixes'.endswith(('at', 'es'))
True
>>> 'Python is amazing'.endswith('is', 0, 9)
True
```

另请参阅 `startswith()` 和 `removesuffix()`。

**str.expandtabs(*tabsize=8*)**

返回字符串的副本，其中所有的制表符会由一个或多个空格替换，具体取决于当前列位置和给定的制表符宽度。每 *tabsize* 个字符设为一个制表位（默认值 8 时设定的制表位在列 0, 8, 16 依次类推）。要展开字符串，当前列将被设为零并逐一检查字符串中的每个字符。如果字符为制表符 (`\\t`)，则会在结果中插入一个或多个空格符，直到当前列等于下一个制表位。 （制表符本身不会被复制。）如果字符为换行符 (`\\n`) 或回车符 (`\\r`)，它会被复制并将当前列重设为零。任何其他字符会被不加修改地复制并将当前列加一，不论该字符在被打印时会如何显示。例如:

```
>>> '01\t012\t0123\t01234'.expandtabs()
'01      012     0123    01234'
>>> '01\t012\t0123\t01234'.expandtabs(4)
'01  012 0123    01234'
>>> print('01\t012\n0123\t01234'.expandtabs(4))
01  012
0123    01234
```

**str.find(*sub*[, *start*[, *end*]])**

返回子字符串 *sub* 在 `s[start:end]` 切片内被找到的最小索引。可选参数 *start* 与 *end* 会被解读为切片表示法。如果 *sub* 未被找到则返回 `-1`。例如:

```
>>> 'spam, spam, spam'.find('sp')
0
>>> 'spam, spam, spam'.find('sp', 5)
6
```

另请参阅 `rfind()` 和 `index()`。

备注

`find()` 方法应该只在你需要知道 *sub* 所在位置时使用。要检查 *sub* 是否为子字符串，请使用 [`in`](https://docs.python.org/zh-cn/3/reference/expressions.html#in) 操作符:

```
>>> 'Py' in 'Python'
True
```

**str.format(**args*, ***kwargs*)**

Perform a string formatting operation. The string on which this method is called can contain literal text or replacement fields delimited by braces `{}`. Each replacement field refers to a positional argument (numbered explicitly or automatically) or a keyword argument. Returns a copy of the string where each replacement field is replaced with the string value of the corresponding argument. For example:

```
>>> "The sum of {} + {} is {}".format(1, 2, 1+2)
'The sum of 1 + 2 is 3'
>>> "{1} expects the {0} Inquisition!".format("Spanish", "Nobody")
'Nobody expects the Spanish Inquisition!'
>>> "The sum of {a} + {b} is {answer}".format(answer=1+2, a=1, b=2)
'The sum of 1 + 2 is 3'
```

请参阅 [格式字符串语法](https://docs.python.org/zh-cn/3/library/string.html#formatstrings) 了解有关可以在格式字符串中指定的各种格式选项的说明。

备注

当使用 `n` 类型 (例如: `'{:n}'.format(1234)`) 来格式化数字 ([`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int), [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float), [`complex`](https://docs.python.org/zh-cn/3/builtins/functions.html#complex), [`decimal.Decimal`](https://docs.python.org/zh-cn/3/library/decimal.html#decimal.Decimal) 及其子类) 的时候，该函数会临时性地将 `LC_CTYPE` 区域设置为 `LC_NUMERIC` 区域以解码 `localeconv()` 的 `decimal_point` 和 `thousands_sep` 字段，如果它们是非 ASCII 字符或长度超过 1 字节的话，并且 `LC_NUMERIC` 区域会与 `LC_CTYPE` 区域不一致。这个临时更改会影响其他线程。

在 3.7 版本发生变更: 当使用 `n` 类型格式化数字时，该函数在某些情况下会临时性地将 `LC_CTYPE` 区域设置为 `LC_NUMERIC` 区域。

**str.format_map(*mapping*, */*)**

类似于 `str.format(**mapping)`，不同之处在于 `mapping` 会被直接使用而不是复制到一个 `dict`。适宜使用此方法的一个例子是当 `mapping` 为 dict 的子类的情况：

```
>>> class Default(dict):
...     def __missing__(self, key):
...         return key
...
>>> '{name} was born in {country}'.format_map(Default(name='Guido'))
'Guido was born in country'
```

在 3.2 版本加入.

**str.index(*sub*[, *start*[, *end*]])**

类似于 `find()`，但在找不到子串时会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。例如：

```
>>> 'spam, spam, spam'.index('spam')
0
>>> 'spam, spam, spam'.index('eggs')
Traceback (most recent call last):
  File "<python-input-0>", line 1, in <module>
    'spam, spam, spam'.index('eggs')
    ~~~~~~~~~~~~~~~~~~~~~~~~^^^^^^^^
ValueError: substring not found
```

另请参阅 `rindex()`。

**str.isalnum()**

如果字符串中的所有字符都是字母数字类且至少有一个字符则返回 `True`，否则返回 `False`。 某个字符 `c` 当以下方法之一返回 `True` 时就属于字母数字类: `c.isalpha()`, `c.isdecimal()`, `c.isdigit()` 或 `c.isnumeric()`。 例如：. For example:

```
>>> 'abc123'.isalnum()
True
>>> 'abc123!@#'.isalnum()
False
>>> ''.isalnum()
False
>>> ' '.isalnum()
False
```

**str.isalpha()**

如果字符串中的所有字符均为字母字符且至少包含一个字符，则返回 `True`；否则返回 `False`。字母字符是指 Unicode 字符数据库中定义为“Letter”的字符，即其通用类别属性为“Lm”、“Lt”、“Lu”、“Ll”或“Lo”的字符。请注意，这与 [Alphabetic property defined in section 4.10 'Letters, Alphabetic, and Ideographic' of the Unicode Standard](https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-4/#G91002) 不同。例如：

```
>>> 'Letters and spaces'.isalpha()
False
>>> 'LettersOnly'.isalpha()
True
>>> 'µ'.isalpha()  # 非 ASCII 字符也可能为字母类
True
```

参见 [Unicode 属性](https://docs.python.org/zh-cn/3/howto/unicode.html#unicode-properties)。

**str.isascii()**

如果字符串为空或字符串中的所有字符均为 ASCII 则返回 `True`，否则返回 `False`。ASCII 字符的码点范围是 U+0000-U+007F。例如：

```
>>> 'ASCII characters'.isascii()
True
>>> 'µ'.isascii()
False
```

在 3.7 版本加入.

**str.isdecimal()**

如果字符串中的所有字符都是十进制数码字符且至少有一个字符则返回 `True`，否则返回 `False`。十进制数码字符指那些可以用于组成以 10 为基数的数字的字符，如 U+0660, ARABIC-INDIC DIGIT ZERO。正式地说十进制数码字符就是属于 Unicode 通用类别 的字符。例如：

```
>>> '0123456789'.isdecimal()
True
>>> '٠١٢٣٤٥٦٧٨٩'.isdecimal() # 阿拉伯 - 印度数字零至九\nTrue
>>> 'alphabetic'.isdecimal()
False
```

**str.isdigit()**

如果字符串中的所有字符都是数字且至少有一个字符，则返回 `True`，否则返回 `False`。 数字包括十进制字符和需要特殊处理的数字，如兼容性上标数字。 这涵盖了无法用于构成 10 进制数的数字，如 [佉卢文数字](https://en.wikipedia.org/wiki/Kharosthi#Numerals)。 严格地讲，数字是指属性值为 Numeric_Type=Digit 或 Numeric_Type=Decimal 的字符。

例如：

```
>>> '0123456789'.isdigit()
True
>>> '٠١٢٣٤٥٦٧٨٩'.isdigit()  # 阿拉伯-印度数字零至九
True
>>> '⅕'.isdigit()  # 五分之一的通俗写法
False
>>> '²'.isdecimal(), '²'.isdigit(),  '²'.isnumeric()
(False, True, True)
```

另请参阅 `isdecimal()` 和 `isnumeric()`。

**str.isidentifier()**

如果字符串是有效的标识符，返回 `True`，依据语言定义， [名称（标识符和关键字）](https://docs.python.org/zh-cn/3/reference/lexical_analysis.html#identifiers) 节。

[`keyword.iskeyword()`](https://docs.python.org/zh-cn/3/library/keyword.html#keyword.iskeyword) 可被用来测试字符串 `s` 是否为保留的标识符，如 [`def`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#def) 和 [`class`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#class).

示例：

```
>>> from keyword import iskeyword

>>> 'hello'.isidentifier(), iskeyword('hello')
(True, False)
>>> 'def'.isidentifier(), iskeyword('def')
(True, True)
```

**str.islower()**

如果字符串中至少有一个区分大小写的字符 [4] 且此类字符均为小写则返回 `True`，否则返回 `False`。

例如：

```
>>> 'banana'.islower()
True
>>> 'BANANA'.islower()
False
>>> 'baNana'.islower()
False
>>> ' '.islower()
False
>>> ''.islower()
False
```

See also `isupper()` and `lower()`.

**str.isnumeric()**

如果字符串中的所有字符均为数值类字符，且至少有一个字符则返回 `True`，否则返回 `False`。数值类字符包括数字字符，以及所有设置了 Unicode 数值特征属性的字符，例如 U+2155, VULGAR FRACTION ONE FIFTH。 按正式的定义，数值类字符就是具有特征属性值 Numeric_Type=Digit, Numeric_Type=Decimal 或 Numeric_Type=Numeric 的字符。例如：

```
>>> '0123456789'.isnumeric()
True
>>> '٠١٢٣٤٥٦٧٨٩'.isnumeric()  # 阿拉伯-印度数字零至九
True
>>> '⅕'.isnumeric()  # 五分之一的通俗写法
True
>>> '²'.isdecimal(), '²'.isdigit(),  '²'.isnumeric()
(False, True, True)
```

另请参阅 `isdecimal()` 和 `isdigit()`。

**str.isprintable()**

如果字符串中的所有字符均为可打印字符则返回 `True`，如果包含至少一个不可打印字符则返回 `False`。

这里的“可打印”是指字符适用于在其输出中 [`repr()`](https://docs.python.org/zh-cn/3/builtins/functions.html#repr) 中；“不可打印”则意味着内置类型的 `repr()` 将以十六进制转义代码表示该字符。它不会影响对写入到 [`sys.stdout`](https://docs.python.org/zh-cn/3/library/sys.html#sys.stdout) 或 [`sys.stderr`](https://docs.python.org/zh-cn/3/library/sys.html#sys.stderr) 的字符串的处理。

可打印字符就是在 Unicode 字符数据库 (参见 [`unicodedata`](https://docs.python.org/zh-cn/3/library/unicodedata.html#module-unicodedata)) 中分组为主类别 Letter, Mark, Number, Punctuation 或 Symbol (L, M, N, P 或 S) 的字符；加上 ASCII 空格符 0x20。不可打印字符就是分组为 Separator 或 Other (Z 或 C) 的字符，ASCII 空格符除外。

例如：

```
>>> ''.isprintable(), ' '.isprintable()
(True, True)
>>> '\t'.isprintable(), '\n'.isprintable()
(False, False)
```

另请参阅 `isspace()`。

**str.isspace()**

如果字符串中只有空白字符且至少有一个字符则返回 `True`，否则返回 `False`。

例如：

```
>>> ''.isspace()
False
>>> ' '.isspace()
True
>>> '\t\n'.isspace() # 制表符和换行符
True
>>> '\u3000'.isspace() # 表意文字空格
True
```

*空白* 字符是指在 Unicode 字符数据库 (参见 [`unicodedata`](https://docs.python.org/zh-cn/3/library/unicodedata.html#module-unicodedata)) 中主要类别为 `Zs` ("Separator, space") 或所属双向类为 `WS`, `B` 或 `S` 的字符。

另请参阅 `isprintable()`。

**str.istitle()**

如果字符串中至少有一个字符且为标题字符串则返回 `True`，例如大写字符之后只能带非大写字符而小写字符必须有大写字符打头。否则返回 `False` .

例如：

```
>>> 'Spam, Spam, Spam'.istitle()
True
>>> 'spam, spam, spam'.istitle()
False
>>> 'SPAM, SPAM, SPAM'.istitle()
False
```

另请参阅 `title()`。

**str.isupper()**

如果字符串中至少有一个区分大小写的字符 [4] 且此类字符均为大写则返回 `True`，否则返回 `False`。

例如：

```
>>> 'BANANA'.isupper()
True
>>> 'banana'.isupper()
False
>>> 'baNana'.isupper()
False
>>> ' '.isupper()
False
>>> ''.isupper()
False
```

See also `islower()` and `upper()`.

**str.join(*iterable*, */*)**

返回一个由 *iterable* 中的字符串拼接而成的字符串。如果 *iterable* 中存在任何非字符串值包括 `bytes` 对象则会引发 [`TypeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#TypeError)。调用该方法的字符串将作为元素之间的分隔符。例如：

```
>>> ', '.join(['spam', 'spam', 'spam'])
'spam, spam, spam'
>>> '-'.join('Python')
'P-y-t-h-o-n'
```

另请参阅 `split()`。

**str.ljust(*width*, *fillchar=' '*, */*)**

返回长度为 *width* 的字符串，原字符串在其中靠左对齐。使用指定的 *fillchar* 填充空位 (默认使用 ASCII 空格符)。如果 *width* 小于等于 `len(s)` 则返回原字符串的副本。

例如：

```
>>> 'Python'.ljust(10)
'Python    '
>>> 'Python'.ljust(10, '.')
'Python....'
>>> 'Monty Python'.ljust(10, '.')
'Monty Python'
```

另请参阅 `rjust()`。

**str.lower()**

返回原字符串的副本其中所有区分大小写的字符 [4] 均转换为小写。例如：

```
>>> 'Lower Method Example'.lower()
'lower method example'
```

Note that `s.lower().islower()` might be `False` if `s` contains uncased characters or if the Unicode category of the resulting character(s) is not "Lu" (Letter, uppercase), but for instance "Lt" (Letter, titlecase).

For example, see the word "Python" written in Punjabi:

```
>>> 'ازگر'.lower().islower()
False
```

使用的小写算法遵守 [Unicode 标准 3.13.2 节 'Default Case Conversion'](https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-3/#G34078)。

See also `islower()` and `upper()`.

**str.lstrip(*chars=None*, */*)**

返回原字符串的副本，移除其中的前导字符。 *chars* 参数为指定要移除字符的字符串。如果省略或为 `None`，则 *chars* 参数默认移除空白符。实际上 *chars* 参数并非指定单个前缀；而是会移除参数值的所有组合:

```
>>> '   spacious   '.lstrip()
'spacious   '
>>> 'www.example.com'.lstrip('cmowz.')
'example.com'
```

参见 `str.removeprefix()`，该方法将删除单个前缀字符串，而不是全部给定集合中的字符。例如：

```
>>> 'Arthur: three!'.lstrip('Arthur: ')
'ee!'
>>> 'Arthur: three!'.removeprefix('Arthur: ')
'three!'
```

**static str.maketrans(*dict*, */*)**

**static str.maketrans(*from*, *to*, *remove=''*, */*)**

此静态方法返回一个可供 `str.translate()` 使用的转换对照表。

如果只有一个参数，则它必须是一个将 Unicode 码位序号（整数）或字符（长度为 1 的字符串）映射到 Unicode 码位序号、（任意长度的）字符串或 `None` 的字典。字符键将会被转换为码位序号。

如果有两个参数，则它们必须是两个长度相等的字符串，并且在结果字典中，*from* 中每个字符将被映射到 *to* 中相同位置的字符。 如果有第三个参数，它必须是一个字符串，其中的字符将在结果中被映射到 `None`。

在 3.15 版本发生变更: 现在 *dict* 可以是 `frozendict`。

**str.partition(*sep*, */*)**

在 *sep* 首次出现的位置拆分字符串，返回一个 3 元组，其中包含分隔符之前的部分、分隔符本身，以及分隔符之后的部分。如果分隔符未找到，则返回的 3 元组中包含字符本身以及两个空字符串。

例如：

```
>>> 'Monty Python'.partition(' ')
('Monty', ' ', 'Python')
>>> "Monty Python's Flying Circus".partition(' ')
('Monty', ' ', "Python's Flying Circus")
>>> 'Monty Python'.partition('-')
('Monty Python', '', '')
```

另请参阅 `rpartition()`。

**str.removeprefix(*prefix*, */*)**

如果字符串以 *prefix* 字符串开头，则返回 `string[len(prefix):]`。否则，返回原始字符串的副本：

```
>>> 'TestHook'.removeprefix('Test')
'Hook'
>>> 'BaseTestCase'.removeprefix('Test')
'BaseTestCase'
```

在 3.9 版本加入.

另请参阅 `removesuffix()` 和 `startswith()`。

**str.removesuffix(*suffix*, */*)**

如果字符串以 *suffix* 字符串结尾并且 *suffix* 不为空，则返回 `string[:-len(suffix)]`。 否则，返回原始字符串的副本：

```
>>> 'MiscTests'.removesuffix('Tests')
'Misc'
>>> 'TmpDirMixin'.removesuffix('Tests')
'TmpDirMixin'
```

在 3.9 版本加入.

另请参阅 `removeprefix()` 和 `endswith()`。

**str.replace(*old*, *new*, */*, *count=-1*)**

返回字符串的副本，其中出现的所有子串 *old* 都将被替换为 *new*。如果给出了 *count*，则只替换前 *count* 次出现。如果 *count* 未指定或为 `-1`，则全部替换。例如：

```
>>> 'spam, spam, spam'.replace('spam', 'eggs')
'eggs, eggs, eggs'
>>> 'spam, spam, spam'.replace('spam', 'eggs', 1)
'eggs, spam, spam'
```

在 3.13 版本发生变更: 现在可支持 *count* 关键字参数。

**str.rfind(*sub*[, *start*[, *end*]])**

返回找到的 *sub* 在字符串中的最高索引号，*sub* 应包含在 `s[start:end]` 区间内。可选参数 *start* 和 *end* 将被解读为切片序号。失败时返回 `-1`。例如：

```
>>> 'spam, spam, spam'.rfind('sp')
12
>>> 'spam, spam, spam'.rfind('sp', 0, 10)
6
```

另请参阅 `find()` 和 `rindex()`。

**str.rindex(*sub*[, *start*[, *end*]])**

类似于 `rfind()` 但在找不到子串 *sub* 时会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。例如：

```
>>> 'spam, spam, spam'.rindex('spam')
12
>>> 'spam, spam, spam'.rindex('eggs')
Traceback (most recent call last):
  File "<stdin-0>", line 1, in <module>
    'spam, spam, spam'.rindex('eggs')
    ~~~~~~~~~~~~~~~~~~~~~~~~~^^^^^^^^
ValueError: substring not found
```

另请参阅 `index()` 和 `find()`。

**str.rjust(*width*, *fillchar=' '*, */*)**

返回长度为 *width* 的字符串，原字符串在其中靠右对齐。使用指定的 *fillchar* 填充空位 (默认使用 ASCII 空格符)。如果 *width* 小于等于 `len(s)` 则返回原字符串的副本。

例如：

```
>>> 'Python'.rjust(10)
'    Python'
>>> 'Python'.rjust(10, '.')
'....Python'
>>> 'Monty Python'.rjust(10, '.')
'Monty Python'
```

另请参阅 `ljust()` 和 `zfill()`。

**str.rpartition(*sep*, */*)**

在 *sep* 最后一次出现的位置拆分字符串，返回一个 3 元组，其中包含分隔符之前的部分、分隔符本身，以及分隔符之后的部分。 如果分隔符未找到，则返回的 3 元组中包含两个空字符串以及字符串本身。

例如：

```
>>> 'Monty Python'.rpartition(' ')
('Monty', ' ', 'Python')
>>> "Monty Python's Flying Circus".rpartition(' ')
("Monty Python's Flying", ' ', 'Circus')
>>> 'Monty Python'.rpartition('-')
('', '', 'Monty Python')
```

另请参阅 `partition()`。

**str.rsplit(*sep=None*, *maxsplit=-1*)**

返回一个由字符串内单词组成的列表，使用 *sep* 作为定界字符串。 如果给出了 *maxsplit*，则最多进行 *maxsplit* 次拆分，从 *最右边* 开始。 如果 *sep* 未指定或为 `None`，任何 `空白` 字符串都会被作为分隔符。 除了从右边开始拆分， `rsplit()` 的行为都类似于下文所述的 `split()`。

**str.rstrip(*chars=None*, */*)**

返回原字符串移除末尾字符后的副本。 *chars* 参数为指定要移除字符的字符串。如果省略或为 `None`，则 *chars* 参数默认移除空白符。 *chars* 参数指定的不是后缀，参数值的所有组合都会被去除，例如：

```
>>> '   spacious   '.rstrip()
'   spacious'
>>> 'mississippi'.rstrip('ipz')
'mississ'
```

要删除单个后缀字符串，而不是全部给定集合中的字符，请参见 `removesuffix()` 方法。例如：

```
>>> 'Monty Python'.rstrip(' Python')
'M'
>>> 'Monty Python'.removesuffix(' Python')
'Monty'
```

另请参阅 `strip()`。

**str.split(*sep=None*, *maxsplit=-1*)**

返回一个由字符串内单词组成的列表，使用 *sep* 作为分隔字符串。如果给出了 *maxsplit*，则最多进行 *maxsplit* 次拆分（因此，列表最多会有 `maxsplit+1` 个元素）。如果 *maxsplit* 未指定或为 `-1`，则不限制拆分次数（进行所有可能的拆分）。

如果给出了 *sep*，则连续的分隔符不会被组合在一起而是会被视为分隔空字符串 (例如 `'1,,2'.split(',')` 将返回 `['1', '', '2']`)。 *sep* 参数可能是由多个字符组成的单个分隔符 (要使用多个分隔符进行拆分，请使用 [`re.split()`](https://docs.python.org/zh-cn/3/library/re.html#re.split))。使用指定的分隔符拆分一个空字符串将返回 `['']`。

例如：

```
>>> '1,2,3'.split(',')
['1', '2', '3']
>>> '1,2,3'.split(',', maxsplit=1)
['1', '2,3']
>>> '1,2,,3,'.split(',')
['1', '2', '', '3', '']
>>> '1<>2<>3<4'.split('<>')
['1', '2', '3<4']
```

如果 *sep* 未指定或为 `None`，则会应用另一种拆分算法：连续的 `空白符` 会被视为单个分隔符，如果字符串包含前导或尾随空白，其结果将不包含开头或末尾的空字符串。 因此，使用 `None` 分隔符拆分空字符串或仅包含空白符的字符串将返回 `[]`。

例如：

```
>>> '1 2 3'.split()
['1', '2', '3']
>>> '1 2 3'.split(maxsplit=1)
['1', '2 3']
>>> '   1   2   3   '.split()
['1', '2', '3']
```

如果 *sep* 未指定或为 `None` 且 *maxsplit* 为 `0`，则只有开头的连续空格会被纳入考虑。

例如：

```
>>> "".split(None, 0)
[]
>>> "   ".split(None, 0)
[]
>>> "   foo   ".split(maxsplit=0)
['foo   ']
```

另请参阅 `join()` 和 `rsplit()`。

**str.splitlines(*keepends=False*)**

返回由原字符串中各行组成的列表，在行边界的位置拆分。结果列表中不包含行边界，除非给出了 *keepends* 且为真值。

此方法会以下列行边界进行拆分。特别地，行边界是 [universal newlines](https://docs.python.org/zh-cn/3/glossary.html#term-universal-newlines) 的一个超集。

| 表示符 | 描述 |
| --- | --- |
| `\n` | 换行 |
| `\r` | 回车 |
| `\r\n` | 回车 + 换行 |
| `\v` 或 `\x0b` | 行制表符 |
| `\f` 或 `\x0c` | 换表单 |
| `\x1c` | 文件分隔符 |
| `\x1d` | 组分隔符 |
| `\x1e` | 记录分隔符 |
| `\x85` | 下一行 (C1 控制码) |
| `\u2028` | 行分隔符 |
| `\u2029` | 段分隔符 |

在 3.2 版本发生变更: `\v` 和 `\f` 被添加到行边界列表

例如:

```
>>> 'ab c\n\nde fg\rkl\r\n'.splitlines()
['ab c', '', 'de fg', 'kl']
>>> 'ab c\n\nde fg\rkl\r\n'.splitlines(keepends=True)
['ab c\n', '\n', 'de fg\r', 'kl\r\n']
```

不同于 `split()`，当给出了分隔字符串 *sep* 时，对于空字符串此方法将返回一个空列表，而末尾的换行不会令结果中增加额外的行:

```
>>> "".splitlines()
[]
>>> "One line\n".splitlines()
['One line']
```

作为比较，`split('\n')` 的结果为:

```
>>> ''.split('\n')
['']
>>> 'Two lines\n'.split('\n')
['Two lines', '']
```

**str.startswith(*prefix*[, *start*[, *end*]])**

如果字符串以指定的 *prefix* 开始则返回 `True`，否则返回 `False`。 *prefix* 也可以为由多个供查找的前缀构成的元组。如果有可选项 *start*，将从所指定位置开始检查。如果有可选项 *end*，将在所指定位置停止比较。

例如：

```
>>> 'Python'.startswith('Py')
True
>>> 'a tuple of prefixes'.startswith(('at', 'a'))
True
>>> 'Python is amazing'.startswith('is', 7)
True
```

另请参阅 `endswith()` 和 `removeprefix()`。

**str.strip(*chars=None*, */*)**

返回原字符串移除前导和末尾字符后的副本。 *chars* 参数为指定要移除字符的字符串。如果省略或为 `None`，则 *chars* 参数默认移除空白符。 *chars* 参数指定的不是前缀或后缀，参数值的所有组合都会被移除。

空白字符由 `str.isspace()` 定义。

例如：

```
>>> '   spacious   '.strip()
'spacious'
>>> 'www.example.com'.strip('cmowz.')
'example'
```

从字符串中移除 *chars* 参数值指定的开头和结尾字符。从字符串开头起，连续移除所有属于 *chars* 的字符，直到遇到第一个不在 *chars* 中的字符为止。结尾按相同方式处理。

例如：

```
>>> comment_string = '#....... Section 3.2.1 Issue #32 .......'
>>> comment_string.strip('.#! ')
'Section 3.2.1 Issue #32'
```

另请参阅 `rstrip()`。

**str.swapcase()**

返回原本字符串原本大写转换成小写且原本小写转换成大写后的结果。例如：

```
>>> 'Hello World'.swapcase()
'hELLO wORLD'
```

请注意 `s.swapcase().swapcase() == s` 不一定为真。 例如：

```
>>> 'straße'.swapcase().swapcase()
'strasse'
```

另请参阅 `str.lower()` 和 `str.upper()`。

**str.title()**

返回原字符串的标题版本，其中每个单词第一个字母为大写，其余字母为小写。

例如:

```
>>> 'Hello world'.title()
'Hello World'
```

该算法使用一种简单的与语言无关的定义，将连续的字母组合视为单词。 该定义在多数情况下都很有效，但它也意味着代表缩写形式与所有格的撇号也会成为单词边界，这可能导致不希望的结果:

```
>>> "they're bill's friends from the UK".title()
"They'Re Bill'S Friends From The Uk"
```

[`string.capwords()`](https://docs.python.org/zh-cn/3/library/string.html#string.capwords) 函数没有此问题，因为它只用空格来拆分单词。

作为替代，可以使用正则表达式来构造针对撇号的变通处理:

```
>>> import re
>>> def titlecase(s):
...     return re.sub(r"[A-Za-z]+('[A-Za-z]+)?",
...                   lambda mo: mo.group(0).capitalize(),
...                   s)
...
>>> titlecase("they're bill's friends.")
"They're Bill's Friends."
```

另请参阅 `istitle()` 和 `capitalize()`。

**str.translate(*table*, */*)**

返回原字符串的副本，其中每个字符按给定的转换表进行映射。转换表必须是一个通过 [`__getitem__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__getitem__) 来实现索引操作的对象，通常为 [mapping](https://docs.python.org/zh-cn/3/glossary.html#term-mapping) 或 [sequence](https://docs.python.org/zh-cn/3/glossary.html#term-sequence)。当以 Unicode 码位序号（整数）为索引时，转换表对象可以做以下任何一种操作：返回 Unicode 码位序号或字符串，将字符映射为一个或多个其他字符；返回 `None`，将字符从返回的字符串中删除；或引发 [`LookupError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#LookupError) 异常，将字符映射为其自身。

你可以使用 `str.maketrans()` 基于不同格式的字符到字符映射来创建一个转换映射表。

下面的例子使用了一个映射来把 `'a'` 替换为 `'X'`，把 `'b'` 替换为 `'Y'`，并删除 `'c'`:

```
>>> 'abc123'.translate({ord('a'): 'X', ord('b'): 'Y', ord('c'): None})
'XY123'
```

另请参阅 [`codecs`](https://docs.python.org/zh-cn/3/library/codecs.html#module-codecs) 模块以了解定制字符映射的更灵活方式。

**str.upper()**

Return a copy of the string with all the cased characters [4] converted to uppercase.

例如：

```
>>> 'Upper Method Example'.upper()
'UPPER METHOD EXAMPLE'
```

Note that `s.upper().isupper()` might be `False` if `s` contains no cased characters or if the Unicode category of the resulting character(s) is not "Lu" (Letter, uppercase), but for instance "Lt" (Letter, titlecase).

For example, see the word "Python" written in Punjabi:

```
>>> 'ازگر'.upper().isupper()
False
```

使用的大写算法遵守 [Unicode 标准 3.13.2 节 'Default Case Conversion'](https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-3/#G34078) 。

See also `isupper()` and `lower()`.

**str.zfill(*width*, */*)**

返回原字符串的副本，在左边填充 ASCII `'0'` 数码使其长度变为 *width*。正负值前缀 (`'+'`/`'-'`) 的处理方式是在正负符号 *之后* 填充而非在之前。如果 *width* 小于等于 `len(s)` 则返回原字符串的副本。

例如：

```
>>> "42".zfill(5)
'00042'
>>> "-42".zfill(5)
'-0042'
```

另请参阅 `rjust()`。

#### 格式化字符串字面值（f-字符串）

在 3.6 版本加入.

在 3.7 版本发生变更: [`await`](https://docs.python.org/zh-cn/3/reference/expressions.html#await) 和 [`async for`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#async-for) 可在 f-字符串内部的表达式中使用。

在 3.8 版本发生变更: 增加了调试说明符 (`=`)

在 3.12 版本发生变更: 许多针对 f-字符串内部的表达式的限制已被移除。 例如，嵌套字符串、注释和反斜杠现在都是允许的。

*f-字符串* (正式名称为 *格式化字符串字面值*) 是带有 `f` 或 `F` 前缀的字符串字面值。 这种类型的字符串字面值允许将任意 Python 表达式的结果嵌入到由花括号 (`{}`) 标记的 *替换字段* 内部。 每个替换字段必须包含一个表达式，后面还可以带有：

- 一个 *调试说明符* -- 以等号 (`=`) 表示；
- 一个 *转换说明符* -- `!s`, `!r` 或 `!a`；和/或
- 一个以冒号 (`:`) 作为前缀的 *格式说明符*。

请参阅 [f-字符串的语法分析](https://docs.python.org/zh-cn/3/reference/lexical_analysis.html#f-strings) 一节了解这些字段的语法细节。

##### 调试说明符

在 3.8 版本加入.

如果有调试说明符 -- 一个等号 (`=`) -- 出现在替换字段表达式之后，结果 f-字符串将包含该表达式的源，等号以及该表达式的值。 这通常适用于调试操作:

```
>>> number = 14.3
>>> f'{number=}'
'number=14.3'
```

在表达式之前、之中和之后的空格，以及等号之后的空格是有意义的 --- 它将保留在结果中:

```
>>> f'{ number  -  4  = }'
' number  -  4  = 10.3'
```

##### 转换说明符

在默认情况下，替换字段表达式的值将使用 `str()` 转换为字符串:

```
>>> from fractions import Fraction
>>> one_third = Fraction(1, 3)
>>> f'{one_third}'
'1/3'
```

当使用了调试说明符但未使用格式说明符时，默认的转换将改用 [`repr()`](https://docs.python.org/zh-cn/3/builtins/functions.html#repr):

```
>>> f'{one_third = }'
'one_third = Fraction(1, 3)'
```

转换可使用以下说明符之一来显式地指明：

- `!s` 表示 `str()`
- `!r` 表示 [`repr()`](https://docs.python.org/zh-cn/3/builtins/functions.html#repr)
- `!a` 表示 [`ascii()`](https://docs.python.org/zh-cn/3/builtins/functions.html#ascii)

例如:

```
>>> str(one_third)
'1/3'
>>> repr(one_third)
'Fraction(1, 3)'

>>> f'{one_third!s} is {one_third!r}'
'1/3 is Fraction(1, 3)'

>>> string = "¡kočka 😸!"
>>> ascii(string)
"'\\xa1ko\\u010dka \\U0001f638!'"

>>> f'{string = !a}'
"string = '\\xa1ko\\u010dka \\U0001f638!'"
```

##### 格式说明符

在表达式被求值，并可能使用显式的转换说明符进行转换之后，它将使用 [`format()`](https://docs.python.org/zh-cn/3/builtins/functions.html#format) 函数来格式化。如果替换字段还包括由一个冒号 (`:`) 标记的 *格式说明符*，该说明符作为传给 `format()` 的第二个参数。随后 `format()` 的结果将被用作替换字段的最终值。例如:

```
>>> from fractions import Fraction
>>> one_third = Fraction(1, 3)
>>> f'{one_third:.6f}'
'0.333333'
>>> f'{one_third:_^+10}'
'___+1/3___'
>>> f'{one_third!r:_^20}'
'___Fraction(1, 3)___'
>>> f'{one_third = :~>10}~'
'one_third = ~~~~~~~1/3~'
```

#### 模板字符串字面值 (t-字符串)

*t-字符串* (正式名称为 *模板字符串字面值*) 是带有 `t` 或 `T` 前缀的字符串字面值。

这些字符串遵循与 formatted string literals 相同的语法和求值规则，但存在以下差异：

- 模板字符串字面值不会求值为 `str` 对象，而是会求值为一个 [`string.templatelib.Template`](https://docs.python.org/zh-cn/3/library/string.templatelib.html#string.templatelib.Template) 对象。
- [`format()`](https://docs.python.org/zh-cn/3/builtins/functions.html#format) 协议未被使用。相反，格式说明符和转换（如果有）将被传递给为每个评估表达式创建的新的 [`Interpolation`](https://docs.python.org/zh-cn/3/library/string.templatelib.html#string.templatelib.Interpolation) 对象。处理生成的 [`Template`](https://docs.python.org/zh-cn/3/library/string.templatelib.html#string.templatelib.Template) 对象的代码将决定如何处理格式说明符和转换。
- 包含嵌套替换字段的格式说明符会在传递给 [`Interpolation`](https://docs.python.org/zh-cn/3/library/string.templatelib.html#string.templatelib.Interpolation) 对象之前进行急切求值。例如，形如 `{amount:.{precision}f}` 的插值表达式会先计算内部表达式 `{precision}` 以确定 `format_spec` 属性的值。若 `precision` 的值为 `2`，则最终的格式说明符将是 `'.2f'`。
- 当插值表达式中给出等号 `'='` 时，该表达式的文本会被追加到相关插值之前的字面字符串中，其中包括等号及其两侧的空白。该表达式的 `Interpolation` 实例仍按常规方式创建，只是 [`conversion`](https://docs.python.org/zh-cn/3/library/string.templatelib.html#string.templatelib.Interpolation.conversion) 默认会被设为 '`r`'（[`repr()`](https://docs.python.org/zh-cn/3/builtins/functions.html#repr)）。如果显式给出了转换或格式规格，则会覆盖这一默认行为。

#### `printf` 风格的字符串格式化

备注

此处介绍的格式化操作具有多种怪异特性，可能导致多种常见错误（例如无法正确显示元组和字典）。

使用 [格式字符串字面值](https://docs.python.org/zh-cn/3/reference/lexical_analysis.html#f-strings)、`str.format()` 接口或 [`string.Template`](https://docs.python.org/zh-cn/3/library/string.html#string.Template) 类可能有助于避免这些错误。每种替代方案在简洁性、灵活性和/或可扩展性方面都有各自的权衡和优势。

字符串具有一种特殊的内置操作即 `%` (求模) 运算符。这也被称为字符串的 *格式化* 或 *插值* 运算符。对于给定的 `format % values` (其中 *format* 是一个字符串)，在 *format* 中的 `%` 转换标记符将被替换为零个或多个 *values* 中的元素。其效果类似于在 C 语言中使用 `sprintf()` 函数。例如：

```
>>> print('%s has %d quote types.' % ('Python', 2))
Python has 2 quote types.
```

如果 *format* 要求一个单独参数，则 *values* 可以为一个非元组对象。 [5] 否则的话，*values* 必须或者是一个包含项数与格式字符串中指定的转换符项数相同的元组，或者是一个单独映射对象（例如字典）。

转换标记符包含两个或更多字符并具有以下组成，且必须遵循此处规定的顺序：

1. `'%'` 字符，用于标记转换符的起始。
2. 映射键（可选），由加圆括号的字符序列组成 (例如 `(somename)`)。
3. 转换旗标（可选），用于影响某些转换类型的结果。
4. 最小字段宽度（可选）。如果指定为 `'*'` (星号)，则实际宽度会从 *values* 元组的下一元素中读取，要转换的对象则为最小字段宽度和可选的精度之后的元素。
5. 精度（可选），以在 `'.'` (点号) 之后加精度值的形式给出。如果指定为 `'*'` (星号)，则实际精度会从 *values* 元组的下一元素中读取，要转换的对象则为精度之后的元素。
6. 长度修饰符（可选）。
7. 转换类型。

当右边的参数为一个字典（或其他映射类型）时，字符串中的格式 *必须* 包含加圆括号的映射键，对应 `'%'` 字符之后字典中的每一项。 映射键将从映射中选取要格式化的值。例如：

```
>>> print('%(language)s has %(number)03d quote types.' %
...       {'language': "Python", "number": 2})
Python has 002 quote types.
```

在此情况下格式中不能出现 `*` 标记符（因其需要一个序列类的参数列表）。

转换旗标为：

| 标志位 | 含义 |
| --- | --- |
| `'#'` | 值的转换将使用“替代形式”（具体定义见下文）。 |
| `'0'` | 转换将为数字值填充零字符。 |
| `'-'` | 转换值将靠左对齐（如果同时给出 `'0'` 转换，则会覆盖后者）。 |
| `' '` | (空格) 符号位转换产生的正数（或空字符串）前将留出一个空格。 |
| `'+'` | 符号字符 (`'+'` 或 `'-'`) 将显示于转换结果的开头（会覆盖 "空格" 旗标）。 |

可以给出长度修饰符 (`h`, `l` 或 `L`)，但会被忽略，因为对 Python 来说没有必要 -- 所以 `%ld` 等价于 `%d`。

转换类型为：

| 转换符 | 含义 | 备注 |
| --- | --- | --- |
| `'d'` | 有符号十进制整数。 |  |
| `'i'` | 有符号十进制整数。 |  |
| `'o'` | 有符号八进制数。 | (1) |
| `'u'` | 过时类型 -- 等价于 `'d'`。 | (6) |
| `'x'` | 有符号十六进制数（小写）。 | (2) |
| `'X'` | 有符号十六进制数（大写）。 | (2) |
| `'e'` | 浮点指数格式（小写）。 | (3) |
| `'E'` | 浮点指数格式（大写）。 | (3) |
| `'f'` | 浮点十进制格式。 | (3) |
| `'F'` | 浮点十进制格式。 | (3) |
| `'g'` | 浮点格式。如果指数小于 -4 或不小于精度则使用小写指数格式，否则使用十进制格式。 | (4) |
| `'G'` | 浮点格式。如果指数小于 -4 或不小于精度则使用大写指数格式，否则使用十进制格式。 | (4) |
| `'c'` | 单个字符（接受整数或单个字符的字符串）。 |  |
| `'r'` | 字符串（使用 [`repr()`](https://docs.python.org/zh-cn/3/builtins/functions.html#repr) 转换任何 Python 对象）。 | (5) |
| `'s'` | 字符串（使用 `str()` 转换任何 Python 对象）。 | (5) |
| `'a'` | 字符串（使用 [`ascii()`](https://docs.python.org/zh-cn/3/builtins/functions.html#ascii) 转换任何 Python 对象）。 | (5) |
| `'%'` | 不转换参数，在结果中输出一个 `'%'` 字符。 |  |

For floating-point formats, the result should be correctly rounded to the specified precision. The rounding mode matches that of the [`round()`](https://docs.python.org/zh-cn/3/builtins/functions.html#round) builtin.

备注：

1. 此替代形式会在第一个数码之前插入标示八进制数的前缀 (`'0o'`)。
2. 此替代形式会在第一个数码之前插入 `'0x'` 或 `'0X'` 前缀（取决于是使用 `'x'` 还是 `'X'` 格式）。
3. 此替代形式总是会在结果中包含一个小数点，即使其后并没有数码。

   小数点后的数码位数由精度决定，默认为 6。
4. 此替代形式总是会在结果中包含一个小数点，末尾各位的零不会如其他情况下那样被移除。

   小数点前后的有效数码位数由精度决定，默认为 6。
5. 如果精度为 `N`，输出将截短为 `N` 个字符。
6. 参见 [**PEP 237**](https://peps.python.org/pep-0237/)。

由于 Python 字符串显式指明长度，`%s` 转换不会将 `'\0'` 视为字符串的结束。

在 3.1 版本发生变更: 绝对值超过 1e50 的 `%f` 转换不会再被替换为 `%g` 转换。

### 二进制序列类型 --- `bytes`, `bytearray`, `memoryview`

操作二进制数据的核心内置类型是 `bytes` 和 `bytearray`。它们由 `memoryview` 提供支持，该对象使用 [缓冲区协议](https://docs.python.org/zh-cn/3/c-api/buffer.html#bufferobjects) 来访问其他二进制对象所在内存，不需要创建对象的副本。

[`array`](https://docs.python.org/zh-cn/3/library/array.html#module-array) 模块支持高效地存储基本数据类型，例如 32 位整数和 IEEE754 双精度浮点值。

#### bytes 对象

bytes 对象是由单个字节构成的不可变序列。由于许多主要二进制协议都基于 ASCII 文本编码，因此 bytes 对象提供了一些仅在处理 ASCII 兼容数据时可用，并且在许多特性上与字符串对象紧密相关的方法。

**class bytes(*source=b''*)**

**class bytes(*source*, *encoding*, *errors='strict'*)**

首先，表示 bytes 字面值的语法与字符串字面值的大致相同，只是添加了一个 `b` 前缀：

- 单引号: `b'同样允许嵌入 "双" 引号'`。
- 双引号: `b"仍然允许嵌入 '单' 引号"`
- 三重引号: `b'''三重单引号'''`, `b"""三重双引号"""`

bytes 字面值中只允许 ASCII 字符（无论源代码声明的编码格式为何）。任何超出 127 的二进制值必须使用相应的转义序列形式加入 bytes 字面值。

像字符串字面值一样，bytes 字面值也可以使用 `r` 前缀来禁用转义序列处理。请参阅 [字符串与字节串字面量](https://docs.python.org/zh-cn/3/reference/lexical_analysis.html#strings) 了解有关各种 bytes 字面值形式的详情，包括所支持的转义序列。

虽然 bytes 字面值和表示法是基于 ASCII 文本的，但 bytes 对象的行为实际上更像是不可变的整数序列，序列中的每个值的大小被限制为 `0 <= x < 256` (如果违反此限制将引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError))。 这种限制是有意设计用以强调以下事实，虽然许多二进制格式都包含基于 ASCII 的元素，可以通过某些面向文本的算法进行有用的操作，但情况对于任意二进制数据来说通常却并非如此（盲目地将文本处理算法应用于不兼容 ASCII 的二进制数据格式往往将导致数据损坏）。

除了字面值形式，bytes 对象还可以通过其他几种方式来创建：

- 指定长度的以零值填充的 bytes 对象: `bytes(10)`
- 通过由整数组成的可迭代对象: `bytes(range(20))`
- 通过缓冲区协议复制现有的二进制数据: `bytes(obj)`

另请参阅 [bytes](https://docs.python.org/zh-cn/3/builtins/functions.html#func-bytes) 内置类型。

由于两个十六进制数码精确对应一个字节，因此十六进制数是描述二进制数据的常用格式。相应地，bytes 类型具有从此种格式读取数据的附加类方法：

**classmethod fromhex(*string*, */*)**

此 `bytes` 类方法返回一个解码给定字符串的 bytes 对象。字符串必须由表示每个字节的两个十六进制数码构成，其中的 ASCII 空白符会被忽略。

```
>>> bytes.fromhex('2Ef0 F1f2  ')
b'.\xf0\xf1\xf2'
```

在 3.7 版本发生变更: `bytes.fromhex()` 现在会忽略所有 ASCII 空白符而不只是空格符。

在 3.14 版本发生变更: `bytes.fromhex()` 现在接受 ASCII `bytes` 和 [字节型对象](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 作为输入。

存在一个反向转换函数，可以将 bytes 对象转换为对应的十六进制表示。

**hex(***, *bytes_per_sep=1*)**

**hex(*sep*, *bytes_per_sep=1*)**

返回一个字符串对象，该对象包含实例中每个字节的两个十六进制数字。

```
>>> b'\xf0\xf1\xf2'.hex()
'f0f1f2'
```

如果你希望令十六进制数字符串更易读，你可以指定单个字符分隔符作为 *sep* 形参包含于输出中。默认情况下，该分隔符会放在每个字节之间。第二个可选的 *bytes_per_sep* 形参控制间距。正值会从右开始计算分隔符的位置，负值则是从左开始。

```
>>> value = b'\xf0\xf1\xf2'
>>> value.hex('-')
'f0-f1-f2'
>>> value.hex('_', 2)
'f0_f1f2'
>>> b'UUDDLRLRAB'.hex(' ', -4)
'55554444 4c524c52 4142'
```

在 3.5 版本加入.

在 3.8 版本发生变更: `bytes.hex()` 现在支持可选的 *sep* 和 *bytes_per_sep* 形参以在十六进制输出的字节之间插入分隔符。

由于 bytes 对象是由整数构成的序列（类似于元组），因此对于一个 bytes 对象 *b*，`b[0]` 将为一个整数，而 `b[0:1]` 将为一个长度为 1 的 bytes 对象。 （这与文本字符串不同，索引和切片所产生的将都是一个长度为 1 的字符串）。

bytes 对象的表示使用字面值格式 (`b'...'`)，因为它通常都要比像 `bytes([46, 46, 46])` 这样的格式更好用。 你总是可以使用 `list(b)` 将 bytes 对象转换为一个由整数构成的列表。

#### bytearray 对象

`bytearray` 对象是 `bytes` 对象的可变对应物。

**class bytearray(*source=b''*)**

**class bytearray(*source*, *encoding*, *errors='strict'*)**

bytearray 对象没有专属的字面值语法，它们总是通过调用构造器来创建：

- 创建一个空实例: `bytearray()`
- 创建一个指定长度的以零值填充的实例: `bytearray(10)`
- 通过由整数组成的可迭代对象: `bytearray(range(20))`
- 通过缓冲区协议复制现有的二进制数据: `bytearray(b'Hi!')`

由于 bytearray 对象是可变的，该对象除了 bytes 和 bytearray 操作 中所描述的 bytes 和 bytearray 共有操作之外，还支持 可变 序列操作。

另请参见 [bytearray](https://docs.python.org/zh-cn/3/builtins/functions.html#func-bytearray) 内置类型。

由于两个十六进制数码精确对应一个字节，因此十六进制数是描述二进制数据的常用格式。相应地，bytearray 类型具有从此种格式读取数据的附加类方法：

**classmethod fromhex(*string*, */*)**

该 `bytearray` 类方法返回一个 bytearray 对象，用于解码给定的字符串对象。 字符串必须每个字节包含两个十六进制数码，并忽略其中的 ASCII 空白符。

```
>>> bytearray.fromhex('2Ef0 F1f2  ')
bytearray(b'.\xf0\xf1\xf2')
```

在 3.7 版本发生变更: `bytearray.fromhex()` 现在会忽略所有 ASCII 空白符而不只是空格符。

在 3.14 版本发生变更: `bytearray.fromhex()` 现在接受 ASCII `bytes` 和 [字节型对象](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 作为输入。

存在一个反向转换函数，可以将 bytearray 对象转换为对应的十六进制表示。

**hex(***, *bytes_per_sep=1*)**

**hex(*sep*, *bytes_per_sep=1*)**

返回一个字符串对象，该对象包含实例中每个字节的两个十六进制数字。

```
>>> bytearray(b'\xf0\xf1\xf2').hex()
'f0f1f2'
```

在 3.5 版本加入.

在 3.8 版本发生变更: 与 `bytes.hex()` 相似， `bytearray.hex()` 现在支持可选的 *sep* 和 *bytes_per_sep* 参数以在十六进制输出的字节之间插入分隔符。

**resize(*size*, */*)**

调整 `bytearray` 的大小以包含 *size* 字节。*size* 必须大于等于 0。

如果 `bytearray` 需要缩小，超过 *size* 的字节将被截断。

如果 `bytearray` 需要扩展，所有新字节都将被设置为空字节。

这相当于：

```
>>> def resize(ba, size):
...     if len(ba) > size:
...         del ba[size:]
...     else:
...         ba += b'\0' * (size - len(ba))
```

示例：

```
>>> shrink = bytearray(b'abc')
>>> shrink.resize(1)
>>> (shrink, len(shrink))
(bytearray(b'a'), 1)
>>> grow = bytearray(b'abc')
>>> grow.resize(5)
>>> (grow, len(grow))
(bytearray(b'abc\x00\x00'), 5)
```

在 3.14 版本加入.

**take_bytes(*n=None*, */*)**

从 bytearray 中取出开头的 *n* 个字节作为一个不可变 `bytes` 返回。 默认情况下或给定 *n* 为 `None`，则返回全部的字节并清空 bytearray。

如果 *n* 为负值，则从尾部开始索引，并取出开头的 [`len()`](https://docs.python.org/zh-cn/3/builtins/functions.html#len) + *n* 个字节。 如果 *n* 超出范围，则引发 [`IndexError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#IndexError)。

取出的字符串少于全长度时会把剩下的字节仍然留在 `bytearray` 中，会产生一次内存复制。 如果想要丢弃剩下的字节，先使用 `resize()` 或者 [`del`](https://docs.python.org/zh-cn/3/reference/simple_stmts.html#del) 进行截断，然后执行 `take_bytes()` 且不指定大小。

取全部字节是零拷贝操作。

在 3.15 版本加入: 参见 [Python 3.15 有什么新变化](https://docs.python.org/zh-cn/3/whatsnew/3.15.html#whatsnew315-bytearray-take-bytes) 中一些可以使用 `bytearray.take_bytes()` 优化的通用代码模式。

由于 bytearray 对象是由整数构成的序列（类似于列表），因此对于一个 bytearray 对象 *b*，`b[0]` 将为一个整数，而 `b[0:1]` 将为一个长度为 1 的 bytearray 对象。 （这与文本字符串不同，索引和切片所产生的将都是一个长度为 1 的字符串）。

bytearray 对象的表示使用 bytes 对象字面值格式 (`bytearray(b'...')`)，因为它通常都要比 `bytearray([46, 46, 46])` 这样的格式更好用。你总是可以使用 `list(b)` 将 bytearray 对象转换为一个由整数构成的列表。

参见

有关 `bytearray` 对象的线程安全性保证的详细信息，请参阅 [bytearray 对象的线程安全性](https://docs.python.org/zh-cn/3/builtins/threadsafety.html#thread-safety-bytearray)。

#### bytes 和 bytearray 操作

bytes 和 bytearray 对象都支持 通用 序列操作。 它们不仅能与相同类型的操作数，也能与任何 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 进行互操作。 由于这样的灵活性，它们可以在操作中自由地混合而不会导致错误。但是，操作结果的返回值类型可能取决于操作数的顺序。

备注

bytes 和 bytearray 对象的方法不接受字符串作为其参数，就像字符串的方法不接受 bytes 对象作为其参数一样。 例如，你必须使用以下写法:

```
a = "abc"
b = a.replace("a", "f")
```

和:

```
a = b"abc"
b = a.replace(b"a", b"f")
```

某些 bytes 和 bytearray 操作假定使用兼容 ASCII 的二进制格式，因此在处理任意二进数数据时应当避免使用。这些限制会在下文中说明。

备注

使用这些基于 ASCII 的操作来处理未以基于 ASCII 的格式存储的二进制数据可能会导致数据损坏。

bytes 和 bytearray 对象的下列方法可以用于任意二进制数据。

**bytes.count(*sub*[, *start*[, *end*]])**

**bytearray.count(*sub*[, *start*[, *end*]])**

返回子序列 *sub* 在 [*start*, *end*] 范围内非重叠出现的次数。可选参数 *start* 与 *end* 会被解读为切片表示法。

要搜索的子序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 或是 0 至 255 范围内的整数。

如果 *sub* 为空，则返回字符之间的空切片的数量即字节串对象的长度加一。

在 3.3 版本发生变更: 也接受 0 至 255 范围内的整数作为子序列。

**bytes.removeprefix(*prefix*, */*)**

**bytearray.removeprefix(*prefix*, */*)**

如果二进制数据以 *prefix* 字符串开头，返回 `bytes[len(prefix):]`。否则，返回原始二进制数据的副本：

```
>>> b'TestHook'.removeprefix(b'Test')
b'Hook'
>>> b'BaseTestCase'.removeprefix(b'Test')
b'BaseTestCase'
```

*prefix* 可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

在 3.9 版本加入.

**bytes.removesuffix(*suffix*, */*)**

**bytearray.removesuffix(*suffix*, */*)**

如果二进制数据以 *suffix* 字符串结尾，并且 *suffix* 非空，返回 `bytes[:-len(suffix)]`。 否则，返回原始二进制数据的副本:

```
>>> b'MiscTests'.removesuffix(b'Tests')
b'Misc'
>>> b'TmpDirMixin'.removesuffix(b'Tests')
b'TmpDirMixin'
```

*suffix* 可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

在 3.9 版本加入.

**bytes.decode(*encoding='utf-8'*, *errors='strict'*)**

**bytearray.decode(*encoding='utf-8'*, *errors='strict'*)**

返回解码为 `str` 的字节串。

*encoding* 默认为 `'utf-8'`；请参阅 [标准编码](https://docs.python.org/zh-cn/3/library/codecs.html#standard-encodings) 了解其他可能的值。

*errors* 控制如何处理编码错误。如为 `'strict'` (默认值)，则会引发 [`UnicodeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#UnicodeError)。其他可能的值有 `'ignore'`, `'replace'` 以及通过 [`codecs.register_error()`](https://docs.python.org/zh-cn/3/library/codecs.html#codecs.register_error) 注册的任何其他名称。 请参阅 [错误处理方案](https://docs.python.org/zh-cn/3/library/codecs.html#error-handlers) 了解详情。

出于性能原因，除非真正发生了编码错误，启用了 [Python 开发模式](https://docs.python.org/zh-cn/3/library/devmode.html#devmode) 或使用了 [调试编译版](https://docs.python.org/zh-cn/3/using/configure.html#debug-build) 否则不会检查 *errors* 值的有效性。

备注

将 *encoding* 参数传给 `str` 允许直接解码任何 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)，无须创建临时的 `bytes` 或 `bytearray` 对象。

在 3.1 版本发生变更: 加入了对关键字参数的支持。

在 3.9 版本发生变更: 现在会在 [Python 开发模式](https://docs.python.org/zh-cn/3/library/devmode.html#devmode) 和 [调试模式](https://docs.python.org/zh-cn/3/using/configure.html#debug-build) 下检查 *errors* 参数的值。

**bytes.endswith(*suffix*[, *start*[, *end*]])**

**bytearray.endswith(*suffix*[, *start*[, *end*]])**

如果二进制数据以指定的 *suffix* 结束则返回 `True`，否则返回 `False`。 *suffix* 也可以为由多个供查找的后缀构成的元组。如果有可选项 *start*，将从所指定位置开始检查。如果有可选项 *end*，将在所指定位置停止比较。

要搜索的后缀可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。

**bytes.find(*sub*[, *start*[, *end*]])**

**bytearray.find(*sub*[, *start*[, *end*]])**

返回子序列 *sub* 在数据中被找到的最小索引，*sub* 包含于切片 `s[start:end]` 之内。可选参数 *start* 与 *end* 会被解读为切片表示法。如果 *sub* 未被找到则返回 `-1`。

要搜索的子序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 或是 0 至 255 范围内的整数。

备注

`find()` 方法应该只在你需要知道 *sub* 所在位置时使用。要检查 *sub* 是否为子串，请使用 [`in`](https://docs.python.org/zh-cn/3/reference/expressions.html#in) 操作符:

```
>>> b'Py' in b'Python'
True
```

在 3.3 版本发生变更: 也接受 0 至 255 范围内的整数作为子序列。

**bytes.index(*sub*[, *start*[, *end*]])**

**bytearray.index(*sub*[, *start*[, *end*]])**

类似于 `find()`，但在找不到子序列时会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。

要搜索的子序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 或是 0 至 255 范围内的整数。

在 3.3 版本发生变更: 也接受 0 至 255 范围内的整数作为子序列。

**bytes.join(*iterable*, */*)**

**bytearray.join(*iterable*, */*)**

返回一个由 *iterable* 中的二进制数据序列拼接而成的 bytes 或 bytearray 对象。如果 *iterable* 中存在任何非 [字节类对象](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 包括存在 `str` 对象值则会引发 [`TypeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#TypeError)。提供该方法的 bytes 或 bytearray 对象的内容将作为元素之间的分隔。

**static bytes.maketrans(*from*, *to*, */*)**

**static bytearray.maketrans(*from*, *to*, */*)**

此静态方法返回一个可用于 `bytes.translate()` 的转换对照表，它将把 *from* 中的每个字符映射为 *to* 中相同位置上的字符；*from* 与 *to* 必须都是 [字节类对象](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 并且具有相同的长度。

在 3.1 版本加入.

**bytes.partition(*sep*, */*)**

**bytearray.partition(*sep*, */*)**

在 *sep* 首次出现的位置拆分序列，返回一个 3 元组，其中包含分隔符之前的部分、分隔符本身或其 bytearray 副本，以及分隔符之后的部分。 如果分隔符未找到，则返回的 3 元组中包含原序列以及两个空的 bytes 或 bytearray 对象。

要搜索的分隔符可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。

**bytes.replace(*old*, *new*, */*, *count=-1*)**

**bytearray.replace(*old*, *new*, */*, *count=-1*)**

返回序列的副本，其中出现的所有子序列 *old* 都将被替换为 *new*。 如果给出了 *count*，则只替换前 *count* 次出现。 如果 *count* 未指定或为 `-1`，则全部替换。

要搜索的子序列及其替换序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

在 3.15 版本发生变更: 现在可支持 *count* 关键字参数。

**bytes.rfind(*sub*[, *start*[, *end*]])**

**bytearray.rfind(*sub*[, *start*[, *end*]])**

返回子序列 *sub* 在序列内被找到的最大（最右）索引，这样 *sub* 将包含在 `s[start:end]` 当中。可选参数 *start* 与 *end* 会被解读为切片表示法。如果未找到则返回 `-1`。

要搜索的子序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 或是 0 至 255 范围内的整数。

在 3.3 版本发生变更: 也接受 0 至 255 范围内的整数作为子序列。

**bytes.rindex(*sub*[, *start*[, *end*]])**

**bytearray.rindex(*sub*[, *start*[, *end*]])**

类似于 `rfind()`，但在子序列 *sub* 未找到时会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。

要搜索的子序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object) 或是 0 至 255 范围内的整数。

在 3.3 版本发生变更: 也接受 0 至 255 范围内的整数作为子序列。

**bytes.rpartition(*sep*, */*)**

**bytearray.rpartition(*sep*, */*)**

在 *sep* 最后一次出现的位置拆分序列，返回一个 3 元组，其中包含分隔符之前的部分，分隔符本身或其 bytearray 副本，以及分隔符之后的部分。如果分隔符未找到，则返回的 3 元组中包含两个空的 bytes 或 bytearray 对象以及原序列的副本。

要搜索的分隔符可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。

**bytes.startswith(*prefix*[, *start*[, *end*]])**

**bytearray.startswith(*prefix*[, *start*[, *end*]])**

如果二进制数据以指定的 *prefix* 开头则返回 `True`，否则返回 `False`。 *prefix* 也可以为由多个供查找的前缀构成的元组。如果有可选项 *start*，将从所指定位置开始检查。如果有可选项 *end*，将在所指定位置停止比较。

要搜索的前缀可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。

**bytes.translate(*table*, */*, *delete=b''*)**

**bytearray.translate(*table*, */*, *delete=b''*)**

返回原 bytes 或 bytearray 对象的副本，移除其中所有在可选参数 *delete* 中出现的 bytes，其余 bytes 将通过给定的转换表进行映射，该转换表必须是长度为 256 的 bytes 对象。

你可以使用 `bytes.maketrans()` 方法来创建转换表。

对于仅需移除字符的转换，请将 *table* 参数设为 `None`:

```
>>> b'read this short text'.translate(None, b'aeiou')
b'rd ths shrt txt'
```

在 3.6 版本发生变更: 现在支持将 *delete* 作为关键字参数。

以下 bytes 和 bytearray 对象的方法的默认行为会假定使用兼容 ASCII 的二进制格式，但通过传入适当的参数仍然可用于任意二进制数据。 请注意本小节中所有的 bytearray 方法都 *不是* 原地执行操作，而是会产生新的对象。

**bytes.center(*width*, *fillbyte=b' '*, */*)**

**bytearray.center(*width*, *fillbyte=b' '*, */*)**

返回原对象的副本，在长度为 *width* 的序列内居中，使用指定的 *fillbyte* 填充两边的空位（默认使用 ASCII 空格符）。对于 `bytes` 对象，如果 *width* 小于等于 `len(s)` 则返回原序列的副本。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.ljust(*width*, *fillbyte=b' '*, */*)**

**bytearray.ljust(*width*, *fillbyte=b' '*, */*)**

返回原对象的副本，在长度为 *width* 的序列中靠左对齐。使用指定的 *fillbyte* 填充空位（默认使用 ASCII 空格符）。对于 `bytes` 对象，如果 *width* 小于等于 `len(s)` 则返回原序列的副本。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.lstrip(*bytes=None*, */*)**

**bytearray.lstrip(*bytes=None*, */*)**

返回原序列的副本，移除指定的前导字节。 *bytes* 参数为指定要移除字节值集合的二进制序列。 如果省略或为 `None`，则 *bytes* 参数默认移除 `ASCII 空白符`。 *bytes* 参数并非指定单个前缀；而是会移除参数值的所有组合:

```
>>> b'   spacious   '.lstrip()
b'spacious   '
>>> b'www.example.com'.lstrip(b'cmowz.')
b'example.com'
```

要移除的二进制序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。 有关移除单个前缀字符串而不是一个集合中的全部字符的方法请参见 `removeprefix()`。 例如:

```
>>> b'Arthur: three!'.lstrip(b'Arthur: ')
b'ee!'
>>> b'Arthur: three!'.removeprefix(b'Arthur: ')
b'three!'
```

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.rjust(*width*, *fillbyte=b' '*, */*)**

**bytearray.rjust(*width*, *fillbyte=b' '*, */*)**

返回原对象的副本，在长度为 *width* 的序列中靠右对齐。使用指定的 *fillbyte* 填充空位（默认使用 ASCII 空格符）。对于 `bytes` 对象，如果 *width* 小于等于 `len(s)` 则返回原序列的副本。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.rsplit(*sep=None*, *maxsplit=-1*)**

**bytearray.rsplit(*sep=None*, *maxsplit=-1*)**

将二进制序列拆分为相同类型的子序列，使用 *sep* 作为分隔符。 如果给出了 *maxsplit*，则最多进行 *maxsplit* 次拆分，从 *最右边* 开始。 如果 *sep* 未指定或为 `None`，任何仅由 `ASCII 空白符` 组成的子序列都会被作为分隔符。 除了从右边开始拆分， `rsplit()` 的行为都类似于下文所述的 `split()`。

**bytes.rstrip(*bytes=None*, */*)**

**bytearray.rstrip(*bytes=None*, */*)**

返回原序列的副本，移除指定的末尾字节。 *bytes* 参数为指定要移除字节值集合的二进制序列。 如果省略或为 `None`，则 *bytes* 参数默认移除 `ASCII 空白符`。 *bytes* 参数并非指定单个后缀；而是会移除参数值的所有组合:

```
>>> b'   spacious   '.rstrip()
b'   spacious'
>>> b'mississippi'.rstrip(b'ipz')
b'mississ'
```

要移除的二进制序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。 要删除单个后缀字符串，而不是全部给定集合中的字符，请参见 `removesuffix()` 方法。 例如：

```
>>> b'Monty Python'.rstrip(b' Python')
b'M'
>>> b'Monty Python'.removesuffix(b' Python')
b'Monty'
```

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.split(*sep=None*, *maxsplit=-1*)**

**bytearray.split(*sep=None*, *maxsplit=-1*)**

将二进制序列拆分为相同类型的子序列，使用 *sep* 作为分隔符。如果给出了 *maxsplit* 且非负值，则最多进行 *maxsplit* 次拆分（因此，列表最多会有 `maxsplit+1` 个元素）。如果 *maxsplit* 未指定或为 `-1`，则不限制拆分次数（进行所有可能的拆分）。

如果给出了 *sep*，则连续的分隔符不会被组合在一起而是会被视为分隔空子序列 (例如 `b'1,,2'.split(b',')` 将将返回 `[b'1', b'', b'2']`)。 *sep* 参数可能是由多个序列组成的单个分隔符。使用指定的分隔符拆分一个空序列将返回 `[b'']` 或 `[bytearray(b'')]`，具体取决于被拆分对象的类型。 *sep* 参数可以是任何 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object).

例如:

```
>>> b'1,2,3'.split(b',')
[b'1', b'2', b'3']
>>> b'1,2,3'.split(b',', maxsplit=1)
[b'1', b'2,3']
>>> b'1,2,,3,'.split(b',')
[b'1', b'2', b'', b'3', b'']
>>> b'1<>2<>3<4'.split(b'<>')
[b'1', b'2', b'3<4']
```

如果 *sep* 未指定或为 `None`，则会应用另一种拆分算法：连续的 `ASCII 空白符` 会被视为单个分隔符，如果序列包含前导或尾随空白，其结果将不包含开头或末尾的空字符串。 因此，在未指定分隔符的情况下拆分空序列或仅由 ASCII 空白符组成的序列将返回 `[]`。

例如:

```
>>> b'1 2 3'.split()
[b'1', b'2', b'3']
>>> b'1 2 3'.split(maxsplit=1)
[b'1', b'2 3']
>>> b'   1   2   3   '.split()
[b'1', b'2', b'3']
```

**bytes.strip(*bytes=None*, */*)**

**bytearray.strip(*bytes=None*, */*)**

返回原序列的副本，移除指定的前导和末尾字节。 *bytes* 参数为指定要移除字节值集合的二进制序列。 如果省略或为 `None`，则 *bytes* 参数默认移除 `ASCII 空白符`。 *bytes* 参数并非指定单个前缀或后缀；而是会移除参数值的所有组合:

```
>>> b'   spacious   '.strip()
b'spacious'
>>> b'www.example.com'.strip(b'cmowz.')
b'example'
```

要移除的字节值二进制序列可以是任意 [bytes-like object](https://docs.python.org/zh-cn/3/glossary.html#term-bytes-like-object)。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

以下 bytes 和 bytearray 对象的方法会假定使用兼容 ASCII 的二进制格式，不应当被应用于任意二进制数据。请注意本小节中所有的 bytearray 方法都 *不是* 原地执行操作，而是会产生新的对象。

**bytes.capitalize()**

**bytearray.capitalize()**

返回原序列的副本，其中每个字节将都将被解读为一个 ASCII 字符，并且第一个字节的字符大写而其余的小写。非 ASCII 字节值将保持原样不变。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.expandtabs(*tabsize=8*)**

**bytearray.expandtabs(*tabsize=8*)**

返回序列的副本，其中所有的 ASCII 制表符会由一个或多个 ASCII 空格替换，具体取决于当前列位置和给定的制表符宽度。每 *tabsize* 个字节设为一个制表位（默认值 8 时设定的制表位在列 0, 8, 16 依次类推）。要展开序列，当前列位置将被设为零并逐一检查序列中的每个字节。 如果字节为 ASCII 制表符 (`b'\t'`)，则并在结果中插入一个或多个空格符，直到当前列等于下一个制表位。 （制表符本身不会被复制。） 如果当前字节为 ASCII 换行符 (`b'\n'`) 或回车符 (`b'\r'`)，它会被复制并将当前列重设为零。 任何其他字节会被不加修改地复制并将当前列加一，不论该字节值在被打印时会如何显示:

```
>>> b'01\t012\t0123\t01234'.expandtabs()
b'01      012     0123    01234'
>>> b'01\t012\t0123\t01234'.expandtabs(4)
b'01  012 0123    01234'
```

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.isalnum()**

**bytearray.isalnum()**

如果序列中所有字节都是字母类 ASCII 字符或 ASCII 十进制数码并且序列非空则返回 `True`，否则返回 `False`。字母类 ASCII 字符就是字节值包含在序列 `b'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'` 中的字符。ASCII 十进制数码就是字节值包含在序列 `b'0123456789'` 中的字符。

例如:

```
>>> b'ABCabc1'.isalnum()
True
>>> b'ABC abc1'.isalnum()
False
```

**bytes.isalpha()**

**bytearray.isalpha()**

如果序列中所有字节都是字母类 ASCII 字符并且序列非空则返回 `True`，否则返回 `False`。字母类 ASCII 字符就是字节值包含在序列 `b'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'` 中的字符。

例如:

```
>>> b'ABCabc'.isalpha()
True
>>> b'ABCabc1'.isalpha()
False
```

**bytes.isascii()**

**bytearray.isascii()**

如果序列为空或序列中所有字节都是 ASCII 字节则返回 `True`，否则返回 `False`。ASCII 字节的取值范围是 0-0x7F。

在 3.7 版本加入.

**bytes.isdigit()**

**bytearray.isdigit()**

如果序列中所有字节都是 ASCII 十进制数码并且序列非空则返回 `True`，否则返回 `False`。ASCII 十进制数码就是字节值包含在序列 `b'0123456789'` 中的字符。

例如:

```
>>> b'1234'.isdigit()
True
>>> b'1.23'.isdigit()
False
```

**bytes.islower()**

**bytearray.islower()**

如果序列中至少有一个小写的 ASCII 字符并且没有大写的 ASCII 字符则返回 `True`，否则返回 `False`。

例如:

```
>>> b'hello world'.islower()
True
>>> b'Hello world'.islower()
False
```

小写 ASCII 字符就是字节值包含在序列 `b'abcdefghijklmnopqrstuvwxyz'` 中的字符。大写 ASCII 字符就是字节值包含在序列 `b'ABCDEFGHIJKLMNOPQRSTUVWXYZ'` 中的字符。

**bytes.isspace()**

**bytearray.isspace()**

如果序列中的所有字节都是 ASCII 空白字符且序列非空则返回 `True`，否则返回 `False`。ASCII 空白字符即序列 `b' \t\n\r\x0b\f'` 中的那些字节值（空格、制表符、换行、回车、垂直制表、换页）。

**bytes.istitle()**

**bytearray.istitle()**

如果序列为 ASCII 标题大小写形式并且序列非空则返回 `True`，否则返回 `False`。请参阅 `bytes.title()` 了解有关“标题大小写”的详细定义。

例如:

```
>>> b'Hello World'.istitle()
True
>>> b'Hello world'.istitle()
False
```

**bytes.isupper()**

**bytearray.isupper()**

如果序列中至少有一个大写字母 ASCII 字符并且没有小写 ASCII 字符则返回 `True`，否则返回 `False`。

例如:

```
>>> b'HELLO WORLD'.isupper()
True
>>> b'Hello world'.isupper()
False
```

小写 ASCII 字符就是字节值包含在序列 `b'abcdefghijklmnopqrstuvwxyz'` 中的字符。大写 ASCII 字符就是字节值包含在序列 `b'ABCDEFGHIJKLMNOPQRSTUVWXYZ'` 中的字符。

**bytes.lower()**

**bytearray.lower()**

返回原序列的副本，其所有大写 ASCII 字符均转换为对应的小写形式。

例如:

```
>>> b'Hello World'.lower()
b'hello world'
```

小写 ASCII 字符就是字节值包含在序列 `b'abcdefghijklmnopqrstuvwxyz'` 中的字符。大写 ASCII 字符就是字节值包含在序列 `b'ABCDEFGHIJKLMNOPQRSTUVWXYZ'` 中的字符。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.splitlines(*keepends=False*)**

**bytearray.splitlines(*keepends=False*)**

返回由原二进制序列中各行组成的列表，在 ASCII 行边界符的位置拆分。此方法使用 [universal newlines](https://docs.python.org/zh-cn/3/glossary.html#term-universal-newlines) 方式来分行。 结果列表中不包含换行符，除非给出了 *keepends* 且为真值。

例如:

```
>>> b'ab c\n\nde fg\rkl\r\n'.splitlines()
[b'ab c', b'', b'de fg', b'kl']
>>> b'ab c\n\nde fg\rkl\r\n'.splitlines(keepends=True)
[b'ab c\n', b'\n', b'de fg\r', b'kl\r\n']
```

不同于 `split()`，当给出了分隔符 *sep* 时，对于空字符串此方法将返回一个空列表，而末尾的换行不会令结果中增加额外的行:

```
>>> b"".split(b'\n'), b"Two lines\n".split(b'\n')
([b''], [b'Two lines', b''])
>>> b"".splitlines(), b"One line\n".splitlines()
([], [b'One line'])
```

**bytes.swapcase()**

**bytearray.swapcase()**

返回原序列的副本，其所有小写 ASCII 字符均转换为对应的大写形式，反之亦反。

例如:

```
>>> b'Hello World'.swapcase()
b'hELLO wORLD'
```

小写 ASCII 字符就是字节值包含在序列 `b'abcdefghijklmnopqrstuvwxyz'` 中的字符。大写 ASCII 字符就是字节值包含在序列 `b'ABCDEFGHIJKLMNOPQRSTUVWXYZ'` 中的字符。

不同于 `str.swapcase()`，在二进制版本下 `bin.swapcase().swapcase() == bin` 始终成立。 大小写转换在 ASCII 中是对称的，即使其对于任意 Unicode 码位来说并不总是成立。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.title()**

**bytearray.title()**

返回原二进制序列的标题版本，其中每个单词以一个大写 ASCII 字符为开头，其余字母为小写。不区别大小写的字节值将保持原样不变。

例如:

```
>>> b'Hello world'.title()
b'Hello World'
```

小写 ASCII 字符就是字节值包含在序列 `b'abcdefghijklmnopqrstuvwxyz'` 中的字符。大写 ASCII 字符就是字节值包含在序列 `b'ABCDEFGHIJKLMNOPQRSTUVWXYZ'` 中的字符。所有其他字节值都不区分大小写。

该算法使用一种简单的与语言无关的定义，将连续的字母组合视为单词。 该定义在多数情况下都很有效，但它也意味着代表缩写形式与所有格的撇号也会成为单词边界，这可能导致不希望的结果:

```
>>> b"they're bill's friends from the UK".title()
b"They'Re Bill'S Friends From The Uk"
```

可以使用正则表达式来构建针对撇号的特别处理:

```
>>> import re
>>> def titlecase(s):
...     return re.sub(rb"[A-Za-z]+('[A-Za-z]+)?",
...                   lambda mo: mo.group(0)[0:1].upper() +
...                              mo.group(0)[1:].lower(),
...                   s)
...
>>> titlecase(b"they're bill's friends.")
b"They're Bill's Friends."
```

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.upper()**

**bytearray.upper()**

返回原序列的副本，其所有小写 ASCII 字符均转换为对应的大写形式。

例如:

```
>>> b'Hello World'.upper()
b'HELLO WORLD'
```

小写 ASCII 字符就是字节值包含在序列 `b'abcdefghijklmnopqrstuvwxyz'` 中的字符。大写 ASCII 字符就是字节值包含在序列 `b'ABCDEFGHIJKLMNOPQRSTUVWXYZ'` 中的字符。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

**bytes.zfill(*width*, */*)**

**bytearray.zfill(*width*, */*)**

返回原序列的副本，在左边填充 `b'0'` 数码使序列长度为 *width*。正负值前缀 (`b'+'`/ `b'-'`) 的处理方式是在正负符号 *之后* 填充而非在之前。对于 `bytes` 对象，如果 *width* 小于等于 `len(seq)` 则返回原序列。

例如:

```
>>> b"42".zfill(5)
b'00042'
>>> b"-42".zfill(5)
b'-0042'
```

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

#### `printf` 风格的字节串格式化

备注

此处介绍的格式化操作具有多种怪异特性，可能导致许多常见错误（例如无法正确显示元组和字典）。如果要打印的值可能为元组或字典，请将其放入一个元组中。

字节串对象 (`bytes`/`bytearray`) 具有一种特殊的内置操作：使用 `%` (取模) 运算符。 这也被称为字节串的 *格式化* 或 *插值* 运算符。 对于 `format % values` (其中 *format* 为一个字节串对象)，在 *format* 中的 `%` 转换标记符将被替换为零个或多个 *values* 条目。 其效果类似于在 C 语言中使用 `sprintf()` 函数。

如果 *format* 要求一个单独参数，则 *values* 可以为一个非元组对象。 [5] 否则的话，*values* 必须或是一个包含项数与格式字节串对象中指定的转换符项数相同的元组，或者是一个单独的映射对象（例如字典）。

转换标记符包含两个或更多字符并具有以下组成，且必须遵循此处规定的顺序：

1. `'%'` 字符，用于标记转换符的起始。
2. 映射键（可选），由加圆括号的字符序列组成 (例如 `(somename)`)。
3. 转换旗标（可选），用于影响某些转换类型的结果。
4. 最小字段宽度（可选）。如果指定为 `'*'` (星号)，则实际宽度会从 *values* 元组的下一元素中读取，要转换的对象则为最小字段宽度和可选的精度之后的元素。
5. 精度（可选），以在 `'.'` (点号) 之后加精度值的形式给出。如果指定为 `'*'` (星号)，则实际精度会从 *values* 元组的下一元素中读取，要转换的对象则为精度之后的元素。
6. 长度修饰符（可选）。
7. 转换类型。

当右边的参数为一个字典（或其他映射类型）时，字节串对象中的格式 *必须* 包含加圆括号的映射键，对应 `'%'` 字符之后字典中的每一项。 映射键将从映射中选取要格式化的值。例如：

```
>>> print(b'%(language)s has %(number)03d quote types.' %
...       {b'language': b"Python", b"number": 2})
b'Python has 002 quote types.'
```

在此情况下格式中不能出现 `*` 标记符（因其需要一个序列类的参数列表）。

转换旗标为：

| 标志位 | 含义 |
| --- | --- |
| `'#'` | 值的转换将使用“替代形式”（具体定义见下文）。 |
| `'0'` | 转换将为数字值填充零字符。 |
| `'-'` | 转换值将靠左对齐（如果同时给出 `'0'` 转换，则会覆盖后者）。 |
| `' '` | (空格) 符号位转换产生的正数（或空字符串）前将留出一个空格。 |
| `'+'` | 符号字符 (`'+'` 或 `'-'`) 将显示于转换结果的开头（会覆盖 "空格" 旗标）。 |

可以给出长度修饰符 (`h`, `l` 或 `L`)，但会被忽略，因为对 Python 来说没有必要 -- 所以 `%ld` 等价于 `%d`。

转换类型为：

| 转换符 | 含义 | 备注 |
| --- | --- | --- |
| `'d'` | 有符号十进制整数。 |  |
| `'i'` | 有符号十进制整数。 |  |
| `'o'` | 有符号八进制数。 | (1) |
| `'u'` | 过时类型 -- 等价于 `'d'`。 | (8) |
| `'x'` | 有符号十六进制数（小写）。 | (2) |
| `'X'` | 有符号十六进制数（大写）。 | (2) |
| `'e'` | 浮点指数格式（小写）。 | (3) |
| `'E'` | 浮点指数格式（大写）。 | (3) |
| `'f'` | 浮点十进制格式。 | (3) |
| `'F'` | 浮点十进制格式。 | (3) |
| `'g'` | 浮点格式。如果指数小于 -4 或不小于精度则使用小写指数格式，否则使用十进制格式。 | (4) |
| `'G'` | 浮点格式。如果指数小于 -4 或不小于精度则使用大写指数格式，否则使用十进制格式。 | (4) |
| `'c'` | 单个字节（接受整数或单个字节对象）。 |  |
| `'b'` | 字节串（任何遵循 [缓冲区协议](https://docs.python.org/zh-cn/3/c-api/buffer.html#bufferobjects) 或是具有 [`__bytes__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__bytes__) 的对象）。 | (5) |
| `'s'` | `'s'` 是 `'b'` 的一个别名，只应当在基于 Python2/3 的代码中使用。 | (6) |
| `'a'` | 字节串（使用 `repr(obj).encode('ascii', 'backslashreplace')` 来转换任意 Python 对象）。 | (5) |
| `'r'` | `'r'` 是 `'a'` 的一个别名，只应当在基于 Python2/3 的代码中使用。 | (7) |
| `'%'` | 不转换参数，在结果中输出一个 `'%'` 字符。 |  |

备注：

1. 此替代形式会在第一个数码之前插入标示八进制数的前缀 (`'0o'`)。
2. 此替代形式会在第一个数码之前插入 `'0x'` 或 `'0X'` 前缀（取决于是使用 `'x'` 还是 `'X'` 格式）。
3. 此替代形式总是会在结果中包含一个小数点，即使其后并没有数码。

   小数点后的数码位数由精度决定，默认为 6。
4. 此替代形式总是会在结果中包含一个小数点，末尾各位的零不会如其他情况下那样被移除。

   小数点前后的有效数码位数由精度决定，默认为 6。
5. 如果精度为 `N`，输出将截短为 `N` 个字符。
6. `b'%s'` 已弃用，但在 3.x 系列中将不会被移除。
7. `b'%r'` 已弃用，但在 3.x 系列中将不会被移除。
8. 参见 [**PEP 237**](https://peps.python.org/pep-0237/)。

备注

此方法的 bytearray 版本 *并非* 原地操作 —— 它总是产生一个新对象，即便没有做任何改变。

参见

[**PEP 461**](https://peps.python.org/pep-0461/) - 为 bytes 和 bytearray 添加 % 格式化

在 3.5 版本加入.

#### 内存视图

`memoryview` 对象允许 Python 代码访问一个对象的内部数据，只要该对象支持 [缓冲区协议](https://docs.python.org/zh-cn/3/c-api/buffer.html#bufferobjects) 而无需进行拷贝。

**class memoryview(*object*)**

创建一个引用 *object* 的 `memoryview`。 *object* 必须支持缓冲区协议。支持缓冲区协议的内置对象有 `bytes` 和 `bytearray`。

`memoryview` 有 **元素** 的概念， **元素** 指由原始 *object* 处理的原子内存单元。对于许多简单的类型，如 `bytes` 和 `bytearray`，一个元素是一个字节，但其他类型，如 [`array.array`](https://docs.python.org/zh-cn/3/library/array.html#array.array) 可能有更大的元素。

`memoryview` 是对应其下层数据的 [泛型](https://docs.python.org/zh-cn/3/library/typing.html#generics) 对象。

`len(view)` 等于 `tolist()` 的长度，它是视图的嵌套列表表示形式。 如果 `view.ndim == 1`，它将等于视图中元素的数量。

在 3.12 版本发生变更: 如果 `view.ndim == 0`，现在 `len(view)` 将引发 [`TypeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#TypeError) 而不是返回 1.

`itemsize` 属性将给出单个元素的字节数。

`memoryview` 支持通过切片和索引访问其元素。一维切片的结果将是一个子视图:

```
>>> v = memoryview(b'abcefg')
>>> v[1]
98
>>> v[-1]
103
>>> v[1:4]
<memory at 0x7f3ddc9f4350>
>>> bytes(v[1:4])
b'bce'
```

如果 `format` 是一个来自于 [`struct`](https://docs.python.org/zh-cn/3/library/struct.html#module-struct) 模块的原生格式说明符，则也支持使用整数或由整数构成的元组进行索引，并返回具有正确类型的单个 *元素*。 一维内存视图可以使用一个整数或由一个整数构成的元组进行索引。多维内存视图可以使用由恰好 *ndim* 个整数构成的元素进行索引，*ndim* 即其维度。零维内存视图可以使用空元组进行索引。

这里是一个使用非字节格式的例子:

```
>>> import array
>>> a = array.array('l', [-11111111, 22222222, -33333333, 44444444])
>>> m = memoryview(a)
>>> m[0]
-11111111
>>> m[-1]
44444444
>>> m[::2].tolist()
[-11111111, -33333333]
```

如果下层对象是可写的，则内存视图支持一维切片赋值。改变大小则不被允许:

```
>>> data = bytearray(b'abcefg')
>>> v = memoryview(data)
>>> v.readonly
False
>>> v[0] = ord(b'z')
>>> data
bytearray(b'zbcefg')
>>> v[1:4] = b'123'
>>> data
bytearray(b'z123fg')
>>> v[2:3] = b'spam'
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
ValueError: memoryview assignment: lvalue and rvalue have different structures
>>> v[2:6] = b'spam'
>>> data
bytearray(b'z1spam')
```

格式符为 'B', 'b' 或 'c' 的 [hashable](https://docs.python.org/zh-cn/3/glossary.html#term-hashable) (只读) 类型的一维内存视图也是可哈希对象。哈希被定义为 `hash(m) == hash(m.tobytes())`:

```
>>> v = memoryview(b'abcefg')
>>> hash(v) == hash(b'abcefg')
True
>>> hash(v[2:4]) == hash(b'ce')
True
>>> hash(v[::-2]) == hash(b'abcefg'[::-2])
True
```

在 3.3 版本发生变更: 一维内存视图现在可以被切片。格式符为 'B', 'b' 或 'c' 的一维内存视图现在是 [hashable](https://docs.python.org/zh-cn/3/glossary.html#term-hashable)。

在 3.4 版本发生变更: 内存视图现在会自动注册为 [`collections.abc.Sequence`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Sequence)

在 3.5 版本发生变更: 内存视图现在可使用整数元组进行索引。

在 3.14 版本发生变更: memoryview 现在是一个 [generic type](https://docs.python.org/zh-cn/3/glossary.html#term-generic-type)。

`memoryview` 具有以下一些方法：

**__eq__(*exporter*)**

memoryview 与 [**PEP 3118**](https://peps.python.org/pep-3118/) 中的导出器这两者如果形状相同，并且如果当使用 [`struct`](https://docs.python.org/zh-cn/3/library/struct.html#module-struct) 语法解读操作数的相应格式代码时所有对应值都相同，则它们就是等价的。

对于 `tolist()` 当前所支持的 [`struct`](https://docs.python.org/zh-cn/3/library/struct.html#module-struct) 格式字符串子集，如果 `v.tolist() == w.tolist()` 则 `v` 和 `w` 相等:

```
>>> import array
>>> a = array.array('I', [1, 2, 3, 4, 5])
>>> b = array.array('d', [1.0, 2.0, 3.0, 4.0, 5.0])
>>> c = array.array('b', [5, 3, 1])
>>> x = memoryview(a)
>>> y = memoryview(b)
>>> x == a == y == b
True
>>> x.tolist() == a.tolist() == y.tolist() == b.tolist()
True
>>> z = y[::-2]
>>> z == c
True
>>> z.tolist() == c.tolist()
True
```

如果两边的格式字符串都不被 [`struct`](https://docs.python.org/zh-cn/3/library/struct.html#module-struct) 模块所支持，则两对象比较结果总是不相等（即使格式字符串和缓冲区内容相同）:

```
>>> from ctypes import BigEndianStructure, c_long
>>> class BEPoint(BigEndianStructure):
...     _fields_ = [("x", c_long), ("y", c_long)]
...
>>> point = BEPoint(100, 200)
>>> a = memoryview(point)
>>> b = memoryview(point)
>>> a == point
False
>>> a == b
False
```

请注意，与浮点数的情况一样，对于内存视图对象来说，`v is w` 也 *并不* 意味着 `v == w`。

在 3.3 版本发生变更: 之前的版本比较原始内存时会忽略条目的格式与逻辑数组结构。

**tobytes(*order='C'*)**

将缓冲区中的数据作为字节串返回。这相当于在内存视图上调用 `bytes` 构造器。

```
>>> m = memoryview(b"abc")
>>> m.tobytes()
b'abc'
>>> bytes(m)
b'abc'
```

对于非连续数组，结果等于平面化表示的列表，其中所有元素都转换为字节串。 `tobytes()` 支持所有格式字符串，不符合 [`struct`](https://docs.python.org/zh-cn/3/library/struct.html#module-struct) 模块语法的那些也包括在内。

在 3.8 版本加入: *order* 可以为 {'C', 'F', 'A'}。当 *order* 为 'C' 或 'F' 时，原始数组的数据会被转换至 C 或 Fortran 顺序。对于连续视图，'A' 会返回物理内存的精确副本。特别地，内存中的 Fortran 顺序会被保留。对于非连续视图，数据会先被转换为 C 形式。 *order=None* 与 *order='C'* 是相同的。

**hex(***, *bytes_per_sep=1*)**

**hex(*sep*, *bytes_per_sep=1*)**

返回一个字符串对象，其中分别以两个十六进制数码表示缓冲区里的每个字节。

```
>>> m = memoryview(b"abc")
>>> m.hex()
'616263'
```

在 3.5 版本加入.

在 3.8 版本发生变更: 与 `bytes.hex()` 相似， `memoryview.hex()` 现在支持可选的 *sep* 和 *bytes_per_sep* 参数以在十六进制输出的字节之间插入分隔符。

**tolist()**

将缓冲区内的数据以一个元素列表的形式返回。

```
>>> memoryview(b'abc').tolist()
[97, 98, 99]
>>> import array
>>> a = array.array('d', [1.1, 2.2, 3.3])
>>> m = memoryview(a)
>>> m.tolist()
[1.1, 2.2, 3.3]
```

在 3.3 版本发生变更: `tolist()` 现在支持 [`struct`](https://docs.python.org/zh-cn/3/library/struct.html#module-struct) 模块语法中的所有单字符原生格式以及多维表示形式。

**toreadonly()**

返回 memoryview 对象的只读版本。原始的 memoryview 对象不会被改变。

```
>>> m = memoryview(bytearray(b'abc'))
>>> mm = m.toreadonly()
>>> mm.tolist()
[97, 98, 99]
>>> mm[0] = 42
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
TypeError: cannot modify read-only memory
>>> m[0] = 43
>>> mm.tolist()
[43, 98, 99]
```

在 3.8 版本加入.

**release()**

释放由内存视图对象所公开的底层缓冲区。许多对象在被视图所获取时都会采取特殊动作（例如，`bytearray` 将会暂时禁止调整大小）；因此，调用 release() 可以方便地尽早去除这些限制（并释放任何多余的资源）。

在此方法被调用后，任何对该视图的进一步操作都将引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError) (除了可被多次调用的 `release()` 本身):

```
>>> m = memoryview(b'abc')
>>> m.release()
>>> m[0]
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
ValueError: operation forbidden on released memoryview object
```

使用 `with` 语句，可以通过上下文管理协议达到类似的效果:

```
>>> with memoryview(b'abc') as m:
...     m[0]
...
97
>>> m[0]
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
ValueError: operation forbidden on released memoryview object
```

在 3.2 版本加入.

**cast(*format*, */*)**

**cast(*format*, *shape*, */*)**

将内存视图转化为新的格式或形状。 *shape* 默认为 `[byte_length//new_itemsize]`，这意味着结果视图将是一维的。 返回值是一个新的内存视图，但缓冲区本身不会被复制。支持的转化有 1D -> C-[contiguous](https://docs.python.org/zh-cn/3/glossary.html#term-contiguous) 和 C-contiguous -> 1D。

目标格式被限制为 [`struct`](https://docs.python.org/zh-cn/3/library/struct.html#module-struct) 语法中的单一元素的原生格式。这些格式中的一种必须为字节格式 ('B', 'b' 或 'c')。 结果的字节长度必须与原始长度相同。请注意全部字节长度可能取决于具体操作系统。

将 1D/long 转换为 1D/unsigned bytes:

```
>>> import array
>>> a = array.array('l', [1,2,3])
>>> x = memoryview(a)
>>> x.format
'l'
>>> x.itemsize
8
>>> len(x)
3
>>> x.nbytes
24
>>> y = x.cast('B')
>>> y.format
'B'
>>> y.itemsize
1
>>> len(y)
24
>>> y.nbytes
24
```

将 1D/unsigned bytes 转换为 1D/char:

```
>>> b = bytearray(b'zyz')
>>> x = memoryview(b)
>>> x[0] = b'a'
Traceback (most recent call last):
  ...
TypeError: memoryview: invalid type for format 'B'
>>> y = x.cast('c')
>>> y[0] = b'a'
>>> b
bytearray(b'ayz')
```

将 1D/bytes 转换为 3D/ints 再转换为 1D/signed char:

```
>>> import struct
>>> buf = struct.pack("i"*12, *list(range(12)))
>>> x = memoryview(buf)
>>> y = x.cast('i', shape=[2,2,3])
>>> y.tolist()
[[[0, 1, 2], [3, 4, 5]], [[6, 7, 8], [9, 10, 11]]]
>>> y.format
'i'
>>> y.itemsize
4
>>> len(y)
2
>>> y.nbytes
48
>>> z = y.cast('b')
>>> z.format
'b'
>>> z.itemsize
1
>>> len(z)
48
>>> z.nbytes
48
```

将 1D/unsigned long 转换为 2D/unsigned long:

```
>>> buf = struct.pack("L"*6, *list(range(6)))
>>> x = memoryview(buf)
>>> y = x.cast('L', shape=[2,3])
>>> len(y)
2
>>> y.nbytes
48
>>> y.tolist()
[[0, 1, 2], [3, 4, 5]]
```

在 3.3 版本加入.

在 3.5 版本发生变更: 当转换为字节视图时，源格式将不再受限。

**count(*value*, */*)**

统计 *value* 出现的次数。

在 3.14 版本加入.

**index(*value*, *start=0*, *stop=sys.maxsize*, */*)**

返回 *value* 首次出现的项的索引号（在索引号 *start* 或其后且在索引号 *stop* 之前）。

如果找不到 *value* 则会引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError)。

在 3.14 版本加入.

还存在一些可用的只读属性：

**obj**

内存视图的下层对象:

```
>>> b  = bytearray(b'xyz')
>>> m = memoryview(b)
>>> m.obj is b
True
```

在 3.3 版本加入.

**nbytes**

`nbytes == product(shape) * itemsize == len(m.tobytes())`。 这是数组在连续表示时将会占用的空间总字节数。它不一定等于 `len(m)`:

```
>>> import array
>>> a = array.array('i', [1,2,3,4,5])
>>> m = memoryview(a)
>>> len(m)
5
>>> m.nbytes
20
>>> y = m[::2]
>>> len(y)
3
>>> y.nbytes
12
>>> len(y.tobytes())
12
```

多维数组:

```
>>> import struct
>>> buf = struct.pack("d"*12, *[1.5*x for x in range(12)])
>>> x = memoryview(buf)
>>> y = x.cast('d', shape=[3,4])
>>> y.tolist()
[[0.0, 1.5, 3.0, 4.5], [6.0, 7.5, 9.0, 10.5], [12.0, 13.5, 15.0, 16.5]]
>>> len(y)
3
>>> y.nbytes
96
```

在 3.3 版本加入.

**readonly**

一个表明内存是否只读的布尔值。

**format**

一个字符串，包含视图中每个元素的格式（表示为 [`struct`](https://docs.python.org/zh-cn/3/library/struct.html#module-struct) 模块样式）。内存视图可以从具有任意格式字符串的导出器创建，但某些方法 (例如 `tolist()`) 仅限于原生的单元素格式。

在 3.3 版本发生变更: 格式 `'B'` 现在会按照 struct 模块语法来处理。这意味着 `memoryview(b'abc')[0] == b'abc'[0] == 97`。

**itemsize**

memoryview 中每个元素以字节表示的大小:

```
>>> import array, struct
>>> m = memoryview(array.array('H', [32000, 32001, 32002]))
>>> m.itemsize
2
>>> m[0]
32000
>>> struct.calcsize('H') == m.itemsize
True
```

**ndim**

一个整数，表示内存所代表的多维数组具有多少个维度。

**shape**

一个整数元组，通过 `ndim` 的长度值给出内存所代表的 N 维数组的形状。

在 3.3 版本发生变更: 当 ndim = 0 时值为空元组而不再为 `None`。

**strides**

一个整数元组，通过 `ndim` 的长度给出以字节表示的大小，以便访问数组中每个维度上的每个元素。

在 3.3 版本发生变更: 当 ndim = 0 时值为空元组而不再为 `None`。

**suboffsets**

供 PIL 风格的数组内部使用。该值仅作为参考信息。

**c_contiguous**

一个表明内存是否为 C-[contiguous](https://docs.python.org/zh-cn/3/glossary.html#term-contiguous) 的布尔值。

在 3.3 版本加入.

**f_contiguous**

一个表明内存是否为 Fortran [contiguous](https://docs.python.org/zh-cn/3/glossary.html#term-contiguous) 的布尔值。

在 3.3 版本加入.

**contiguous**

一个表明内存是否为 [contiguous](https://docs.python.org/zh-cn/3/glossary.html#term-contiguous) 的布尔值。

在 3.3 版本加入.

有关 [free-threaded build](https://docs.python.org/zh-cn/3/glossary.html#term-free-threaded-build) 中 `memoryview` 对象线程安全性的信息，请参阅 [memoryview 对象的线程安全性](https://docs.python.org/zh-cn/3/builtins/threadsafety.html#thread-safety-memoryview)。

### 集合类型 --- `set`, `frozenset`

*set* 对象是由互不相同的 [可哈希对象](https://docs.python.org/zh-cn/3/glossary.html#term-hashable) 对象组成的无序集合。常见用途包括成员检测、去除序列中的重复项，以及计算交集、并集、差集和对称差集等数学运算。（其它容器请参阅内置的 `dict`、`list` 和 `tuple` 类，以及 [`collections`](https://docs.python.org/zh-cn/3/library/collections.html#module-collections) 模块。）各种集合运算的开销请参阅 [内置类型操作的时间复杂度](https://docs.python.org/zh-cn/3/builtins/time-complexity.html#time-complexity)。

与其他多项集一样，集合也支持 `x in set`, `len(set)` 和 `for x in set`。 作为一种无序的多项集，集合并不记录元素位置或插入顺序。相应地，集合不支持索引、切片或其他序列类的操作。

目前有两种内置集合类型，`set` 和 `frozenset`。 `set` 类型是可变的 --- 其内容可以使用 `add()` 和 `remove()` 这样的方法来改变。 由于是可变的，它没有哈希值并且不能被用作字典的键或其他集合的元素。 `frozenset` 类型是不可变的并且为 [hashable](https://docs.python.org/zh-cn/3/glossary.html#term-hashable) --- 其内容在被创建后不能再改变；因此它可以被用作字典的键或其他集合的元素。

除了可以使用 `set` 构造器，非空的 set (不是 frozenset) 还可以通过将以逗号分隔的元素列表包含于花括号之内来创建，例如: `{'jack', 'sjoerd'}`。

两个类的构造器具有相同的作用方式：

**class set(*iterable=()*, */*)**

**class frozenset(*iterable=()*, */*)**

返回一个新的 set 或 frozenset 对象，其元素来自于 *iterable*。集合的元素必须为 [hashable](https://docs.python.org/zh-cn/3/glossary.html#term-hashable)。 要表示由集合对象构成的集合，所有的内层集合必须为 `frozenset` 对象。如果未指定 *iterable*，则将返回一个新的空集合。

集合可用多种方式来创建：

- 使用花括号内以逗号分隔元素的方式: `{'jack', 'sjoerd'}`
- 使用集合推导式: `{c for c in 'abracadabra' if c not in 'abc'}`
- 使用类型构造器: `set()`, `set('foobar')`, `set(['a', 'b', 'foo'])`

`set` 和 `frozenset` 的实例提供以下操作：

**len(s)**

返回集合 *s* 中的元素数量（即 *s* 的基数）。

**x in s**

检测 *x* 是否为 *s* 中的成员。

**x not in s**

检测 *x* 是否非 *s* 中的成员。

**frozenset.isdisjoint(*other*, */*)**

**set.isdisjoint(*other*, */*)**

如果集合中没有与 *other* 共有的元素则返回 `True`。当且仅当两个集合的交集为空集合时，两者为不相交集合。

**frozenset.issubset(*other*, */*)**

**set.issubset(*other*, */*)**

**set &lt;= other**

检测是否集合中的每个元素都在 *other* 之中。

**set &lt; other**

检测集合是否为 *other* 的真子集，即 `set <= other and set != other`。

**frozenset.issuperset(*other*, */*)**

**set.issuperset(*other*, */*)**

**set >= other**

检测是否 *other* 中的每个元素都在集合之中。

**set > other**

检测集合是否为 *other* 的真超集，即 `set >= other and set != other`。

**frozenset.union(**others*)**

**set.union(**others*)**

**set | other | ...**

返回一个新集合，其中包含来自原集合以及 others 指定的所有集合中的元素。

**frozenset.intersection(**others*)**

**set.intersection(**others*)**

**set & other & ...**

返回一个新集合，其中包含原集合以及 others 指定的所有集合中共有的元素。

**frozenset.difference(**others*)**

**set.difference(**others*)**

**set - other - ...**

返回一个新集合，其中包含原集合中在 others 指定的其他集合中不存在的元素。

**frozenset.symmetric_difference(*other*, */*)**

**set.symmetric_difference(*other*, */*)**

**set ^ other**

返回一个新集合，其中的元素或属于原集合或属于 *other* 指定的其他集合，但不能同时属于两者。

**frozenset.copy()**

**set.copy()**

返回原集合的浅拷贝。

请注意，非运算符版本的 `union()`, `intersection()`, `difference()`, `symmetric_difference()`, `issubset()` 和 `issuperset()` 方法可接受任何可迭代对象作为参数。相比之下，基于运算符的对应方法则要求参数为集合。这将能避免像 `set('abc') & 'cbs'` 这样出错的结构而换成了可读性更好的 `set('abc').intersection('cbs')`。

`set` 和 `frozenset` 均支持集合与集合的比较。 两个集合当且仅当每个集合中的每个元素均包含于另一个集合之内（即各为对方的子集）时则相等。 一个集合当且仅当其为另一个集合的真子集（即为后者的子集但两者不相等）时则小于另一个集合。 一个集合当且仅当其为另一个集合的真超集（即为后者的超集但两者不相等）时则大于另一个集合。

`set` 的实例与 `frozenset` 的实例之间基于它们的成员进行比较。例如 `set('abc') == frozenset('abc')` 返回 `True`，`set('abc') in set([frozenset('abc')])` 也一样。

子集与相等比较并不能推广为完全排序函数。例如，任意两个非空且不相交的集合不相等且互不为对方的子集，因此以下 *所有* 比较均返回 `False`: `a<b`、`a==b` 或 `a>b`。

由于集合仅定义了部分排序（子集关系），因此由集合构成的列表 `list.sort()` 方法的输出并无定义。

集合的元素，与字典的键类似，必须为 [hashable](https://docs.python.org/zh-cn/3/glossary.html#term-hashable)。

混合了 `set` 实例与 `frozenset` 的二元运算将返回与第一个操作数相同的类型。例如: `frozenset('ab') | set('bc')` 将返回 `frozenset` 的实例。

下表列出了可用于 `set` 而不能用于不可变的 `frozenset` 实例的操作：

**set.update(**others*)**

**set |= other | ...**

更新集合，添加来自 others 中的所有元素。

**set.intersection_update(**others*)**

**set &= other & ...**

更新集合，只保留其中在所有 others 中也存在的元素。

**set.difference_update(**others*)**

**set -= other | ...**

更新集合，移除其中也存在于 others 中的元素。

**set.symmetric_difference_update(*other*, */*)**

**set ^= other**

更新集合，只保留存在于集合的一方而非共同存在的元素。

**set.add(*elem*, */*)**

将元素 *elem* 添加到集合中。

**set.remove(*elem*, */*)**

从集合中移除元素 *elem*。如果 *elem* 不存在于集合中则会引发 [`KeyError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#KeyError)。

**set.discard(*elem*, */*)**

如果元素 *elem* 存在于集合中则将其移除。

**set.pop()**

从集合中移除并返回任意一个元素。如果集合为空则会引发 [`KeyError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#KeyError)。

**set.clear()**

从集合中移除所有元素。

请注意，非运算符版本的 `update()`, `intersection_update()`, `difference_update()` 和 `symmetric_difference_update()` 方法可接受任意可迭代对象作为参数。

请注意，[`__contains__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__contains__)、`remove()` 和 `discard()` 方法的 *elem* 参数可以是集合。在这种情况下，系统会搜索一个等价的 frozenset。

集合与冻结集合是对应其元素类型的 [泛型](https://docs.python.org/zh-cn/3/library/typing.html#generics) 对象。

参见

有关 `set` 对象的线程安全性保证的详情，请参阅 [集合对象的线程安全性](https://docs.python.org/zh-cn/3/builtins/threadsafety.html#thread-safety-set)。

### 映射类型 --- `dict`，`frozendict`

[映射](https://docs.python.org/zh-cn/3/glossary.html#term-mapping) 对象将 [可哈希对象](https://docs.python.org/zh-cn/3/glossary.html#term-hashable) 值映射到任意对象。目前有两种标准映射类型：*dictionary* 和 `frozendict`。（对于其他容器，请参阅内置的 `list`、`set` 和 `tuple` 类，以及 [`collections`](https://docs.python.org/zh-cn/3/library/collections.html#module-collections) 模块。）有关各种字典操作的成本，请参阅 [内置类型操作的时间复杂度](https://docs.python.org/zh-cn/3/builtins/time-complexity.html#time-complexity)。

字典的键 *几乎* 可以为任何值。不是 [hashable](https://docs.python.org/zh-cn/3/glossary.html#term-hashable) 的值，即包含列表、字典或其他可变类型（按值比较而非按对象标识比较）的值不可被用作键。比较结果相等的值（如 `1`, `1.0` 和 `True` 等）可被互换使用以索引同一个字典条目。

**class dict(***kwargs*)**

**class dict(*mapping*, */*, ***kwargs*)**

**class dict(*iterable*, */*, ***kwargs*)**

返回一个新的字典，基于可选的位置参数和可能为空的关键字参数集来初始化。

字典可用多种方式来创建：

- 使用花括号内以逗号分隔 `key: value` 对的方式: `{'jack': 4098, 'sjoerd': 4127}` 或 `{4098: 'jack', 4127: 'sjoerd'}`
- 使用字典推导式：`{x: x ** 2 for x in range(10)}`
- 使用类型构造器: `dict()`, `dict([('foo', 100), ('bar', 200)])`, `dict(foo=100, bar=200)`

如果没有给出位置参数，将创建一个空字典。如果给出一个位置参数并且其定义了 `keys()` 方法，则通过在该参数上调用 [`__getitem__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__getitem__) 创建一个字典并包含从该方法返回的每个键。在其他情况下，位置参数必须是一个 [iterable](https://docs.python.org/zh-cn/3/glossary.html#term-iterable) 对象。该可迭代对象中的每一项本身必须是一个恰好包含两个元素的可迭代对象。 每一项中的第一个元素将成为新字典的一个键，第二个元素将成为其对应的值。如果一个键出现多次，该键的最后一个值将成为其在新字典中的对应值。

如果给出了关键字参数，则关键字参数及其值会被加入到基于位置参数创建的字典。如果要加入的键已存在，来自关键字参数的值将替代来自位置参数的值。

字典比较结果当且仅当它们有相同的 `(key, value)` 对时（无论顺序如何）才会相等。顺序比较（'&lt;', '&lt;=', '>=', '>'）会引发 [`TypeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#TypeError)。为了说明字典的创建和相等性规则，下面的示例都返回一个等于 `{\"two": 2, "three": 3}` 的字典:

```
>>> a = dict(one=1, two=2, three=3)
>>> b = {'one': 1, 'two': 2, 'three': 3}
>>> c = dict(zip(['one', 'two', 'three'], [1, 2, 3]))
>>> d = dict([('two', 2), ('one', 1), ('three', 3)])
>>> e = dict({'three': 3, 'one': 1, 'two': 2})
>>> f = dict({'one': 1, 'three': 3}, two=2)
>>> a == b == c == d == e == f
True
```

像第一个例子那样提供关键字参数的方式只能使用有效的 Python 标识符作为键。其他方式则可使用任何有效的键。

字典会保留插入时的顺序。请注意对键的更新不会影响顺序。删除并再次添加的键将被插入到末尾。

```
>>> d = {"one": 1, "two": 2, "three": 3, "four": 4}
>>> d
{'one': 1, 'two': 2, 'three': 3, 'four': 4}
>>> list(d)
['one', 'two', 'three', 'four']
>>> list(d.values())
[1, 2, 3, 4]
>>> d["one"] = 42
>>> d
{'one': 42, 'two': 2, 'three': 3, 'four': 4}
>>> del d["two"]
>>> d["two"] = None
>>> d
{'one': 42, 'three': 3, 'four': 4, 'two': None}
```

在 3.7 版本发生变更: 字典顺序会确保为插入顺序。此行为是自 3.6 版开始的 CPython 实现细节。

字典是对应两个类型的 [泛型](https://docs.python.org/zh-cn/3/library/typing.html#generics) 对象，（分别）表示字典键和值的类型。

这些是字典所支持的操作（因而自定义的映射类型也应当支持）：

**list(d)**

返回字典 *d* 中使用的所有键的列表。

**len(d)**

返回字典 *d* 中的项数。

**d[key]**

返回 *d* 中以 *key* 为键的项。如果映射中不存在 *key* 则会引发 [`KeyError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#KeyError)。

如果字典的子类定义了方法 [`__missing__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__missing__) 并且 *key* 不存在，则 `d[key]` 操作将调用该方法并附带键 *key* 作为参数。`d[key]` 随后将返回或引发 `__missing__(key)` 调用所返回或引发的任何对象或异常。没有其他操作或方法会唤起 `__missing__()`。如果未定义 `__missing__()`，则会引发 [`KeyError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#KeyError)。 `__missing__()` 必须是一个方法；它不能是一个实例变量:

```
>>> class Counter(dict):
...     def __missing__(self, key):
...         return 0
...
>>> c = Counter()
>>> c['red']
0
>>> c['red'] += 1
>>> c['red']
1
```

上面的例子显示了 [`collections.Counter`](https://docs.python.org/zh-cn/3/library/collections.html#collections.Counter) 实现的部分代码。还有另一个不同的 `__missing__()` 方法是由 [`collections.defaultdict`](https://docs.python.org/zh-cn/3/library/collections.html#collections.defaultdict) 所使用的。

**d[key] = value**

将 `d[key]` 设为 *value*。

**del d[key]**

将 `d[key]` 从 *d* 中移除。如果映射中不存在 *key* 则会引发 [`KeyError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#KeyError)。

**key in d**

如果 *d* 中存在键 *key* 则返回 `True`，否则返回 `False`。

**key not in d**

等价于 `not key in d`。

**iter(d)**

返回以字典的键为元素的迭代器。这是 `iter(d.keys())` 的快捷方式。

**clear()**

移除字典中的所有元素。

**copy()**

返回原字典的浅拷贝。

**classmethod fromkeys(*iterable*, *value=None*, */*)**

使用来自 *iterable* 的键创建一个新字典，并将键值设为 *value*。

`fromkeys()` 是一个返回新字典的类方法。 *value* 默认为 `None`。所有值都只引用一个单独的实例，因此让 *value* 成为一个可变对象例如空列表通常是没有意义的。要获取不同的值，请改用 [字典推导式](https://docs.python.org/zh-cn/3/reference/expressions.html#dict)。

**get(*key*, *default=None*, */*)**

如果 *key* 存在于字典中则返回 *key* 的值，否则返回 *default*。如果 *default* 未给出则默认为 `None`，因而此方法绝不会引发 [`KeyError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#KeyError)。

**items()**

返回由字典项 (`(键，值)` 对) 组成的一个新视图。参见 视图对象文档。

**keys()**

返回由字典键组成的一个新视图。参见 视图对象文档。

**pop(*key*, */*)**

**pop(*key*, *default*, */*)**

如果 *key* 存在于字典中则将其移除并返回其值，否则返回 *default*。如果 *default* 未给出且 *key* 不存在于字典中，则会引发 [`KeyError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#KeyError)。

**popitem()**

从字典中移除并返回一个 `(键，值)` 对。键值对会按 LIFO 的顺序被返回。

`popitem()` 适用于对字典进行消耗性的迭代，这在集合算法中经常被使用。如果字典为空，调用 `popitem()` 将引发 [`KeyError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#KeyError).

在 3.7 版本发生变更: 现在会确保采用 LIFO 顺序。在之前的版本中，`popitem()` 会返回一个任意的键/值对。

**reversed(d)**

返回一个逆序获取字典键的迭代器。这是 `reversed(d.keys())` 的快捷方式。

在 3.8 版本加入.

**setdefault(*key*, *default=None*, */*)**

如果字典存在键 *key* ，返回它的值。如果不存在，插入值为 *default* 的键 *key* ，并返回 *default* 。 *default* 默认为 `None`。

**update(***kwargs*)**

**update(*mapping*, */*, ***kwargs*)**

**update(*iterable*, */*, ***kwargs*)**

使用 *mapping* 或 *iterable* 以及 *kwargs* 中的键值对更新字典，并覆盖现有键。返回 `None`。

`update()` 接受另一个具有 `keys()` 方法的对象（在此情况下 [`__getitem__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__getitem__) 将被调用并附带从该方法返回的键）或一个包含键/值对（以长度为二的元组或其他可迭代对象表示）的可迭代对象。 如果指定了关键字参数，则会以其所对应的键/值对更新字典: `d.update(red=1, blue=2)`。

**values()**

返回由字典值组成的一个新视图。参见 视图对象文档。

对两个不同的 `dict.values()` 视图进行相等性比较时，无论这些视图是否属于同一个字典，结果始终为 `False`:

```
>>> d = {'a': 1}
>>> d.values() == d.values()
False
```

**d | other**

合并 *d* 和 *other* 中的键和值来创建一个新的字典，两者必须都是字典。当 *d* 和 *other* 有相同键时， *other* 的值优先。

在 3.9 版本加入.

**d |= other**

用 *other* 的键和值更新字典 *d* ，*other* 可以是 [mapping](https://docs.python.org/zh-cn/3/glossary.html#term-mapping) 或 [iterable](https://docs.python.org/zh-cn/3/glossary.html#term-iterable) 的键值对。当 *d* 和 *other* 有相同键时， *other* 的值优先。

在 3.9 版本加入.

字典和字典视图都是可逆的。

```
>>> d = {"one": 1, "two": 2, "three": 3, "four": 4}
>>> d
{'one': 1, 'two': 2, 'three': 3, 'four': 4}
>>> list(reversed(d))
['four', 'three', 'two', 'one']
>>> list(reversed(d.values()))
[4, 3, 2, 1]
>>> list(reversed(d.items()))
[('four', 4), ('three', 3), ('two', 2), ('one', 1)]
```

在 3.8 版本发生变更: 字典现在是可逆的。

参见

[`types.MappingProxyType`](https://docs.python.org/zh-cn/3/library/types.html#types.MappingProxyType) can be used to create a read-only view of a `dict`. `frozendict` is an immutable version of `dict`.

参见

有关 `dict` 对象的线程安全性保证的详情，请参阅 [字典对象的线程安全性](https://docs.python.org/zh-cn/3/builtins/threadsafety.html#thread-safety-dict)。

#### 字典视图对象

由 `dict.keys()`, `dict.values()` 和 `dict.items()` 所返回的对象是 *视图对象*。该对象提供字典条目的一个动态视图，这意味着当字典改变时，视图也会相应改变。

字典视图可以被迭代以产生与其对应的数据，并支持成员检测：

**len(dictview)**

返回字典中的条目数。

**iter(dictview)**

返回字典中的键、值或项（以 `(键，值)` 为元素的元组表示）的迭代器。

键和值是按插入时的顺序进行迭代的。这样就允许使用 [`zip()`](https://docs.python.org/zh-cn/3/builtins/functions.html#zip) 来创建 `(value, key)` 对: `pairs = zip(d.values(), d.keys())`。 另一个创建相同列表的方式是 `pairs = [(v, k) for (k, v) in d.items()]`.

在添加或删除字典中的条目期间对视图进行迭代可能引发 [`RuntimeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#RuntimeError) 或者无法完全迭代所有条目。

在 3.7 版本发生变更: 字典顺序会确保为插入顺序。

**x in dictview**

如果 *x* 是对应字典中存在的键、值或项（在最后一种情况下 *x* 应为一个 `(键，值)` 元组）则返回 `True`。

**reversed(dictview)**

返回一个逆序获取字典键、值或项的迭代器。视图将按与插入时相反的顺序进行迭代。

在 3.8 版本发生变更: 字典视图现在是可逆的。

**dictview.mapping**

返回 [`types.MappingProxyType`](https://docs.python.org/zh-cn/3/library/types.html#types.MappingProxyType) 对象，封装了字典视图指向的原始字典。

在 3.10 版本加入.

键视图与集合类似因为其条目是唯一的并且为 [hashable](https://docs.python.org/zh-cn/3/glossary.html#term-hashable)。条视图也有类似集合的操作因为 (键，值) 对是唯一的并且键是可哈希的。 如果条目视图中的所有值也都是可哈希的，那么条目视图就可以与其他集合执行互操作。 （值视图不会被认为与集合类似因为条目通常不是唯一的）。 对于与集合类似的视图，可以使用为抽象基类 [`collections.abc.Set`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Set) 定义的所有操作（例如，`==`, `<` 或 `^` 等）。虽然使用了集合运算符，但与集合类似的视图接受任何可迭代对象作为其操作数，而不像集合那样只接受集合作为输入。

一个使用字典视图的示例:

```
>>> dishes = {'eggs': 2, 'sausage': 1, 'bacon': 1, 'spam': 500}
>>> keys = dishes.keys()
>>> values = dishes.values()

>>> # 迭代
>>> n = 0
>>> for val in values:
...     n += val
...
>>> print(n)
504

>>> # 键和值将以相同顺序（插入顺序）被迭代
>>> list(keys)
['eggs', 'sausage', 'bacon', 'spam']
>>> list(values)
[2, 1, 1, 500]

>>> # 视图对象是动态的并会反映字典的改变
>>> del dishes['eggs']
>>> del dishes['sausage']
>>> list(keys)
['bacon', 'spam']

>>> # 集合运算
>>> keys & {'eggs', 'bacon', 'salad'}
{'bacon'}
>>> keys ^ {'sausage', 'juice'} == {'juice', 'sausage', 'bacon', 'spam'}
True
>>> keys | ['juice', 'juice', 'juice'] == {'bacon', 'spam', 'juice'}
True

>>> # 获取原始字典的只读代理
>>> values.mapping
mappingproxy({'bacon': 1, 'spam': 500})
>>> values.mapping['spam']
500
```

#### 冻结字典

**class frozendict(***kwargs*)**

**class frozendict(*mapping*, */*, ***kwargs*)**

**class frozendict(*iterable*, */*, ***kwargs*)**

返回一个新的冻结字典，基于可选的位置参数和可能为空的关键字参数集来初始化。

`frozendict` 的 API 与 `dict` 的 API 类似，但有以下不同之处：

- `dict` 具有的方法比 `frozendict` 更多：

  > - `__delitem__()`
  > - `__setitem__()`
  > - `clear()`
  > - `pop()`
  > - `popitem()`
  > - `setdefault()`
  > - `update()`
- 一个 `frozendict` 如果所有键与值都是可哈希的就能通过 `hash(frozendict)` 计算哈希值。
- `frozendict |= other` 不会原地修改 `frozendict`，而是会创建一个新的冻结字典。

`frozendict` 不是 `dict` 的子类而是直接继承自 `object`。

与字典类似，frozendicts 在两种类型上都是 [generic](https://docs.python.org/zh-cn/3/library/typing.html#generics) 的，分别表示 frozendict 的键和值的类型。

**classmethod fromkeys(*iterable*, *value=None*, */*)**

Similar to `dict.fromkeys()`, but call again the type constructor with an initialized `frozendict` if the type is a `frozendict` subclass.

在 3.15 版本加入.

### 上下文管理器类型

Python 的 [`with`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#with) 语句支持通过上下文管理器所定义的运行时上下文这一概念。 此对象的实现使用了一对专门方法，允许用户自定义类来定义运行时上下文，在语句体被执行前进入该上下文，并在语句执行完毕时退出该上下文：

**contextmanager.__enter__()**

进入运行时上下文并返回此对象或关联到该运行时上下文的其他对象。此方法的返回值会绑定到使用此上下文管理器的 [`with`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#with) 语句的 `as` 子句中的标识符。

一个返回其自身的上下文管理器的例子是 [file object](https://docs.python.org/zh-cn/3/glossary.html#term-file-object)。文件对象会从 __enter__() 返回其自身，以允许 [`open()`](https://docs.python.org/zh-cn/3/builtins/functions.html#open) 被用作 [`with`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#with) 语句中的上下文表达式。

一个返回关联对象的上下文管理器的例子是 [`decimal.localcontext()`](https://docs.python.org/zh-cn/3/library/decimal.html#decimal.localcontext) 所返回的对象。此种管理器会将活动的 decimal 上下文设为原始 decimal 上下文的一个副本并返回该副本。这允许对 [`with`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#with) 语句的语句体中的当前 decimal 上下文进行更改，而不会影响 `with` 语句以外的代码。

**contextmanager.__exit__(*exc_type*, *exc_val*, *exc_tb*)**

退出运行时上下文并返回一个布尔值旗标来表明所发生的任何异常是否应当被屏蔽。如果在执行 [`with`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#with) 语句的语句体期间发生了异常，则参数会包含异常的类型、值以及回溯信息。在其他情况下三个参数均为 `None`。

从这个方法返回真值将导致 [`with`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#with) 语句屏蔽异常并继续执行紧随在 `with` 语句之后的语句。 否则异常将在此方法结束执行后继续传播。

如果在处理先前来自 [`with`](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#with) 代码块的异常期间此方法又引发了异常，新的异常将被引发，旧的异常将被存储在其 [`__context__`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#BaseException.__context__) 属性中。

传入的异常绝对不应当被显式地重新引发 —— 相反地，此方法应当返回一个假值以表明方法已成功完成并且不希望屏蔽被引发的异常。 这允许上下文管理代码方便地检测 [`__exit__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__exit__) 方法是否确实已失败。

Python 定义了一些上下文管理器来支持简易的线程同步、文件或其他对象的快速关闭，以及更方便地操作活动的十进制算术上下文。 除了实现上下文管理协议以外，不同类型不会被特殊处理。请参阅 [`contextlib`](https://docs.python.org/zh-cn/3/library/contextlib.html#module-contextlib) 模块查看相关的示例。

Python 的 [generator](https://docs.python.org/zh-cn/3/glossary.html#term-generator) 和 [`contextlib.contextmanager`](https://docs.python.org/zh-cn/3/library/contextlib.html#contextlib.contextmanager) 装饰器提供了实现这些协议的便捷方式。如果使用 `contextlib.contextmanager` 装饰器来装饰一个生成器函数，它将返回一个实现了必要的 `__enter__()` 和 `__exit__()` 方法的上下文管理器，而不再是由未经装饰的生成器所产生的迭代器。

请注意，Python/C API 中 Python 对象的类型结构中并没有针对这些方法的专门槽位。想要定义这些方法的扩展类型必须将它们作为普通的 Python 可访问方法来提供。与设置运行时上下文的开销相比，单个类字典查找的开销可以忽略不计。

### 类型注解的类型 --- Generic Alias、 Union

[type annotations](https://docs.python.org/zh-cn/3/glossary.html#term-annotation) 的内置类型为 Generic Alias 和 Union。

#### GenericAlias 类型

`GenericAlias` 对象通常是通过 [抽取](https://docs.python.org/zh-cn/3/reference/expressions.html#subscriptions) 一个类来创建的。它们最常被用于 [容器类](https://docs.python.org/zh-cn/3/reference/datamodel.html#sequence-types)，如 `list` 或 `dict`。 举例来说，`list[int]` 这个 `GenericAlias` 对象是通过附带 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 参数抽取 `list` 类来创建的。`GenericAlias` 对象的主要目的是用于 [类型标注](https://docs.python.org/zh-cn/3/glossary.html#term-annotation)。

备注

通常一个类只有在实现了特殊方法 [`__class_getitem__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__class_getitem__) 时才支持抽取操作。

`GenericAlias` 对象可作为 [generic type](https://docs.python.org/zh-cn/3/glossary.html#term-generic-type) 的代理，实现了 *形参化泛型*。

对于一个容器类，提供给类的 [抽取](https://docs.python.org/zh-cn/3/reference/expressions.html#subscriptions) 操作的参数可以指明对象所包含的元素类型。 例如，`set[bytes]` 可在类型标注中用来表示一个 `set` 中的所有元素均为 `bytes` 类型。

对于一个定义了 [`__class_getitem__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__class_getitem__) 但不属于容器的类，提供给类的抽取操作的参数往往会指明在对象上定义的一个或多个方法的返回值类型。例如，[`正则表达式`](https://docs.python.org/zh-cn/3/library/re.html#module-re) 可以被用在 `str` 数据类型和 `bytes` 数据类型上：

- 如果 `x = re.search('foo', 'foo')`，则 `x` 将为一个 [re.Match](https://docs.python.org/zh-cn/3/library/re.html#match-objects) 对象而 `x.group(0)` 和 `x[0]` 的返回值将均为 `str` 类型。 我们可以在类型标注中使用 `GenericAlias` `re.Match[str]` 来代表这种对象。
- 如果 `y = re.search(b'bar', b'bar')`，(注意 `b` 表示 `bytes`)，则 `y` 也将为一个 `re.Match` 的实例，但 `y.group(0)` 和 `y[0]` 的返回值将均为 `bytes` 类型。在类型标注中，我们将使用 `re.Match[bytes]` 来代表这种形式的 [re.Match](https://docs.python.org/zh-cn/3/library/re.html#match-objects) 对象。

`GenericAlias` 对象是 [`types.GenericAlias`](https://docs.python.org/zh-cn/3/library/types.html#types.GenericAlias) 类的实例，它也可被用来直接创建 `GenericAlias` 对象。 经特化的用户自定义 [泛型类](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#generic-classes) 可能不是 `types.GenericAlias` 的实例，但它们将提供类似的功能。

**T[X, Y, ...]**

创建一个代表由类型 *X*, *Y* 来参数化的类型 `T` 的 `GenericAlias`，此类型会更依赖于所使用的 `T`。 例如，一个接受包含 [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float) 元素的 `list` 的函数:

```
def average(values: list[float]) -> float:
    return sum(values) / len(values)
```

另一个例子是关于 [mapping](https://docs.python.org/zh-cn/3/glossary.html#term-mapping) 对象的，用到了 `dict`，泛型的两个类型参数分别代表了键类型和值类型。本例中的函数需要一个 `dict`，其键的类型为 `str`，值的类型为 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int):

```
def send_post_request(url: str, body: dict[str, int]) -> None:
    ...
```

内置函数 [`isinstance()`](https://docs.python.org/zh-cn/3/builtins/functions.html#isinstance) 和 [`issubclass()`](https://docs.python.org/zh-cn/3/builtins/functions.html#issubclass) 不接受第二个参数为 `GenericAlias` 类型：

```
>>> isinstance([1, 2], list[str])
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
TypeError: isinstance() argument 2 cannot be a parameterized generic
```

Python 运行时不会强制执行 [类型标注](https://docs.python.org/zh-cn/3/glossary.html#term-annotation)。这种行为扩展到了泛型及其类型形参。当由 `GenericAlias` 创建容器对象时，并不会检查容器中为元素指定的类型。例如，以下代码虽然不被鼓励，但运行时并不会报错:

```
>>> t = list[str]
>>> t([1, 2, 3])
[1, 2, 3]
```

不仅如此，在创建对象的过程中，应用了参数后的泛型还会抹除类型参数：

```
>>> t = list[str]
>>> type(t)
<class 'types.GenericAlias'>

>>> l = t()
>>> type(l)
<class 'list'>
```

`GenericAlias` 的实例在运行时不是类，即使它们的行为类似于类（它们可以被实例化和子类化）:

```
>>> import inspect
>>> inspect.isclass(list[int])
False
```

对于 [用户自定义泛型](https://docs.python.org/zh-cn/3/library/typing.html#user-defined-generics) 来说也是如此。

在泛型上调用 [`repr()`](https://docs.python.org/zh-cn/3/builtins/functions.html#repr) 或 `str()` 会显示应用参数之后的类型：

```
>>> repr(list[int])
'list[int]'

>>> str(list[int])
'list[int]'
```

调用泛型容器的 [`__getitem__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__getitem__) 方法将引发异常以防出现 `dict[str][str]` 之类的错误:

```
>>> dict[str][str]
Traceback (most recent call last):
  ...
TypeError: dict[str] is not a generic class
```

不过，当使用了 [类型变量](https://docs.python.org/zh-cn/3/library/typing.html#generics) 时这种表达式是有效的。索引必须有与 `GenericAlias` 对象的 `__args__` 中的类型变量条目数量相当的元素。

```
>>> from typing import TypeVar
>>> Y = TypeVar('Y')
>>> dict[str, Y][int]
dict[str, int]
```

##### 标准泛型类

下列标准库类支持形参化的泛型。此列表并不是详尽无遗的。

- `tuple`
- `list`
- `dict`
- `set`
- `frozendict`
- `frozenset`
- [`type`](https://docs.python.org/zh-cn/3/builtins/functions.html#type)
- [`asyncio.Future`](https://docs.python.org/zh-cn/3/library/asyncio-future.html#asyncio.Future)
- [`asyncio.Task`](https://docs.python.org/zh-cn/3/library/asyncio-task.html#asyncio.Task)
- [`collections.deque`](https://docs.python.org/zh-cn/3/library/collections.html#collections.deque)
- [`collections.defaultdict`](https://docs.python.org/zh-cn/3/library/collections.html#collections.defaultdict)
- [`collections.OrderedDict`](https://docs.python.org/zh-cn/3/library/collections.html#collections.OrderedDict)
- [`collections.Counter`](https://docs.python.org/zh-cn/3/library/collections.html#collections.Counter)
- [`collections.ChainMap`](https://docs.python.org/zh-cn/3/library/collections.html#collections.ChainMap)
- [`collections.abc.Awaitable`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Awaitable)
- [`collections.abc.Coroutine`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Coroutine)
- [`collections.abc.AsyncIterable`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.AsyncIterable)
- [`collections.abc.AsyncIterator`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.AsyncIterator)
- [`collections.abc.AsyncGenerator`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.AsyncGenerator)
- [`collections.abc.Iterable`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Iterable)
- [`collections.abc.Iterator`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Iterator)
- [`collections.abc.Generator`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Generator)
- [`collections.abc.Reversible`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Reversible)
- [`collections.abc.Container`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Container)
- [`collections.abc.Collection`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Collection)
- [`collections.abc.Callable`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Callable)
- [`collections.abc.Set`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Set)
- [`collections.abc.MutableSet`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.MutableSet)
- [`collections.abc.Mapping`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Mapping)
- [`collections.abc.MutableMapping`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.MutableMapping)
- [`collections.abc.Sequence`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.Sequence)
- [`collections.abc.MutableSequence`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.MutableSequence)
- [`collections.abc.ByteString`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.ByteString)
- [`collections.abc.MappingView`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.MappingView)
- [`collections.abc.KeysView`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.KeysView)
- [`collections.abc.ItemsView`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.ItemsView)
- [`collections.abc.ValuesView`](https://docs.python.org/zh-cn/3/library/collections.abc.html#collections.abc.ValuesView)
- [`contextlib.AbstractContextManager`](https://docs.python.org/zh-cn/3/library/contextlib.html#contextlib.AbstractContextManager)
- [`contextlib.AbstractAsyncContextManager`](https://docs.python.org/zh-cn/3/library/contextlib.html#contextlib.AbstractAsyncContextManager)
- [`dataclasses.Field`](https://docs.python.org/zh-cn/3/library/dataclasses.html#dataclasses.Field)
- [`functools.cached_property`](https://docs.python.org/zh-cn/3/library/functools.html#functools.cached_property)
- [`functools.partialmethod`](https://docs.python.org/zh-cn/3/library/functools.html#functools.partialmethod)
- [`os.PathLike`](https://docs.python.org/zh-cn/3/library/os.html#os.PathLike)
- [`queue.LifoQueue`](https://docs.python.org/zh-cn/3/library/queue.html#queue.LifoQueue)
- [`queue.Queue`](https://docs.python.org/zh-cn/3/library/queue.html#queue.Queue)
- [`queue.PriorityQueue`](https://docs.python.org/zh-cn/3/library/queue.html#queue.PriorityQueue)
- [`queue.SimpleQueue`](https://docs.python.org/zh-cn/3/library/queue.html#queue.SimpleQueue)
- [re.Pattern](https://docs.python.org/zh-cn/3/library/re.html#re-objects)
- [re.Match](https://docs.python.org/zh-cn/3/library/re.html#match-objects)
- [`shelve.BsdDbShelf`](https://docs.python.org/zh-cn/3/library/shelve.html#shelve.BsdDbShelf)
- [`shelve.DbfilenameShelf`](https://docs.python.org/zh-cn/3/library/shelve.html#shelve.DbfilenameShelf)
- [`shelve.Shelf`](https://docs.python.org/zh-cn/3/library/shelve.html#shelve.Shelf)
- [`types.MappingProxyType`](https://docs.python.org/zh-cn/3/library/types.html#types.MappingProxyType)
- [`weakref.WeakKeyDictionary`](https://docs.python.org/zh-cn/3/library/weakref.html#weakref.WeakKeyDictionary)
- [`weakref.WeakMethod`](https://docs.python.org/zh-cn/3/library/weakref.html#weakref.WeakMethod)
- [`weakref.WeakSet`](https://docs.python.org/zh-cn/3/library/weakref.html#weakref.WeakSet)
- [`weakref.WeakValueDictionary`](https://docs.python.org/zh-cn/3/library/weakref.html#weakref.WeakValueDictionary)

##### `GenericAlias` 对象的特殊属性

应用参数后的泛型都实现了一些特殊的只读属性：

**genericalias.__origin__**

本属性指向未应用参数之前的泛型类：

```
>>> list[int].__origin__
<class 'list'>
```

**genericalias.__args__**

该属性是传给泛型类的原始 [`__class_getitem__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__class_getitem__) 的泛型所组成的 `tuple` (长度可能为 1):

```
>>> dict[str, list[int]].__args__
(<class 'str'>, list[int])
```

**genericalias.__parameters__**

该属性是延迟计算出来的一个元组（可能为空），包含了 `__args__` 中的类型变量。

```
>>> from typing import TypeVar

>>> T = TypeVar('T')
>>> list[T].__parameters__
(~T,)
```

备注

带有参数 [`typing.ParamSpec`](https://docs.python.org/zh-cn/3/library/typing.html#typing.ParamSpec) 的 `GenericAlias` 对象，在类型替换后其 `__parameters__` 可能会不准确，因为 `typing.ParamSpec` 主要用于静态类型检查。

**genericalias.__unpacked__**

一个布尔值，如果别名已使用 `*` 运算符进行解包则为真值 (参见 [`TypeVarTuple`](https://docs.python.org/zh-cn/3/library/typing.html#typing.TypeVarTuple))。

在 3.11 版本加入.

参见

**[**PEP 484**](https://peps.python.org/pep-0484/) —— 类型注解**

介绍 Python 中用于类型标注的框架。

**[**PEP 585**](https://peps.python.org/pep-0585/) - 标准多项集中的类型提示泛型**

介绍了对标准库类进行原生形参化的能力，只要它们实现了特殊的类方法 [`__class_getitem__()`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__class_getitem__)。

**[泛型（Generic）](https://docs.python.org/zh-cn/3/library/typing.html#generics), [用户自定义泛型](https://docs.python.org/zh-cn/3/library/typing.html#user-defined-generics) 和 [`typing.Generic`](https://docs.python.org/zh-cn/3/library/typing.html#typing.Generic)**

有关如何实现可在运行时被形参化并能被静态类型检查器所识别的泛用类的文档。

在 3.9 版本加入.

#### union 类型

union 对象包含了在多个 类型对象 上执行 `|` (按位或) 运算后的值。 这些类型主要用于 [类型注解](https://docs.python.org/zh-cn/3/glossary.html#term-annotation)。与 [`typing.Union`](https://docs.python.org/zh-cn/3/library/typing.html#typing.Union) 下标相比，联合类型表达式可以实现更简洁的类型提示语法。

**X | Y | ...**

定义包含了 *X*、*Y* 等类型的 union 对象。`X | Y` 表示 X 或 Y。相当于 `typing.Union[X, Y]` 。比如以下函数的参数应为类型 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 或 [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float)：

```
def square(number: int | float) -> int | float:
    return number ** 2
```

备注

不能在运行时使用 `|` 运算符来定义其中一个或多个成员是前向引用的联合类型。 例如， `int | "Foo"` （其中 `"Foo"` 是对尚未定义的类的引用）将在运行时失败。 对于包含前向引用的联合类型，应将整个表达式呈现为字符串，例如 `"int | Foo"`。

**union_object == other**

union 对象可与其他 union 对象进行比较。详细结果如下：

- 多次组合的结果会平推：

  ```
  (int | str) | float == int | str | float
  ```
- 冗余的类型会被删除：

  ```
  int | str | int == int | str
  ```
- 在相互比较时，会忽略顺序：

  ```
  int | str == str | int
  ```
- 它创建 [`typing.Union`](https://docs.python.org/zh-cn/3/library/typing.html#typing.Union) 的实例:

  ```
  int | str == typing.Union[int, str]
  type(int | str) is typing.Union
  ```
- Optional 类型可表示为与 `None` 的组合。

  ```
  str | None == typing.Optional[str]
  ```

**isinstance(obj, union_object)**

**issubclass(obj, union_object)**

[`isinstance()`](https://docs.python.org/zh-cn/3/builtins/functions.html#isinstance) 和 [`issubclass()`](https://docs.python.org/zh-cn/3/builtins/functions.html#issubclass) 也支持 union 对象：

```
>>> isinstance("", int | str)
True
```

但是联合对象中的 参数化泛型 将无法被检测:

```
>>> isinstance(1, int | list[int])  # 短路求值
True
>>> isinstance([1], int | list[int])
Traceback (most recent call last):
  ...
TypeError: isinstance() argument 2 cannot be a parameterized generic
```

union 对象构成的用户类型可以经由 [`typing.Union`](https://docs.python.org/zh-cn/3/library/typing.html#typing.Union) 访问，并可用于 [`isinstance()`](https://docs.python.org/zh-cn/3/builtins/functions.html#isinstance) 检查:

```
>>> import typing
>>> isinstance(int | str, typing.Union)
True
>>> typing.Union()
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
TypeError: cannot create 'typing.Union' instances
```

备注

The `__or__()` method for type objects was added to support the syntax `X | Y`. If a metaclass implements `__or__()`, it may override the default behavior of creating a union:

```
>>> class M(type):
...     def __or__(self, other):
...         return "Hello"
...
>>> class C(metaclass=M):
...     pass
...
>>> C | int
'Hello'
>>> int | C
int | C
```

参见

[**PEP 604**](https://peps.python.org/pep-0604/) —— 提出了 `X | Y` 语法和 union 类型。

在 3.10 版本加入.

在 3.14 版本发生变更: 联合对象现在是 [`typing.Union`](https://docs.python.org/zh-cn/3/library/typing.html#typing.Union) 的实例。在之前版本中，它们是 [`types.UnionType`](https://docs.python.org/zh-cn/3/library/types.html#types.UnionType) 的实例，后者仍保留作为 `typing.Union` 的别名。

### 其他内置类型

解释器支持一些其他种类的对象。这些对象大都仅支持一两种操作。

#### 模块

模块唯一的特殊操作是属性访问: `m.name`，这里 *m* 为一个模块而 *name* 访问定义在 *m* 的符号表中的一个名称。 模块属性可以被赋值。 （请注意 [`import`](https://docs.python.org/zh-cn/3/reference/simple_stmts.html#import) 语句严格来说也是对模块对象的一种操作；`import foo` 不要求存在一个名为 *foo* 的模块对象，而是要求存在一个对于名为 *foo* 的模块的 (永久性) *定义*。）

每个模块都有一个特殊属性 [`__dict__`](https://docs.python.org/zh-cn/3/reference/datamodel.html#object.__dict__)。这是包含模块的符号表的字典。 修改此字典将实际改变模块的符号表，但是无法直接对 `__dict__` 赋值 (你可以写 `m.__dict__['a'] = 1`，这会将 `m.a` 定义为 `1`，但是你不能写 `m.__dict__ = {}`)。不建议直接修改 `__dict__`.

内置于解释器中的模块会写成这样: `<module 'sys' (built-in)>`。 如果是从一个文件加载，则会写成 `<module 'os' from '/usr/local/lib/pythonX.Y/os.pyc'>`。

#### 类与类实例

关于这些类型请参阅 [对象、值与类型](https://docs.python.org/zh-cn/3/reference/datamodel.html#objects) 和 [类定义](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#class)。

#### 函数

函数对象是通过函数定义创建的。 对函数对象的唯一操作是调用它: `func(argument-list)`。

实际上存在两种不同的函数对象：内置函数和用户自定义函数。两者支持同样的操作（调用函数），但实现方式不同，因此对象类型也不同。

更多信息请参阅 [函数定义](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#function)。

#### 方法

方法是使用属性表示法来调用的函数。 存在两种形式： [内置方法](https://docs.python.org/zh-cn/3/reference/datamodel.html#builtin-methods) （例如列表的 `append()`）和 [类实例方法](https://docs.python.org/zh-cn/3/reference/datamodel.html#instance-methods)。 内置方法由支持它们的类型来描述。

如果你通过一个实例来访问方法（即定义在类命名空间内的函数），你会得到一个特殊对象：*绑定方法* (或称 [实例方法](https://docs.python.org/zh-cn/3/reference/datamodel.html#instance-methods)) 对象。当被调用时，它会将 `self` 参数添加到参数列表。绑定方法具有两个特殊的只读属性：[`m.__self__`](https://docs.python.org/zh-cn/3/reference/datamodel.html#method.__self__) 操作该方法的对象，而 [`m.__func__`](https://docs.python.org/zh-cn/3/reference/datamodel.html#method.__func__) 是实现该方法的函数。调用 `m(arg-1, arg-2, ..., arg-n)` 完全等价于调用 `m.__func__(m.__self__, arg-1, arg-2, ..., arg-n)`。

与 [函数对象](https://docs.python.org/zh-cn/3/reference/datamodel.html#user-defined-funcs) 类似，绑定方法对象也支持获取任意属性。 但是，由于方法属性实际上保存于下层的函数对象中 ([`method.__func__`](https://docs.python.org/zh-cn/3/reference/datamodel.html#method.__func__))，因此不允许设置绑定方法的方法属性。 尝试设置方法的属性将会导致引发 [`AttributeError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#AttributeError)。想要设置方法属性，你必须在下层的函数对象中显式地设置它。

```
>>> class C:
...     def method(self):
...         pass
...
>>> c = C()
>>> c.method.whoami = 'my name is method'  # can't set on the method
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
AttributeError: 'method' object has no attribute 'whoami'
>>> c.method.__func__.whoami = 'my name is method'
>>> c.method.whoami
'my name is method'
```

请参阅 [实例方法](https://docs.python.org/zh-cn/3/reference/datamodel.html#instance-methods) 了解更多信息。

#### 代码对象

代码对象被具体实现用来表示“伪编译”的可执行 Python 代码例如一个函数体。它们不同于函数对象，因为它们不包含对其全局执行环境的引用。 代码对象由内置的 [`compile()`](https://docs.python.org/zh-cn/3/builtins/functions.html#compile) 函数返回，并可通过函数对象的 [`__code__`](https://docs.python.org/zh-cn/3/reference/datamodel.html#function.__code__) 属性来提取。 另请参阅 [`code`](https://docs.python.org/zh-cn/3/library/code.html#module-code) 模块。

访问 [`__code__`](https://docs.python.org/zh-cn/3/reference/datamodel.html#function.__code__) 会引发一个 [审计事件](https://docs.python.org/zh-cn/3/library/sys.html#auditing) `object.__getattr__`，并附带参数 `obj` 和 `"__code__"`。

可以通过将代码对象（而非源码字符串）传给 [`exec()`](https://docs.python.org/zh-cn/3/builtins/functions.html#exec) 或 [`eval()`](https://docs.python.org/zh-cn/3/builtins/functions.html#eval) 内置函数来执行或求值。

更多信息请参阅 [标准类型层级结构](https://docs.python.org/zh-cn/3/reference/datamodel.html#types)。

#### 类型对象

类型对象表示各种对象类型。对象的类型可通过内置函数 [`type()`](https://docs.python.org/zh-cn/3/builtins/functions.html#type) 来获取。类型没有特殊的操作。标准库模块 [`types`](https://docs.python.org/zh-cn/3/library/types.html#module-types) 定义了所有标准内置类型的名称。

类型以这样的写法来表示: `<class 'int'>`。

#### 空对象

此对象会由不显式地返回值的函数所返回。它不支持任何特殊的操作。空对象只有一种值 `None` (这是个内置名称)。 `type(None)()` 会生成同一个单例。

该对象的写法为 `None`。

#### 省略符对象

此对象通常被用于表示有内容被省略。它不支持任何特殊操作。只有一个 ellipsis 对象，名为 [`Ellipsis`](https://docs.python.org/zh-cn/3/builtins/constants.html#Ellipsis) (属于内置名称)。`type(Ellipsis)()` 将产生 `Ellipsis` 单例。

该对象的写法为 `Ellipsis` 或 `...`。

作为典型的用法，`...` 在几个不同的场合中代表 `Ellipsis` 对象，例如：

- 在类型注解中，例如 [可调用对象参数](https://docs.python.org/zh-cn/3/library/typing.html#annotating-callables) 或 [元组元素](https://docs.python.org/zh-cn/3/library/typing.html#annotating-tuples).
- 作为函数体，替代 [pass 语句](https://docs.python.org/zh-cn/3/tutorial/controlflow.html#tut-pass)。
- 在第三方库中，如 [NumPy 中的切片和步进](https://numpy.org/doc/stable/user/basics.indexing.html#slicing-and-striding).

Python 还会以非 `Ellipsis` 对象的形式使用三个点，例如：

- Doctest 的 [`ELLIPSIS`](https://docs.python.org/zh-cn/3/library/doctest.html#doctest.ELLIPSIS) 选项，用作匹配缺失内容的模式。
- Python [interactive](https://docs.python.org/zh-cn/3/glossary.html#term-interactive) shell 在输入不完整时的默认提示符。

最后，Python 文档在传统英语用法中经常使用三个点表示省略内容，即使在那些同时使用 `Ellipsis` 的代码示例中也是如此。

#### 未实现对象

此对象会被作为比较和二元运算被应用于它们所不支持的类型时的返回值。请参阅 [比较运算](https://docs.python.org/zh-cn/3/reference/expressions.html#comparisons) 了解更多信息。未实现对象只有一种值 [`NotImplemented`](https://docs.python.org/zh-cn/3/builtins/constants.html#NotImplemented)。 `type(NotImplemented)()` 会生成这个单例。

其写法为 `NotImplemented`。

#### 内部对象

相关信息请参阅 [标准类型层级结构](https://docs.python.org/zh-cn/3/reference/datamodel.html#types)。其中描述了 [栈帧对象](https://docs.python.org/zh-cn/3/reference/datamodel.html#frame-objects), [回溯对象](https://docs.python.org/zh-cn/3/reference/datamodel.html#traceback-objects) 以及切片对象等。

### 特殊属性

语言实现为部分对象类型添加了一些特殊的只读属性，它们具有各自的作用。其中一些并不会被 [`dir()`](https://docs.python.org/zh-cn/3/builtins/functions.html#dir) 内置函数所列出。

**definition.__name__**

类、函数、方法、描述器或生成器实例的名称。

**definition.__qualname__**

类、函数、方法、描述器或生成器实例的 [qualified name](https://docs.python.org/zh-cn/3/glossary.html#term-qualified-name)。

在 3.3 版本加入.

**definition.__module__**

类或函数定义所在的模块的名称。

**definition.__doc__**

类或函数的文档字符串，如果未定义则为 `None`。

**definition.__type_params__**

泛型类、函数和 [类型别名](https://docs.python.org/zh-cn/3/library/typing.html#type-aliases) 的 [类型形参](https://docs.python.org/zh-cn/3/reference/compound_stmts.html#type-params)。 对于非泛型类和函数，这将为空元组。

在 3.12 版本加入.

### 整数字符串转换长度限制

Python has a global limit for converting between [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) and `str` to mitigate denial of service attacks. This limit *only* applies to decimal or other non-power-of-two number bases. Hexadecimal, octal, and binary conversions are unlimited. The limit can be configured.

**CPython 实现细节：** The [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) type in CPython is an arbitrary length number stored in binary form (commonly known as a "bignum"). CPython's algorithms can't convert a string to a binary integer or a binary integer to a string in quasilinear time, *unless* the base is a power of 2.

限制转换大小是一项避免 [**CVE 2020-10735**](https://www.cve.org/CVERecord?id=CVE-2020-10735) 的务实解决方式。

此限制会在可能涉及非线性转换算法时作用于输入或输出字符串中的数字型字符数量。下划线和正负号不计入限制数量。

For integer to string conversions, the check is based on a lower bound of the result size, so the result may slightly exceed the limit.

当一个操作会超出限制时，将引发 [`ValueError`](https://docs.python.org/zh-cn/3/builtins/exceptions.html#ValueError):

```
>>> import sys
>>> sys.set_int_max_str_digits(4300)  # Illustrative, the default for CPython.
>>> _ = int('2' * 5432)
Traceback (most recent call last):
...
ValueError: Exceeds the limit (4300 digits) for integer string conversion: value has 5432 digits; use sys.set_int_max_str_digits() to increase the limit
>>> i = int('2' * 4300)
>>> len(str(i))
4300
>>> i_squared = i*i
>>> len(str(i_squared))
Traceback (most recent call last):
...
ValueError: Exceeds the limit (4300 digits) for integer string conversion; use sys.set_int_max_str_digits() to increase the limit
>>> len(hex(i_squared))
7144
>>> assert int(hex(i_squared), base=16) == i*i  # Hexadecimal is unlimited.
```

默认限制为 4300 位即 [`sys.int_info.default_max_str_digits`](https://docs.python.org/zh-cn/3/library/sys.html#sys.int_info) 的值。 最低限制可被配置为 640 位即 `sys.int_info.str_digits_check_threshold`.

在 3.11 版本加入.

#### 受影响的 API

此限制仅会作用于 [`int`](https://docs.python.org/zh-cn/3/builtins/functions.html#int) 和 `str` 和 `bytes` 之间存在速度变慢可能的转换：

- `int(string)` 默认以 10 为基数。
- `int(string, base)` 用于所有不为 2 的乘方的基数。
- `str(integer)`.
- `repr(integer)`.
- 任何其他字符串转换都以 10 为基数，例如 `f"{integer}"`, `"{}".format(integer)` 或 `b"%d" % integer`。
- [`exec()`](https://docs.python.org/zh-cn/3/builtins/functions.html#exec), [`eval()`](https://docs.python.org/zh-cn/3/builtins/functions.html#eval) and [`compile()`](https://docs.python.org/zh-cn/3/builtins/functions.html#compile), where it limits the length of decimal integer literals.

此限制不会作用于使用线性算法的函数：

- `int(string, base)` 中 base 可以为 2, 4, 8, 16 或 32。
- `int.from_bytes()` 和 `int.to_bytes()`。
- [`hex()`](https://docs.python.org/zh-cn/3/builtins/functions.html#hex), [`oct()`](https://docs.python.org/zh-cn/3/builtins/functions.html#oct), [`bin()`](https://docs.python.org/zh-cn/3/builtins/functions.html#bin).
- [格式规格迷你语言](https://docs.python.org/zh-cn/3/library/string.html#formatspec) 用于十六进制、八进制和二进制数。
- `str` 至 [`float`](https://docs.python.org/zh-cn/3/builtins/functions.html#float)。
- `str` 至 [`decimal.Decimal`](https://docs.python.org/zh-cn/3/library/decimal.html#decimal.Decimal)。

#### 配置限制值

在 Python 启动之前你可以使用环境变量或解释器命令行旗标来配置限制值：

- [`PYTHONINTMAXSTRDIGITS`](https://docs.python.org/zh-cn/3/using/cmdline.html#envvar-PYTHONINTMAXSTRDIGITS)，例如 `PYTHONINTMAXSTRDIGITS=640 python3` 是将限制设为 640 而 `PYTHONINTMAXSTRDIGITS=0 python3` 是禁用此限制。
- [`-X int_max_str_digits`](https://docs.python.org/zh-cn/3/using/cmdline.html#cmdoption-X)，例如 `python3 -X int_max_str_digits=640`
- [`sys.flags.int_max_str_digits`](https://docs.python.org/zh-cn/3/library/sys.html#sys.flags.int_max_str_digits) 包含 [`PYTHONINTMAXSTRDIGITS`](https://docs.python.org/zh-cn/3/using/cmdline.html#envvar-PYTHONINTMAXSTRDIGITS) 或 [`-X int_max_str_digits`](https://docs.python.org/zh-cn/3/using/cmdline.html#cmdoption-X) 的值。如果环境变量和 `-X` 选项均有设置，则 `-X` 选项优先。值为 *-1* 表示两者均未设置，因此会在初始化时使用 [`sys.int_info.default_max_str_digits`](https://docs.python.org/zh-cn/3/library/sys.html#sys.int_info.default_max_str_digits) 的值。

从代码中，你可以检查当前的限制并使用这些 [`sys`](https://docs.python.org/zh-cn/3/library/sys.html#module-sys) API 来设置新值：

- [`sys.get_int_max_str_digits()`](https://docs.python.org/zh-cn/3/library/sys.html#sys.get_int_max_str_digits) 和 [`sys.set_int_max_str_digits()`](https://docs.python.org/zh-cn/3/library/sys.html#sys.set_int_max_str_digits) 是解释器级限制的读取器和设置器。子解释器具有它们自己的限制。

有关默认值和最小值的信息可在 [`sys.int_info`](https://docs.python.org/zh-cn/3/library/sys.html#sys.int_info) 中找到：

- [`sys.int_info.default_max_str_digits`](https://docs.python.org/zh-cn/3/library/sys.html#sys.int_info) 是已编译的默认限制。
- [`sys.int_info.str_digits_check_threshold`](https://docs.python.org/zh-cn/3/library/sys.html#sys.int_info) 是该限制可接受的最低值（禁用该限制的 0 除外）。

在 3.11 版本加入.

小心

设置较低的限制值 *可能* 导致问题。虽然不常见，但还是会有在其源代码中包含超出最小阈值的十进制整数常量的代码存在。 设置此限制的一个后果将是包含比此限制长的十进制整数字面值的 Python 源代码将在解析期间遇到错误，通常是在启动时或导入时甚至是在安装时 —— 只要对于某个代码还不存在已更新的 `.pyc` 就会发生。一种在包含此类大数值常量的源代码中绕过该问题的办法是将它们转换为不受限制的 `0x` 十六进制形式。

如果你使用了较低的限制则请要彻底地测试你的应用程序。确保你的测试通过环境变量或旗标尽早设置该限制来运行以便在启动期间甚至是在可能唤起 Python 来将 `.py` 源文件预编译为 `.pyc` 文件的任何安装步骤其间应用该限制。

#### 推荐配置

默认的 [`sys.int_info.default_max_str_digits`](https://docs.python.org/zh-cn/3/library/sys.html#sys.int_info.default_max_str_digits) 被预期对于大多数应用程序来说都是合理的。 如果你的应用程序需要不同的限制值，请使用不预设 Python 版本的代码从你的主入口点进行设置，因为这些 API 是在 3.12 之前的版本所发布的安全补丁中添加的。

示例:

```
>>> import sys
>>> if hasattr(sys, "set_int_max_str_digits"):
...     upper_bound = 68000
...     lower_bound = 4004
...     current_limit = sys.get_int_max_str_digits()
...     if current_limit == 0 or current_limit > upper_bound:
...         sys.set_int_max_str_digits(upper_bound)
...     elif current_limit < lower_bound:
...         sys.set_int_max_str_digits(lower_bound)
```

如果你需要完全禁用它，请将其设为 `0`。

脚注

 [1]

有关这些特殊方法的额外信息可参看 Python 参考指南 ([基本定制](https://docs.python.org/zh-cn/3/reference/datamodel.html#customization))。

 [2]

作为结果，列表 `[1, 2]` 与 `[1.0, 2.0]` 是相等的，元组的情况也类似。

 [3]

必须如此，因为解析器无法判断操作数的类型。

 [4] (1,2,3,4)

区分大小写的字符是指所属一般类别属性为 "Lu" (Letter, uppercase), "Ll" (Letter, lowercase) 或 "Lt" (Letter, titlecase) 之一的字符。

 [5] (1,2)

若只是要格式化一个元组，则应提供一个单例元组，其中只包含一个元素，就是需要格式化的那个元组。
