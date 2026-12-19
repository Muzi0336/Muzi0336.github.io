---
title: "Derived classes（派生类）"
track: "cpp"
order: 8
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/cpp/language/derived_class"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:35:34.065Z"
---
Any class type (whether declared with class-key `class` or `struct`) may be declared as *derived* from one or more *base classes* which, in turn, may be derived from their own base classes, forming an inheritance hierarchy.

## Syntax

The list of base classes is provided in the base-clause of the [class declaration syntax](https://en.cppreference.com/cpp/language/class). The base-clause consists of the character `:` followed by a comma-separated list of one or more base-specifiers.

|  |  |  |
| --- | --- | --- |
| attr (optional) class-or-computed | (1) |  |
|  |  |  |
| attr (optional) `virtual` class-or-computed | (2) |  |
|  |  |  |
| attr (optional) access-specifier class-or-computed | (3) |  |
|  |  |  |
| attr (optional) `virtual` access-specifier class-or-computed | (4) |  |
|  |  |  |
| attr (optional) access-specifier `virtual` class-or-computed | (5) |  |
|  |  |  |

1) Specifies a non-virtual inheritance with default member accessibility.

2) Specifies a virtual inheritance with default member accessibility.

3) Specifies a non-virtual inheritance with given member accessibility.

4) Specifies a virtual inheritance with given member accessibility.

5) Same as 4), `virtual` and access-specifier can appear in any order.

| attr | - | (since C++11) sequence of any number of [attributes](https://en.cppreference.com/cpp/language/attributes) |
| --- | --- | --- |
| access-specifier | - | one of `private`, `public`, or `protected` |
| class-or-computed | - | one of nested-name-specifier (optional) type-name nested-name-specifier `template` simple-template-id   [decltype-specifier](https://en.cppreference.com/cpp/language/decltype)  (since C++11)    [pack-index-specifier](https://en.cppreference.com/cpp/language/pack_indexing#Pack_indexing_specifier)  (since C++26) |
| [decltype-specifier](https://en.cppreference.com/cpp/language/decltype) | (since C++11) |  |
| [pack-index-specifier](https://en.cppreference.com/cpp/language/pack_indexing#Pack_indexing_specifier) | (since C++26) |  |

An [elaborated type specifier](https://en.cppreference.com/cpp/language/elaborated_type_specifier) cannot directly appear as class-or-computed due to syntax limitations.

| base-specifiers in a base-clause may be [pack expansions](https://en.cppreference.com/cpp/language/parameter_pack). A class or struct declared [final](https://en.cppreference.com/cpp/language/final) cannot be denoted by class-or-computed. | (since C++11) |
| --- | --- |

If access-specifier is omitted, it defaults to `public` for derived classes declared with class-key `struct` and to `private` for derived classes declared with class-key `class`.

```
struct Base
{
    int a, b, c;
};

// every object of type Derived includes Base as a subobject
struct Derived : Base
{
    int b;
};

// every object of type Derived2 includes Derived and Base as subobjects
struct Derived2 : Derived
{
    int c;
};
```

Classes denoted by class-or-computed's listed in the base-clause are direct base classes. Their bases are indirect base classes. The same class cannot be specified as a direct base class more than once, but the same class can be both direct and indirect base class.

Each direct and indirect base class is present, as *base class subobject*, within the object representation of the derived class at an ABI-dependent offset. Empty base classes usually do not increase the size of the derived object due to [empty base optimization](https://en.cppreference.com/cpp/language/ebo). The constructors of base class subobjects are called by the constructor of the derived class: arguments may be provided to those constructors in the [member initializer list](https://en.cppreference.com/cpp/language/initializer_list).

## Virtual base classes

For each distinct base class that is specified `virtual`, the [most derived object](https://en.cppreference.com/cpp/language/object#Subobjects) contains only one base class subobject of that type, even if the class appears many times in the inheritance hierarchy (as long as it is inherited `virtual` every time).

```
struct B { int n; };
class X : public virtual B {};
class Y : virtual public B {};
class Z : public B {};

// every object of type AA has one X, one Y, one Z, and two B's:
// one that is the base of Z and one that is shared by X and Y
struct AA : X, Y, Z
{
    AA()
    {
        X::n = 1; // modifies the virtual B subobject's member
        Y::n = 2; // modifies the same virtual B subobject's member
        Z::n = 3; // modifies the non-virtual B subobject's member

        std::cout << X::n << Y::n << Z::n << '\n'; // prints 223
    }
};
```

An example of an inheritance hierarchy with virtual base classes is the iostreams hierarchy of the standard library: [std::istream](https://en.cppreference.com/cpp/io/basic_istream) and [std::ostream](https://en.cppreference.com/cpp/io/basic_ostream) are derived from [std::ios](https://en.cppreference.com/cpp/io/basic_ios) using virtual inheritance. [std::iostream](https://en.cppreference.com/cpp/io/basic_iostream) is derived from both [std::istream](https://en.cppreference.com/cpp/io/basic_istream) and [std::ostream](https://en.cppreference.com/cpp/io/basic_ostream), so every instance of [std::iostream](https://en.cppreference.com/cpp/io/basic_iostream) contains a [std::ostream](https://en.cppreference.com/cpp/io/basic_ostream) subobject, a [std::istream](https://en.cppreference.com/cpp/io/basic_istream) subobject, and just one [std::ios](https://en.cppreference.com/cpp/io/basic_ios) subobject (and, consequently, one [std::ios_base](https://en.cppreference.com/cpp/io/ios_base)).

All virtual base subobjects are initialized before any non-virtual base subobject, so only the [most derived class](https://en.cppreference.com/cpp/language/object#Subobjects) calls the constructors of the virtual bases in its [member initializer list](https://en.cppreference.com/cpp/language/initializer_list):

```
struct B
{
    int n;

    B(int x) : n(x) {}
};

struct X : virtual B { X() : B(1) {} };
struct Y : virtual B { Y() : B(2) {} };
struct AA : X, Y     { AA() : B(3), X(), Y() {} };

// the default constructor of AA calls the default constructors of X and Y
// but those constructors do not call the constructor of B because B is a virtual base
AA a; // a.n == 3

// the default constructor of X calls the constructor of B
X x;  // x.n == 1
```

There are [special rules](https://en.cppreference.com/cpp/language/unqualified_lookup#Member_function_definition) for unqualified name lookup for class members when virtual inheritance is involved (sometimes referred to as the rules of dominance).

## Public inheritance

When a class uses `public` [member access specifier](https://en.cppreference.com/cpp/language/access) to derive from a base, all public members of the base class are accessible as public members of the derived class and all protected members of the base class are accessible as protected members of the derived class (private members of the base are never accessible unless friended).

Public inheritance models the subtyping relationship of object-oriented programming: the derived class object IS-A base class object. References and pointers to a derived object are expected to be usable by any code that expects references or pointers to any of its public bases (see [LSP](https://en.wikipedia.org/wiki/Liskov_substitution_principle)) or, in [DbC](https://en.wikipedia.org/wiki/Design_by_contract) terms, a derived class should maintain class invariants of its public bases, should not strengthen any precondition or weaken any postcondition of a member function it [overrides](https://en.cppreference.com/cpp/language/virtual).

Run this code

```
#include <iostream>
#include <string>
#include <vector>

struct MenuOption { std::string title; };

// Menu is a vector of MenuOption: options can be inserted, removed, reordered...
// and has a title.
class Menu : public std::vector<MenuOption>
{
public:
    std::string title;

    void print() const
    {
        std::cout << title << ":\n";
        for (std::size_t i = 0, s = size(); i < s; ++i)
            std::cout << "  " << (i + 1) << ". " << at(i).title << '\n';
    }
};
// Note: Menu::title is not problematic because its role is independent of the base class.

enum class Color { WHITE, RED, BLUE, GREEN };

void apply_terminal_color(Color) { /* OS-specific */ }

// THIS IS BAD!
// ColorMenu is a Menu where every option has a custom color.
class ColorMenu : public Menu
{
public:
    std::vector<Color> colors;

    void print() const
    {
        std::cout << title << ":\n";

        for (std::size_t i = 0, s = size(); i < s; ++i)
        {
            std::cout << "  " << (i + 1) << ". ";
            apply_terminal_color(colors[i]);
            std::cout << at(i).title << '\n';
            apply_terminal_color(Color::WHITE);
        }
    }
};
// ColorMenu needs the following invariants that cannot be satisfied
// by publicly inheriting from Menu, for example:
// - ColorMenu::colors and Menu must have the same number of elements
// - To make sense, calling erase() should remove also elements from colors,
//   in order to let options keep their colors
// Basically every non-const call to a std::vector method will break the invariant
// of the ColorMenu and will need fixing from the user by correctly managing colors.

int main()
{
    ColorMenu color_menu;

    // The big problem of this class is that we must keep ColorMenu::Color
    // in sync with Menu.
    color_menu.push_back(MenuOption{"Some choice"});

    // color_menu.print(); // ERROR! colors[i] in print() is out of range

    color_menu.colors.push_back(Color::RED);

    color_menu.print(); // OK: colors and Menu has the same number of elements
}
```

## Protected inheritance

When a class uses `protected` [member access specifier](https://en.cppreference.com/cpp/language/access) to derive from a base, all public and protected members of the base class are accessible as protected members of the derived class (private members of the base are never accessible unless friended).

Protected inheritance may be used for "controlled polymorphism": within the members of Derived, as well as within the members of all further-derived classes, the derived class IS-A base: references and pointers to Derived may be used where references and pointers to Base are expected.

## Private inheritance

When a class uses `private` [member access specifier](https://en.cppreference.com/cpp/language/access) to derive from a base, all public and protected members of the base class are accessible as private members of the derived class (private members of the base are never accessible unless friended).

Private inheritance is commonly used in policy-based design, since policies are usually empty classes, and using them as bases both enables static polymorphism and leverages [empty-base optimization](https://en.cppreference.com/cpp/language/ebo).

Private inheritance can also be used to implement the composition relationship (the base class subobject is an implementation detail of the derived class object). Using a member offers better encapsulation and is generally preferred unless the derived class requires access to protected members (including constructors) of the base, needs to override a virtual member of the base, needs the base to be constructed before and destructed after some other base subobject, needs to share a virtual base or needs to control the construction of a virtual base. Use of members to implement composition is also not applicable in the case of multiple inheritance from a [parameter pack](https://en.cppreference.com/cpp/language/parameter_pack) or when the identities of the base classes are determined at compile time through template metaprogramming.

Similar to protected inheritance, private inheritance may also be used for controlled polymorphism: within the members of the derived (but not within further-derived classes), derived IS-A base.

```
template<typename Transport>
class service : private Transport // private inheritance from the Transport policy
{
public:
    void transmit()
    {
        this->send(...); // send using whatever transport was supplied
    }
};

// TCP transport policy
class tcp
{
public:
    void send(...);
};

// UDP transport policy
class udp
{
public:
    void send(...);
};

service<tcp> service(host, port);
service.transmit(...); // send over TCP
```

## Member name lookup

Unqualified and qualified name lookup rules for class members are detailed in [name lookup](https://en.cppreference.com/cpp/language/lookup).

## Keywords

[virtual](https://en.cppreference.com/cpp/keyword/virtual)

## Defect reports

The following behavior-changing defect reports were applied retroactively to previously published C++ standards.

| DR | Applied to | Behavior as published | Correct behavior |
| --- | --- | --- | --- |
| [CWG 1710](https://cplusplus.github.io/CWG/issues/1710.html) | C++98 | the syntax of class-or-decltype made it impossible to derive from a dependent class where the `template` disambiguator is required | allowed `template` |

## See also

- [virtual functions](https://en.cppreference.com/cpp/language/virtual)
- [abstract classes](https://en.cppreference.com/cpp/language/abstract_class)
