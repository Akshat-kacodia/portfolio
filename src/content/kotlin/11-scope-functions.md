---
title: Scope Functions
tagline: 'let, run, with, apply and also: what each one is for.'
order: 11
stage: 2
minutes: 14
topics:
- What Scope Functions Do
- let
- apply
- also
- run and with
- Choosing the Right One
optional: []
quiz:
- q: What does this print?
  code: "fun main() {\n    val list = mutableListOf(1, 2).apply {\n        add(3)\n        add(4)\n    }\n    println(list)\n}\n"
  options:
  - '[1, 2]'
  - '[1, 2, 3, 4]'
  - '4'
  - Unit
  answer: 1
  why: apply runs the block on the object and returns the object itself.
- q: What does this print?
  code: "fun main() {\n    val length = \"Kotlin\".let { it.length * 2 }\n    println(length)\n}\n"
  options:
  - Kotlin
  - '6'
  - '12'
  - KotlinKotlin
  answer: 2
  why: let returns the result of its lambda.
- q: Which scope function is typical for configuring a new object?
  options:
  - let
  - apply
  - also
  - with
  answer: 1
  why: apply gives you the object as this and returns it, so you can create and configure in one expression.
exercises:
- build-profile
---


Scope functions run a block of code **on an object**. They don't add new abilities; they make code shorter and clearer to read. There are five, and they differ in two ways.

## What Scope Functions Do
| Function | Object inside the block | Returns |
|---|---|---|
| `let` | `it` | the lambda's result |
| `run` | `this` | the lambda's result |
| `with(obj)` | `this` | the lambda's result |
| `apply` | `this` | the object itself |
| `also` | `it` | the object itself |

- **`this`** means you can call the object's members directly: `name` instead of `it.name`.
- Returning **the object** lets you keep chaining; returning **the result** lets you compute something new.

## let
**`let`** runs a block with the object as `it` and returns the block's result. Its two main uses:

<div class="kt-code" data-output="Sending mail to asha@example.com&#10;4">

```kotlin
fun main() {
    // 1. Do something only if a value isn't null
    val email: String? = "asha@example.com"
    email?.let { println("Sending mail to $it") }

    // 2. Transform a value into something else, in a small scope
    val wordCount = "Kotlin makes code concise".let { text ->
        text.split(" ").size
    }
    println(wordCount)
}
```

</div>

## apply
**`apply`** runs a block with the object as `this`, then returns **the object**. It's made for setting up an object:

<div class="kt-code" data-output="Akshat from Delhi, 120 followers&#10;Hello, Kotlin">

```kotlin
class Profile {
    var name = ""
    var city = ""
    var followers = 0
}

fun main() {
    val profile = Profile().apply {
        name = "Akshat"
        city = "Delhi"
        followers = 120
    }
    println("${profile.name} from ${profile.city}, ${profile.followers} followers")

    val sb = StringBuilder().apply {
        append("Hello")
        append(", ")
        append("Kotlin")
    }
    println(sb)
}
```

</div>

In Android you'll see it for things like `Intent(...).apply { putExtra(...) }` and `Paint().apply { color = ... }`.

## also
**`also`** runs a block with the object as `it` and returns **the object**. Use it for side effects that shouldn't change the flow, like logging or validation:

<div class="kt-code" data-output="Before sorting: [3, 1, 2]&#10;[1, 2, 3]&#10;Created user Sana&#10;4">

```kotlin
fun main() {
    val numbers = mutableListOf(3, 1, 2)
        .also { println("Before sorting: $it") }
    numbers.sort()
    println(numbers)

    val user = "sana".replaceFirstChar { it.uppercase() }
        .also { println("Created user $it") }
    println(user.length)
}
```

</div>

Read it as "do this, **and also** that".

## run and with
**`run`** and **`with`** both give you the object as `this` and return the block's result. Use them to compute a value from an object's members:

<div class="kt-code" data-output="12&#10;A 4 × 3 rectangle, perimeter 14">

```kotlin
data class Rectangle(val width: Int, val height: Int)

fun main() {
    val rect = Rectangle(4, 3)

    val area = rect.run { width * height }
    println(area)

    val description = with(rect) {
        "A $width × $height rectangle, perimeter ${2 * (width + height)}"
    }
    println(description)
}
```

</div>

The difference is only in how you call them: `obj.run { }` (works with `?.run` for null checks) vs `with(obj) { }` (reads well when the object is clearly not null). `run { }` without an object just groups a few statements into an expression.

## Choosing the Right One
Ask two questions:

1. **Do I want the object back, or a new result?**
   - The object → `apply` (configure it) or `also` (side effect with it).
   - A result → `let`, `run` or `with`.
2. **Do I want `this` or `it`?** `this` is shorter when you call lots of members; `it` is clearer when you pass the object to other functions.

<div class="kt-code" data-output="List has 2 items&#10;KOTLIN!&#10;First: a, last: b">

```kotlin
fun main() {
    val name: String? = "kotlin"

    val shout = name?.let { it.uppercase() + "!" }        // null-safe transform
    val list = mutableListOf<String>().apply { add("a"); add("b") }  // configure
    list.also { println("List has ${it.size} items") }   // side effect
    val summary = with(list) { "First: ${first()}, last: ${last()}" }

    println(shout)
    println(summary)
}
```

</div>

> [!WARNING]
> Don't nest scope functions deeply. `a.let { b.apply { c.also { } } }` makes it hard to tell what `it` and `this` mean. A couple of plain `val`s is often clearer.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-build-profile" data-ex="build-profile" data-title="Configure an object with apply" data-hint="`return Profile().apply { this.name = name; city = &quot;Unknown&quot;; isVerified = false }`. You need `this.name` because the parameter is also called `name`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestBuildProfile {&#10;    @Test fun setsName() { Assert.assertEquals(&quot;Sana&quot;, createProfile(&quot;Sana&quot;).name) }&#10;    @Test fun setsCity() { Assert.assertEquals(&quot;Unknown&quot;, createProfile(&quot;Sana&quot;).city) }&#10;    @Test fun notVerified() { Assert.assertFalse(createProfile(&quot;Sana&quot;).isVerified) }&#10;}&#10;&#10;//sampleStart&#10;class Profile {&#10;    var name = &quot;&quot;&#10;    var city = &quot;&quot;&#10;    var isVerified = true&#10;}&#10;&#10;fun createProfile(name: String): Profile {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="class Profile {&#10;    var name = &quot;&quot;&#10;    var city = &quot;&quot;&#10;    var isVerified = true&#10;}&#10;&#10;fun createProfile(name: String): Profile = Profile().apply {&#10;    this.name = name&#10;    city = &quot;Unknown&quot;&#10;    isVerified = false&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Configure an object with apply</h3>
<div class="kt-ex__task">

Complete `createProfile(name)` so it returns a `Profile` whose `name` is the given name, `city` is `"Unknown"` and `isVerified` is `false`. Use `apply`.

</div>
</div>

</section>
