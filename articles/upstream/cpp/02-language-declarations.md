---
title: "Declarations（声明）"
track: "cpp"
order: 2
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/cpp/language/declarations"
  revision: "page@2026-12-15"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:03:32.949Z"
---
*Declarations* are how names and/or entities are introduced (or re-introduced) into the C++ program. Not all declarations actually declare anything, and each kind of entity is declared differently. A [definition](https://en.cppreference.com/cpp/language/definition) is a declaration that provides a complete definition for the introduced entity.

A declaration is one of the following:

- [Function definition](https://en.cppreference.com/cpp/language/function#Function_definition)
- [Template declaration](https://en.cppreference.com/cpp/language/templates) (including [Partial template specialization](https://en.cppreference.com/cpp/language/partial_specialization))
- [Explicit template instantiation](https://en.cppreference.com/cpp/language/class_template#Explicit_instantiation)
- [Explicit template specialization](https://en.cppreference.com/cpp/language/template_specialization)
- [Namespace definition](https://en.cppreference.com/cpp/language/namespace)
- [Linkage specification](https://en.cppreference.com/cpp/language/language_linkage)

| Attribute declaration ([attr](https://en.cppreference.com/cpp/language/attributes) `;`) | (since C++11) |
| --- | --- |

- Empty declaration (`;`)
- A function declaration without a decl-specifier-seq :

|  |  |  |
| --- | --- | --- |
| attr (optional) declarator `;` |  |  |
|  |  |  |

| attr | - | (since C++11) sequence of any number of [attributes](https://en.cppreference.com/cpp/language/attributes) |
| --- | --- | --- |
| declarator | - | a function declarator |

This declaration must declare a constructor, destructor, or user-defined type [conversion function](https://en.cppreference.com/cpp/language/cast_operator). It can only be used as part of a [template declaration](https://en.cppreference.com/cpp/language/templates), [explicit specialization](https://en.cppreference.com/cpp/language/template_specialization), or explicit instantiation.

- Block declaration (a declaration that can appear inside a [block](https://en.cppreference.com/cpp/language/statements#Compound_statement)), which, in turn, can be one of the following:

- simple declaration (see below)
- [`asm` declaration](https://en.cppreference.com/cpp/language/asm)
- [namespace alias definition](https://en.cppreference.com/cpp/language/namespace_alias)
- [`using` declaration](https://en.cppreference.com/cpp/language/using_declaration)
- [`using` directive](https://en.cppreference.com/cpp/language/namespace#Using-directives)

| [`static_assert` declaration](https://en.cppreference.com/cpp/language/static_assert) [type alias declaration](https://en.cppreference.com/cpp/language/type_alias) [opaque enum declaration](https://en.cppreference.com/cpp/language/enum) | (since C++11) |
| --- | --- |
| [`using enum` declaration](https://en.cppreference.com/cpp/language/enum#using_enum_declaration) | (since C++20) |
| [`consteval` block declaration](https://en.cppreference.com/cpp/language/consteval_block) | (since C++26) |

Note that the C++ standard distinguishes between declaration (a syntactic construct) and *declaration* (a C++ term). A *declaration* can be not only a declaration but also a [class specifier](https://en.cppreference.com/cpp/language/class), an [enum specifier](https://en.cppreference.com/cpp/language/enum), a [function parameter](https://en.cppreference.com/cpp/language/function#Parameter_list), and so on. For a name, the declaration that introduces it and the declaration of the entity it denotes are not always the same declaration:

```
template <class T>
struct A {};
```

In this example, the declaration that introduces the name `A` is the class specifier, whereas the declaration that introduces the entity class template `A` is its enclosing [template declaration](https://en.cppreference.com/cpp/language/templates).

## Simple declaration

A simple declaration is a statement that introduces, creates, and optionally initializes one or several identifiers, typically variables.

|  |  |  |
| --- | --- | --- |
| decl-specifier-seq init-declarator-list (optional) `;` | (1) |  |
|  |  |  |
| attr decl-specifier-seq init-declarator-list (optional) `;` | (2) | (since C++11) |
|  |  |  |

| decl-specifier-seq | - | sequence of specifiers |
| --- | --- | --- |
| init-declarator-list | - | comma-separated list of init-declarator s (see below) |
| attr | - | sequence of any number of [attributes](https://en.cppreference.com/cpp/language/attributes) |

init-declarator-list can only be omitted when declaring a named class or a named enumeration.

| A [structured binding declaration](https://en.cppreference.com/cpp/language/structured_binding) is also a simple declaration. | (since C++17) |
| --- | --- |

The syntax of init-declarator is defined as follows:

|  |  |  |
| --- | --- | --- |
| declarator initializer | (1) |  |
|  |  |  |
| declarator requires-clause (optional) contract-specs (optional) | (2) |  |
|  |  |  |

1) A declarator with an initializer.

2) A declarator without an initializer.

| declarator | - | a declarator |
| --- | --- | --- |
| initializer | - | an [initializer](https://en.cppreference.com/cpp/language/initialization) |
| requires-clause | - | (since C++20) a [`requires` clause](https://en.cppreference.com/cpp/language/constraints#Requires_clauses) |
| contract-specs | - | (since C++26) a list of [function contract specifiers](https://en.cppreference.com/cpp/language/function#Function_contract_specifiers) |

| requires-clause can only appear if declarator declares a [templated function](https://en.cppreference.com/cpp/language/templates#Templated_entity). | (since C++20) |
| --- | --- |
| contract-specs can only appear if declarator declares a function or function template. | (since C++26) |

## Specifiers

**Declaration specifiers** (decl-specifier-seq) is a sequence of the following whitespace-separated specifiers, in any order:

- the [typedef](https://en.cppreference.com/cpp/language/typedef) specifier. If present, the entire declaration is a [typedef declaration](https://en.cppreference.com/cpp/language/typedef) and each declarator introduces a new type name, not an object or a function.
- function specifiers ([inline](https://en.cppreference.com/cpp/language/inline), [virtual](https://en.cppreference.com/cpp/language/virtual), [explicit](https://en.cppreference.com/cpp/language/explicit)), only allowed in [function declarations](https://en.cppreference.com/cpp/language/function).

| the [inline](https://en.cppreference.com/cpp/language/inline) specifier is also allowed on variable declarations. | (since C++17) |
| --- | --- |

- the [friend](https://en.cppreference.com/cpp/language/friend) specifier, allowed in class and function declarations.

| the [constexpr](https://en.cppreference.com/cpp/language/constexpr) specifier, only allowed in variable definitions, function and function template declarations, and the declaration of static data members of literal type. | (since C++11) |
| --- | --- |
| the [consteval](https://en.cppreference.com/cpp/language/consteval) specifier, only allowed in function and function template declarations. the [constinit](https://en.cppreference.com/cpp/language/constinit) specifier, only allowed in declaration of a variable with static or thread storage duration. At most one of the `constexpr`, `consteval`, and `constinit` specifiers is allowed to appear in a decl-specifier-seq. | (since C++20) |

- [storage class specifier](https://en.cppreference.com/cpp/language/storage_duration) ([register](https://en.cppreference.com/cpp/keyword/register), (until C++17) [static](https://en.cppreference.com/cpp/keyword/static), [thread_local](https://en.cppreference.com/cpp/keyword/thread_local), (since C++11) [extern](https://en.cppreference.com/cpp/keyword/extern), [mutable](https://en.cppreference.com/cpp/keyword/mutable)). Only one storage class specifier is allowed, except that `thread_local` may appear together with `extern` or `static`(since C++11).
- **Type specifiers** (type-specifier-seq), a sequence of specifiers that names a type. The type of every entity introduced by the declaration is this type, optionally modified by the declarator (see below). This sequence of specifiers is also used by [type-id](https://en.cppreference.com/cpp/language/type#Type_naming). Only the following specifiers are part of type-specifier-seq, in any order:

- [class specifier](https://en.cppreference.com/cpp/language/class)
- [enum specifier](https://en.cppreference.com/cpp/language/enum)
- simple type specifier

- [char](https://en.cppreference.com/cpp/keyword/char), [char8_t](https://en.cppreference.com/cpp/keyword/char8_t), (since C++20) [char16_t](https://en.cppreference.com/cpp/keyword/char16_t), [char32_t](https://en.cppreference.com/cpp/keyword/char32_t), (since C++11) [wchar_t](https://en.cppreference.com/cpp/keyword/wchar_t), [bool](https://en.cppreference.com/cpp/keyword/bool), [short](https://en.cppreference.com/cpp/keyword/short), [int](https://en.cppreference.com/cpp/keyword/int), [long](https://en.cppreference.com/cpp/keyword/long), [signed](https://en.cppreference.com/cpp/keyword/signed), [unsigned](https://en.cppreference.com/cpp/keyword/unsigned), [float](https://en.cppreference.com/cpp/keyword/float), [double](https://en.cppreference.com/cpp/keyword/double), [void](https://en.cppreference.com/cpp/keyword/void)

| [auto](https://en.cppreference.com/cpp/language/auto) [decltype specifier](https://en.cppreference.com/cpp/language/decltype) | (since C++11) |
| --- | --- |
| [pack indexing specifier](https://en.cppreference.com/cpp/language/pack_indexing) [splice type specifier](https://en.cppreference.com/cpp/language/splice_specifiers) | (since C++26) |

- previously declared class name (optionally [qualified](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers))
- previously declared enum name (optionally [qualified](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers))
- previously declared [typedef-name](https://en.cppreference.com/cpp/language/typedef) or [type alias](https://en.cppreference.com/cpp/language/type_alias)(since C++11) (optionally [qualified](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers))
- template name with template arguments (optionally [qualified](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers), optionally using [template disambiguator](https://en.cppreference.com/cpp/language/dependent_name))

| template name without template arguments (optionally [qualified](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers)): see [class template argument deduction](https://en.cppreference.com/cpp/language/class_template_argument_deduction) | (since C++17) |
| --- | --- |

- [elaborated type specifier](https://en.cppreference.com/cpp/language/elaborated_type_specifier)

- the keyword [class](https://en.cppreference.com/cpp/keyword/class), [struct](https://en.cppreference.com/cpp/keyword/struct), or [union](https://en.cppreference.com/cpp/keyword/union), followed by the identifier (optionally [qualified](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers)), previously defined as the name of a class.
- the keyword [class](https://en.cppreference.com/cpp/keyword/class), [struct](https://en.cppreference.com/cpp/keyword/struct), or [union](https://en.cppreference.com/cpp/keyword/union), followed by template name with template arguments (optionally [qualified](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers), optionally using [`template` disambiguator](https://en.cppreference.com/cpp/language/dependent_name)), previously defined as the name of a class template.
- the keyword [enum](https://en.cppreference.com/cpp/keyword/enum) followed by the identifier (optionally [qualified](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers)), previously declared as the name of an enumeration.

- [`typename` specifier](https://en.cppreference.com/cpp/language/dependent_name)
- [cv qualifier](https://en.cppreference.com/cpp/language/cv)

only one type specifier is allowed in a decl-specifier-seq, with the following exceptions:

- `const` can be combined with any type specifier except itself.
- `volatile` can be combined with any type specifier except itself.
- `signed` or `unsigned` can be combined with `char`, `long`, `short`, or `int`.
- `short` or `long` can be combined with `int`.
- `long` can be combined with `double`.

| `long` can be combined with `long`. | (since C++11) |
| --- | --- |

[Attributes](https://en.cppreference.com/cpp/language/attributes) may appear in decl-specifier-seq, in which case they apply to the type determined by the preceding specifiers.

Repetitions of any specifier in a decl-specifier-seq, such as `const static const`, or `virtual inline virtual` are errors, except that `long` is allowed to appear twice(since C++11).

## Declarators

Each init-declarator in an init-declarator-list `S D1, D2, D3;` is processed as if it were a standalone declaration with the same specifiers: `S D1; S D2; S D3;`.

Each declarator introduces exactly one object, reference, function, or (for typedef declarations) type alias, whose type is provided by decl-specifier-seq and optionally modified by symbols such as `&` (reference to) or `[]` (array of) or `()` (function returning) in the declarator. These operators can be applied recursively, as shown below.

A declarator is one of the following:

|  |  |  |
| --- | --- | --- |
| unqualified-id attr (optional) | (1) |  |
|  |  |  |
| qualified-id attr (optional) | (2) |  |
|  |  |  |
| `...` identifier attr (optional) | (3) | (since C++11) |
|  |  |  |
| `*` attr (optional) cv (optional) declarator | (4) |  |
|  |  |  |
| nested-name-specifier `*` attr (optional) cv (optional) declarator | (5) |  |
|  |  |  |
| `&` attr (optional) declarator | (6) |  |
|  |  |  |
| `&&` attr (optional) declarator | (7) | (since C++11) |
|  |  |  |
| noptr-declarator `[` constexpr (optional) `]` attr (optional) | (8) |  |
|  |  |  |
| noptr-declarator `(` parameter-list `)` cv (optional) ref (optional) except (optional) attr (optional) | (9) |  |
|  |  |  |

1) The [name](https://en.cppreference.com/cpp/language/name) that is declared.

2) A declarator that uses a [qualified identifier](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers) (qualified-id) defines or redeclares a previously declared [namespace member](https://en.cppreference.com/cpp/language/namespace#Namespaces) or [class member](https://en.cppreference.com/cpp/language/classes). If it appears in a [non-friend](https://en.cppreference.com/cpp/language/friend) declaration, this declaration must be in [namespace scope](https://en.cppreference.com/cpp/language/scope#Namespace_scope).

3) [Parameter pack](https://en.cppreference.com/cpp/language/parameter_pack), only appears in [parameter declarations](https://en.cppreference.com/cpp/language/function#Parameter_list).

4) [Pointer declarator](https://en.cppreference.com/cpp/language/pointer): the declaration `S * D;` declares `D` as a pointer to the type determined by decl-specifier-seq `S`.

5) [Pointer to member declaration](https://en.cppreference.com/cpp/language/pointer): the declaration `S C::* D;` declares `D` as a pointer to member of `C` of type determined by decl-specifier-seq `S`. nested-name-specifier is a [sequence of names and scope resolution operators `::`](https://en.cppreference.com/cpp/language/identifiers#Qualified_identifiers)

6) [Lvalue reference declarator](https://en.cppreference.com/cpp/language/reference): the declaration `S & D;` declares `D` as an lvalue reference to the type determined by decl-specifier-seq `S`.

7) [Rvalue reference declarator](https://en.cppreference.com/cpp/language/reference): the declaration `S && D;` declares `D` as an rvalue reference to the type determined by decl-specifier-seq `S`.

8) [Array declarator](https://en.cppreference.com/cpp/language/array). noptr-declarator any valid declarator, but if it begins with *, &, or &&, it has to be surrounded by parentheses.

9) [Function declarator](https://en.cppreference.com/cpp/language/function). noptr-declarator any valid declarator, but if it begins with *, &, or &&, it has to be surrounded by parentheses. It may end with the optional trailing return type.(since C++11)

| In all cases, attr is an optional sequence of [attributes](https://en.cppreference.com/cpp/language/attributes). When appearing immediately after the identifier, it applies to the object being declared. | (since C++11) |
| --- | --- |

cv is a sequence of [const and volatile](https://en.cppreference.com/cpp/language/cv) qualifiers, where either qualifier may appear at most once in the sequence.

Due to [the name lookup rules](https://en.cppreference.com/cpp/language/lookup), when declarations of a type and another entity with the same name appear in the same scope, the type name is hidden. Note that the type can still be found via an [elaborated type specifier](https://en.cppreference.com/cpp/language/elaborated_type_specifier).

```
class Foo {};
void Foo();
// Foo obj;    // Error: “Foo” is not a type
class Foo obj; // OK
```

## Notes

When a block-declaration appears [inside a block](https://en.cppreference.com/cpp/language/statements#Compound_statements), and an identifier introduced by a declaration was previously declared in an outer block, the [outer declaration is hidden](https://en.cppreference.com/cpp/language/scope) for the remainder of the block.

If a declaration introduces a variable with automatic storage duration, it is initialized when its declaration statement is executed. All automatic variables declared in a block are destroyed on exit from the block (including [exception](https://en.cppreference.com/cpp/language/exceptions), [goto](https://en.cppreference.com/cpp/language/goto), or by reaching its end, but excluding function calls), in order opposite to their order of initialization.

## Example

Note: this example demonstrates how some complex declarations are parsed in terms of the language grammar. Other popular mnemonics are: [the spiral rule](https://c-faq.com/decl/spiral.anderson.html), reading [inside-out](https://stackoverflow.com/a/34560439/273767), and [declaration mirrors use](https://stackoverflow.com/a/34552915/273767). There is also an automated parser at [https://cdecl.org](https://cdecl.org/).

Run this code

```
#include <type_traits>

struct S
{
    int member;
    // decl-specifier-seq is “int”
    // declarator is “member”
} obj, *pObj(&obj);
// decl-specifier-seq is “struct S { int member; }”
// declarator “obj” declares an object of type S
// declarator “*pObj” declares a pointer to S,
//     and initializer “(&obj)” initializes it

int i = 1, *p = nullptr, f(), (*pf)(double);
// decl-specifier-seq is “int”
// declarator “i” declares a variable of type int,
//     and initializer “= 1” initializes it
// declarator “*p” declares a variable of type int*,
//     and initializer “= nullptr” initializes it
// declarator “f()” declares (but does not define)
//     a function taking no arguments and returning int
// declarator “(*pf)(double)” declares a pointer to function
//     taking (double) and returning int

int (*(*var1)(double))[3] = nullptr;
// decl-specifier-seq is “int”
// declarator is “(*(*var1)(double))[3]”
// initializer is “= nullptr”

// 1. declarator “(*(*var1)(double))[3]” is an array declarator:
//    Type declared is: “(*(*var1)(double))” array of 3 elements
// 2. declarator “(*(*var1)(double))” is a pointer declarator:
//    Type declared is: “(*var1)(double)” pointer to array of 3 elements
// 3. declarator “(*var1)(double)” is a function declarator:
//    Type declared is: “(*var1)” function taking (double),
//    returning pointer to array of 3 elements.
// 4. declarator “(*var1)” is a pointer declarator:
//    Type declared is: “var1” pointer to function taking (double),
//    returning pointer to array of 3 elements.
// 5. declarator “var1” is an identifier.
// This declaration declares the object var1 of type “pointer to function
// taking double and returning pointer to array of 3 elements of type int”
// The initializer “= nullptr” provides the initial value of this pointer.

// C++11 alternative syntax:
auto (*var2)(double) -> int (*)[3] = nullptr;
// decl-specifier-seq is “auto”
// declarator is “(*var2)(double) -> int (*)[3]”
// initializer is “= nullptr”

// 1. declarator “(*var2)(double) -> int (*)[3]” is a function declarator:
//    Type declared is: “(*var2)” function taking (double) and returning “int (*)[3]”
// ...

int main()
{
    static_assert(std::is_same_v<decltype(var1), decltype(var2)>);
}
```

## Defect reports

The following behavior-changing defect reports were applied retroactively to previously published C++ standards.

| DR | Applied to | Behavior as published | Correct behavior |
| --- | --- | --- | --- |
| [CWG 482](https://cplusplus.github.io/CWG/issues/482.html) | C++98 | the declarators of redeclarations could not be qualified | qualified declarators allowed |
| [CWG 569](https://cplusplus.github.io/CWG/issues/569.html) | C++98 | a single standalone semicolon was not a valid declaration | it is an empty declaration, which has no effect |
| [CWG 1830](https://cplusplus.github.io/CWG/issues/1830.html) | C++98 | repetition of a function specifier in a decl-specifier-seq was allowed | repetition is forbidden |
| [CWG 2976](https://cplusplus.github.io/CWG/issues/2976.html) | C++98 | block variables would be destroyed if the enclosing block is exited by function call | they are not destroyed in this case |
