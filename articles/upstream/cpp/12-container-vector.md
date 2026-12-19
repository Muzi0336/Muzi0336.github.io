---
title: "std::vector（动态数组容器）"
track: "cpp"
order: 12
lang: "en"
source:
  name: "cppreference"
  url: "https://en.cppreference.com/cpp/container/vector"
  revision: "page@2026-12-19"
  license: "CC-BY-SA-3.0"
  attribution: "cppreference.com contributors，同时按 GFDL 双许可"
  modified: true
  fetchedAt: "2026-12-19T15:35:41.731Z"
---
| Defined in header `<vector>` |  |  |
| --- | --- | --- |
| template&lt;  class T,  class Allocator = std::allocator&lt;T> > class vector; | (1) |  |
| namespace pmr {  template&lt; class T >  using vector = std::vector&lt;T, std::pmr::polymorphic_allocator&lt;T>>; } | (2) | (since C++17) |
|  |  |  |

1) `std::vector` is a sequence container that encapsulates dynamic size arrays.

2) `std::pmr::vector` is an alias template that uses a [polymorphic allocator](https://en.cppreference.com/cpp/memory/polymorphic_allocator).

The elements are stored contiguously, which means that elements can be accessed not only through iterators, but also using offsets to regular pointers to elements. This means that a pointer to an element of a vector may be passed to any function that expects a pointer to an element of an array.

The storage of the vector is handled automatically, being expanded as needed. Vectors usually occupy more space than static arrays, because more memory is allocated to handle future growth. This way a vector does not need to reallocate each time an element is inserted, but only when the additional memory is exhausted. The total amount of allocated memory can be queried using [capacity()](https://en.cppreference.com/cpp/container/vector/capacity) function. Extra memory can be returned to the system via a call to [shrink_to_fit()](https://en.cppreference.com/cpp/container/vector/shrink_to_fit).

Reallocations are usually costly operations in terms of performance. The [reserve()](https://en.cppreference.com/cpp/container/vector/reserve) function can be used to eliminate reallocations if the number of elements is known beforehand.

The complexity (efficiency) of common operations on vectors is as follows:

- Random access - constant 𝓞(1).
- Insertion or removal of elements at the end - amortized constant 𝓞(1).
- Insertion or removal of elements - linear in the distance to the end of the vector 𝓞(n).

`std::vector` (for `T` other than `bool`) meets the requirements of [Container](https://en.cppreference.com/cpp/named_req/Container), [AllocatorAwareContainer](https://en.cppreference.com/cpp/named_req/AllocatorAwareContainer)(since C++11), [SequenceContainer](https://en.cppreference.com/cpp/named_req/SequenceContainer), [ContiguousContainer](https://en.cppreference.com/cpp/named_req/ContiguousContainer)(since C++17) and [ReversibleContainer](https://en.cppreference.com/cpp/named_req/ReversibleContainer).

| All member functions of `std::vector` are `constexpr`: it is possible to create and use `std::vector` objects in the evaluation of a constant expression.   However, defining a `constexpr` `std::vector` variable is generally an error, because constant evaluation requires any dynamically allocated storage to be released in the same evaluation, which is usually not the case with `std::vector`'s initializer. | [(since C++20)](https://en.cppreference.com/cpp/compiler_support/20#P1004R2) |
| --- | --- |

|  | This section is incomplete Reason: Add bits from [P2846](https://wg21.link/P2846) [vector.cons] |
| --- | --- |

## Template parameters

| T | - | The type of the elements.  `T` must meet the requirements of [CopyAssignable](https://en.cppreference.com/cpp/named_req/CopyAssignable) and [CopyConstructible](https://en.cppreference.com/cpp/named_req/CopyConstructible). (until C++11) The requirements that are imposed on the elements depend on the actual operations performed on the container. Generally, it is required that element type is a complete type and meets the requirements of [Erasable](https://en.cppreference.com/cpp/named_req/Erasable), but many member functions impose stricter requirements. (since C++11) (until C++17)  The requirements that are imposed on the elements depend on the actual operations performed on the container. Generally, it is required that element type meets the requirements of [Erasable](https://en.cppreference.com/cpp/named_req/Erasable), but many member functions impose stricter requirements. This container (but not its members) can be instantiated with an incomplete element type if the allocator satisfies the [allocator completeness requirements](https://en.cppreference.com/cpp/named_req/Allocator#Allocator_completeness_requirements).   (since C++17) |
| --- | --- | --- |
| `T` must meet the requirements of [CopyAssignable](https://en.cppreference.com/cpp/named_req/CopyAssignable) and [CopyConstructible](https://en.cppreference.com/cpp/named_req/CopyConstructible). | (until C++11) |  |
| The requirements that are imposed on the elements depend on the actual operations performed on the container. Generally, it is required that element type is a complete type and meets the requirements of [Erasable](https://en.cppreference.com/cpp/named_req/Erasable), but many member functions impose stricter requirements. | (since C++11) (until C++17) |  |
| The requirements that are imposed on the elements depend on the actual operations performed on the container. Generally, it is required that element type meets the requirements of [Erasable](https://en.cppreference.com/cpp/named_req/Erasable), but many member functions impose stricter requirements. This container (but not its members) can be instantiated with an incomplete element type if the allocator satisfies the [allocator completeness requirements](https://en.cppreference.com/cpp/named_req/Allocator#Allocator_completeness_requirements). | (since C++17) |  |
| Allocator | - | An allocator that is used to acquire/release memory and to construct/destroy the elements in that memory. The type must meet the requirements of [Allocator](https://en.cppreference.com/cpp/named_req/Allocator). The behavior is undefined(until C++20)The program is ill-formed(since C++20) if `Allocator::value_type` is not the same as `T`. |

## Specializations

The standard library provides a specialization of `std::vector` for the type `bool`, which may be optimized for space efficiency.

## Iterator invalidation

| Operations | Invalidated |
| --- | --- |
| All read only operations | Never. |
| [swap](https://en.cppreference.com/cpp/container/vector/swap), [std::swap](https://en.cppreference.com/cpp/algorithm/swap) | [end()](https://en.cppreference.com/cpp/container/vector/end) |
| [clear](https://en.cppreference.com/cpp/container/vector/clear), [operator=](https://en.cppreference.com/cpp/container/vector/operator%3D), [assign](https://en.cppreference.com/cpp/container/vector/assign) | Always. |
| [reserve](https://en.cppreference.com/cpp/container/vector/reserve), [shrink_to_fit](https://en.cppreference.com/cpp/container/vector/shrink_to_fit) | If the vector changed capacity, all of them. If not, none. |
| [erase](https://en.cppreference.com/cpp/container/vector/erase) | Erased elements and all elements after them (including [end()](https://en.cppreference.com/cpp/container/vector/end)). |
| [push_back](https://en.cppreference.com/cpp/container/vector/push_back), [emplace_back](https://en.cppreference.com/cpp/container/vector/emplace_back) | If the vector changed capacity, all of them. If not, only [end()](https://en.cppreference.com/cpp/container/vector/end). |
| [insert](https://en.cppreference.com/cpp/container/vector/insert), [emplace](https://en.cppreference.com/cpp/container/vector/emplace) | If the vector changed capacity, all of them. If not, only those at or after the insertion point (including [end()](https://en.cppreference.com/cpp/container/vector/end)). |
| [resize](https://en.cppreference.com/cpp/container/vector/resize) | If the vector changed capacity, all of them. If not, only [end()](https://en.cppreference.com/cpp/container/vector/end) and any elements erased. |
| [pop_back](https://en.cppreference.com/cpp/container/vector/pop_back) | The element erased and [end()](https://en.cppreference.com/cpp/container/vector/end). |

## Non-member functions

| [Deduction guides](https://en.cppreference.com/cpp/container/vector/deduction_guides) | (since C++17) |
| --- | --- |

## Notes

| [Feature-test](https://en.cppreference.com/cpp/utility/feature_test) macro | Value | Std | Feature |
| --- | --- | --- | --- |
| [`__cpp_lib_containers_ranges`](https://en.cppreference.com/cpp/feature_test#cpp_lib_containers_ranges) | [`202202L`](https://en.cppreference.com/cpp/compiler_support/23#cpp_lib_containers_ranges_202202L) | (C++23) | Ranges construction and insertion for containers |
| [`__cpp_lib_erase_if`](https://en.cppreference.com/cpp/feature_test#cpp_lib_erase_if) | [`202002L`](https://en.cppreference.com/cpp/compiler_support/20#cpp_lib_erase_if_202002L) | (C++20) | Consistent container erasure |
| [`__cpp_lib_incomplete_container_elements`](https://en.cppreference.com/cpp/feature_test#cpp_lib_incomplete_container_elements) | [`201505L`](https://en.cppreference.com/cpp/compiler_support/17#cpp_lib_incomplete_container_elements_201505L) | (C++17) | Minimal incomplete type support |

## Example

Run this code

```
#include <iostream>
#include <vector>

int main()
{
    // Create a vector containing integers
    std::vector<int> v = {8, 4, 5, 9};

    // Add two more integers to vector
    v.push_back(6);
    v.push_back(9);

    // Overwrite element at position 2
    v[2] = -1;

    // Print out the vector
    for (int n : v)
        std::cout << n << ' ';
    std::cout << '\n';
}
```

Output:

```
8 4 -1 9 6 9
```

## Defect reports

The following behavior-changing defect reports were applied retroactively to previously published C++ standards.

| DR | Applied to | Behavior as published | Correct behavior |
| --- | --- | --- | --- |
| [LWG 69](https://cplusplus.github.io/LWG/issue69) | C++98 | contiguity of the storage for elements of `vector` was not required | required |
| [LWG 230](https://cplusplus.github.io/LWG/issue230) | C++98 | `T` was not required to be [CopyConstructible](https://en.cppreference.com/cpp/named_req/CopyConstructible) (an element of type `T` might not be able to be constructed) | `T` is also required to be [CopyConstructible](https://en.cppreference.com/cpp/named_req/CopyConstructible) |
| [LWG 464](https://cplusplus.github.io/LWG/issue464) | C++98 | access to the underlying storage of an empty `vector` resulted in UB | `data` function provided |
