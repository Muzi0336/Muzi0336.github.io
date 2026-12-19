---
title: "Expressions（表达式）"
track: "cpp"
order: 3
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/cpp/language/expressions"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:35:27.406Z"
---
An expression is a sequence of *operators* and *operands*, that specifies a computation.

Expression evaluation may produce a result (e.g., evaluation of `2 + 2` produces the result `4`) and may generate side-effects (e.g. evaluation of `std::printf("%d", 4)` prints the character `'4'` on the standard output).

Each C++ expression is characterized by two independent properties: A type and a value category.

### General

- [value categories](https://en.cppreference.com/cpp/language/value_category) (lvalue, rvalue, glvalue, prvalue, xvalue(since C++11)) classify expressions by their values
- [order of evaluation](https://en.cppreference.com/cpp/language/eval_order) of arguments and subexpressions specify the order in which intermediate results are obtained

## Operators

| Common operators |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- |
| [Assignment](https://en.cppreference.com/cpp/language/operator_assignment) | [Increment, decrement](https://en.cppreference.com/cpp/language/operator_incdec) | [Arithmetic](https://en.cppreference.com/cpp/language/operator_arithmetic) | [Logical](https://en.cppreference.com/cpp/language/operator_logical) | [Comparison](https://en.cppreference.com/cpp/language/operator_comparison) | [Member access](https://en.cppreference.com/cpp/language/operator_member_access) | [Other](https://en.cppreference.com/cpp/language/operator_other) |
| a = b a += b a -= b a *= b a /= b a %= b a &= b a \|= b a ^= b a &lt;&lt;= b a >>= b | ++a --a a++ a-- | +a -a a + b a - b a * b a / b a % b ~a a & b a \| b a ^ b a &lt;&lt; b a >> b | !a a && b a \|\| b | a == b a != b a &lt; b a > b a &lt;= b a >= b a &lt;=> b | a[...] *a &a a->b a.b a->*b a.*b | function call  `a(...)` |
| comma  `a, b` |  |  |  |  |  |  |
| conditional  `a ? b : c` |  |  |  |  |  |  |
| Special operators |  |  |  |  |  |  |
| [static_cast](https://en.cppreference.com/cpp/language/static_cast) converts one type to another related type  [dynamic_cast](https://en.cppreference.com/cpp/language/dynamic_cast) converts within inheritance hierarchies  [const_cast](https://en.cppreference.com/cpp/language/const_cast) adds or removes [cv](https://en.cppreference.com/cpp/language/cv)-qualifiers  [reinterpret_cast](https://en.cppreference.com/cpp/language/reinterpret_cast) converts type to unrelated type  [C-style cast](https://en.cppreference.com/cpp/language/explicit_cast) converts one type to another by a mix of `static_cast`, `const_cast`, and `reinterpret_cast`  [new](https://en.cppreference.com/cpp/language/new) creates objects with dynamic storage duration  [delete](https://en.cppreference.com/cpp/language/delete) destructs objects previously created by the new expression and releases obtained memory area  [sizeof](https://en.cppreference.com/cpp/language/sizeof) queries the size of a type  [sizeof...](https://en.cppreference.com/cpp/language/sizeof...) queries the size of a [pack](https://en.cppreference.com/cpp/language/pack) (since C++11)  [typeid](https://en.cppreference.com/cpp/language/typeid) queries the type information of a type  [noexcept](https://en.cppreference.com/cpp/language/noexcept) checks if an expression can throw an exception (since C++11)  [alignof](https://en.cppreference.com/cpp/language/alignof) queries alignment requirements of a type (since C++11)  [^^](https://en.cppreference.com/cpp/language/operator_reflection) produces a reflection value from a grammatical construct (since C++26) |  |  |  |  |  |  |

- [operator precedence](https://en.cppreference.com/cpp/language/operator_precedence) defines the order in which operators are bound to their arguments
- [alternative representations](https://en.cppreference.com/cpp/language/operator_alternative) are alternative spellings for some operators
- [operator overloading](https://en.cppreference.com/cpp/language/operators) makes it possible to specify the behavior of the operators with user-defined classes.

### Conversions

- [standard conversions](https://en.cppreference.com/cpp/language/implicit_conversion) implicit conversions from one type to another
- [`const_cast` conversion](https://en.cppreference.com/cpp/language/const_cast)
- [`static_cast` conversion](https://en.cppreference.com/cpp/language/static_cast)
- [`dynamic_cast` conversion](https://en.cppreference.com/cpp/language/dynamic_cast)
- [`reinterpret_cast` conversion](https://en.cppreference.com/cpp/language/reinterpret_cast)
- [explicit cast](https://en.cppreference.com/cpp/language/explicit_cast) conversion using C-style cast notation and function-style notation
- [user-defined conversion](https://en.cppreference.com/cpp/language/cast_operator) makes it possible to specify conversion from user-defined classes

### Memory allocation

- [new expression](https://en.cppreference.com/cpp/language/new) allocates memory dynamically
- [delete expression](https://en.cppreference.com/cpp/language/delete) deallocates memory dynamically

### Other

- [constant expressions](https://en.cppreference.com/cpp/language/constant_expression) can be evaluated at compile time and used in compile-time context (template arguments, array sizes, etc)
- [sizeof](https://en.cppreference.com/cpp/language/sizeof)
- [alignof](https://en.cppreference.com/cpp/language/alignof)
- [typeid](https://en.cppreference.com/cpp/language/typeid)
- [throw-expression](https://en.cppreference.com/cpp/language/throw)
- [lambda-expression](https://en.cppreference.com/cpp/language/lambda)

## Primary expressions

The operands of any operator may be other expressions or primary expressions (e.g. in `1 + 2 * 3`, the operands of operator+ are the subexpression `2 * 3` and the primary expression `1`).

Primary expressions are any of the following:

- [this](https://en.cppreference.com/cpp/language/this)
- literals (e.g. `2` or `"Hello, world"`)
- identifier expressions, including

  - suitably declared [unqualified identifiers](https://en.cppreference.com/cpp/language/identifiers#Unqualified_identifiers) (e.g. `n` or `cout`),
  - suitably declared [qualified identifiers](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers) (e.g. [std::string::npos](https://en.cppreference.com/cpp/string/basic_string/npos)), and
  - identifiers to be declared in [declarators](https://en.cppreference.com/cpp/language/declarations#Declarators)

| [pack indexing expression](https://en.cppreference.com/cpp/language/pack_indexing#Pack_indexing_expression) | (since C++26) |
| --- | --- |

| [lambda expressions](https://en.cppreference.com/cpp/language/lambda) | (since C++11) |
| --- | --- |
| [fold expressions](https://en.cppreference.com/cpp/language/fold) | (since C++17) |
| [requires expressions](https://en.cppreference.com/cpp/language/requires) | (since C++20) |
| [splice expressions](https://en.cppreference.com/cpp/language/splice_specifiers) | (since C++26) |

Any expression in parentheses is also classified as a primary expression: this guarantees that the parentheses have higher precedence than any operator. Parentheses preserve value, type, and value category.

### Literals

Literals are the tokens of a C++ program that represent constant values embedded in the source code.

- [integer literals](https://en.cppreference.com/cpp/language/integer_literal) are decimal, octal, hexadecimal or binary numbers of integer type.
- [character literals](https://en.cppreference.com/cpp/language/character_literal) are individual characters of type

- `char` or `wchar_t`

| `char16_t` or `char32_t` | (since C++11) |
| --- | --- |
| `char8_t` | (since C++20) |

- [floating-point literals](https://en.cppreference.com/cpp/language/floating_literal) are values of type `float`, `double`, or `long double`
- [string literals](https://en.cppreference.com/cpp/language/string_literal) are sequences of characters of type

- `const char[]` or `const wchar_t[]`

| `const char16_t[]` or `const char32_t[]` | (since C++11) |
| --- | --- |
| `const char8_t[]` | (since C++20) |

- [boolean literals](https://en.cppreference.com/cpp/language/bool_literal) are values of type `bool`, that is `true` and `false`

| [nullptr](https://en.cppreference.com/cpp/language/nullptr) is the pointer literal which specifies a null pointer value [user-defined literals](https://en.cppreference.com/cpp/language/user_literal) are constant values of user-specified type | (since C++11) |
| --- | --- |

## Full-expressions

The following expressions are *full-expressions*:

- unevaluated operands
- [constant expressions](https://en.cppreference.com/cpp/language/constant_expression)

| [immediate invocations](https://en.cppreference.com/cpp/language/consteval) | (since C++20) |
| --- | --- |

- declarators of [simple declarations](https://en.cppreference.com/cpp/language/declarations#Simple_declaration) or [member initializers](https://en.cppreference.com/cpp/language/constructor), including the *constituent expressions* of the initializers
- invocations of [destructors](https://en.cppreference.com/cpp/language/destructor) generated at the end of the [lifetime](https://en.cppreference.com/cpp/language/lifetime) of objects other than temporary objects whose lifetime have not been extended

| the predicates of [contract assertions](https://en.cppreference.com/cpp/language/contracts) | (since C++26) |
| --- | --- |

- expressions that are not a *subexpression* of any another expression and that are not otherwise part of any full-expression

If a language construct is defined to produce an implicit call of a function, a use of the language construct is considered to be an expression for the purposes of this definition. Conversions applied to the result of an expression in order to satisfy the requirements of the language construct in which the expression appears are also considered to be part of the full-expression.

For an initializer, performing the initialization of the entity (including evaluating default member initializers of an aggregate)(since C++14) is also considered part of the full-expression.

A *subexpression* of an expression `E` is an *immediate subexpression* of `E` or a subexpression of an *immediate subexpression* of `E`. Note that expressions appearing in the “function body” of lambda expressions are not subexpressions of the lambda expression.(since C++11)

The *immediate subexpressions* of an expression `E` are

- the *constituent expressions* of `E`’s operands,

| if `E` creates an [aggregate](https://en.cppreference.com/cpp/language/aggregate_initialization#Definitions) object, the constituent expressions of each [default member initializer](https://en.cppreference.com/cpp/language/data_members#Member_initialization) used in the initialization, | (since C++14) |
| --- | --- |
| if `E` is a [lambda expression](https://en.cppreference.com/cpp/language/lambda), the initialization of the entities captured by copy and the constituent expressions of the initializer of the captures, | (since C++11) |

- any function call that `E` implicitly invokes, or
- if `E` is a function call or implicitly invokes a function, the constituent expressions of each [default argument](https://en.cppreference.com/cpp/language/default_arguments) used in the call.

A *constituent expression* is defined as follows:

- The constituent expression of an expression is that expression.
- The constituent expressions of a [brace-enclosed initializer list](https://en.cppreference.com/cpp/language/initialization) or of a (possibly parenthesized) expression list are the constituent expressions of the elements of the respective list.
- The constituent expressions of an [initializer](https://en.cppreference.com/cpp/language/initialization) that begins with `=` are the constituent expressions of the initializer-clause.

```
int num1 = 0;
num1 += 1; // Case 1: the constituent expression of “num += 1” is “num += 1”

int arr2[2] = {2, 22} // Case 2: the constituent expressions
                      //         of “{2, 22}” are “2” and “22”
                      // Case 3: the constituent expressions of “= {2, 22}”
                      //         are the constituent expressions of “{2, 22}”
                      //         (i.e. also “2” and “22”)
```

## Potentially-evaluated expressions

| An expression is *potentially evaluated* unless  it is the operand of the [sizeof](https://en.cppreference.com/cpp/language/sizeof) operator, or it is the operand of the [typeid](https://en.cppreference.com/cpp/language/typeid) operator and does not designate an lvalue of [polymorphic](https://en.cppreference.com/cpp/language/object#Polymorphic_objects) class type. | (until C++11) |
| --- | --- |
| The following operands are *unevaluated operands*, they are not evaluated:  expressions which the [typeid](https://en.cppreference.com/cpp/language/typeid) operator applies to, except glvalues of [polymorphic](https://en.cppreference.com/cpp/language/object#Polymorphic_objects) class types expressions which are operands of the [sizeof](https://en.cppreference.com/cpp/language/sizeof) operator operands of the [noexcept](https://en.cppreference.com/cpp/language/noexcept) operator operands of the [decltype](https://en.cppreference.com/cpp/language/decltype) specifier   constraint-expression of [concept](https://en.cppreference.com/cpp/language/constraints#Concepts) definitions expressions following the `requires` keyword of [`requires` clauses](https://en.cppreference.com/cpp/language/constraints#Requires_clauses) expressions appearing in requirement-seq of [`requires` expressions](https://en.cppreference.com/cpp/language/requires)  (since C++20)    operands of the [reflection operator](https://en.cppreference.com/cpp/language/operator_reflection) (`^^`)  (since C++26)  An expression is *potentially evaluated* unless  it is an unevaluated operand, or it is a subexpression of an unevaluated operand. | (since C++11) |
| constraint-expression of [concept](https://en.cppreference.com/cpp/language/constraints#Concepts) definitions expressions following the `requires` keyword of [`requires` clauses](https://en.cppreference.com/cpp/language/constraints#Requires_clauses) expressions appearing in requirement-seq of [`requires` expressions](https://en.cppreference.com/cpp/language/requires) | (since C++20) |
| operands of the [reflection operator](https://en.cppreference.com/cpp/language/operator_reflection) (`^^`) | (since C++26) |

Potentially-evaluated expressions are [ODR-use](https://en.cppreference.com/cpp/language/definition#ODR-use).

|  | This section is incomplete Reason: example of unevaluated operands |
| --- | --- |

## Discarded-value expressions

A *discarded-value expression* is an expression that is used for its side-effects only. The value calculated from such expression is discarded. Such expressions include the full-expression of any [expression statement](https://en.cppreference.com/cpp/language/statements#Expression_statements), the left-hand operand of the built-in comma operator, or the operand of a cast-expression that casts to the type `void`.

Array-to-pointer and function-to-pointer conversions are never applied to the value calculated by a discarded-value expression. The lvalue-to-rvalue conversion is applied if and only if the expression is a [volatile-qualified](https://en.cppreference.com/cpp/language/cv) glvalue and has one of the following forms (built-in meaning required, possibly parenthesized):

- id-expression,

| [splice expression](https://en.cppreference.com/cpp/language/splice_specifiers), | (since C++26) |
| --- | --- |

- array subscript expression,
- class member access expression,
- indirection,
- pointer-to-member operation,
- conditional expression where both the second and the third operands are one of these expressions,
- comma expression where the right operand is one of these expressions.

In addition, if the lvalue is of volatile-qualified class type, a volatile copy constructor is required to initialize the resulting rvalue temporary.

| If the expression is a non-void prvalue (after any lvalue-to-rvalue conversion that might have taken place), [temporary materialization](https://en.cppreference.com/cpp/language/implicit_conversion#Temporary_materialization) occurs. Compilers may issue warnings when an expression other than cast to `void` discards a value declared `[[nodiscard]]`. | (since C++17) |
| --- | --- |

| Expression-equivalence A number of expressions `e1`, `e2`, ..., `eN` are *expression-equivalent* if all following conditions are satisfied:  They have the same effects. Either they are all [constant subexpressions](https://en.cppreference.com/cpp/language/constant_expression#Constant_subexpression) or neither is. Either they are all [noexcept](https://en.cppreference.com/cpp/language/noexcept_spec) or else neither is. `e1` is *expression-equivalent to* `e2` if and only if `e1` and `e2` are expression-equivalent (which means `e2` is also expression-equivalent to `e1`). | (since C++20) |
| --- | --- |

## Defect reports

The following behavior-changing defect reports were applied retroactively to previously published C++ standards.

| DR | Applied to | Behavior as published | Correct behavior |
| --- | --- | --- | --- |
| [CWG 1054](https://cplusplus.github.io/CWG/issues/1054.html) | C++98 | assigning a value to a volatile variable might result in an unnecessary read due to the lvalue-to- rvalue conversion applied to the assignment result | introduce discarded-value expressions and exclude this case from the list of cases that require the conversion |
| [CWG 1343](https://cplusplus.github.io/CWG/issues/1343.html) | C++98 | sequencing of destructor calls in aggregate initialization was underspecified | full-expressions in aggregate initialization are well-specified |
| [CWG 1383](https://cplusplus.github.io/CWG/issues/1383.html) | C++98 | the list of expressions where lvalue-to-rvalue conversion is applied to discarded-value expressions also covered overloaded operators | only cover operators with built-in meaning |
| [CWG 1576](https://cplusplus.github.io/CWG/issues/1576.html) | C++11 | lvalue-to-rvalue conversions were not applied to discarded-value volatile xvalue expressions | apply the conversion in this case |
| [CWG 2249](https://cplusplus.github.io/CWG/issues/2249.html) | C++98 | identifiers to be declared in declarators were not id-expressions | they are |
| [CWG 2431](https://cplusplus.github.io/CWG/issues/2431.html) | C++11 | the invocations of the destructors of temporaries that are bound to references were not full-expressions | they are |
