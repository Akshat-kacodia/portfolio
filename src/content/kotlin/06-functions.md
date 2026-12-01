---
title: Functions
tagline: Package code into reusable, named pieces.
order: 6
stage: 1
minutes: 20
topics:
- Declaring Functions
- Return Values and Unit
- Single-Expression Functions
- Default and Named Arguments
- vararg
- Function Overloading
- Local Functions
optional:
- Local Functions
quiz:
- q: What does this print?
  code: "fun greet(name: String, greeting: String = \"Hello\") = \"$greeting, $name!\"\n\nfun main() {\n    println(greet(greeting = \"Hi\", name = \"Sana\"))\n}\n"
  options:
  - Hello, Sana!
  - Hi, Sana!
  - Hi, Hello!
  - Compile error
  answer: 1
  why: Named arguments can be passed in any order.
- q: What is the return type of a function that returns nothing useful?
  options:
  - void
  - Nothing
  - Unit
  - 'Null'
  answer: 2
  why: Unit is Kotlin's 'no useful value'. You can leave it out of the signature. Nothing is for functions that never return, like ones that always throw.
- q: What does this print?
  code: "fun total(vararg prices: Int): Int = prices.sum()\n\nfun main() {\n    println(total(10, 20, 30))\n}\n"
  options:
  - '10'
  - '60'
  - '[10, 20, 30]'
  - Compile error
  answer: 1
  why: vararg collects any number of arguments into an array.
exercises:
- max-of-three
- format-price
---


A function is a named block of code you can call whenever you need it. It can take inputs (parameters) and give back a result.

## Declaring Functions
<div class="kt-code" data-output="Hello, Sana!&#10;Hello, Akshat!">

```kotlin
fun greet(name: String) {
    println("Hello, $name!")
}

fun main() {
    greet("Sana")
    greet("Akshat")
}
```

</div>

- `fun` starts a function, followed by its name.
- **Parameters** go in the parentheses, each with a name and a **type**: `name: String`. Separate several with commas.
- Parameters are read-only, like a `val`. You can't reassign `name` inside the function.

Name functions with a verb that says what they do: `calculateTotal`, `sendEmail`, `isValid`.

## Return Values and Unit
To give a result back, declare the **return type** after the parentheses and use `return`:

<div class="kt-code" data-output="10.0&#10;false">

```kotlin
fun area(width: Double, height: Double): Double {
    return width * height
}

fun isEven(n: Int): Boolean {
    return n % 2 == 0
}

fun main() {
    val a = area(4.0, 2.5)
    println(a)
    println(isEven(7))
}
```

</div>

A function that doesn't return anything useful has the return type **`Unit`**, which you can leave out. `fun greet(name: String)` is the same as `fun greet(name: String): Unit`.

`return` also leaves a function early:

<div class="kt-code" data-output="5&#10;null">

```kotlin
fun divide(a: Int, b: Int): Int? {
    if (b == 0) return null    // stop here
    return a / b
}

fun main() {
    println(divide(10, 2))
    println(divide(1, 0))
}
```

</div>

## Single-Expression Functions
When a function just returns one expression, drop the braces and `return` and use `=`. The return type can then be inferred:

<div class="kt-code" data-output="81&#10;false&#10;Pass">

```kotlin
fun square(x: Int) = x * x
fun isAdult(age: Int) = age >= 18
fun label(score: Int) = if (score >= 40) "Pass" else "Fail"

fun main() {
    println(square(9))
    println(isAdult(16))
    println(label(55))
}
```

</div>

Use this form for short functions. For public functions in a bigger project, writing the return type (`fun square(x: Int): Int = x * x`) keeps the code self-documenting.

## Default and Named Arguments
Parameters can have **default values**, used when the caller leaves them out:

<div class="kt-code" data-output="Medium coffee, 1 sugar, milk: true&#10;Large coffee, 1 sugar, milk: true&#10;Medium coffee, 0 sugar, milk: true&#10;Small coffee, 1 sugar, milk: false">

```kotlin
fun orderCoffee(size: String = "Medium", sugar: Int = 1, milk: Boolean = true) {
    println("$size coffee, $sugar sugar, milk: $milk")
}

fun main() {
    orderCoffee()
    orderCoffee("Large")
    orderCoffee(sugar = 0)                 // named: skip the ones you don't need
    orderCoffee(milk = false, size = "Small")
}
```

</div>

**Named arguments** (`sugar = 0`) let you pass parameters in any order and make calls readable, especially with several Booleans or numbers. Compare `createUser("Sana", true, false)` with `createUser("Sana", isAdmin = true, sendEmail = false)`.

Defaults remove the need for many overloads: one function with defaults replaces several versions with fewer parameters.

## vararg
**`vararg`** lets a function take any number of arguments of one type. Inside, they arrive as an array:

<div class="kt-code" data-output="6.0&#10;2.5&#10;0.0&#10;80.0">

```kotlin
fun average(vararg numbers: Double): Double {
    if (numbers.isEmpty()) return 0.0
    return numbers.sum() / numbers.size
}

fun main() {
    println(average(4.0, 8.0))
    println(average(1.0, 2.0, 3.0, 4.0))
    println(average())

    val scores = doubleArrayOf(70.0, 90.0)
    println(average(*scores))   // * spreads an existing array into the vararg
}
```

</div>

`listOf(1, 2, 3)` and `println`-style functions use `vararg` too. A function can have only one `vararg` parameter.

## Function Overloading
Several functions can share a name if their **parameters differ** in number or type. Kotlin picks the one that matches the call:

<div class="kt-code" data-output="Int 5&#10;String &quot;five&quot;&#10;Two Ints: 5 and 6">

```kotlin
fun describe(x: Int) = "Int $x"
fun describe(x: String) = "String \"$x\""
fun describe(x: Int, y: Int) = "Two Ints: $x and $y"

fun main() {
    println(describe(5))
    println(describe("five"))
    println(describe(5, 6))
}
```

</div>

Overloads can't differ only in their return type. If you're overloading just to make parameters optional, use [default arguments](#default-and-named-arguments) instead.

## Local Functions
A function can be declared **inside** another function. It can only be used there, and it can read the outer function's variables. Use it to remove repetition without exposing a helper to the rest of the file.

<div class="kt-code" data-output="Email is missing&#10;Checked Sana">

```kotlin
fun registerUser(name: String, email: String) {
    fun warnIfBlank(value: String, field: String) {
        if (value.isBlank()) println("$field is missing")
    }
    warnIfBlank(name, "Name")
    warnIfBlank(email, "Email")
    println("Checked $name")
}

fun main() {
    registerUser("Sana", "")
}
```

</div>

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-max-of-three" data-ex="max-of-three" data-title="Largest of three" data-hint="Compare with `if`, or nest the standard function: `maxOf(a, maxOf(b, c))`. `maxOf` also accepts three arguments." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestMaxOfThree {&#10;    @Test fun firstIsLargest() { Assert.assertEquals(9, maxOfThree(9, 2, 5)) }&#10;    @Test fun lastIsLargest() { Assert.assertEquals(7, maxOfThree(1, 3, 7)) }&#10;    @Test fun negatives() { Assert.assertEquals(-1, maxOfThree(-5, -1, -3)) }&#10;}&#10;&#10;//sampleStart&#10;fun maxOfThree(a: Int, b: Int, c: Int): Int {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun maxOfThree(a: Int, b: Int, c: Int): Int = maxOf(a, b, c)">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Largest of three</h3>
<div class="kt-ex__task">

Complete `maxOfThree(a, b, c)` so it returns the largest of the three numbers.

</div>
</div>

<div class="kt-ex" id="ex-format-price" data-ex="format-price" data-title="Format a price" data-hint="Use `if (showCurrency) ... else ...` with string templates. The defaults are already in place." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestFormatPrice {&#10;    @Test fun defaultCurrency() { Assert.assertEquals(&quot;₹250&quot;, formatPrice(250)) }&#10;    @Test fun dollars() { Assert.assertEquals(&quot;$40&quot;, formatPrice(40, currency = &quot;$&quot;)) }&#10;    @Test fun noCurrency() { Assert.assertEquals(&quot;1200&quot;, formatPrice(1200, showCurrency = false)) }&#10;}&#10;&#10;//sampleStart&#10;fun formatPrice(amount: Int, currency: String = &quot;₹&quot;, showCurrency: Boolean = true): String {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun formatPrice(amount: Int, currency: String = &quot;₹&quot;, showCurrency: Boolean = true): String =&#10;    if (showCurrency) &quot;$currency$amount&quot; else &quot;$amount&quot;">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Format a price</h3>
<div class="kt-ex__task">

Complete `formatPrice` so `formatPrice(250)` returns `"₹250"`, `formatPrice(40, currency = "$")` returns `"$40"`, and `formatPrice(1200, showCurrency = false)` returns `"1200"`.

</div>
</div>

</section>
