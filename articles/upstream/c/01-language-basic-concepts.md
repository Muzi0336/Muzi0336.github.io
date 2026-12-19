---
title: "Basic concepts（基本概念）"
track: "c"
order: 1
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/c/language/basic_concepts"
  revision: "page@2026-12-18"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:03:27.719Z"
---
This section provides definitions for the specific terminology and the concepts used when describing the C programming language.

A C program is a sequence of text files (typically header and source files) that contain [declarations](https://en.cppreference.com/c/language/declarations). They undergo [translation](https://en.cppreference.com/c/language/translation_phases) to become an executable program, which is executed when the OS calls its [main function](https://en.cppreference.com/c/language/main_function) (unless it is itself the OS or another *freestanding* program, in which case the entry point is implementation-defined).

Certain words in a C program have special meaning, they are [keywords](https://en.cppreference.com/c/keyword). Others can be used as [identifiers](https://en.cppreference.com/c/language/identifier), which may be used to identify [objects](https://en.cppreference.com/c/language/object), [functions](https://en.cppreference.com/c/language/functions), [struct](https://en.cppreference.com/c/language/struct), [union](https://en.cppreference.com/c/language/union), or [enumeration](https://en.cppreference.com/c/language/enum) tags, their members, [typedef](https://en.cppreference.com/c/language/typedef) names, [labels](https://en.cppreference.com/c/language/statements#Labels), or [macros](https://en.cppreference.com/c/preprocessor/replace).

Each identifier (other than macro) is only valid within a part of the program called its [scope](https://en.cppreference.com/c/language/scope) and belongs to one of four kinds of [name spaces](https://en.cppreference.com/c/language/name_space). Some identifiers have [linkage](https://en.cppreference.com/c/language/storage_duration) which makes them refer to the same entities when they appear in different scopes or translation units.

Definitions of functions include sequences of [statements](https://en.cppreference.com/c/language/statements) and [declarations](https://en.cppreference.com/c/language/declarations), some of which include [expressions](https://en.cppreference.com/c/language/expressions), which specify the computations to be performed by the program.

[Declarations](https://en.cppreference.com/c/language/declarations) and [expressions](https://en.cppreference.com/c/language/expressions) create, destroy, access, and manipulate [objects](https://en.cppreference.com/c/language/object). Each [object](https://en.cppreference.com/c/language/object), [function](https://en.cppreference.com/c/language/functions), and [expression](https://en.cppreference.com/c/language/expressions) in C is associated with a [type](https://en.cppreference.com/c/language/type).
