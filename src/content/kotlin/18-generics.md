---
title: Generics
tagline: Write classes and functions that work with any type, safely.
order: 18
stage: 3
minutes: 20
topics:
- Generic Classes
- Generic Functions
- Upper Bounds
- 'Variance: out and in'
- Type Erasure and reified
- Star Projection
optional:
- Star Projection
quiz:
- q: 'What does <T : Comparable<T>> mean?'
  options:
  - T must be exactly Comparable
  - T can be any type that can be compared with itself
  - T is optional
  - T is a list
  answer: 1
  why: 'That''s an upper bound: only types that implement Comparable<T> are allowed.'
- q: Why can a List<String> be passed where a List<Any> is expected, but a MutableList<String> can't be passed as MutableList<Any>?
  options:
  - It's a compiler bug
  - 'List is declared List<out E>: it only produces values, so it''s covariant. MutableList also consumes values, so it isn''t.'
  - MutableList is not a list
  - Strings aren't Any
  answer: 1
  why: If it were allowed, someone could add an Int to your list of Strings through the MutableList<Any> view.
- q: Why does a function need reified to check value is T?
  options:
  - It doesn't
  - Generic types are erased at runtime; reified (with inline) keeps the real type available
  - reified makes it faster
  - To allow null
  answer: 1
  why: Without reified, T is unknown when the code runs.
exercises:
- generic-pair-swap
- generic-max
---


**Generics** let you write code once and use it with many types, while the compiler still checks every type. `List<String>` and `Map<String, Int>` are generic types you already use.

## Generic Classes
A **type parameter** in angle brackets, usually `T`, stands for "some type, chosen by whoever uses the class":

<div class="kt-code" data-output="Box containing Kotlin&#10;43&#10;settings&#10;profile&#10;2">

```kotlin
class Box<T>(val item: T) {
    fun describe() = "Box containing $item"
}

class Stack<T> {
    private val items = mutableListOf<T>()
    fun push(item: T) = items.add(item)
    fun pop(): T? = items.removeLastOrNull()
    fun peek(): T? = items.lastOrNull()
    val size get() = items.size
}

fun main() {
    val a = Box("Kotlin")        // Box<String>, inferred
    val b = Box(42)              // Box<Int>
    println(a.describe())
    println(b.item + 1)

    val history = Stack<String>()
    history.push("home"); history.push("profile"); history.push("settings")
    println(history.pop())
    println(history.peek())
    println(history.size)
}
```

</div>

Without generics you'd write `StringStack`, `IntStack` and so on, or use `Any` and lose type checking.

## Generic Functions
Functions can have their own type parameters, written **before** the function name:

<div class="kt-code" data-output="none&#10;3&#10;{1=one, 2=two}&#10;b">

```kotlin
fun <T> firstOrDefault(items: List<T>, default: T): T = items.firstOrNull() ?: default

fun <K, V> invert(map: Map<K, V>): Map<V, K> = map.entries.associate { (k, v) -> v to k }

fun <T> List<T>.secondOrNull(): T? = getOrNull(1)    // a generic extension

fun main() {
    println(firstOrDefault(listOf<String>(), "none"))
    println(firstOrDefault(listOf(3, 4), 0))
    println(invert(mapOf("one" to 1, "two" to 2)))
    println(listOf('a', 'b').secondOrNull())
}
```

</div>

Kotlin usually infers the type arguments from the values you pass, so you rarely write `firstOrDefault<Int>(...)`.

## Upper Bounds
Sometimes `T` can't be just anything: you need to call certain functions on it. An **upper bound** (`T : SomeType`) restricts `T` to that type or its subtypes:

<div class="kt-code" data-output="9&#10;zucchini&#10;6.5">

```kotlin
fun <T : Comparable<T>> largest(items: List<T>): T? {
    var best: T? = null
    for (item in items) {
        if (best == null || item > best) best = item   // > works because T is Comparable
    }
    return best
}

fun <T : Number> sumAll(values: List<T>): Double = values.sumOf { it.toDouble() }

fun main() {
    println(largest(listOf(3, 9, 4)))
    println(largest(listOf("pear", "apple", "zucchini")))
    println(sumAll(listOf(1, 2.5, 3L)))
    // sumAll(listOf("a"))   // error: String is not a Number
}
```

</div>

For several bounds, use a **`where`** clause:

<div class="kt-code" data-output="Biggest: Delhi">

```kotlin
interface Named { val name: String }
data class City(override val name: String, val population: Int) : Named, Comparable<City> {
    override fun compareTo(other: City) = population.compareTo(other.population)
}

fun <T> describeBiggest(items: List<T>): String where T : Named, T : Comparable<T> {
    val biggest = items.max()
    return "Biggest: ${biggest.name}"
}

fun main() {
    println(describeBiggest(listOf(City("Pune", 7), City("Delhi", 33), City("Goa", 2))))
}
```

</div>

## Variance: out and in
Is a `List<String>` a `List<Any>`? For a **read-only** list, yes: anything you take out of it is a `String`, which is an `Any`. Kotlin's `List` is declared `List<out E>`, which allows exactly this.

<div class="kt-code" data-output="Asha Ravi &#10;[x]">

```kotlin
fun printAll(items: List<Any>) = items.forEach { print("$it ") }

fun main() {
    val names: List<String> = listOf("Asha", "Ravi")
    printAll(names)      // fine: List is covariant (out)
    println()

    val mutable: MutableList<String> = mutableListOf("x")
    // val anyList: MutableList<Any> = mutable   // error: you could then add an Int to it
    println(mutable)
}
```

</div>

- **`out T`** (covariant): the class only **produces** `T` (returns it). `Producer<String>` can be used as `Producer<Any>`.
- **`in T`** (contravariant): the class only **consumes** `T` (takes it as a parameter). `Consumer<Any>` can be used as `Consumer<String>`.
- No modifier (invariant): it both produces and consumes, so the types must match exactly.

<div class="kt-code" data-output="7&#10;Got hello">

```kotlin
interface Source<out T> { fun next(): T }
interface Sink<in T> { fun accept(item: T) }

class NumberSource : Source<Int> { override fun next() = 7 }
class AnyPrinter : Sink<Any> { override fun accept(item: Any) = println("Got $item") }

fun main() {
    val s: Source<Number> = NumberSource()     // OK because of out
    val p: Sink<String> = AnyPrinter()         // OK because of in
    println(s.next())
    p.accept("hello")
}
```

</div>

A memory aid: **out** = values come **out** (return types); **in** = values go **in** (parameters).

## Type Erasure and reified
On the JVM, generic types are **erased** when the program runs: a `List<String>` and a `List<Int>` are both just `List`. So a normal generic function can't check `value is T`.

An **`inline`** function with a **`reified`** type parameter keeps the real type, because the compiler copies the function into each call site with the actual type filled in:

<div class="kt-code" data-output="[two, four]&#10;[1, 5]&#10;hi is a String&#10;hi is not a Int">

```kotlin
inline fun <reified T> List<Any>.filterType(): List<T> = filter { it is T }.map { it as T }

inline fun <reified T> describe(value: Any) =
    if (value is T) "${value} is a ${T::class.simpleName}" else "${value} is not a ${T::class.simpleName}"

fun main() {
    val mixed: List<Any> = listOf(1, "two", 3.0, "four", 5)
    println(mixed.filterType<String>())
    println(mixed.filterType<Int>())
    println(describe<String>("hi"))
    println(describe<Int>("hi"))
}
```

</div>

The standard library's `filterIsInstance<String>()` works exactly like this. You'll see `reified` in libraries such as `Gson().fromJson<User>()` helpers and Koin's `get<Repository>()`.

## Star Projection
When you don't know or care about the type argument, use **`*`**. A `List<*>` is "a list of something": you can read items as `Any?`, but you can't add to it.

<div class="kt-code" data-output="3 items, first is 1&#10;1 items, first is a">

```kotlin
fun printSize(items: List<*>) {
    println("${items.size} items, first is ${items.firstOrNull()}")
}

fun main() {
    printSize(listOf(1, 2, 3))
    printSize(listOf("a"))
}
```

</div>

It's the safe version of Java's raw types, useful in checks like `if (x is List<*>)`.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-generic-pair-swap" data-ex="generic-pair-swap" data-title="A generic function" data-hint="Declare two type parameters: `fun &lt;A, B&gt; swap(pair: Pair&lt;A, B&gt;): Pair&lt;B, A&gt; = pair.second to pair.first`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestGenericPairSwap {&#10;    @Test fun intString() { Assert.assertEquals(&quot;one&quot; to 1, swap(1 to &quot;one&quot;)) }&#10;    @Test fun sameType() { Assert.assertEquals(&quot;b&quot; to &quot;a&quot;, swap(&quot;a&quot; to &quot;b&quot;)) }&#10;}&#10;&#10;//sampleStart&#10;fun &lt;A, B&gt; swap(pair: Pair&lt;A, B&gt;): Pair&lt;B, A&gt; {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun &lt;A, B&gt; swap(pair: Pair&lt;A, B&gt;): Pair&lt;B, A&gt; = pair.second to pair.first">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">A generic function</h3>
<div class="kt-ex__task">

Write a generic function `swap` that takes a `Pair<A, B>` and returns a `Pair<B, A>` with the values swapped. `swap(1 to "one")` returns `("one", 1)`.

</div>
</div>

<div class="kt-ex" id="ex-generic-max" data-ex="generic-max" data-title="Largest with an upper bound" data-hint="Keep a `var best: T? = null` and compare with `&gt;` in a loop. The bound `T : Comparable&lt;T&gt;` makes `&gt;` available." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestGenericMax {&#10;    @Test fun numbers() { Assert.assertEquals(9, maxOrNull(listOf(3, 9, 4))) }&#10;    @Test fun strings() { Assert.assertEquals(&quot;pear&quot;, maxOrNull(listOf(&quot;apple&quot;, &quot;pear&quot;, &quot;banana&quot;))) }&#10;    @Test fun empty() { Assert.assertNull(maxOrNull(listOf&lt;Int&gt;())) }&#10;}&#10;&#10;//sampleStart&#10;fun &lt;T : Comparable&lt;T&gt;&gt; maxOrNull(items: List&lt;T&gt;): T? {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun &lt;T : Comparable&lt;T&gt;&gt; maxOrNull(items: List&lt;T&gt;): T? {&#10;    var best: T? = null&#10;    for (item in items) {&#10;        if (best == null || item &gt; best) best = item&#10;    }&#10;    return best&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Largest with an upper bound</h3>
<div class="kt-ex__task">

Complete `maxOrNull(items)` so it returns the largest element of any list whose type is `Comparable`, or `null` for an empty list. Don't use the built-in `max`.

</div>
</div>

</section>
