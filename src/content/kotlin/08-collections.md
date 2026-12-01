---
title: Collections
tagline: 'Lists, sets and maps: the containers you''ll use every day.'
order: 8
stage: 2
minutes: 18
topics:
- Read-only vs Mutable
- Lists
- Sets
- Maps
- Choosing a Collection
optional: []
quiz:
- q: What does this print?
  code: "fun main() {\n    val tags = mutableSetOf(\"kotlin\", \"android\", \"kotlin\")\n    tags.add(\"android\")\n    println(tags.size)\n}\n"
  options:
  - '4'
  - '3'
  - '2'
  - '1'
  answer: 2
  why: A Set keeps only unique values, so 'kotlin' and 'android' are stored once each.
- q: What does this print?
  code: "fun main() {\n    val stock = mapOf(\"apple\" to 5, \"kiwi\" to 0)\n    println(stock[\"mango\"] ?: -1)\n}\n"
  options:
  - '0'
  - 'null'
  - '-1'
  - It crashes
  answer: 2
  why: Reading a missing key gives null, and the Elvis operator turns it into -1.
- q: Which one can you call add() on?
  options:
  - listOf(1, 2)
  - mutableListOf(1, 2)
  - setOf(1, 2)
  - mapOf(1 to 2)
  answer: 1
  why: listOf, setOf and mapOf create read-only collections.
exercises:
- count-words
- unique-sorted
---


Collections hold groups of values. Kotlin has three main kinds, each in a read-only and a mutable version.

## Read-only vs Mutable
| Kind | Read-only | Mutable |
|---|---|---|
| List (ordered, duplicates allowed) | `listOf()` | `mutableListOf()` |
| Set (unique values) | `setOf()` | `mutableSetOf()` |
| Map (key → value pairs) | `mapOf()` | `mutableMapOf()` |

A **read-only** collection has no functions for adding or removing. A **mutable** one does.

<div class="kt-code" data-output="[a, b]&#10;[a, b, c]">

```kotlin
fun main() {
    val fixed = listOf("a", "b")
    // fixed.add("c")          // error: there's no add on List

    val growing = mutableListOf("a", "b")
    growing.add("c")
    println(fixed)
    println(growing)
}
```

</div>

**Prefer read-only collections**, and make a collection mutable only where it actually changes. When a function only needs to read a collection, take a `List` as the parameter, even if the caller passes a `MutableList`.

> [!NOTE]
> `val` vs `var` and read-only vs mutable are separate ideas. `val items = mutableListOf(1)` can't point to a different list, but you can add to it. `var items = listOf(1)` can point to a new list, but each list can't change.

## Lists
A **list** keeps items **in order**, can contain duplicates and is accessed by index:

<div class="kt-code" data-output="[Wake up, Study Kotlin, Code]&#10;3&#10;Wake up&#10;2&#10;true&#10;false">

```kotlin
fun main() {
    val tasks = mutableListOf("Study", "Gym")
    tasks.add("Code")                 // to the end
    tasks.add(0, "Wake up")           // at index 0
    tasks.remove("Gym")               // by value
    tasks[1] = "Study Kotlin"         // replace

    println(tasks)
    println(tasks.size)
    println(tasks.first())
    println(tasks.indexOf("Code"))
    println("Code" in tasks)
    println(tasks.isEmpty())
}
```

</div>

Combining lists creates a **new** list:

<div class="kt-code" data-output="[1, 2]&#10;[1, 2, 3]&#10;[1, 2, 4, 5]">

```kotlin
fun main() {
    val a = listOf(1, 2)
    val b = a + 3            // [1, 2, 3]; a is unchanged
    val c = a + listOf(4, 5)
    println(a)
    println(b)
    println(c)
}
```

</div>

## Sets
A **set** keeps only **unique** values. Adding a duplicate does nothing. Checking whether a set contains something is very fast, even with millions of items.

<div class="kt-code" data-output="[Delhi, Pune, Goa]&#10;true&#10;[1, 2, 3, 4]&#10;[2, 3]&#10;[1]">

```kotlin
fun main() {
    val visited = mutableSetOf<String>()
    for (city in listOf("Delhi", "Pune", "Delhi", "Goa", "Pune")) {
        visited.add(city)
    }
    println(visited)
    println("Goa" in visited)

    val a = setOf(1, 2, 3)
    val b = setOf(2, 3, 4)
    println(a union b)       // in either
    println(a intersect b)   // in both
    println(a subtract b)    // in a but not b
}
```

</div>

`list.toSet()` is the quickest way to remove duplicates, and `list.distinct()` does the same while returning a list.

## Maps
A **map** stores **key → value** pairs, like a dictionary: look up a word (key) to find its meaning (value). Keys are unique.

<div class="kt-code" data-output="{tea=25, juice=60}&#10;25&#10;null&#10;0&#10;tea costs ₹25&#10;juice costs ₹60&#10;[tea, juice]&#10;[25, 60]">

```kotlin
fun main() {
    val prices = mutableMapOf("tea" to 20, "coffee" to 40)
    prices["juice"] = 60              // add
    prices["tea"] = 25                // update
    prices.remove("coffee")

    println(prices)
    println(prices["tea"])            // 25
    println(prices["cake"])           // null: no such key
    println(prices.getOrDefault("cake", 0))

    for ((item, price) in prices) {
        println("$item costs ₹$price")
    }
    println(prices.keys)
    println(prices.values)
}
```

</div>

`"tea" to 20` creates a `Pair`. Reading a key that doesn't exist returns `null`, so the result type of `prices["tea"]` is `Int?`. Use `?:` or `getOrDefault` for a fallback.

A common pattern is counting things:

<div class="kt-code" data-output="{the=3, cat=1, and=2, hat=1, bat=1}">

```kotlin
fun main() {
    val words = "the cat and the hat and the bat".split(" ")
    val counts = mutableMapOf<String, Int>()
    for (w in words) {
        counts[w] = (counts[w] ?: 0) + 1
    }
    println(counts)
}
```

</div>

(There's a one-line version with `groupingBy`, shown in [Grouping and Associating](/learn/kotlin/collection-operations#grouping-and-associating).)

## Choosing a Collection
- Items in order, maybe repeated, accessed by position → **List**.
- Only unique items, or fast "is it in there?" checks → **Set**.
- Look things up by a key (ID, name, word) → **Map**.
- A fixed number of numbers in performance-critical code → **Array** ([Creating Arrays](/learn/kotlin/arrays#creating-arrays)).

Then pick the **read-only** version unless the collection really needs to change.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-count-words" data-ex="count-words" data-title="Count the words" data-hint="Split with `text.split(&quot; &quot;)`, then use a `mutableMapOf&lt;String, Int&gt;()` and `counts[word] = (counts[word] ?: 0) + 1`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestCountWords {&#10;    @Test fun simple() { Assert.assertEquals(mapOf(&quot;a&quot; to 2, &quot;b&quot; to 1), wordCounts(&quot;a b a&quot;)) }&#10;    @Test fun sentence() { Assert.assertEquals(3, wordCounts(&quot;the cat and the hat and the bat&quot;)[&quot;the&quot;]) }&#10;}&#10;&#10;//sampleStart&#10;fun wordCounts(text: String): Map&lt;String, Int&gt; {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun wordCounts(text: String): Map&lt;String, Int&gt; {&#10;    val counts = mutableMapOf&lt;String, Int&gt;()&#10;    for (word in text.split(&quot; &quot;)) counts[word] = (counts[word] ?: 0) + 1&#10;    return counts&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Count the words</h3>
<div class="kt-ex__task">

Complete `wordCounts(text)` so it returns a map from each word to how many times it appears. Words are separated by single spaces. For example, `"a b a"` gives `{a=2, b=1}`.

</div>
</div>

<div class="kt-ex" id="ex-unique-sorted" data-ex="unique-sorted" data-title="Unique and sorted" data-hint="`toSet()` or `distinct()` removes duplicates; `sorted()` sorts. Chain them." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestUniqueSorted {&#10;    @Test fun removesDuplicates() { Assert.assertEquals(listOf(&quot;Asha&quot;, &quot;Ravi&quot;, &quot;Zoya&quot;), uniqueSorted(listOf(&quot;Zoya&quot;, &quot;Asha&quot;, &quot;Ravi&quot;, &quot;Asha&quot;))) }&#10;    @Test fun handlesEmpty() { Assert.assertEquals(emptyList&lt;String&gt;(), uniqueSorted(emptyList())) }&#10;}&#10;&#10;//sampleStart&#10;fun uniqueSorted(names: List&lt;String&gt;): List&lt;String&gt; {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun uniqueSorted(names: List&lt;String&gt;): List&lt;String&gt; = names.distinct().sorted()">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Unique and sorted</h3>
<div class="kt-ex__task">

Complete `uniqueSorted(names)` so it returns the names without duplicates, sorted alphabetically.

</div>
</div>

</section>
