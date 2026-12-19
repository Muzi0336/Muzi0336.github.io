---
title: "Basic concepts（基本概念）"
track: "cpp"
order: 1
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/cpp/language/basic_concepts"
  revision: "page@2026-12-12"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:03:31.687Z"
---
This section provides definitions for the specific terminology and the concepts used when describing the C++ programming language.

A C++ program is a sequence of text files (typically header and source files) that contain [declarations](https://en.cppreference.com/cpp/language/declarations). They undergo [translation](https://en.cppreference.com/cpp/language/translation_phases) to become an executable program, which is executed when the C++ implementation calls its [main function](https://en.cppreference.com/cpp/language/main_function).

Certain words in a C++ program have special meaning, and these are known as [keywords](https://en.cppreference.com/cpp/keyword). Others can be used as [identifiers](https://en.cppreference.com/cpp/language/identifiers). [Comments](https://en.cppreference.com/cpp/comment) are ignored during translation. C++ programs also contain [literals](https://en.cppreference.com/cpp/language/expressions#Literals), the values of characters inside them are determined by [character sets and encodings](https://en.cppreference.com/cpp/language/charset). Certain characters in the program have to be represented with [escape sequences](https://en.cppreference.com/cpp/language/escape).

The *entities* of a C++ program are values, [objects](https://en.cppreference.com/cpp/language/objects), [references](https://en.cppreference.com/cpp/language/reference), [structured bindings](https://en.cppreference.com/cpp/language/structured_binding)[(since C++17)](https://en.cppreference.com/cpp/compiler_support/17#P0217R3), [result bindings](https://en.cppreference.com/cpp/language/function#Postcondition_assertions)[(since C++26)](https://en.cppreference.com/cpp/compiler_support/26#P2900R14), [functions](https://en.cppreference.com/cpp/language/functions), [enumerators](https://en.cppreference.com/cpp/language/enum), [types](https://en.cppreference.com/cpp/language/type), class members, [templates](https://en.cppreference.com/cpp/language/templates), [template specializations](https://en.cppreference.com/cpp/language/template_specialization), [packs](https://en.cppreference.com/cpp/language/pack)[(since C++11)](https://en.cppreference.com/cpp/compiler_support/11#N2242), and [namespaces](https://en.cppreference.com/cpp/language/namespace). Preprocessor [macros](https://en.cppreference.com/cpp/preprocessor/replace) are not C++ entities.

[Declarations](https://en.cppreference.com/cpp/language/declarations) may introduce entities, associate them with [names](https://en.cppreference.com/cpp/language/name) and define their properties. The declarations that define all properties required to use an entity are [definitions](https://en.cppreference.com/cpp/language/definition). A program must contain only one definition of any non-inline function or variable that is [odr-used](https://en.cppreference.com/cpp/language/definition#ODR-use).

Definitions of functions usually include sequences of [statements](https://en.cppreference.com/cpp/language/statements), some of which include [expressions](https://en.cppreference.com/cpp/language/expressions), which specify the computations to be performed by the program.

Names encountered in a program are associated with the declarations that introduced them using [name lookup](https://en.cppreference.com/cpp/language/lookup). Each name is only valid within a part of the program called its [scope](https://en.cppreference.com/cpp/language/scope). Some names have [linkage](https://en.cppreference.com/cpp/language/storage_duration) which makes them refer to the same entities when they appear in different scopes or translation units.

Each object, reference, function, expression in C++ is associated with a [type](https://en.cppreference.com/cpp/language/type), which may be [fundamental](https://en.cppreference.com/cpp/language/types), compound, or [user-defined](https://en.cppreference.com/cpp/language/classes), complete or [incomplete](https://en.cppreference.com/cpp/language/incomplete_type), etc.

Declared objects and declared references that are not [non-static data members](https://en.cppreference.com/cpp/language/data_members) are *variables*.
