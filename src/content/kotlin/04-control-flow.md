---
title: Control Flow
tagline: Make decisions and repeat work with if, when and loops.
order: 4
stage: 1
minutes: 20
topics:
- if and else
- if as an Expression
- when
- for Loops
- while and do-while
- break, continue and Labels
optional: []
exercises:
- fizzbuzz
- sum-of-evens
quiz:
- q: What does this print?
  code: "fun main() {\n    val n = 15\n    val result = when {\n        n % 15 == 0 -> \"FizzBuzz\"\n        n % 3 == 0 -> \"Fizz\"\n        n % 5 == 0 -> \"Buzz\"\n        else -> n.toString()\n    }\n    println(result)\n}\n"
  options:
  - Fizz
  - Buzz
  - FizzBuzz
  - '15'
  answer: 2
  why: when picks the first branch whose condition is true, from top to bottom.
- q: How many times does the body of this loop run?
  code: "fun main() {\n    var count = 0\n    do {\n        count++\n    } while (count < 0)\n    println(count)\n}\n"
  options:
  - '0'
  - '1'
  - Forever
  - Compile error
  answer: 1
  why: do-while checks the condition after the body, so the body always runs at least once.
- q: What does this print?
  code: "fun main() {\n    for (i in 1..5) {\n        if (i == 2) continue\n        if (i == 4) break\n        print(i)\n    }\n}\n"
  options:
  - '1345'
  - '13'
  - '135'
  - '1234'
  answer: 1
  why: continue skips 2; break stops the loop entirely at 4.
---


Programs need to make choices and repeat things. This chapter covers both.

## if and else
`if` runs a block only when a condition is true. `else if` and `else` handle the other cases:

<div class="kt-code" data-output="Hot">

```kotlin
fun main() {
    val temperature = 31

    if (temperature > 30) {
        println("Hot")
    } else if (temperature > 20) {
        println("Pleasant")
    } else {
        println("Cold")
    }
}
```

</div>

Kotlin checks the conditions top to bottom and runs the **first** block whose condition is true. The rest are skipped.

Braces are optional for a single statement, but always using them avoids mistakes when you add a second line later.

## if as an Expression
In Kotlin, `if` **returns a value**, so you can assign its result. The last expression in each branch is the value:

<div class="kt-code" data-output="Pass&#10;B">

```kotlin
fun main() {
    val marks = 72
    val result = if (marks >= 40) "Pass" else "Fail"
    println(result)

    val grade = if (marks >= 90) {
        "A"
    } else if (marks >= 70) {
        "B"
    } else {
        "C"
    }
    println(grade)
}
```

</div>

That's why Kotlin has no `condition ? a : b` ternary operator: `if (condition) a else b` does the same job. When `if` is used as an expression, the `else` branch is **required**, so there's always a value.

## when
`when` replaces long `if-else if` chains. It compares a value against several options:

<div class="kt-code" data-output="Weekend">

```kotlin
fun main() {
    val day = 6
    val name = when (day) {
        1 -> "Monday"
        2 -> "Tuesday"
        3, 4, 5 -> "Midweek"          // several values
        in 6..7 -> "Weekend"          // a range
        else -> "Not a day"
    }
    println(name)
}
```

</div>

Without an argument, each branch is a full condition, which makes `when` a cleaner `if-else` chain:

<div class="kt-code" data-output="Normal">

```kotlin
fun main() {
    val bmi = 23.4
    val category = when {
        bmi < 18.5 -> "Underweight"
        bmi < 25 -> "Normal"
        bmi < 30 -> "Overweight"
        else -> "Obese"
    }
    println(category)
}
```

</div>

It can also check types with `is` ([Smart Casts](/learn/kotlin/null-safety#smart-casts)):

<div class="kt-code" data-output="an Int: 42&#10;a String of length 5&#10;something else">

```kotlin
fun describe(x: Any): String = when (x) {
    is Int -> "an Int: ${x + 1}"
    is String -> "a String of length ${x.length}"
    else -> "something else"
}

fun main() {
    println(describe(41))
    println(describe("hello"))
    println(describe(2.5))
}
```

</div>

When `when` is used as an expression, it must cover every case, usually with `else`. With enums and sealed classes, the compiler can check you've covered them all without `else` ([Sealed Classes](/learn/kotlin/special-classes#sealed-classes)).

## for Loops
`for` goes through each item of anything you can iterate: a range, a string, a list.

<div class="kt-code" data-output="Round 1&#10;Round 2&#10;Round 3&#10;H-e-y-&#10;apple&#10;mango&#10;kiwi&#10;0: apple&#10;1: mango&#10;2: kiwi&#10;1. apple&#10;2. mango&#10;3. kiwi">

```kotlin
fun main() {
    for (i in 1..3) {
        println("Round $i")
    }

    for (ch in "Hey") print("$ch-")
    println()

    val fruits = listOf("apple", "mango", "kiwi")
    for (fruit in fruits) println(fruit)

    for ((index, fruit) in fruits.withIndex()) {
        println("$index: $fruit")
    }

    for (i in fruits.indices) println("${i + 1}. ${fruits[i]}")
}
```

</div>

Count down or skip with `downTo` and `step`, just like in [Ranges](/learn/kotlin/operators#ranges): `for (i in 10 downTo 0 step 2)`.

To repeat something a fixed number of times, `repeat(3) { ... }` is the shortest form.

## while and do-while
`while` repeats **while** a condition is true. Use it when you don't know in advance how many times to loop:

<div class="kt-code" data-output="Doubled after 8 years: 2142">

```kotlin
fun main() {
    var balance = 1000
    var years = 0
    while (balance < 2000) {
        balance += balance / 10   // 10% a year
        years++
    }
    println("Doubled after $years years: $balance")
}
```

</div>

`do-while` checks the condition **after** the body, so the body always runs at least once. It suits "do something, then decide whether to repeat", like asking for input until it's valid.

<div class="kt-code" data-output="Attempt 1&#10;Attempt 2&#10;Attempt 3">

```kotlin
fun main() {
    var attempt = 0
    do {
        attempt++
        println("Attempt $attempt")
    } while (attempt < 3)
}
```

</div>

> [!WARNING]
> If the condition never becomes false, the loop runs forever. Make sure something inside the loop moves it towards the end.

## break, continue and Labels
- **`break`** leaves the loop immediately.
- **`continue`** skips the rest of this round and goes to the next one.

<div class="kt-code" data-output="1 3 5 7 ">

```kotlin
fun main() {
    for (n in 1..10) {
        if (n % 2 == 0) continue   // skip even numbers
        if (n > 7) break           // stop completely after 7
        print("$n ")
    }
}
```

</div>

In **nested** loops, `break` only leaves the inner loop. To break out of the outer one, give it a **label** (a name followed by `@`):

<div class="kt-code" data-output="Found 4 at row 2, col 2&#10;Done">

```kotlin
fun main() {
    outer@ for (row in 1..3) {
        for (col in 1..3) {
            if (row * col == 4) {
                println("Found 4 at row $row, col $col")
                break@outer
            }
        }
    }
    println("Done")
}
```

</div>

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-fizzbuzz" data-ex="fizzbuzz" data-title="FizzBuzz" data-hint="Check the &quot;both&quot; case first, and use `n % 3 == 0` to test for a multiple of 3. `when` without an argument keeps it tidy." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestFizzbuzz {&#10;    @Test fun multiplesOfThree() { Assert.assertEquals(&quot;Fizz&quot;, fizzBuzz(9)) }&#10;    @Test fun multiplesOfFive() { Assert.assertEquals(&quot;Buzz&quot;, fizzBuzz(10)) }&#10;    @Test fun multiplesOfBoth() { Assert.assertEquals(&quot;FizzBuzz&quot;, fizzBuzz(30)) }&#10;    @Test fun otherNumbers() { Assert.assertEquals(&quot;7&quot;, fizzBuzz(7)) }&#10;}&#10;&#10;//sampleStart&#10;fun fizzBuzz(n: Int): String {&#10;    TODO(&quot;Return Fizz, Buzz, FizzBuzz or the number&quot;)&#10;}&#10;//sampleEnd" data-solution="fun fizzBuzz(n: Int): String = when {&#10;    n % 15 == 0 -&gt; &quot;FizzBuzz&quot;&#10;    n % 3 == 0 -&gt; &quot;Fizz&quot;&#10;    n % 5 == 0 -&gt; &quot;Buzz&quot;&#10;    else -&gt; n.toString()&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">FizzBuzz</h3>
<div class="kt-ex__task">

Complete `fizzBuzz(n)` so it returns `"Fizz"` for multiples of 3, `"Buzz"` for multiples of 5, `"FizzBuzz"` for multiples of both, and the number itself as text otherwise.

</div>
</div>

<div class="kt-ex" id="ex-sum-of-evens" data-ex="sum-of-evens" data-title="Add up the even numbers" data-hint="Loop with `for (i in 1..limit)` and add `i` to a `var total` when `i % 2 == 0`. Or try `2..limit step 2`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestSumOfEvens {&#10;    @Test fun upToSix() { Assert.assertEquals(12, sumOfEvens(6)) }&#10;    @Test fun upToTen() { Assert.assertEquals(30, sumOfEvens(10)) }&#10;    @Test fun upToOne() { Assert.assertEquals(0, sumOfEvens(1)) }&#10;}&#10;&#10;//sampleStart&#10;fun sumOfEvens(limit: Int): Int {&#10;    var total = 0&#10;    // your loop here&#10;    return total&#10;}&#10;//sampleEnd" data-solution="fun sumOfEvens(limit: Int): Int {&#10;    var total = 0&#10;    for (i in 2..limit step 2) total += i&#10;    return total&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Add up the even numbers</h3>
<div class="kt-ex__task">

Complete `sumOfEvens(limit)` so it returns the sum of all even numbers from 1 to `limit`, including `limit`. For example, `sumOfEvens(6)` is `2 + 4 + 6 = 12`.

</div>
</div>

</section>
