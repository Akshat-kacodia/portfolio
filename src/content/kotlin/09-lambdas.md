---
title: Lambdas and Higher-Order Functions
tagline: Treat functions as values you can store and pass around.
order: 9
stage: 2
minutes: 18
topics:
- Lambda Expressions
- Function Types
- The it Parameter
- Higher-Order Functions
- Trailing Lambdas
- Function References
- Inline Functions
optional:
- Inline Functions
quiz:
- q: What does this print?
  code: "fun main() {\n    val twice: (Int) -> Int = { it * 2 }\n    println(twice(twice(3)))\n}\n"
  options:
  - '6'
  - '12'
  - '9'
  - Compile error
  answer: 1
  why: twice(3) is 6, and twice(6) is 12.
- q: What does this print?
  code: "fun apply(x: Int, op: (Int) -> Int) = op(x)\n\nfun main() {\n    println(apply(5) { it + 10 })\n}\n"
  options:
  - '5'
  - '10'
  - '15'
  - '50'
  answer: 2
  why: The lambda is passed as op and called with 5.
- q: 'What is the type of { a: Int, b: Int -> a > b }?'
  options:
  - (Int, Int) -> Int
  - (Int, Int) -> Boolean
  - Boolean
  - () -> Boolean
  answer: 1
  why: Two Int parameters, and the last expression (a > b) is a Boolean.
exercises:
- apply-twice
- make-greeter
---


In Kotlin, functions are values. You can store them in variables, pass them to other functions and return them. This is what makes collection operations like `filter` and `map` so short.

## Lambda Expressions
A **lambda** is a function without a name, written in curly braces:

<div class="kt-code" data-output="Hello, Sana!&#10;5&#10;Hi!">

```kotlin
fun main() {
    val greet = { name: String -> "Hello, $name!" }
    val add = { a: Int, b: Int -> a + b }
    val sayHi = { println("Hi!") }

    println(greet("Sana"))
    println(add(2, 3))
    sayHi()
}
```

</div>

- Parameters come before the arrow `->`; the body comes after.
- The **last expression** in the body is the result. Don't write `return` in a lambda.
- With no parameters, leave out the arrow: `{ println("Hi!") }`.

## Function Types
A lambda's type describes its parameters and result: **`(ParameterTypes) -> ReturnType`**.

| Type | Means |
|---|---|
| `() -> Unit` | no parameters, returns nothing |
| `(String) -> Int` | takes a String, returns an Int |
| `(Int, Int) -> Boolean` | takes two Ints, returns a Boolean |
| `((Int) -> Int)?` | a function that may be null |

<div class="kt-code" data-output="true&#10;42">

```kotlin
fun main() {
    val isLong: (String) -> Boolean = { text -> text.length > 5 }
    val operations: Map<String, (Int, Int) -> Int> = mapOf(
        "+" to { a, b -> a + b },
        "*" to { a, b -> a * b },
    )
    println(isLong("Kotlin"))
    println(operations["*"]?.invoke(6, 7))
}
```

</div>

When the type is written on the variable, the lambda's parameter types can be left out, as in `{ text -> ... }`.

## The it Parameter
If a lambda has exactly **one** parameter, you can skip naming it and use **`it`**:

<div class="kt-code" data-output="49&#10;[kotlin, concise]&#10;[KOTLIN, IS, CONCISE]">

```kotlin
fun main() {
    val square: (Int) -> Int = { it * it }
    println(square(7))

    val words = listOf("kotlin", "is", "concise")
    println(words.filter { it.length > 2 })
    println(words.map { it.uppercase() })
}
```

</div>

Use `it` for short lambdas. In longer or nested lambdas, give the parameter a name (`{ word -> ... }`) so it's clear what it refers to.

## Higher-Order Functions
A **higher-order function** takes a function as a parameter or returns one.

<div class="kt-code" data-output="6&#10;Step 1&#10;Step 2&#10;Step 3&#10;15">

```kotlin
fun calculate(a: Int, b: Int, operation: (Int, Int) -> Int): Int {
    return operation(a, b)
}

fun repeatAction(times: Int, action: (Int) -> Unit) {
    for (i in 1..times) action(i)
}

fun makeMultiplier(factor: Int): (Int) -> Int = { it * factor }

fun main() {
    println(calculate(8, 2, { x, y -> x - y }))
    repeatAction(3, { println("Step $it") })

    val triple = makeMultiplier(3)
    println(triple(5))
}
```

</div>

`makeMultiplier` returns a lambda that **remembers** `factor` even after the function has finished. This is called a **closure**: lambdas can read, and even change, variables from where they were created.

<div class="kt-code" data-output="3">

```kotlin
fun main() {
    var clicks = 0
    val onClick = { clicks++ }
    onClick(); onClick(); onClick()
    println(clicks)
}
```

</div>

## Trailing Lambdas
When the **last** parameter is a function, you can write the lambda **outside** the parentheses. If it's the only argument, drop the parentheses entirely:

<div class="kt-code" data-output="Round 1&#10;Round 2&#10;[2, 4]&#10;Hi&#10;Hi">

```kotlin
fun repeatAction(times: Int, action: (Int) -> Unit) {
    for (i in 1..times) action(i)
}

fun main() {
    repeatAction(2) { println("Round $it") }   // trailing lambda

    val evens = listOf(1, 2, 3, 4).filter { it % 2 == 0 }  // no parentheses at all
    println(evens)

    repeat(2) { println("Hi") }
}
```

</div>

This is the style you'll see everywhere in Kotlin, from `filter { }` to Jetpack Compose's `Column { }`.

## Function References
To pass an existing function instead of a lambda, use **`::`**:

<div class="kt-code" data-output="[2, 4, 6]&#10;[1, 2]&#10;1&#10;2">

```kotlin
fun isEven(n: Int) = n % 2 == 0

fun main() {
    val numbers = listOf(1, 2, 3, 4, 5, 6)
    println(numbers.filter(::isEven))          // same as filter { isEven(it) }
    println(listOf("a", "bb").map(String::length))
    numbers.take(2).forEach(::println)
}
```

</div>

`::isEven` refers to a top-level function, `String::length` to a member of a class.

## Inline Functions
Each lambda you pass is normally turned into an object, which costs a little. Marking a higher-order function **`inline`** makes the compiler copy the function's body, and the lambda's body, into each place it's called. No lambda object is created.

<div class="kt-code" data-output="Counting started&#10;500000500000&#10;Counting finished">

```kotlin
inline fun measure(label: String, block: () -> Unit) {
    println("$label started")
    block()
    println("$label finished")
}

fun main() {
    measure("Counting") {
        var sum = 0L
        for (i in 1..1_000_000) sum += i
        println(sum)
    }
}
```

</div>

Most standard library functions that take lambdas, like `filter`, `map`, `forEach`, `let` and `repeat`, are `inline`. One side effect: inside the lambda of an inline function, a plain `return` returns from the **enclosing** function. Use `return@forEach` (a labelled return) to leave just the lambda.

<div class="kt-code" data-output="1&#10;2&#10;4">

```kotlin
fun main() {
    listOf(1, 2, 3, 4).forEach {
        if (it == 3) return@forEach   // skip 3, carry on
        println(it)
    }
}
```

</div>

Mark your own functions `inline` only when they take lambdas and are small. The [Type Erasure and reified](/learn/kotlin/generics#type-erasure-and-reified) keyword also requires `inline`.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-apply-twice" data-ex="apply-twice" data-title="Apply a function twice" data-hint="Call the parameter like a normal function: `f(f(x))`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestApplyTwice {&#10;    @Test fun addFour() { Assert.assertEquals(11, applyTwice(3) { it + 4 }) }&#10;    @Test fun square() { Assert.assertEquals(81, applyTwice(3) { it * it }) }&#10;}&#10;&#10;//sampleStart&#10;fun applyTwice(x: Int, f: (Int) -&gt; Int): Int {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun applyTwice(x: Int, f: (Int) -&gt; Int): Int = f(f(x))">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Apply a function twice</h3>
<div class="kt-ex__task">

Complete `applyTwice(x, f)` so it applies the function `f` to `x`, then applies `f` again to the result. For example, `applyTwice(3) { it + 4 }` is `11`.

</div>
</div>

<div class="kt-ex" id="ex-make-greeter" data-ex="make-greeter" data-title="Return a function" data-hint="The return type is `(String) -&gt; String`. Return a lambda: `= { name -&gt; &quot;...&quot; }`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestMakeGreeter {&#10;    @Test fun hi() { Assert.assertEquals(&quot;Hi, Sana!&quot;, makeGreeter(&quot;Hi&quot;)(&quot;Sana&quot;)) }&#10;    @Test fun namaste() { Assert.assertEquals(&quot;Namaste, Ravi!&quot;, makeGreeter(&quot;Namaste&quot;)(&quot;Ravi&quot;)) }&#10;}&#10;&#10;//sampleStart&#10;fun makeGreeter(greeting: String): (String) -&gt; String {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun makeGreeter(greeting: String): (String) -&gt; String = { name -&gt; &quot;$greeting, $name!&quot; }">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Return a function</h3>
<div class="kt-ex__task">

Complete `makeGreeter(greeting)` so it **returns a function** that takes a name and returns `"<greeting>, <name>!"`. For example, `makeGreeter("Hi")("Sana")` returns `"Hi, Sana!"`.

</div>
</div>

</section>
