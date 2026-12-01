---
title: Variables and Types
tagline: Store values, and know what kind of value you're storing.
order: 2
stage: 1
minutes: 20
topics:
- val and var
- Type Inference
- Whole Numbers
- Decimal Numbers
- Char and Boolean
- Strings and Templates
- Converting Between Types
- Constants
optional:
- Constants
quiz:
- q: What does this print?
  code: "fun main() {\n    val a = 7\n    val b = 2\n    println(a / b)\n}\n"
  options:
  - '3.5'
  - '3'
  - '4'
  - Compile error
  answer: 1
  why: 'Dividing two Ints gives an Int: the decimal part is dropped. Use 7.0 / 2 for 3.5.'
- q: Which line does NOT compile?
  options:
  - var x = 5; x = 10
  - val y = 5; println(y + 1)
  - val z = 5; z = 10
  - 'var w: Int = 5'
  answer: 2
  why: A val can't be reassigned after it's set.
- q: What does this print?
  code: "fun main() {\n    val name = \"Sana\"\n    println(\"Hi $name, your name has ${name.length} letters\")\n}\n"
  options:
  - Hi $name, your name has ${name.length} letters
  - Hi Sana, your name has 4 letters
  - Hi Sana, your name has name.length letters
  - Compile error
  answer: 1
  why: $name inserts a variable; ${...} inserts any expression.
exercises: []
---


Variables are named boxes for values. Kotlin has two kinds, and every value has a type.

## val and var
- **`val`** (value) can't be reassigned once set. Like a constant.
- **`var`** (variable) can be reassigned.

<div class="kt-code" data-output="Akshat scored 15">

```kotlin
fun main() {
    val name = "Akshat"
    var score = 10

    score = 15          // fine: score is a var
    // name = "Sana"    // error: Val cannot be reassigned

    println("$name scored $score")
}
```

</div>

**Use `val` by default.** Switch to `var` only when the value really has to change. Code where values don't change unexpectedly is easier to understand and has fewer bugs. IntelliJ even suggests "Change to val" when a `var` is never reassigned.

> [!WARNING]
> `val` stops you from **reassigning** the variable, not from changing the object inside it. A `val` holding a mutable list can still have items added: `val list = mutableListOf(1); list.add(2)` is allowed.

A variable must have a value before you read it:

```kotlin
val total: Int
total = 5          // OK: assigned once, before use
println(total)
```

## Type Inference
Every value has a **type**: `"Akshat"` is a `String`, `10` is an `Int`. The type decides what you can do with it: you can add two `Int`s or ask a `String` for its length.

Usually you don't write the type, because Kotlin **infers** it from the value:

<div class="kt-code" data-output="5&#10;2027&#10;49.5">

```kotlin
fun main() {
    val city = "Delhi"        // String
    val year = 2026           // Int
    val price: Double = 49.5  // type written explicitly

    println(city.length)      // 5
    println(year + 1)         // 2027
    println(price)
}
```

</div>

Once set, a variable's type never changes. `var year = 2026` followed by `year = "next year"` is a compile error: Kotlin is **statically typed**.

Write the type yourself when:

- you declare a variable without a value yet: `val total: Int`,
- the value doesn't make the type obvious, or you want a different one: `val ratio: Double = 1` is an error, but `val small: Long = 1` makes a `Long`.

## Whole Numbers
Kotlin has four integer types. They differ in how much memory they use and how big a number they hold.

| Type | Size | Range |
|---|---|---|
| `Byte` | 8 bits | −128 to 127 |
| `Short` | 16 bits | −32,768 to 32,767 |
| `Int` | 32 bits | about ±2.1 billion |
| `Long` | 64 bits | about ±9.2 quintillion |

Use **`Int`** for almost everything. Use **`Long`** for very large numbers such as timestamps in milliseconds or file sizes.

<div class="kt-code" data-output="1000000&#10;149600000000&#10;2147483647&#10;Long">

```kotlin
fun main() {
    val people = 1_000_000          // Int; underscores just help readability
    val distanceToSun = 149_600_000_000L  // L suffix makes it a Long
    val tooBigForInt = 3_000_000_000      // inferred as Long automatically

    println(people)
    println(distanceToSun)
    println(Int.MAX_VALUE)
    println(tooBigForInt::class.simpleName)
}
```

</div>

> [!WARNING]
> Integers can **overflow**: going past the maximum wraps around to a negative number without any error.
>
> ```kotlin norun
> val big = Int.MAX_VALUE
> println(big + 1)   // -2147483648
> ```
>
> If a number might get that large, use `Long`.

## Decimal Numbers
For numbers with a decimal point:

- **`Double`** (64 bits, about 15–16 significant digits). The default: `val pi = 3.14` is a `Double`.
- **`Float`** (32 bits, about 6–7 digits). Needs an `f` suffix: `val ratio = 0.5f`.

<div class="kt-code" data-output="39.98&#10;0.75&#10;3&#10;3.5&#10;0.30000000000000004">

```kotlin
fun main() {
    val price = 19.99          // Double
    val ratio = 0.75f          // Float
    println(price * 2)
    println(ratio)

    println(7 / 2)             // Int / Int = Int
    println(7 / 2.0)           // if either side is a Double, the result is a Double
    println(0.1 + 0.2)         // decimals aren't always exact
}
```

</div>

**Integer division** drops the decimal part: `7 / 2` is `3`. Make one side a `Double` when you want `3.5`.

Decimal numbers are stored in binary, so some values can't be represented exactly, as `0.1 + 0.2` shows. That's fine for measurements and graphics. For money, store whole **paise or cents in a `Long`**, or use `java.math.BigDecimal`.

## Char and Boolean
A **`Char`** is a single character, written in **single quotes**. A `String` uses double quotes.

<div class="kt-code" data-output="A&#10;true&#10;65&#10;B&#10;8">

```kotlin
fun main() {
    val grade = 'A'
    val text = "A"          // a String, not a Char

    println(grade)
    println(grade.isLetter())
    println(grade.code)      // its Unicode number
    println('b'.uppercaseChar())
    println('7'.digitToInt() + 1)
}
```

</div>

A **`Boolean`** is either `true` or `false`. Comparisons produce Booleans, and `if` and loops use them to make decisions.

<div class="kt-code" data-output="true&#10;false&#10;true">

```kotlin
fun main() {
    val age = 19
    val isAdult = age >= 18
    val hasTicket = false

    println(isAdult)
    println(isAdult && hasTicket)   // && means "and"
    println(!hasTicket)             // ! means "not"
}
```

</div>

## Strings and Templates
A **`String`** is text in double quotes. Insert values with **string templates**: `$name` for a variable, `${...}` for any expression.

<div class="kt-code" data-output="Hello, Sana!&#10;3 items cost 148.5&#10;Name has 4 letters&#10;Uppercase: SANA">

```kotlin
fun main() {
    val name = "Sana"
    val items = 3
    val price = 49.5

    println("Hello, $name!")
    println("$items items cost ${items * price}")
    println("Name has ${name.length} letters")
    println("Uppercase: ${name.uppercase()}")
}
```

</div>

Useful String functions:

<div class="kt-code" data-output="Kotlin is fun&#10;kotlin is fun&#10;Kotlin&#10;[a, b, c]&#10;true&#10;K&#10;otl&#10;ababab">

```kotlin
fun main() {
    val s = "  Kotlin is fun  "
    println(s.trim())                    // remove spaces at both ends
    println(s.trim().lowercase())
    println("kotlin".replaceFirstChar { it.uppercase() })
    println("a,b,c".split(","))          // a list of parts
    println("Kotlin".startsWith("Kot"))
    println("Kotlin"[0])                 // first character
    println("Kotlin".substring(1, 4))    // from index 1 up to (not including) 4
    println("ab".repeat(3))
}
```

</div>

**Multi-line strings** use three quotes. `trimIndent()` removes the common indentation:

<div class="kt-code" data-output="Roses are red,&#10;Kotlin is neat.">

```kotlin
fun main() {
    val poem = """
        Roses are red,
        Kotlin is neat.
    """.trimIndent()
    println(poem)
}
```

</div>

Strings can't be changed in place. Functions like `uppercase()` return a **new** string and leave the original as it was.

## Converting Between Types
Kotlin never converts number types silently. You convert explicitly with functions like `toInt()`, `toDouble()` and `toString()`.

<div class="kt-code" data-output="43&#10;8.4&#10;42!&#10;9&#10;124&#10;null">

```kotlin
fun main() {
    val count: Int = 42
    val asLong: Long = count.toLong()
    val asDouble = count.toDouble()
    val asText = count.toString()

    println(asLong + 1)
    println(asDouble / 5)
    println(asText + "!")

    println(9.99.toInt())        // drops the decimals: 9
    println("123".toInt() + 1)
    println("abc".toIntOrNull())  // null instead of crashing
}
```

</div>

`"abc".toInt()` would crash with a `NumberFormatException`. When the text comes from a user or a file, use **`toIntOrNull()`** and handle `null` ([see null safety](/learn/kotlin/null-safety#nullable-types)).

## Constants
A **`const val`** is a value known when the program is compiled, like a fixed setting. It must be a primitive type or a `String`, declared at the top level of a file or inside an `object`.

<div class="kt-code" data-output="Campus App allows 3 attempts">

```kotlin
const val MAX_LOGIN_ATTEMPTS = 3
const val APP_NAME = "Campus App"

fun main() {
    println("$APP_NAME allows $MAX_LOGIN_ATTEMPTS attempts")
}
```

</div>

By convention, constants are written in `UPPER_SNAKE_CASE`. A normal `val` can hold a value calculated while the program runs; a `const val` can't.
