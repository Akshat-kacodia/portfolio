---
title: Sorting and Searching
tagline: Define how your objects are ordered, and find things fast.
order: 19
stage: 3
minutes: 14
topics:
- Comparable
- Comparator
- Binary Search
optional: []
quiz:
- q: What should a.compareTo(b) return when a comes before b?
  options:
  - 'true'
  - A negative number
  - Zero
  - A positive number
  answer: 1
  why: Negative means a < b, zero means equal, positive means a > b.
- q: What does this print?
  code: "fun main() {\n    val words = listOf(\"kiwi\", \"fig\", \"banana\", \"apple\")\n    println(words.sortedWith(compareBy<String> { it.length }.thenBy { it }))\n}\n"
  options:
  - '[apple, banana, fig, kiwi]'
  - '[fig, kiwi, apple, banana]'
  - '[fig, kiwi, banana, apple]'
  - '[kiwi, fig, banana, apple]'
  answer: 1
  why: 'Sorted by length first: fig (3), kiwi (4), apple (5), banana (6). thenBy only decides between words of equal length.'
- q: What must be true before calling binarySearch on a list?
  options:
  - The list has no duplicates
  - The list is sorted in the same order you search with
  - The list is mutable
  - The list has an even size
  answer: 1
  why: Binary search halves a sorted range each step; on an unsorted list the result is meaningless.
exercises:
- sort-employees
---


## Comparable
To give a class a **natural order**, implement **`Comparable<T>`** and its `compareTo` function. It returns a negative number if this object comes first, zero if equal, positive if it comes after.

<div class="kt-code" data-output="[Version(major=1, minor=9), Version(major=2, minor=0), Version(major=2, minor=1)]&#10;true&#10;Version(major=2, minor=1)">

```kotlin
data class Version(val major: Int, val minor: Int) : Comparable<Version> {
    override fun compareTo(other: Version): Int =
        if (major != other.major) major.compareTo(other.major)
        else minor.compareTo(other.minor)
}

fun main() {
    val versions = listOf(Version(2, 1), Version(1, 9), Version(2, 0))
    println(versions.sorted())
    println(Version(1, 9) < Version(2, 0))   // < and > now work
    println(versions.max())
}
```

</div>

Once a class is `Comparable`, `sorted()`, `max()`, `min()`, `<` and `>` all work with it. `Int`, `String` and dates are already `Comparable`.

Kotlin's `compareValuesBy` shortens `compareTo`: `compareValuesBy(this, other, { it.major }, { it.minor })`.

## Comparator
A class has one natural order, but you often need others: sort users by name in one screen, by join date in another. A **`Comparator`** is a separate object describing one ordering. Kotlin builds them with `compareBy`:

<div class="kt-code" data-output="[Asha, Kabir, Ravi, Zoya]&#10;[Design/Asha, Design/Kabir, Eng/Ravi, Eng/Zoya]&#10;[Zoya, Ravi, Kabir, Asha]&#10;Ravi">

```kotlin
data class Employee(val name: String, val dept: String, val salary: Int)

fun main() {
    val staff = listOf(
        Employee("Ravi", "Eng", 90),
        Employee("Asha", "Design", 75),
        Employee("Zoya", "Eng", 90),
        Employee("Kabir", "Design", 60),
    )

    val byName = compareBy<Employee> { it.name }
    println(staff.sortedWith(byName).map { it.name })

    val byDeptThenSalaryDesc = compareBy<Employee> { it.dept }
        .thenByDescending { it.salary }
        .thenBy { it.name }
    println(staff.sortedWith(byDeptThenSalaryDesc).map { "${it.dept}/${it.name}" })

    println(staff.sortedWith(byName.reversed()).map { it.name })
    println(staff.maxWith(compareBy { it.salary }).name)
}
```

</div>

- `compareBy { }` / `compareByDescending { }` start a comparator.
- `thenBy { }` / `thenByDescending { }` break ties.
- `reversed()` flips any comparator; `nullsLast()` handles nullable values.

For a single key, `sortedBy { }` is shorter. Reach for `sortedWith` when you need tie-breakers.

## Binary Search
Finding an item in an unsorted list means checking each element: for a million items, up to a million checks. In a **sorted** list, **binary search** looks at the middle, throws away the half that can't contain the item, and repeats. A million items take about 20 checks.

<div class="kt-code" data-output="4&#10;-3&#10;2">

```kotlin
fun main() {
    val sorted = listOf(3, 8, 15, 23, 42, 57, 91)
    println(sorted.binarySearch(42))   // index of 42
    println(sorted.binarySearch(10))   // negative: not found

    val names = listOf("Asha", "Kabir", "Ravi", "Zoya")
    println(names.binarySearch("Ravi"))
}
```

</div>

When the item isn't found, the result is `-(insertionPoint) - 1`, where `insertionPoint` is where it would go to keep the list sorted. Here `10` would go at index 2, so the result is `-3`.

To see how it works, here's binary search by hand:

<div class="kt-code" data-output="5&#10;-1">

```kotlin
fun search(items: List<Int>, target: Int): Int {
    var low = 0
    var high = items.lastIndex
    while (low <= high) {
        val mid = (low + high) / 2
        when {
            items[mid] == target -> return mid
            items[mid] < target -> low = mid + 1    // target is in the right half
            else -> high = mid - 1                  // target is in the left half
        }
    }
    return -1
}

fun main() {
    val data = listOf(3, 8, 15, 23, 42, 57, 91)
    println(search(data, 57))
    println(search(data, 4))
}
```

</div>

For objects, sort and search with the **same** comparator: `list.binarySearch(item, compareBy { it.name })`, or search by a key with `binarySearchBy(key) { it.name }`.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-sort-employees" data-ex="sort-employees" data-title="Sort with a comparator" data-hint="`players.sortedWith(compareByDescending&lt;Player&gt; { it.score }.thenBy { it.name }).map { it.name }`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestSortEmployees {&#10;    @Test fun sortsByScore() { Assert.assertEquals(listOf(&quot;Zoya&quot;, &quot;Asha&quot;, &quot;Ravi&quot;), ranking(listOf(Player(&quot;Ravi&quot;, 10), Player(&quot;Zoya&quot;, 30), Player(&quot;Asha&quot;, 20)))) }&#10;    @Test fun tieBreaksByName() { Assert.assertEquals(listOf(&quot;Asha&quot;, &quot;Kabir&quot;), ranking(listOf(Player(&quot;Kabir&quot;, 5), Player(&quot;Asha&quot;, 5)))) }&#10;}&#10;&#10;//sampleStart&#10;data class Player(val name: String, val score: Int)&#10;&#10;fun ranking(players: List&lt;Player&gt;): List&lt;String&gt; {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="data class Player(val name: String, val score: Int)&#10;&#10;fun ranking(players: List&lt;Player&gt;): List&lt;String&gt; =&#10;    players.sortedWith(compareByDescending&lt;Player&gt; { it.score }.thenBy { it.name }).map { it.name }">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Sort with a comparator</h3>
<div class="kt-ex__task">

Complete `ranking(players)` so players are sorted by `score` from highest to lowest, and players with the same score are sorted by `name` alphabetically. Return just the names.

</div>
</div>

</section>
