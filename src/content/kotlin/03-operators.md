---
title: Operators
tagline: Do maths, compare values and combine conditions.
order: 3
stage: 1
minutes: 14
topics:
- Arithmetic
- Assignment Shortcuts
- Comparison and Equality
- Logical Operators
- Ranges
optional: []
quiz:
- q: What does this print?
  code: "fun main() {\n    println(17 % 5)\n}\n"
  options:
  - '3'
  - '2'
  - '3.4'
  - '12'
  answer: 1
  why: '% gives the remainder: 17 = 3 × 5 + 2.'
- q: What does this print?
  code: "fun main() {\n    var x = 5\n    val y = x++\n    println(\"$x $y\")\n}\n"
  options:
  - 6 6
  - 5 5
  - 6 5
  - 5 6
  answer: 2
  why: x++ returns the old value (5), then increases x to 6. ++x would return the new value.
- q: What does this print?
  code: "fun main() {\n    for (i in 10 downTo 1 step 3) print(\"$i \")\n}\n"
  options:
  - '10 7 4 1 '
  - '10 9 8 7 '
  - '1 4 7 10 '
  - '10 7 4 '
  answer: 0
  why: 'downTo counts down, step 3 skips by three: 10, 7, 4, 1.'
exercises: []
---


Operators are the symbols that work on values: `+`, `==`, `&&` and friends.

## Arithmetic
<div class="kt-code" data-output="22&#10;12&#10;85&#10;3&#10;2&#10;3.4">

```kotlin
fun main() {
    val a = 17
    val b = 5
    println(a + b)   // 22
    println(a - b)   // 12
    println(a * b)   // 85
    println(a / b)   // 3   (Int division drops decimals)
    println(a % b)   // 2   (remainder)
    println(a / 5.0) // 3.4
}
```

</div>

The **remainder** operator `%` is handy: `n % 2 == 0` checks whether `n` is even.

The usual maths order applies: `*`, `/` and `%` come before `+` and `-`, and operators of the same level run left to right. Use parentheses whenever it helps:

<div class="kt-code" data-output="14&#10;20">

```kotlin
fun main() {
    println(2 + 3 * 4)     // 14
    println((2 + 3) * 4)   // 20
}
```

</div>

`+` also joins strings: `"Kot" + "lin"` gives `"Kotlin"`. Templates (`"$a$b"`) are usually clearer.

## Assignment Shortcuts
<div class="kt-code" data-output="6&#10;2">

```kotlin
fun main() {
    var points = 10
    points += 5    // points = points + 5
    points -= 3
    points *= 2
    points /= 4
    println(points)

    var lives = 3
    lives++        // add 1
    lives--        // subtract 1
    lives--
    println(lives)
}
```

</div>

`++` and `--` only work on a `var`. Used inside an expression, `x++` gives the **old** value and then increases `x`, while `++x` increases first and gives the new value. Keep `++` on its own line and you never have to think about it.

## Comparison and Equality
Comparisons give a `Boolean`:

<div class="kt-code" data-output="true&#10;true&#10;false&#10;true&#10;true">

```kotlin
fun main() {
    val age = 20
    println(age > 18)    // greater than
    println(age <= 20)   // less than or equal
    println(age == 21)   // equal
    println(age != 21)   // not equal

    println("apple" < "banana")   // Strings compare alphabetically
}
```

</div>

Kotlin has two kinds of equality:

- **`==`** checks whether two values are **equal in content**. Use this almost always.
- **`===`** checks whether two variables point to **the very same object** in memory.

<div class="kt-code" data-output="true&#10;false">

```kotlin
fun main() {
    val a = StringBuilder("hi").toString()
    val b = "hi"
    println(a == b)    // true: same text
    println(a === b)   // false: two different String objects
}
```

</div>

> [!NOTE]
> Coming from Java? In Kotlin, `==` on strings compares their text (it calls `equals`), so `"a" == "a"` is always what you expect.

## Logical Operators
Combine conditions with:

- **`&&`** (and): true only if **both** sides are true.
- **`||`** (or): true if **at least one** side is true.
- **`!`** (not): flips true and false.

<div class="kt-code" data-output="true&#10;true&#10;false">

```kotlin
fun main() {
    val age = 22
    val isStudent = true

    val getsDiscount = age < 25 && isStudent
    val canEnter = age >= 18 || isStudent
    println(getsDiscount)
    println(canEnter)
    println(!isStudent)
}
```

</div>

Both operators **short-circuit**: Kotlin stops as soon as the answer is known. In `a && b`, if `a` is false, `b` is never evaluated. That makes code like this safe:

<div class="kt-code" data-output="No long text">

```kotlin
fun main() {
    val text: String? = null
    if (text != null && text.length > 3) {
        println("Long text")
    } else {
        println("No long text")
    }
}
```

</div>

## Ranges
A **range** is a sequence of values between two ends. You'll use them in loops and checks.

<div class="kt-code" data-output="[1, 2, 3, 4, 5]&#10;[1, 2, 3, 4]&#10;[5, 4, 3, 2, 1]&#10;[0, 3, 6, 9]&#10;[a, b, c, d, e]&#10;true&#10;true">

```kotlin
fun main() {
    val r = 1..5                  // 1, 2, 3, 4, 5 (both ends included)
    println(r.toList())
    println((1..<5).toList())     // 1, 2, 3, 4 (end excluded); same as 1 until 5
    println((5 downTo 1).toList())
    println((0..10 step 3).toList())
    println(('a'..'e').toList())

    val age = 17
    println(age in 13..19)        // is it a teenager?
    println(age !in 18..60)
}
```

</div>

| Write | Means |
|---|---|
| `1..5` | 1 to 5, including 5 |
| `1..<5` or `1 until 5` | 1 to 4 |
| `5 downTo 1` | 5, 4, 3, 2, 1 |
| `1..10 step 2` | 1, 3, 5, 7, 9 |
| `x in 1..5` | is `x` between 1 and 5? |

`0..<list.size` is the classic way to loop over the indices of a list, though `list.indices` says the same thing more clearly.
