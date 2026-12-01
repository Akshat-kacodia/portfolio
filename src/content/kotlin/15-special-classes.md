---
title: Data, Enum and Sealed Classes
tagline: Special kinds of classes for data, fixed choices and closed hierarchies.
order: 15
stage: 3
minutes: 22
topics:
- Data Classes
- copy and Destructuring
- Enum Classes
- Sealed Classes
- Nested and Inner Classes
- Value Classes
optional:
- Nested and Inner Classes
- Value Classes
quiz:
- q: What does this print?
  code: "data class User(val name: String, val age: Int)\n\nfun main() {\n    val a = User(\"Asha\", 21)\n    val b = a.copy(age = 22)\n    println(a == b)\n    println(b)\n}\n"
  options:
  - 'true

    User(name=Asha, age=22)'
  - 'false

    User(name=Asha, age=22)'
  - 'false

    User@5e2de80c'
  - 'true

    User(name=Asha, age=21)'
  answer: 1
  why: copy creates a new object with age changed, so the two differ; data classes print their properties.
- q: Why is a sealed class useful with when?
  options:
  - It makes when faster
  - The compiler knows every subclass, so when can be exhaustive without else
  - It allows any number of subclasses anywhere
  - It removes the need for is checks
  answer: 1
  why: Add a new subclass and every when that forgot it becomes a compile error.
- q: What does this print?
  code: "enum class Size { SMALL, MEDIUM, LARGE }\n\nfun main() {\n    println(Size.LARGE.ordinal)\n    println(Size.valueOf(\"MEDIUM\").name)\n}\n"
  options:
  - '3

    MEDIUM'
  - '2

    MEDIUM'
  - '2

    medium'
  - 'LARGE

    1'
  answer: 1
  why: ordinal counts from 0; valueOf finds the constant by its exact name.
exercises:
- data-class-copy
- sealed-result
---


Kotlin has special kinds of classes for common situations. You'll use all of these constantly in real apps.

## Data Classes
A **data class** exists to hold data. Add `data` and Kotlin generates `toString()`, `equals()`, `hashCode()`, `copy()` and destructuring for every property in the primary constructor:

<div class="kt-code" data-output="Book(title=Wings of Fire, author=A. P. J. Abdul Kalam, year=1999)&#10;true&#10;1">

```kotlin
data class Book(val title: String, val author: String, val year: Int)

fun main() {
    val a = Book("Wings of Fire", "A. P. J. Abdul Kalam", 1999)
    val b = Book("Wings of Fire", "A. P. J. Abdul Kalam", 1999)

    println(a)              // readable toString
    println(a == b)         // compares the values, not the objects
    println(setOf(a, b).size)
}
```

</div>

Rules: the primary constructor needs at least one parameter, and they should all be `val` or `var` (prefer `val`). Only properties **in the primary constructor** are used by the generated functions.

Use data classes for models: API responses, database rows, UI state.

## copy and Destructuring
**`copy()`** makes a new object with some properties changed. It's how you "update" immutable data:

<div class="kt-code" data-output="Profile(name=Akshat, city=Delhi, followers=120)&#10;Profile(name=Akshat, city=Delhi, followers=121)">

```kotlin
data class Profile(val name: String, val city: String, val followers: Int)

fun main() {
    val before = Profile("Akshat", "Delhi", 120)
    val after = before.copy(followers = before.followers + 1)
    println(before)
    println(after)
}
```

</div>

**Destructuring** unpacks properties into separate variables, in constructor order:

<div class="kt-code" data-output="x=3, y=7&#10;3&#10;5&#10;Sana">

```kotlin
data class Point(val x: Int, val y: Int)

fun main() {
    val (x, y) = Point(3, 7)
    println("x=$x, y=$y")

    val points = listOf(Point(1, 2), Point(5, 0))
    for ((px, py) in points) println(px + py)

    val (name, _) = Pair("Sana", 21)   // _ skips a value
    println(name)
}
```

</div>

Destructuring works by position, so swapping two properties of the same type in the class silently swaps them in every destructuring. Use it for small, stable classes like `Pair` and points.

## Enum Classes
An **enum** is a type with a fixed set of values:

<div class="kt-code" data-output="EAST&#10;EAST&#10;2&#10;[NORTH, SOUTH, EAST, WEST]&#10;Paused shown in amber, usable: false&#10;Come back soon">

```kotlin
enum class Direction { NORTH, SOUTH, EAST, WEST }

enum class Status(val label: String, val color: String) {
    ACTIVE("Active", "green"),
    PAUSED("Paused", "amber"),
    BANNED("Banned", "red");

    fun isUsable() = this == ACTIVE
}

fun main() {
    val d = Direction.EAST
    println(d)
    println(d.name)
    println(d.ordinal)
    println(Direction.entries)

    val s = Status.PAUSED
    println("${s.label} shown in ${s.color}, usable: ${s.isUsable()}")

    val message = when (s) {      // no else needed: every value is covered
        Status.ACTIVE -> "Welcome"
        Status.PAUSED -> "Come back soon"
        Status.BANNED -> "Access denied"
    }
    println(message)
}
```

</div>

- `entries` lists all values; `Status.valueOf("ACTIVE")` finds one by name.
- Enum values can have properties and functions. Note the `;` after the last value when the enum has a body.
- `when` over an enum must cover every value, so adding a value later flags every place that needs updating.

## Sealed Classes
An enum's values are single objects. A **sealed class** (or **sealed interface**) is a closed set of **subclasses**, each of which can carry different data. All subclasses must be in the same module and package, so the compiler knows the complete list.

<div class="kt-code" data-output="Spinner&#10;Showing 2 items&#10;Error: No internet">

```kotlin
sealed interface UiState {
    data object Loading : UiState
    data class Success(val items: List<String>) : UiState
    data class Error(val message: String) : UiState
}

fun render(state: UiState): String = when (state) {
    UiState.Loading -> "Spinner"
    is UiState.Success -> "Showing ${state.items.size} items"   // smart cast
    is UiState.Error -> "Error: ${state.message}"
    // no else: the compiler knows these are all the cases
}

fun main() {
    println(render(UiState.Loading))
    println(render(UiState.Success(listOf("A", "B"))))
    println(render(UiState.Error("No internet")))
}
```

</div>

This is the standard way to model screen state, network results and events in Android apps.

| | Enum | Sealed class/interface |
|---|---|---|
| Each case is | one fixed object | a subclass, possibly with its own data |
| Several instances of a case | no | yes (`Success(listA)`, `Success(listB)`) |
| Exhaustive `when` | yes | yes |

`data object` is an `object` (a single instance, see [Object Declarations](/learn/kotlin/objects#object-declarations)) with a nice `toString()`, ideal for cases without data.

## Nested and Inner Classes
A class declared inside another is **nested**. By default it doesn't have access to the outer object. Mark it **`inner`** to give it a reference to the outer instance:

<div class="kt-code" data-output="I&#x27;m nested; I don&#x27;t know the outer name&#10;I&#x27;m inner and I know the name: Box">

```kotlin
class Outer(private val name: String) {
    class Nested {
        fun hello() = "I'm nested; I don't know the outer name"
    }

    inner class Inner {
        fun hello() = "I'm inner and I know the name: $name"
    }
}

fun main() {
    println(Outer.Nested().hello())
    println(Outer("Box").Inner().hello())
}
```

</div>

Nested classes are the default and the safer choice. An `inner` class keeps its outer object in memory, which in Android can leak an `Activity`.

## Value Classes
A **value class** wraps one value to give it a distinct type, usually without the cost of creating an object:

<div class="kt-code" data-output="Welcome u42 at asha@example.com">

```kotlin
@JvmInline
value class UserId(val value: String)

@JvmInline
value class Email(val value: String) {
    init { require("@" in value) { "Invalid email" } }
}

fun sendWelcome(id: UserId, email: Email) = println("Welcome ${id.value} at ${email.value}")

fun main() {
    sendWelcome(UserId("u42"), Email("asha@example.com"))
    // sendWelcome(Email("a@b.c"), UserId("u42"))   // error: wrong types, caught at compile time
}
```

</div>

With plain `String`s, swapping the two arguments would compile and cause a bug. Value classes make that mistake impossible.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-data-class-copy" data-ex="data-class-copy" data-title="Update immutable data" data-hint="`person.copy(age = person.age + 1)`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestDataClassCopy {&#10;    @Test fun agesByOne() { Assert.assertEquals(Person(&quot;Ravi&quot;, 22), celebrateBirthday(Person(&quot;Ravi&quot;, 21))) }&#10;    @Test fun originalUnchanged() { val p = Person(&quot;Ravi&quot;, 21); celebrateBirthday(p); Assert.assertEquals(21, p.age) }&#10;}&#10;&#10;//sampleStart&#10;data class Person(val name: String, val age: Int)&#10;&#10;fun celebrateBirthday(person: Person): Person {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="data class Person(val name: String, val age: Int)&#10;&#10;fun celebrateBirthday(person: Person): Person = person.copy(age = person.age + 1)">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Update immutable data</h3>
<div class="kt-ex__task">

Complete `celebrateBirthday(person)` so it returns a **new** `Person` with `age` one higher. The original must not change.

</div>
</div>

<div class="kt-ex" id="ex-sealed-result" data-ex="sealed-result" data-title="Handle every result" data-hint="Use `when (result)` with `is LoadResult.Success -&gt;` and `is LoadResult.Failure -&gt;`. Inside each branch the value is smart-cast." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestSealedResult {&#10;    @Test fun success() { Assert.assertEquals(&quot;Loaded 3 items&quot;, describe(LoadResult.Success(listOf(&quot;a&quot;, &quot;b&quot;, &quot;c&quot;)))) }&#10;    @Test fun failure() { Assert.assertEquals(&quot;Failed: Timeout&quot;, describe(LoadResult.Failure(&quot;Timeout&quot;))) }&#10;    @Test fun loading() { Assert.assertEquals(&quot;Loading&quot;, describe(LoadResult.Loading)) }&#10;}&#10;&#10;//sampleStart&#10;sealed interface LoadResult {&#10;    data object Loading : LoadResult&#10;    data class Success(val items: List&lt;String&gt;) : LoadResult&#10;    data class Failure(val message: String) : LoadResult&#10;}&#10;&#10;fun describe(result: LoadResult): String {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="sealed interface LoadResult {&#10;    data object Loading : LoadResult&#10;    data class Success(val items: List&lt;String&gt;) : LoadResult&#10;    data class Failure(val message: String) : LoadResult&#10;}&#10;&#10;fun describe(result: LoadResult): String = when (result) {&#10;    LoadResult.Loading -&gt; &quot;Loading&quot;&#10;    is LoadResult.Success -&gt; &quot;Loaded ${result.items.size} items&quot;&#10;    is LoadResult.Failure -&gt; &quot;Failed: ${result.message}&quot;&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Handle every result</h3>
<div class="kt-ex__task">

Complete `describe(result)` so it returns `"Loaded 3 items"` for `Success` with 3 items, `"Failed: <message>"` for `Failure`, and `"Loading"` for `Loading`.

</div>
</div>

</section>
