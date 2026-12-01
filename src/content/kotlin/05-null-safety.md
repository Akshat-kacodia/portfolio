---
title: Null Safety
tagline: How Kotlin stops the most common crash before your app runs.
order: 5
stage: 1
minutes: 16
topics:
- Nullable Types
- Safe Calls
- The Elvis Operator
- The !! Operator
- Smart Casts
- Nullable Values with let
optional: []
quiz:
- q: What does this print?
  code: "fun main() {\n    val name: String? = null\n    println(name?.length ?: 0)\n}\n"
  options:
  - 'null'
  - '0'
  - It crashes
  - Compile error
  answer: 1
  why: name?.length is null because name is null, so the Elvis operator supplies 0.
- q: Which line does NOT compile?
  options:
  - 'val a: String? = null'
  - 'val b: String = "hi"'
  - 'val c: String = null'
  - 'val d: Int? = 5'
  answer: 2
  why: A plain String can never hold null. You need String? for that.
- q: When is !! a good idea?
  options:
  - Whenever the compiler complains about null
  - Only when you're certain the value can't be null and a crash would be a real bug
  - Always, it's faster
  - Never, it doesn't compile
  answer: 1
  why: '!! throws a NullPointerException if you were wrong. Prefer ?. , ?: or a null check.'
exercises:
- safe-length
- parse-age
---


In many languages any variable can secretly be "nothing" (`null`), and using it crashes the program. Kotlin makes "can this be null?" part of the type, and the compiler checks it for you.

## Nullable Types
By default, a type **can't** hold `null`. Add a **`?`** to allow it:

<div class="kt-code" data-output="Delhi&#10;null">

```kotlin
fun main() {
    var city: String = "Delhi"
    // city = null              // error: Null can not be a value of a non-null type String

    var nickname: String? = "Sanu"
    nickname = null             // fine: String? may be null
    println(city)
    println(nickname)
}
```

</div>

`String?` means "a String, or null". The compiler won't let you use it as if it were definitely there:

```kotlin
val nickname: String? = null
println(nickname.length)     // error: only safe (?.) or non-null asserted (!!.) calls are allowed
```

Use a nullable type for values that may genuinely be missing: a middle name, a search result that wasn't found, input that couldn't be parsed. The rest of this chapter shows the tools for dealing with them.

## Safe Calls
The **safe call operator `?.`** calls a function or reads a property only if the value isn't null. Otherwise the whole expression is `null`, with no crash.

<div class="kt-code" data-output="6&#10;null&#10;null">

```kotlin
fun main() {
    val present: String? = "Kotlin"
    val missing: String? = null

    println(present?.length)   // 6
    println(missing?.length)   // null
    println(missing?.uppercase()?.reversed())  // chains stop at the first null
}
```

</div>

The result of a safe call is itself nullable: `missing?.length` is an `Int?`.

## The Elvis Operator
**`?:`** gives a default when the value on its left is null. (Tilt your head: it looks like Elvis's hair.)

<div class="kt-code" data-output="Hello, Guest&#10;0&#10;-1">

```kotlin
fun main() {
    val input: String? = null
    val name = input ?: "Guest"
    println("Hello, $name")

    val text: String? = null
    val length = text?.length ?: 0
    println(length)

    val age = "abc".toIntOrNull() ?: -1
    println(age)
}
```

</div>

`?.` and `?:` together are the most common pattern for nullable values: "use it if it's there, otherwise use this".

The right side can also `return` or `throw`, which is great for stopping early:

<div class="kt-code" data-output="Hi, Sana">

```kotlin
fun greet(name: String?) {
    val n = name ?: return          // leave the function if there's no name
    println("Hi, $n")
}

fun main() {
    greet("Sana")
    greet(null)
}
```

</div>

## The !! Operator
**`!!`** tells the compiler "I'm sure this isn't null". If you're wrong, the program **crashes** with a `NullPointerException`.

<div class="kt-code" data-output="2&#10;Crashed: NullPointerException">

```kotlin
fun main() {
    val code: String? = "IN"
    println(code!!.length)   // fine, code isn't null

    val missing: String? = null
    try {
        println(missing!!.length)
    } catch (e: NullPointerException) {
        println("Crashed: NullPointerException")
    }
}
```

</div>

> [!WARNING]
> Every `!!` is a possible crash. Use it only when null would mean a real bug elsewhere in your code. Most of the time `?.`, `?:` or an `if (x != null)` check is the better choice.

## Smart Casts
After you check that a value isn't null, Kotlin **smart casts** it: inside that branch it's treated as non-null, with no extra operators.

<div class="kt-code" data-output="6&#10;No text">

```kotlin
fun printLength(text: String?) {
    if (text != null) {
        println(text.length)     // text is a String here, not String?
    } else {
        println("No text")
    }
}

fun main() {
    printLength("Kotlin")
    printLength(null)
}
```

</div>

The same works for **type checks** with `is`:

<div class="kt-code" data-output="A string of length 5&#10;An Int; doubled it&#x27;s 42">

```kotlin
fun describe(value: Any) {
    if (value is String) {
        println("A string of length ${value.length}")   // smart cast to String
    } else if (value is Int) {
        println("An Int; doubled it's ${value * 2}")
    }
}

fun main() {
    describe("hello")
    describe(21)
}
```

</div>

To convert explicitly, use **`as`**. If the value isn't that type, `as` crashes; **`as?`** returns `null` instead:

<div class="kt-code" data-output="TEXT&#10;null">

```kotlin
fun main() {
    val anything: Any = "text"
    val s = anything as String      // OK
    val n = anything as? Int        // null: it's not an Int
    println(s.uppercase())
    println(n)
}
```

</div>

> [!NOTE]
> Smart casts work on `val`s and local variables. They don't work on a `var` property of a class, because another part of the program could change it between the check and the use. Copy it into a local `val` first.

## Nullable Values with let
`?.let { }` runs a block only when the value isn't null. Inside, the value is available as `it`, already non-null:

<div class="kt-code" data-output="Sending to sana@example.com&#10;Domain: example.com&#10;Done">

```kotlin
fun main() {
    val email: String? = "sana@example.com"
    email?.let {
        println("Sending to $it")
        println("Domain: ${it.substringAfter("@")}")
    }

    val missing: String? = null
    missing?.let { println("Never printed") }
    println("Done")
}
```

</div>

It's especially handy for a nullable `var` property, where smart casts don't work. You'll meet `let` and its siblings properly in [scope functions](/learn/kotlin/scope-functions#let).

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-safe-length" data-ex="safe-length" data-title="Length or zero" data-hint="One line does it: a safe call `?.` for the length and the Elvis operator `?:` for the default." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestSafeLength {&#10;    @Test fun normalText() { Assert.assertEquals(6, safeLength(&quot;Kotlin&quot;)) }&#10;    @Test fun nullText() { Assert.assertEquals(0, safeLength(null)) }&#10;    @Test fun emptyText() { Assert.assertEquals(0, safeLength(&quot;&quot;)) }&#10;}&#10;&#10;//sampleStart&#10;fun safeLength(text: String?): Int {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun safeLength(text: String?): Int = text?.length ?: 0">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Length or zero</h3>
<div class="kt-ex__task">

Complete `safeLength(text)` so it returns the length of `text`, or `0` when `text` is null.

</div>
</div>

<div class="kt-ex" id="ex-parse-age" data-ex="parse-age" data-title="Parse an age safely" data-hint="`toIntOrNull()` gives null for bad text. Then check `age &lt; 0`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestParseAge {&#10;    @Test fun validAge() { Assert.assertEquals(21, parseAge(&quot;21&quot;)) }&#10;    @Test fun notANumber() { Assert.assertNull(parseAge(&quot;twenty&quot;)) }&#10;    @Test fun negative() { Assert.assertNull(parseAge(&quot;-4&quot;)) }&#10;}&#10;&#10;//sampleStart&#10;fun parseAge(input: String): Int? {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun parseAge(input: String): Int? {&#10;    val age = input.toIntOrNull() ?: return null&#10;    return if (age &lt; 0) null else age&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Parse an age safely</h3>
<div class="kt-ex__task">

Complete `parseAge(input)`. It should return the age as an `Int`, or `null` when the input isn't a whole number or is below 0.

</div>
</div>

</section>
