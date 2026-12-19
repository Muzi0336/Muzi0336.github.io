---
title: "Classes（类）"
track: "cpp"
order: 6
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/cpp/language/classes"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:35:30.705Z"
---
A class is a user-defined type.

A class type is defined by class-specifier, which appears in decl-specifier-seq of the [declaration](https://en.cppreference.com/cpp/language/declarations) syntax. See [class declaration](https://en.cppreference.com/cpp/language/class) for the syntax of the class specifier.

A class can have the following kinds of members:

1) data members:

a) [non-static data members](https://en.cppreference.com/cpp/language/data_members), including [bit-fields](https://en.cppreference.com/cpp/language/bit_field).

b) [static data members](https://en.cppreference.com/cpp/language/static#Static_data_members)

2) member functions:

a) [non-static member functions](https://en.cppreference.com/cpp/language/member_functions)

b) [static member functions](https://en.cppreference.com/cpp/language/static#Static_member_functions)

3) nested types:

a) [nested classes](https://en.cppreference.com/cpp/language/nested_classes) and [enumerations](https://en.cppreference.com/cpp/language/enum) defined within the class definition

b) aliases of existing types, defined with [typedef](https://en.cppreference.com/cpp/language/typedef) or [type alias](https://en.cppreference.com/cpp/language/type_alias) (since C++11)declarations

c) the name of the class within its own definition acts as a public member type alias of itself for the purpose of [lookup](https://en.cppreference.com/cpp/language/unqualified_lookup#Injected_class_name) (except when used to name a [constructor](https://en.cppreference.com/cpp/language/constructor)): this is known as *[injected-class-name](https://en.cppreference.com/cpp/language/injected-class-name)*

4) [enumerators](https://en.cppreference.com/cpp/language/enum) from all unscoped enumerations defined within the class, or introduced by [using-declarations](https://en.cppreference.com/cpp/language/using_declaration) or [using-enum-declarations](https://en.cppreference.com/cpp/language/enum#Using-enum-declaration)(since C++20)

5) [member templates](https://en.cppreference.com/cpp/language/member_template) (variable templates, (since C++14)class templates or function templates) may appear in the body of any non-local class/struct/union.

All members are defined at once in the class definition, they cannot be added to an already-defined class (unlike the members of namespaces)

A member of a class `T` cannot use `T` as its name if the member is

- a static data member,
- a member function,
- a member type,
- a member template,
- an enumerator of an enumeration (unless the enumeration is scoped)(since C++11), or
- a member of a member anonymous union.

However, a non-static data member may use the name `T` as long as there are no user-declared constructors.

A class with at least one declared or inherited [virtual](https://en.cppreference.com/cpp/language/virtual) member function is *polymorphic*. Objects of this type are [polymorphic objects](https://en.cppreference.com/cpp/language/object#Polymorphic_objects) and have runtime type information stored as part of the object representation, which may be queried with [dynamic_cast](https://en.cppreference.com/cpp/language/dynamic_cast) and [typeid](https://en.cppreference.com/cpp/language/typeid). Virtual member functions participate in dynamic binding.

A class with at least one declared or inherited pure virtual member function is an [abstract class](https://en.cppreference.com/cpp/language/abstract_class). Objects of this type cannot be created.

| A class with a [constexpr](https://en.cppreference.com/cpp/language/constexpr) constructor is a [LiteralType](https://en.cppreference.com/cpp/named_req/LiteralType): objects of this type can be manipulated by [constexpr](https://en.cppreference.com/cpp/language/constexpr) functions at compile time. | (since C++11) |
| --- | --- |

## Properties of classes

| Trivially copyable class A *trivially copyable class* is a class that  has at least one eligible [copy constructor](https://en.cppreference.com/cpp/language/copy_constructor#Eligible_copy_constructor), [move constructor](https://en.cppreference.com/cpp/language/move_constructor#Eligible_move_constructor), [copy assignment operator](https://en.cppreference.com/cpp/language/copy_assignment#Eligible_copy_assignment_operator), or [move assignment operator](https://en.cppreference.com/cpp/language/move_assignment#Eligible_move_assignment_operator), each eligible copy constructor is [trivial](https://en.cppreference.com/cpp/language/copy_constructor#Trivial_copy_constructor) each eligible move constructor is [trivial](https://en.cppreference.com/cpp/language/move_constructor#Trivial_move_constructor) each eligible copy assignment operator is [trivial](https://en.cppreference.com/cpp/language/copy_assignment#Trivial_copy_assignment_operator) each eligible move assignment operator is [trivial](https://en.cppreference.com/cpp/language/move_assignment#Trivial_move_assignment_operator), and has a non-deleted [trivial destructor](https://en.cppreference.com/cpp/language/destructor#Trivial_destructor).    Trivial class A *trivial class* is a class that  is trivially copyable, and has one or more [eligible default constructors](https://en.cppreference.com/cpp/language/default_constructor#Eligible_default_constructor) such that each is [trivial](https://en.cppreference.com/cpp/language/default_constructor#Trivial_default_constructor).  (deprecated in C++26)   Standard-layout class A *standard-layout class* is a class that  has no [non-static data members](https://en.cppreference.com/cpp/language/data_members) of type non-standard-layout class (or array of such types) or reference, has no [virtual functions](https://en.cppreference.com/cpp/language/virtual) and no [virtual base classes](https://en.cppreference.com/cpp/language/derived_class#Virtual_base_classes), has the same [access control](https://en.cppreference.com/cpp/language/access) for all non-static data members, has no non-standard-layout base classes, only one class in the hierarchy has non-static data members, and Informally, none of the base classes has the same type as the first non-static data member. Or, formally: given the class as S, has no element of the set M(S) of types as a base class, where M(X) for a type X is defined as: If X is a non-union class type with no (possibly inherited) non-static data members, the set M(X) is empty. If X is a non-union class type whose first non-static data member has type X0 (where said member may be an anonymous union), the set M(X) consists of X0 and the elements of M(X0). If X is a union type, the set M(X) is the union of all M(Ui) and the set containing all Ui, where each Ui is the type of the ith non-static data member of X. If X is an array type with element type Xe, the set M(X) consists of Xe and the elements of M(Xe). If X is a non-class, non-array type, the set M(X) is empty. A *standard-layout struct* is a standard-layout class defined with the class keyword [struct](https://en.cppreference.com/cpp/keyword/struct) or the class keyword [class](https://en.cppreference.com/cpp/keyword/class). A *standard-layout union* is a standard-layout class defined with the class keyword [union](https://en.cppreference.com/cpp/keyword/union). | (since C++11) |
| --- | --- |
| Trivial class A *trivial class* is a class that  is trivially copyable, and has one or more [eligible default constructors](https://en.cppreference.com/cpp/language/default_constructor#Eligible_default_constructor) such that each is [trivial](https://en.cppreference.com/cpp/language/default_constructor#Trivial_default_constructor). | (deprecated in C++26) |

### Implicit-lifetime class

An *implicit-lifetime class* is a class that

- is an [aggregate](https://en.cppreference.com/cpp/language/aggregate_initialization) whose destructor is not user-declared(until C++11)[user-provided](https://en.cppreference.com/cpp/language/function#User-provided_functions)(since C++11), or
- has at least one trivial eligible constructor and a trivial, non-deleted destructor.

Notes: the implicit-lifetime property is clarified by defect report [P0593R6](https://wg21.link/P0593R6).

| POD class A *POD class* is a class that    is an [aggregate](https://en.cppreference.com/cpp/language/aggregate_initialization), has no user-declared copy assignment operator, has no user-declared destructor, and has no non-static data members of type non-POD class (or array of such types) or reference.  (until C++11)  is a trivial class, is a standard-layout class, and has no non-static data members of type non-POD class (or array of such types).  (since C++11)  A *POD struct* is a non-union POD class. A *POD union* is a union that is a POD class. | (deprecated in C++20) |
| --- | --- |
| is an [aggregate](https://en.cppreference.com/cpp/language/aggregate_initialization), has no user-declared copy assignment operator, has no user-declared destructor, and has no non-static data members of type non-POD class (or array of such types) or reference. | (until C++11) |
| is a trivial class, is a standard-layout class, and has no non-static data members of type non-POD class (or array of such types). | (since C++11) |

## Defect reports

The following behavior-changing defect reports were applied retroactively to previously published C++ standards.

| DR | Applied to | Behavior as published | Correct behavior |
| --- | --- | --- | --- |
| [CWG 148](https://cplusplus.github.io/CWG/issues/148.html) | C++98 | POD classes could not contain pointers to member, which are themselves POD (scalar) types | restriction removed |
| [CWG 383](https://cplusplus.github.io/CWG/issues/383.html) | C++98 | copy assignment operators or destructors could be user-declared in POD classes if they are not defined | not allowed |
| [CWG 1363](https://cplusplus.github.io/CWG/issues/1363.html) | C++11 | a class that has both trivial default constructors and non-trivial  default constructors at the same time could be trivial | it is non-trivial |
| [CWG 1496](https://cplusplus.github.io/CWG/issues/1496.html) | C++11 | a class that only has constructors that are all defined as deleted could be trivial | it is non-trivial |
| [CWG 1672](https://cplusplus.github.io/CWG/issues/1672.html) | C++11 | a class could be a standard-layout class if it has multiple empty base classes | it is not a standard-layout class |
| [CWG 1734](https://cplusplus.github.io/CWG/issues/1734.html) | C++11 | a trivially copyable class could not have non-trivial deleted copy/move constructors/assignment operators | can be trivial if deleted |
| [CWG 1813](https://cplusplus.github.io/CWG/issues/1813.html) | C++11 | a class was never a standard-layout class if it has a base class that inherits a non-static data member | it can be a standard-layout class |
| [CWG 1881](https://cplusplus.github.io/CWG/issues/1881.html) | C++11 | for a standard-layout class and its base classes, unnamed bit-fields might be declared in a different class declaring the data members | all non-static data members and bit-fields need to be first declared in the same class |
| [CWG 1909](https://cplusplus.github.io/CWG/issues/1909.html) | C++98 | a member template could have the same name as its class | prohibited |
| [CWG 2120](https://cplusplus.github.io/CWG/issues/2120.html) | C++11 | the definition of M(X) in determining a standard- layout class did not consider the case of a class whose first member is an array | addressed this case in the definition of M(X) |
| [CWG 2605](https://cplusplus.github.io/CWG/issues/2605.html) | C++98 | an implicit-lifetime class could have a user-provided destructor | prohibited |
