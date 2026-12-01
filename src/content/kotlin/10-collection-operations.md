---
title: Collection Operations
tagline: Transform, filter, search and summarise collections in one line.
order: 10
stage: 2
minutes: 22
topics:
- map and filter
- Checking and Finding
- Sorting
- Aggregating
- Grouping and Associating
- Slicing and Combining
- Sequences
optional:
- Sequences
quiz:
- q: What does this print?
  code: "fun main() {\n    val result = listOf(1, 2, 3, 4, 5)\n        .filter { it % 2 == 1 }\n        .map { it * 10 }\n    println(result)\n}\n"
  options:
  - '[10, 20, 30, 40, 50]'
  - '[20, 40]'
  - '[10, 30, 50]'
  - '[1, 3, 5]'
  answer: 2
  why: filter keeps 1, 3, 5; map multiplies each by 10.
- q: What does this print?
  code: "fun main() {\n    val total = listOf(3, 4, 5).fold(100) { acc, n -> acc - n }\n    println(total)\n}\n"
  options:
  - '12'
  - '88'
  - '100'
  - '-88'
  answer: 1
  why: 'fold starts at 100 and subtracts each element: 100 - 3 - 4 - 5 = 88.'
- q: What does this print?
  code: "fun main() {\n    val words = listOf(\"apple\", \"avocado\", \"banana\", \"blueberry\", \"cherry\")\n    println(words.groupBy { it.first() }.mapValues { it.value.size })\n}\n"
  options:
  - '{a=2, b=2, c=1}'
  - '[2, 2, 1]'
  - '{apple=a, banana=b}'
  - '{a=[apple, avocado], b=[banana, blueberry], c=[cherry]}'
  answer: 0
  why: groupBy builds a map from first letter to words; mapValues replaces each list with its size.
exercises:
- top-scorers
- even-squares
---


Instead of writing loops, Kotlin lets you describe **what** you want from a collection. Each function returns a **new** collection and leaves the original untouched.

## map and filter
- **`map`** transforms every element.
- **`filter`** keeps the elements that match a condition.

<div class="kt-code" data-output="[Pen, Notebook, Bag]&#10;[Pen, Bag]&#10;[Pen, Notebook]&#10;[Notebook]">

```kotlin
data class Product(val name: String, val price: Int, val inStock: Boolean)

fun main() {
    val products = listOf(
        Product("Pen", 20, true),
        Product("Notebook", 60, false),
        Product("Bag", 900, true),
    )

    val names = products.map { it.name }
    val available = products.filter { it.inStock }
    val cheapNames = products.filter { it.price < 100 }.map { it.name }

    println(names)
    println(available.map { it.name })
    println(cheapNames)
    println(products.filterNot { it.inStock }.map { it.name })
}
```

</div>

> [!NOTE]
> `data class Product(...)` is a one-line way to define a type with a few properties. It's explained in [Data Classes](/learn/kotlin/special-classes#data-classes); for now, read it as "a product has a name, a price and a stock flag".

Chaining reads like a sentence: "from products, keep the cheap ones, take their names". Related functions:

- `mapNotNull { }` maps and drops the `null` results: `listOf("1", "x", "3").mapNotNull { it.toIntOrNull() }` gives `[1, 3]`.
- `mapIndexed { index, item -> }` also gives you the position.
- `flatMap { }` maps each element to a list and joins the lists into one.
- `forEach { }` just does something with each element and returns nothing.

## Checking and Finding
<div class="kt-code" data-output="true&#10;true&#10;true&#10;3&#10;35&#10;null&#10;17&#10;0">

```kotlin
fun main() {
    val ages = listOf(17, 22, 35, 15, 40)

    println(ages.any { it < 18 })        // at least one?
    println(ages.all { it > 10 })        // every one?
    println(ages.none { it > 60 })       // not a single one?
    println(ages.count { it >= 18 })     // how many?

    println(ages.find { it > 30 })       // first match, or null
    println(ages.firstOrNull { it > 50 })
    println(ages.first())                // first element (throws if empty)
    println(ages.indexOfFirst { it < 18 })
}
```

</div>

`first { }` throws an exception when nothing matches. `find` and `firstOrNull` return `null` instead, which is usually safer.

## Sorting
<div class="kt-code" data-output="[2, 5, 9]&#10;[9, 5, 2]&#10;[Asha, Ravi, Zoya]&#10;[Asha, Ravi, Zoya]&#10;[Asha 92, Ravi 78, Zoya 78]&#10;Asha&#10;[Zoya, Asha, Ravi]">

```kotlin
data class Student(val name: String, val marks: Int)

fun main() {
    val students = listOf(Student("Ravi", 78), Student("Asha", 92), Student("Zoya", 78))

    println(listOf(5, 2, 9).sorted())
    println(listOf(5, 2, 9).sortedDescending())
    println(students.sortedBy { it.name }.map { it.name })
    println(students.sortedByDescending { it.marks }.map { it.name })

    // by marks (high to low), then by name for ties
    val ranked = students.sortedWith(compareByDescending<Student> { it.marks }.thenBy { it.name })
    println(ranked.map { "${it.name} ${it.marks}" })

    println(students.maxBy { it.marks }.name)
    println(students.reversed().map { it.name })
}
```

</div>

`sorted...` functions return a new list. On a `MutableList`, `sort()`, `sortBy { }` and `sortDescending()` sort **in place**. Custom orders are covered in depth in [Comparator](/learn/kotlin/sorting-and-searching#comparator).

## Aggregating
Turn a collection into one value:

<div class="kt-code" data-output="315&#10;78.75&#10;95&#10;60&#10;920&#10;Marks: 72, 88, 95, 60&#10;95&#10;315">

```kotlin
fun main() {
    val marks = listOf(72, 88, 95, 60)

    println(marks.sum())
    println(marks.average())
    println(marks.max())
    println(marks.min())
    println(listOf("Pen" to 20, "Bag" to 900).sumOf { it.second })

    println(marks.joinToString(", ", prefix = "Marks: "))
    println(marks.reduce { acc, m -> if (m > acc) m else acc })   // the largest, by hand
    println(marks.fold(0) { acc, m -> acc + m })                 // the sum, by hand
}
```

</div>

- **`reduce`** starts with the first element and combines it with each of the rest.
- **`fold`** does the same but starts from a value you choose, so it works on empty lists and can produce a different type.

`max()`, `min()`, `reduce` and `first()` throw on an empty collection. Their `...OrNull()` versions return `null`.

## Grouping and Associating
<div class="kt-code" data-output="{Asha=500, Ravi=150}&#10;2 big, 1 small&#10;{to=2, be=2, or=1, not=1}&#10;{Asha=4, Ravi=4}">

```kotlin
data class Order(val customer: String, val amount: Int)

fun main() {
    val orders = listOf(Order("Asha", 300), Order("Ravi", 150), Order("Asha", 200))

    val byCustomer = orders.groupBy { it.customer }
    println(byCustomer.mapValues { (_, list) -> list.sumOf { it.amount } })

    val (big, small) = orders.partition { it.amount >= 200 }
    println("${big.size} big, ${small.size} small")

    val wordCounts = "to be or not to be".split(" ").groupingBy { it }.eachCount()
    println(wordCounts)

    val byName = listOf("Asha", "Ravi").associateWith { it.length }
    println(byName)
}
```

</div>

| Function | Gives you |
|---|---|
| `groupBy { key }` | `Map<Key, List<Item>>` |
| `partition { condition }` | a `Pair` of (matching, not matching) lists |
| `groupingBy { }.eachCount()` | how many items per key |
| `associateWith { value }` | `Map<Item, Value>` |
| `associateBy { key }` | `Map<Key, Item>`, one item per key |

## Slicing and Combining
<div class="kt-code" data-output="[1, 2, 3]&#10;[9, 10]&#10;[8, 9, 10]&#10;[1, 2, 3]&#10;[[1, 2, 3, 4], [5, 6, 7, 8], [9, 10]]&#10;[[1, 2, 3], [2, 3, 4]]&#10;[(Asha, 90), (Ravi, 75)]&#10;[1, 2, 3]&#10;[3, 1, 2]">

```kotlin
fun main() {
    val n = (1..10).toList()
    println(n.take(3))               // first 3
    println(n.takeLast(2))
    println(n.drop(7))               // all but the first 7
    println(n.takeWhile { it < 4 })
    println(n.chunked(4))            // groups of 4
    println(n.windowed(3).take(2))   // sliding windows

    val names = listOf("Asha", "Ravi")
    val scores = listOf(90, 75)
    println(names.zip(scores))       // pairs
    println(listOf(listOf(1, 2), listOf(3)).flatten())
    println(listOf(3, 1, 3, 2).distinct())
}
```

</div>

## Sequences
Each list operation creates a new list. On a long chain over a big collection, that's a lot of temporary lists. A **sequence** processes elements **one at a time** through the whole chain, and only when a result is requested:

<div class="kt-code" data-output="[6, 12, 18]&#10;[1, 2, 4, 8, 16, 32, 64, 128]">

```kotlin
fun main() {
    val result = (1..1_000_000).asSequence()
        .map { it * 3 }
        .filter { it % 2 == 0 }
        .take(3)
        .toList()          // the work happens here, and stops after 3 results
    println(result)

    val powers = generateSequence(1) { it * 2 }   // infinite, but lazy
    println(powers.take(8).toList())
}
```

</div>

Use a sequence for large collections with several steps, or when you only need the first few results. For small lists, plain list operations are simpler and just as fast.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-top-scorers" data-ex="top-scorers" data-title="Top scorers" data-hint="`scores.entries.sortedByDescending { it.value }` gives the entries in order. Then `take(n)` and `map { it.key }`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestTopScorers {&#10;    @Test fun topTwo() { Assert.assertEquals(listOf(&quot;Asha&quot;, &quot;Zoya&quot;), topScorers(mapOf(&quot;Ravi&quot; to 70, &quot;Asha&quot; to 95, &quot;Zoya&quot; to 88), 2)) }&#10;    @Test fun moreThanAvailable() { Assert.assertEquals(listOf(&quot;Ravi&quot;), topScorers(mapOf(&quot;Ravi&quot; to 70), 3)) }&#10;}&#10;&#10;//sampleStart&#10;fun topScorers(scores: Map&lt;String, Int&gt;, n: Int): List&lt;String&gt; {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun topScorers(scores: Map&lt;String, Int&gt;, n: Int): List&lt;String&gt; =&#10;    scores.entries.sortedByDescending { it.value }.take(n).map { it.key }">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Top scorers</h3>
<div class="kt-ex__task">

Complete `topScorers(scores, n)`. `scores` maps each name to a score. Return the names of the `n` highest scorers, highest first.

</div>
</div>

<div class="kt-ex" id="ex-even-squares" data-ex="even-squares" data-title="Squares of the evens" data-hint="`filter` first, then `map`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestEvenSquares {&#10;    @Test fun mixed() { Assert.assertEquals(listOf(4, 16), evenSquares(listOf(1, 2, 3, 4))) }&#10;    @Test fun noEvens() { Assert.assertEquals(listOf&lt;Int&gt;(), evenSquares(listOf(1, 3))) }&#10;}&#10;&#10;//sampleStart&#10;fun evenSquares(numbers: List&lt;Int&gt;): List&lt;Int&gt; {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun evenSquares(numbers: List&lt;Int&gt;): List&lt;Int&gt; = numbers.filter { it % 2 == 0 }.map { it * it }">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Squares of the evens</h3>
<div class="kt-ex__task">

Complete `evenSquares(numbers)` so it returns the squares of the even numbers only, in their original order. `[1, 2, 3, 4]` gives `[4, 16]`.

</div>
</div>

</section>
