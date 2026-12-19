---
title: "Constructors（构造函数）"
track: "cpp"
order: 7
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/cpp/language/constructor"
  revision: "page@2026-12-14"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:35:33.151Z"
---
*Constructors* are non-static [member functions](https://en.cppreference.com/cpp/language/member_functions) declared with a special declarator syntax, they are used to initialize objects of their class types.

| A constructor cannot be a [coroutine](https://en.cppreference.com/cpp/language/coroutines). | (since C++20) |
| --- | --- |
| A constructor cannot have an [explicit object parameter](https://en.cppreference.com/cpp/language/member_functions#Explicit_object_parameter). | (since C++23) |

## Syntax

Constructors are declared using member [function declarators](https://en.cppreference.com/cpp/language/function) of the following form:

|  |  |  |
| --- | --- | --- |
| class-name `(` parameter-list (optional) `)` except (optional) attr (optional) |  |  |
|  |  |  |

| class-name | - | an [identifier expression](https://en.cppreference.com/cpp/language/expressions#Primary_expressions), possibly followed by a list of [attributes](https://en.cppreference.com/cpp/language/attributes), and(since C++11) possibly enclosed by a pair parentheses |
| --- | --- | --- |
| parameter-list | - | [parameter list](https://en.cppreference.com/cpp/language/function#Parameter_list) |
| except | - | [dynamic exception specification](https://en.cppreference.com/cpp/language/except_spec)   (until C++11)  either [dynamic exception specification](https://en.cppreference.com/cpp/language/except_spec) or [noexcept specification](https://en.cppreference.com/cpp/language/noexcept_spec)   (since C++11) (until C++17)  [noexcept specification](https://en.cppreference.com/cpp/language/noexcept_spec)   (since C++17) |
| [dynamic exception specification](https://en.cppreference.com/cpp/language/except_spec) | (until C++11) |  |
| either [dynamic exception specification](https://en.cppreference.com/cpp/language/except_spec) or [noexcept specification](https://en.cppreference.com/cpp/language/noexcept_spec) | (since C++11) (until C++17) |  |
| [noexcept specification](https://en.cppreference.com/cpp/language/noexcept_spec) | (since C++17) |  |
| attr | - | (since C++11) a list of [attributes](https://en.cppreference.com/cpp/language/attributes) |

The only specifiers allowed in the [declaration specifiers](https://en.cppreference.com/cpp/language/declarations#Specifiers) of a constructor declaration are [friend](https://en.cppreference.com/cpp/language/friend), [inline](https://en.cppreference.com/cpp/language/inline), [constexpr](https://en.cppreference.com/cpp/language/constexpr)(since C++11), [consteval](https://en.cppreference.com/cpp/language/consteval)(since C++20), and [explicit](https://en.cppreference.com/cpp/language/explicit) (in particular, no return type is allowed). Note that [cv- and ref-qualifiers](https://en.cppreference.com/cpp/language/member_functions) are not allowed either: const and volatile semantics of an object under construction only kick in after the most-derived constructor completes.

The identifier expression of class-name must have one of the following forms:

- In a [friend declaration](https://en.cppreference.com/cpp/language/friend), the identifier expression is a [qualified identifier](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers) that [names a constructor](https://en.cppreference.com/cpp/language/qualified_lookup#Class_members).
- Otherwise, in a member declaration that belongs to the [member specification](https://en.cppreference.com/cpp/language/class#Member_specification) of a class or class template:

- For classes, the identifier expression is the [injected-class-name](https://en.cppreference.com/cpp/language/injected-class-name) of the immediately-enclosing class.
- For class templates, the identifier expression is a class name that names the [current instantiation](https://en.cppreference.com/cpp/language/dependent_name#Current_instantiation)(until C++20)the injected-class-name(since C++20) of the immediately-enclosing class template.

- Otherwise, the identifier expression is a qualified identifier whose terminal unqualified identifier is the injected-class-name of its [lookup](https://en.cppreference.com/cpp/language/lookup) context.

## Member initializer list

The body of a [function definition](https://en.cppreference.com/cpp/language/function) of any constructor, before the opening brace of the compound statement, may include the *member initializer list*, whose syntax is the colon character `:`, followed by the comma-separated list of one or more member-initializer s, each of which has the following syntax:

|  |  |  |
| --- | --- | --- |
| class-or-identifier `(` expression-list (optional) `)` | (1) |  |
|  |  |  |
| class-or-identifier braced-init-list | (2) | (since C++11) |
|  |  |  |
| parameter-pack `...` | (3) | (since C++11) |
|  |  |  |

1) Initializes the base or member named by class-or-identifier using [direct-initialization](https://en.cppreference.com/cpp/language/direct_initialization) or, if expression-list is empty, [value-initialization](https://en.cppreference.com/cpp/language/value_initialization)

2) Initializes the base or member named by class-or-identifier using [list-initialization](https://en.cppreference.com/cpp/language/list_initialization) (which becomes [value-initialization](https://en.cppreference.com/cpp/language/value_initialization) if the list is empty and [aggregate-initialization](https://en.cppreference.com/cpp/language/aggregate_initialization) when initializing an aggregate)

3) Initializes multiple bases using a [pack expansion](https://en.cppreference.com/cpp/language/parameter_pack#Base_specifiers_and_member_initializer_lists)

| class-or-identifier | - | any identifier that names a non-static data member or any type name which names either the class itself (for delegating constructors) or a direct or virtual base. |
| --- | --- | --- |
| expression-list | - | possibly empty, comma-separated list of the arguments to pass to the constructor of the base or member |
| braced-init-list | - | [brace-enclosed initializer list](https://en.cppreference.com/cpp/language/initialization) |
| parameter-pack | - | name of a variadic template [parameter pack](https://en.cppreference.com/cpp/language/parameter_pack#Base_specifiers_and_member_initializer_lists) |

Run this code

```
struct S
{
    int n;

    S(int);       // constructor declaration

    S() : n(7) {} // constructor definition:
                  // ": n(7)" is the initializer list
                  // ": n(7) {}" is the function body
};

S::S(int x) : n{x} {} // constructor definition: ": n{x}" is the initializer list

int main()
{
    S s;      // calls S::S()
    S s2(10); // calls S::S(int)
}
```

## Explanation

Constructors have no names and cannot be called directly. They are invoked when [initialization](https://en.cppreference.com/cpp/language/initialization) takes place, and they are selected according to the rules of initialization. The constructors without `explicit` specifier are [converting constructors](https://en.cppreference.com/cpp/language/converting_constructor). The constructors with a `constexpr` specifier make their type a [literal type](https://en.cppreference.com/cpp/language/constant_expression#Literal_type). Constructors that may be called without any argument are [default constructors](https://en.cppreference.com/cpp/language/default_constructor). Constructors that take another object of the same type as the argument are [copy constructors](https://en.cppreference.com/cpp/language/copy_constructor) and [move constructors](https://en.cppreference.com/cpp/language/move_constructor).

Before the compound statement that forms the function body of the constructor begins executing, initialization of all direct bases, virtual bases, and non-static data members is finished. The member initializer list is the place where non-default initialization of these subobjects can be specified. For bases that cannot be default-initialized and for non-static data members that cannot be initialized by default-initialization or by their [default member initializer](https://en.cppreference.com/cpp/language/data_members#Member_initialization), if any(since C++11), such as members of reference and const-qualified types, member initializers must be specified. (Note that default member initializers for non-static data members of class template instantiations may be invalid if the member type or initializer is dependent.)(since C++11) No initialization is performed for [anonymous unions](https://en.cppreference.com/cpp/language/union#Anonymous_unions) or [variant members](https://en.cppreference.com/cpp/language/union#Union-like_class) that do not have a member initializer or default member initializer(since C++11).

The initializers where class-or-identifier names a [virtual base class](https://en.cppreference.com/cpp/language/derived_class) are ignored during construction of any class that is not the most derived class of the object that's being constructed.

Names that appear in expression-list or braced-init-list are evaluated in scope of the constructor:

```
class X
{
    int a, b, i, j;
public:
    const int& r;
    X(int i)
      : r(a) // initializes X::r to refer to X::a
      , b{i} // initializes X::b to the value of the parameter i
      , i(i) // initializes X::i to the value of the parameter i
      , j(this->i) // initializes X::j to the value of X::i
    {}
};
```

Exceptions that are thrown from member initializers may be handled by a [function `try` block](https://en.cppreference.com/cpp/language/try#Function_try_block).

| If a non-static data member has a [default member initializer](https://en.cppreference.com/cpp/language/data_members#Member_initialization) and also appears in a member initializer list, then the member initializer is used and the default member initializer is ignored:  struct S {  int n = 42; // default member initializer  S() : n(7) {} // will set n to 7, not 42 }; | (since C++11) |
| --- | --- |

Reference members cannot be bound to temporaries in a member initializer list:

```
struct A
{
    A() : v(42) {} // Error
    const int& v;
};
```

Note: same applies to [default member initializer](https://en.cppreference.com/cpp/language/data_members#Member_initialization).

### Operations during construction and destruction

Member functions (including [virtual member functions](https://en.cppreference.com/cpp/language/virtual#During_construction_and_destruction)) can be called for an object under construction or destruction. Similarly, an object under construction or destruction can be the operand of [typeid](https://en.cppreference.com/cpp/language/typeid) or [dynamic_cast](https://en.cppreference.com/cpp/language/dynamic_cast).

However, if these operations are performed during any of the following evaluations, the behavior is undefined:

| an evaluation of a [precondition assertion](https://en.cppreference.com/cpp/language/function#Precondition_assertions) of a constructor an evaluation of a [postcondition assertion](https://en.cppreference.com/cpp/language/function#Postcondition_assertions) of a [destructor](https://en.cppreference.com/cpp/language/destructor) | (since C++26) |
| --- | --- |

- an evaluation of a member initializer list before all the member-initializer s for base classes have completed

| Delegating constructor If the name of the class itself appears as class-or-identifier in the member initializer list, then the list must consist of that one member initializer only; such a constructor is known as the *delegating constructor*, and the constructor selected by the only member of the initializer list is the *target constructor*. In this case, the target constructor is selected by overload resolution and executed first, then the control returns to the delegating constructor and its body is executed. The initialization of the object is complete, and its [lifetime](https://en.cppreference.com/cpp/language/lifetime) begins, when the first constructor in this chain that is not a delegating constructor returns, before the bodies of the delegating constructors are executed. Delegating constructors cannot be recursive.  class Foo { public:   Foo(char x, int y) {}  Foo(int y) : Foo('a', y) {} // Foo(int) delegates to Foo(char, int) };  Inheriting constructors See [`using` declaration](https://en.cppreference.com/cpp/language/using_declaration#Inheriting_constructors). | (since C++11) |
| --- | --- |

### Initialization order

The order of member initializers in the list is irrelevant, the actual order of initialization is as follows:

1) If the constructor is for the most-derived class, virtual bases are initialized in the order in which they appear in depth-first left-to-right traversal of the base class declarations (left-to-right refers to the appearance in base-specifier lists).

2) Then, direct bases are initialized in left-to-right order as they appear in this class's base-specifier list.

3) Then, non-static data member are initialized in order of declaration in the class definition.

4) Finally, the body of the constructor is executed.

(Note: if initialization order was controlled by the appearance in the member initializer lists of different constructors, then the [destructor](https://en.cppreference.com/cpp/language/destructor) wouldn't be able to ensure that the order of destruction is the reverse of the order of construction)

## Notes

| Feature-test macro | Value | Std | Feature |
| --- | --- | --- | --- |
| [`__cpp_delegating_constructors`](https://en.cppreference.com/cpp/feature_test#cpp_delegating_constructors) | [`200604L`](https://en.cppreference.com/cpp/compiler_support/11#cpp_delegating_constructors_200604L) | (C++11) | Delegating constructors |

## Example

Run this code

```
#include <fstream>
#include <string>
#include <mutex>

struct Base
{
    int n;
};

struct Class : public Base
{
    unsigned char x;
    unsigned char y;
    std::mutex m;
    std::lock_guard<std::mutex> lg;
    std::fstream f;
    std::string s;

    Class(int x) : Base{123}, // initialize base class
        x(x),     // x (member) is initialized with x (parameter)
        y{0},     // y initialized to 0
        f{"test.cc", std::ios::app}, // this takes place after m and lg are initialized
        s(__func__), // __func__ is available because init-list is a part of constructor
        lg(m),    // lg uses m, which is already initialized
        m{}       // m is initialized before lg even though it appears last here
    {}            // empty compound statement

    Class(double a) : y(a + 1),
        x(y), // x will be initialized before y, its value here is indeterminate
        lg(m)
    {} // base class initializer does not appear in the list, it is
       // default-initialized (not the same as if Base() were used, which is value-init)

    Class()
    try // function try block begins before the function body, which includes init list
      : Class(0.0) // delegate constructor
    {
        // ...
    }
    catch (...)
    {
        // exception occurred on initialization
    }
};

int main()
{
    Class c;
    Class c1(1);
    Class c2(0.1);
}
```

## Defect reports

The following behavior-changing defect reports were applied retroactively to previously published C++ standards.

| DR | Applied to | Behavior as published | Correct behavior |
| --- | --- | --- | --- |
| [CWG 194](https://cplusplus.github.io/CWG/issues/194.html) | C++98 | the declarator syntax of constructor only allowed at most one function specifier (e.g. a constructor cannot be declared `inline explicit`) | multiple function specifiers allowed |
| [CWG 257](https://cplusplus.github.io/CWG/issues/257.html) | C++98 | it was unspecified whether an abstract class should provide member initializers for its virtual base classes | specified as not required and such member initializers are ignored during execution |
| [CWG 263](https://cplusplus.github.io/CWG/issues/263.html) | C++98 | the declarator syntax of constructor prohibited constructors from being friends | allowed constructors to be friends |
| [CWG 1345](https://cplusplus.github.io/CWG/issues/1345.html) | C++98 | anonymous union members without default member initializers were default-initialized | they are not initialized |
| [CWG 1435](https://cplusplus.github.io/CWG/issues/1435.html) | C++98 | the meaning of “class name” in the declarator syntax of constructor was unclear | changed the syntax to a specialized function declarator syntax |
| [CWG 1696](https://cplusplus.github.io/CWG/issues/1696.html) | C++98 | reference members could be initialized to temporaries (whose lifetime would end at the end of constructor) | such initialization is ill-formed |
| [CWG 2756](https://cplusplus.github.io/CWG/issues/2756.html) | C++11 | it was unclear whether the initialization of an object was complete when its target constructor returned or when its outermost delegating constructor returned | when the non-delegating constructor returns |

## References

- C++23 standard (ISO/IEC 14882:2024):

- 11.4.5 Constructors [class.ctor]

- 11.9.3 Initializing bases and members [class.base.init]

- C++20 standard (ISO/IEC 14882:2020):

- 11.4.4 Constructors [class.ctor]

- 11.10.2 Initializing bases and members [class.base.init]

- C++17 standard (ISO/IEC 14882:2017):

- 15.1 Constructors [class.ctor]

- 15.6.2 Initializing bases and members [class.base.init]

- C++14 standard (ISO/IEC 14882:2014):

- 12.1 Constructors [class.ctor]

- 12.6.2 Initializing bases and members [class.base.init]

- C++11 standard (ISO/IEC 14882:2011):

- 12.1 Constructors [class.ctor]

- 12.6.2 Initializing bases and members [class.base.init]

- C++98 standard (ISO/IEC 14882:1998):

- 12.1 Constructors [class.ctor]

- 12.6.2 Initializing bases and members [class.base.init]

## See also

- [copy elision](https://en.cppreference.com/cpp/language/copy_elision)
- [converting constructor](https://en.cppreference.com/cpp/language/converting_constructor)
- [copy assignment](https://en.cppreference.com/cpp/language/copy_assignment)
- [copy constructor](https://en.cppreference.com/cpp/language/copy_constructor)
- [default constructor](https://en.cppreference.com/cpp/language/default_constructor)
- [destructor](https://en.cppreference.com/cpp/language/destructor)
- [explicit](https://en.cppreference.com/cpp/language/explicit)
- [initialization](https://en.cppreference.com/cpp/language/initialization)

  - [aggregate initialization](https://en.cppreference.com/cpp/language/aggregate_initialization)
  - [constant initialization](https://en.cppreference.com/cpp/language/constant_initialization)
  - [copy initialization](https://en.cppreference.com/cpp/language/copy_initialization)
  - [default initialization](https://en.cppreference.com/cpp/language/default_initialization)
  - [direct initialization](https://en.cppreference.com/cpp/language/direct_initialization)
  - [list initialization](https://en.cppreference.com/cpp/language/list_initialization)
  - [reference initialization](https://en.cppreference.com/cpp/language/reference_initialization)
  - [value initialization](https://en.cppreference.com/cpp/language/value_initialization)
  - [zero initialization](https://en.cppreference.com/cpp/language/zero_initialization)
- [move assignment](https://en.cppreference.com/cpp/language/move_assignment)
- [move constructor](https://en.cppreference.com/cpp/language/move_constructor)
- [new](https://en.cppreference.com/cpp/language/new)
