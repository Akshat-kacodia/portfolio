---
title: Exceptions
tagline: Handle errors without crashing, and signal your own.
order: 12
stage: 2
minutes: 14
topics:
- What an Exception Is
- try, catch and finally
- try as an Expression
- Throwing Exceptions
- require, check and error
- runCatching and Result
optional:
- runCatching and Result
quiz:
- q: What does this print?
  code: "fun main() {\n    val n = try { \"42x\".toInt() } catch (e: NumberFormatException) { -1 }\n    println(n)\n}\n"
  options:
  - '42'
  - '-1'
  - 'null'
  - It crashes
  answer: 1
  why: 'try is an expression: the catch block''s value becomes the result.'
- q: When does the finally block run?
  options:
  - Only if there was an exception
  - Only if there was no exception
  - Always, after try (and catch if it ran)
  - Never
  answer: 2
  why: That's why it's used for clean-up like closing files.
- q: What does require(age >= 0) do when age is -5?
  options:
  - Sets age to 0
  - Throws IllegalArgumentException
  - Returns false
  - Prints a warning
  answer: 1
  why: require checks arguments; check checks state and throws IllegalStateException.
exercises:
- safe-divide
- validate-username
---


An **exception** is an error that happens while the program runs. If nobody handles it, the program stops.

## What an Exception Is
Some operations can't produce a result: dividing by zero, reading index 10 of a 3-item list, converting `"abc"` to a number. Kotlin then **throws** an exception, an object describing what went wrong.

```kotlin
fun main() {
    val numbers = listOf(1, 2, 3)
    println(numbers[10])   // IndexOutOfBoundsException: the program stops here
    println("Never printed")
}
```

Common ones you'll meet:

| Exception | Typical cause |
|---|---|
| `NullPointerException` | `!!` on a null value |
| `NumberFormatException` | `"abc".toInt()` |
| `IndexOutOfBoundsException` | an index that doesn't exist |
| `ArithmeticException` | integer division by zero |
| `IllegalArgumentException` | a function received a bad argument |
| `IllegalStateException` | an object was used at the wrong time |

Kotlin has no "checked" exceptions: unlike Java, the compiler never forces you to catch one. You decide where handling makes sense.

## try, catch and finally
Put risky code in `try`. If an exception is thrown, the matching `catch` runs instead of the program crashing. `finally` runs **in every case**.

<div class="kt-code" data-output="Can&#x27;t divide by zero: / by zero&#10;Done&#10;The program carries on">

```kotlin
fun main() {
    try {
        val result = 10 / 0
        println(result)
    } catch (e: ArithmeticException) {
        println("Can't divide by zero: ${e.message}")
    } finally {
        println("Done")
    }
    println("The program carries on")
}
```

</div>

You can have several `catch` blocks; the first matching type wins, so put specific types before general ones:

<div class="kt-code" data-output="25&#10;&#x27;four&#x27; isn&#x27;t a number&#10;Zero isn&#x27;t allowed">

```kotlin
fun parse(text: String) {
    try {
        val n = text.toInt()
        println(100 / n)
    } catch (e: NumberFormatException) {
        println("'$text' isn't a number")
    } catch (e: ArithmeticException) {
        println("Zero isn't allowed")
    }
}

fun main() {
    parse("4")
    parse("four")
    parse("0")
}
```

</div>

> [!WARNING]
> Avoid `catch (e: Exception) { }` with an empty body. It hides every error, including real bugs. Catch the types you expect and can actually handle.

## try as an Expression
Like `if`, `try` returns a value: the last expression of `try`, or of the `catch` that ran.

<div class="kt-code" data-output="0">

```kotlin
fun main() {
    val input = "12a"
    val number = try {
        input.toInt()
    } catch (e: NumberFormatException) {
        0
    }
    println(number)
}
```

</div>

For number parsing specifically, `input.toIntOrNull() ?: 0` is shorter.

## Throwing Exceptions
Use `throw` to signal that something is wrong. You can throw a built-in exception or define your own by extending `Exception`:

<div class="kt-code" data-output="300&#10;Failed: Balance is only 500">

```kotlin
class InsufficientFundsException(message: String) : Exception(message)

fun withdraw(balance: Int, amount: Int): Int {
    if (amount <= 0) throw IllegalArgumentException("Amount must be positive")
    if (amount > balance) throw InsufficientFundsException("Balance is only $balance")
    return balance - amount
}

fun main() {
    println(withdraw(500, 200))
    try {
        withdraw(500, 900)
    } catch (e: InsufficientFundsException) {
        println("Failed: ${e.message}")
    }
}
```

</div>

`throw` is an expression of type `Nothing`, so it fits anywhere a value is expected: `val name = input ?: throw IllegalArgumentException("Name required")`.

## require, check and error
These standard functions make validation one line each:

<div class="kt-code" data-output="Age set to 30&#10;Age must be between 0 and 150, was -2&#10;Not connected">

```kotlin
fun setAge(age: Int) {
    require(age in 0..150) { "Age must be between 0 and 150, was $age" }
    println("Age set to $age")
}

fun main() {
    setAge(30)
    try {
        setAge(-2)
    } catch (e: IllegalArgumentException) {
        println(e.message)
    }

    val connected = false
    try {
        check(connected) { "Not connected" }
    } catch (e: IllegalStateException) {
        println(e.message)
    }
}
```

</div>

| Function | Use it to check | Throws |
|---|---|---|
| `require(condition)` | a function's **arguments** | `IllegalArgumentException` |
| `check(condition)` | the object's **state** | `IllegalStateException` |
| `requireNotNull(x)` / `checkNotNull(x)` | a value isn't null (and smart-casts it) | the same as above |
| `error("message")` | "this should never happen" | `IllegalStateException` |

## runCatching and Result
`runCatching { }` runs a block and wraps the outcome in a **`Result`**: either a success with a value, or a failure with the exception. It's a tidy way to handle errors without `try`/`catch` blocks.

<div class="kt-code" data-output="true&#10;42&#10;0&#10;NumberFormatException&#10;Couldn&#x27;t parse">

```kotlin
fun main() {
    val ok = runCatching { "42".toInt() }
    val bad = runCatching { "4x2".toInt() }

    println(ok.isSuccess)
    println(ok.getOrNull())
    println(bad.getOrDefault(0))
    println(bad.exceptionOrNull()?.javaClass?.simpleName)

    val message = bad.fold(
        onSuccess = { "Parsed $it" },
        onFailure = { "Couldn't parse" },
    )
    println(message)
}
```

</div>

You'll see `Result` in Android and network code, for example a repository function returning `Result<User>`.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-safe-divide" data-ex="safe-divide" data-title="Divide without crashing" data-hint="Either check `b == 0` first, or wrap the division in `try { ... } catch (e: ArithmeticException) { null }`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestSafeDivide {&#10;    @Test fun normal() { Assert.assertEquals(5, safeDivide(10, 2)) }&#10;    @Test fun byZero() { Assert.assertNull(safeDivide(10, 0)) }&#10;}&#10;&#10;//sampleStart&#10;fun safeDivide(a: Int, b: Int): Int? {&#10;    return a / b&#10;}&#10;//sampleEnd" data-solution="fun safeDivide(a: Int, b: Int): Int? = try {&#10;    a / b&#10;} catch (e: ArithmeticException) {&#10;    null&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Divide without crashing</h3>
<div class="kt-ex__task">

Complete `safeDivide(a, b)` so it returns `a / b`, or `null` when `b` is zero. Don't let it throw.

</div>
</div>

<div class="kt-ex" id="ex-validate-username" data-ex="validate-username" data-title="Validate input with require" data-hint="Two `require(...)` calls, then `return name.lowercase()`. `isNotBlank()` checks for real text." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestValidateUsername {&#10;    @Test fun valid() { Assert.assertEquals(&quot;sana_k&quot;, createUsername(&quot;Sana_K&quot;)) }&#10;    @Test fun blankThrows() { Assert.assertTrue(runCatching { createUsername(&quot;  &quot;) }.exceptionOrNull() is IllegalArgumentException) }&#10;    @Test fun tooLongThrows() { Assert.assertTrue(runCatching { createUsername(&quot;a&quot;.repeat(16)) }.exceptionOrNull() is IllegalArgumentException) }&#10;}&#10;&#10;//sampleStart&#10;fun createUsername(name: String): String {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun createUsername(name: String): String {&#10;    require(name.isNotBlank()) { &quot;Name can&#x27;t be blank&quot; }&#10;    require(name.length &lt;= 15) { &quot;Name is too long&quot; }&#10;    return name.lowercase()&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Validate input with require</h3>
<div class="kt-ex__task">

Complete `createUsername(name)`. It should return the name in lowercase, but throw an `IllegalArgumentException` when the name is blank or longer than 15 characters.

</div>
</div>

</section>
