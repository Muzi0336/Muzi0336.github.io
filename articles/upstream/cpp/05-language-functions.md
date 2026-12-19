---
title: "Functions（函数）"
track: "cpp"
order: 5
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/cpp/language/functions"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:35:29.902Z"
---
Functions are C++ entities that associate a sequence of [statements](https://en.cppreference.com/cpp/language/statements) (a *function body*) with a *name* and a list of zero or more *function parameters*.

```
// function name: “isodd”
// parameter list has one parameter, with name “n” and type int
// the return type is bool
bool isodd(int n)
{                 // the body of the function begins
    return n % 2;
}                 // the body of the function ends
```

When a function is invoked, e.g. in a [function-call expression](https://en.cppreference.com/cpp/language/operator_other#Built-in_function_call_operator), the parameters are initialized from the *arguments* (either provided at the place of call or [defaulted](https://en.cppreference.com/cpp/language/default_arguments)) and the statements in the function body are executed. If the [parameter list](https://en.cppreference.com/cpp/language/function#Parameter_declaration) is followed by `...`, extra arguments can be supplied to the function, such a function is called [vararg function](https://en.cppreference.com/cpp/language/vararg_function).

```
int main()
{
    for (int arg : {-3, -2, -1, 0, 1, 2, 3})
        std::cout << isodd(arg) << ' '; // isodd called 7 times, each
                                        // time n is copy-initialized from arg
}
```

[Unqualified](https://en.cppreference.com/cpp/language/unqualified_lookup) function names in function-call expressions are looked up with an extra set of rules called [“argument-dependent lookup” (ADL)](https://en.cppreference.com/cpp/language/adl).

A function can terminate by [returning](https://en.cppreference.com/cpp/language/return) or by [throwing](https://en.cppreference.com/cpp/language/throw) an [exception](https://en.cppreference.com/cpp/language/exceptions).

| A function may be a [coroutine](https://en.cppreference.com/cpp/language/coroutines), in which case it can suspend execution to be resumed later. | (since C++20) |
| --- | --- |

A [function declaration](https://en.cppreference.com/cpp/language/function) may appear in any scope, but a [function definition](https://en.cppreference.com/cpp/language/function) may only appear in namespace scope or, for [member](https://en.cppreference.com/cpp/language/member_functions) and [friend](https://en.cppreference.com/cpp/language/friend) functions, in class scope. A function that is declared in a class body without a friend specifier is a class member function. Such functions have many additional properties, see [member functions](https://en.cppreference.com/cpp/language/member_functions) for details.

Functions are not objects: there are no arrays of functions and functions cannot be passed by value or returned from other functions. Pointers and references to functions (except for [the main function](https://en.cppreference.com/cpp/language/main_function) and [most standard library functions](https://en.cppreference.com/cpp/language/extending_std#Addressing_restriction)(since C++20)) are allowed, and may be used where these functions themselves cannot. Therefore we say these functions are "addressable".

Each function has a type, which consists of the function's return type, the types of all parameters (after array-to-pointer and function-to-pointer transformations, see [parameter list](https://en.cppreference.com/cpp/language/function#Parameter_list)) , whether the function is [noexcept](https://en.cppreference.com/cpp/language/noexcept_spec) or not(since C++17), and, for non-static member functions, cv-qualification and ref-qualification(since C++11). Function types also have [language linkage](https://en.cppreference.com/cpp/language/language_linkage). There are no cv-qualified function types (not to be confused with the types of [cv-qualified functions](https://en.cppreference.com/cpp/language/member_functions) such as `int f() const;` or functions returning [cv-qualified types](https://en.cppreference.com/cpp/language/cv), such as `std::string const f();`). Any cv-qualifier is ignored if it is added to an alias for a function type.

Multiple functions in the same scope may have the same name, as long as their parameter lists and, for non-static member functions, cv/ref(since C++11)-qualifications are different. This is known as [function overloading](https://en.cppreference.com/cpp/language/overload_resolution). Function declarations that differ only in the return type and the noexcept specification(since C++17) cannot be overloaded. The [address of an overloaded function](https://en.cppreference.com/cpp/language/overloaded_address) is determined differently.

| C++ implements [anonymous functions](https://en.wikipedia.org/wiki/anonymous_function) using [lambda expressions](https://en.cppreference.com/cpp/language/lambda). | (since C++11) |
| --- | --- |

## Function objects

Besides function lvalues, the function call expression supports pointers to functions, and any value of class type that overloads the function-call operator or is convertible to function pointer (including [lambda expressions](https://en.cppreference.com/cpp/language/lambda))(since C++11). Together, these types are known as [FunctionObjects](https://en.cppreference.com/cpp/named_req/FunctionObject), and they are used ubiquitously through the C++ standard library, see for example, usages of [BinaryPredicate](https://en.cppreference.com/cpp/named_req/BinaryPredicate) and [Compare](https://en.cppreference.com/cpp/named_req/Compare).

The standard library also provides a number of predefined [function object templates](https://en.cppreference.com/cpp/utility/functional) as well as the methods to compose new ones (including [std::less](https://en.cppreference.com/cpp/utility/functional/less), [std::mem_fn](https://en.cppreference.com/cpp/utility/functional/mem_fn), [std::bind](https://en.cppreference.com/cpp/utility/functional/bind), [std::function](https://en.cppreference.com/cpp/utility/functional/function)(since C++11), [std::not_fn](https://en.cppreference.com/cpp/utility/functional/not_fn)(since C++17), [std::bind_front](https://en.cppreference.com/cpp/utility/functional/bind_front)(since C++20), [std::bind_back](https://en.cppreference.com/cpp/utility/functional/bind_front), [std::move_only_function](https://en.cppreference.com/cpp/utility/functional/move_only_function)(since C++23), [std::copyable_function](https://en.cppreference.com/cpp/utility/functional/copyable_function), and [std::function_ref](https://en.cppreference.com/cpp/utility/functional/function_ref)(since C++26)).
