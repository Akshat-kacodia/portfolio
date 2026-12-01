---
title: Arrays
tagline: A fixed number of values of one type, side by side.
order: 7
stage: 2
minutes: 12
topics:
- Creating Arrays
- Reading and Changing Elements
- Looping Over Arrays
- Primitive Arrays
- Arrays vs Lists
optional:
- Primitive Arrays
quiz:
- q: What does println(arrayOf(10, 20, 30)) print?
  options:
  - '[10, 20, 30]'
  - Something like [Ljava.lang.Integer;@1b6d3586
  - 10 20 30
  - Compile error
  answer: 1
  why: Arrays don't print their contents. Use a.contentToString() or a list instead.
- q: What happens with arrayOf(1, 2, 3)[3]?
  options:
  - Returns 3
  - Returns null
  - Throws ArrayIndexOutOfBoundsException
  - Adds a fourth element
  answer: 2
  why: Indices start at 0, so the last index of a 3-element array is 2.
- q: Can you add a fourth element to an array of size 3?
  options:
  - Yes, with add()
  - No, an array's size is fixed
  - Yes, with +=, which changes the same array
  - Only if it's a var
  answer: 1
  why: Use a MutableList when the number of items changes.
exercises:
- array-average
---


An **array** holds a fixed number of values of the same type. Most Kotlin code uses lists instead (next chapter), but arrays are the foundation and appear in many APIs.

## Creating Arrays
<div class="kt-code" data-output="[Sana, Akshat, Ravi]&#10;[0, 0, 0, 0]&#10;[0, 1, 4, 9, 16]&#10;[null, null, null]&#10;3">

```kotlin
fun main() {
    val names = arrayOf("Sana", "Akshat", "Ravi")      // Array<String>
    val zeros = Array(4) { 0 }                         // 4 elements, all 0
    val squares = Array(5) { i -> i * i }              // built from each index
    val empty = arrayOfNulls<String>(3)                // [null, null, null]

    println(names.contentToString())
    println(zeros.contentToString())
    println(squares.contentToString())
    println(empty.contentToString())
    println(names.size)
}
```

</div>

Three facts to remember:

1. The **size is fixed** when the array is created.
2. Positions (**indices**) start at **0**: the first element is at index 0, the last at `size - 1`.
3. All elements have the **same type**.

> [!WARNING]
> `println(array)` prints something like `[Ljava.lang.String;@5e2de80c` (a memory reference), not the contents. Use `array.contentToString()`.

## Reading and Changing Elements
Use square brackets with an index:

<div class="kt-code" data-output="72&#10;90&#10;[72, 88, 90]&#10;null&#10;true">

```kotlin
fun main() {
    val scores = arrayOf(72, 85, 90)
    println(scores[0])          // first
    println(scores.last())      // last

    scores[1] = 88              // replace an element
    println(scores.contentToString())

    println(scores.getOrNull(10))   // null instead of crashing
    println(90 in scores)           // does it contain 90?
}
```

</div>

Even when the array is a `val`, its **elements** can change. `val` only stops you pointing the variable at a different array.

Reading `scores[3]` on a 3-element array throws an `ArrayIndexOutOfBoundsException`. Use `getOrNull(index)` when the index might be out of range.

## Looping Over Arrays
<div class="kt-code" data-output="31 29 35 27 &#10;Day 1: 31°&#10;Day 2: 29°&#10;Day 3: 35°&#10;Day 4: 27°&#10;Max: 35, average: 30.5&#10;[27, 29, 31, 35]">

```kotlin
fun main() {
    val temps = arrayOf(31, 29, 35, 27)

    for (t in temps) print("$t ")
    println()

    for (i in temps.indices) println("Day ${i + 1}: ${temps[i]}°")

    println("Max: ${temps.max()}, average: ${temps.average()}")
    println(temps.sorted())        // a sorted List; temps itself is unchanged
}
```

</div>

Arrays support the same handy functions as lists: `sum()`, `max()`, `sorted()`, `filter`, `map` and more ([collection operations](/learn/kotlin/collection-operations#map-and-filter)).

## Primitive Arrays
`Array<Int>` stores each number as an object. For large amounts of numbers, Kotlin has **primitive arrays** that store raw values, which is faster and uses less memory:

<div class="kt-code" data-output="6&#10;[0.0, 1.5, 3.0]&#10;[false, false]">

```kotlin
fun main() {
    val ints = intArrayOf(1, 2, 3)          // IntArray
    val doubles = DoubleArray(3) { it * 1.5 }
    val flags = BooleanArray(2)             // [false, false]

    println(ints.sum())
    println(doubles.contentToString())
    println(flags.contentToString())
}
```

</div>

There's one for each basic type: `IntArray`, `LongArray`, `DoubleArray`, `FloatArray`, `CharArray`, `BooleanArray`, `ByteArray`, `ShortArray`. Reach for them in performance-sensitive code or when a Java API asks for an `int[]`.

**2D arrays** are arrays of arrays:

<div class="kt-code" data-output="0 1 2&#10;3 4 5&#10;6 7 8&#10;5">

```kotlin
fun main() {
    val grid = Array(3) { row -> IntArray(3) { col -> row * 3 + col } }
    for (row in grid) println(row.joinToString(" "))
    println(grid[1][2])
}
```

</div>

## Arrays vs Lists
| | Array | List / MutableList |
|---|---|---|
| Size | fixed | `List` fixed, `MutableList` can grow and shrink |
| Change elements | yes | only `MutableList` |
| Prints nicely | no (`contentToString()`) | yes |
| `==` compares contents | no (use `contentEquals`) | yes |
| Typical use | performance, Java APIs, `vararg` | almost everything else |

<div class="kt-code" data-output="false&#10;true&#10;true">

```kotlin
fun main() {
    println(arrayOf(1, 2) == arrayOf(1, 2))              // false: different objects
    println(arrayOf(1, 2).contentEquals(arrayOf(1, 2)))  // true
    println(listOf(1, 2) == listOf(1, 2))                // true
}
```

</div>

**Default to lists.** Convert when needed with `array.toList()` and `list.toTypedArray()`.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-array-average" data-ex="array-average" data-title="Average of an array" data-hint="`numbers.isEmpty()` checks for no elements. `numbers.average()` does the maths, or add them up and divide by `numbers.size.toDouble()`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestArrayAverage {&#10;    @Test fun simple() { Assert.assertEquals(2.5, averageOf(intArrayOf(1, 2, 3, 4)), 0.0001) }&#10;    @Test fun empty() { Assert.assertEquals(0.0, averageOf(intArrayOf()), 0.0001) }&#10;}&#10;&#10;//sampleStart&#10;fun averageOf(numbers: IntArray): Double {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun averageOf(numbers: IntArray): Double = if (numbers.isEmpty()) 0.0 else numbers.average()">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Average of an array</h3>
<div class="kt-ex__task">

Complete `averageOf(numbers)` so it returns the average of an `IntArray` as a `Double`, or `0.0` if the array is empty.

</div>
</div>

</section>
