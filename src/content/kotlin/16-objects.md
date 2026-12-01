---
title: Objects and Companions
tagline: Singletons, class-level members and one-off objects.
order: 16
stage: 3
minutes: 14
topics:
- Object Declarations
- Companion Objects
- Factory Functions
- Object Expressions
optional: []
quiz:
- q: How many instances of an object declaration exist?
  options:
  - One per call
  - Exactly one
  - One per thread
  - As many as you create with ()
  answer: 1
  why: An object declaration is a singleton, created the first time it's used.
- q: What does this print?
  code: "class Counter {\n    companion object {\n        var created = 0\n    }\n    init { created++ }\n}\n\nfun main() {\n    Counter(); Counter(); Counter()\n    println(Counter.created)\n}\n"
  options:
  - '0'
  - '1'
  - '3'
  - Compile error
  answer: 2
  why: A companion's members belong to the class, shared by all instances.
- q: 'What is an object expression (object : Interface { ... }) used for?'
  options:
  - Creating a singleton
  - Creating a one-off object, often implementing an interface, right where it's needed
  - Declaring an enum
  - Making a class final
  answer: 1
  why: It's Kotlin's version of Java's anonymous classes.
exercises:
- id-generator
---


The `object` keyword creates an object without writing a class first. It has three uses.

## Object Declarations
An **object declaration** defines a class and its **single instance** in one go: a **singleton**. It's created the first time it's used, and Kotlin makes that thread-safe for you.

<div class="kt-code" data-output="v2.1.0, dark mode: false&#10;v2.1.0, dark mode: true">

```kotlin
object AppConfig {
    const val VERSION = "2.1.0"
    var darkMode = false

    fun summary() = "v$VERSION, dark mode: $darkMode"
}

fun main() {
    println(AppConfig.summary())
    AppConfig.darkMode = true
    println(AppConfig.summary())   // the same single object everywhere
}
```

</div>

Use singletons for things there should be exactly one of: app settings, a logger, an in-memory cache. In larger Android apps, dependency injection (Hilt) usually manages these instead, because global objects are hard to replace in tests.

Objects can extend classes and implement interfaces, which is handy for stateless implementations:

<div class="kt-code" data-output="Good morning, Ms. Rao.">

```kotlin
interface Greeter { fun greet(name: String): String }

object FormalGreeter : Greeter {
    override fun greet(name: String) = "Good morning, $name."
}

fun main() {
    val g: Greeter = FormalGreeter
    println(g.greet("Ms. Rao"))
}
```

</div>

## Companion Objects
Kotlin has no `static` keyword. Members that belong to the **class itself** rather than to each instance go in a **`companion object`**. You call them through the class name:

<div class="kt-code" data-output="Asha, Ravi&#10;2&#10;20">

```kotlin
class User private constructor(val name: String) {
    companion object {
        const val MAX_NAME_LENGTH = 20
        private var count = 0

        fun create(name: String): User {
            count++
            return User(name.take(MAX_NAME_LENGTH))
        }

        fun createdSoFar() = count
    }
}

fun main() {
    val a = User.create("Asha")
    val b = User.create("Ravi")
    println(a.name + ", " + b.name)
    println(User.createdSoFar())
    println(User.MAX_NAME_LENGTH)
}
```

</div>

There's one companion per class, shared by all instances. A companion can access the class's private members, and vice versa, which is why it can call the `private constructor` above.

> [!NOTE]
> In Android code you'll often see a companion with `const val TAG = "MainActivity"` or a `newInstance()` function for fragments.

## Factory Functions
A **factory function** creates objects for the caller, which lets you validate input, reuse objects or pick a subclass. The companion object is a natural home for them:

<div class="kt-code" data-output="30.0&#10;100.0">

```kotlin
class Temperature private constructor(val celsius: Double) {
    companion object {
        fun fromCelsius(c: Double) = Temperature(c)
        fun fromFahrenheit(f: Double) = Temperature((f - 32) * 5 / 9)
    }
}

fun main() {
    println(Temperature.fromCelsius(30.0).celsius)
    println(Temperature.fromFahrenheit(212.0).celsius)
}
```

</div>

Named factories say what they do (`fromFahrenheit`), which two constructors both taking a `Double` couldn't. A top-level function can be a factory too; Kotlin's own `listOf()` is one.

## Object Expressions
An **object expression** creates a one-off object right where you need it, usually to implement an interface once. It's Kotlin's version of Java's anonymous classes.

<div class="kt-code" data-output="Button 7 clicked (1)&#10;Button 7 clicked (2)&#10;Button 7 held">

```kotlin
interface ClickListener {
    fun onClick(id: Int)
    fun onLongClick(id: Int)
}

class Button(val id: Int) {
    var listener: ClickListener? = null
    fun tap() = listener?.onClick(id)
    fun hold() = listener?.onLongClick(id)
}

fun main() {
    var clicks = 0
    val button = Button(7)
    button.listener = object : ClickListener {
        override fun onClick(id: Int) {
            clicks++
            println("Button $id clicked ($clicks)")
        }
        override fun onLongClick(id: Int) = println("Button $id held")
    }
    button.tap()
    button.tap()
    button.hold()
}
```

</div>

For an interface with a **single** function, a lambda is shorter. Declaring it as `fun interface` lets you write `val listener = ClickListener { id -> ... }`.

| `object` used as | Creates | Example |
|---|---|---|
| Declaration: `object Name { }` | a named singleton | `object AppConfig` |
| Companion: `companion object { }` | class-level members | `User.create()` |
| Expression: `object : Type { }` | a one-off instance | a listener |

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-id-generator" data-ex="id-generator" data-title="A singleton ID generator" data-hint="Keep a `private var counter = 0` in the object. `next()` increments it and returns `&quot;ID-$counter&quot;`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestIdGenerator {&#10;    @Test fun counts() { IdGenerator.reset(); Assert.assertEquals(&quot;ID-1&quot;, IdGenerator.next()); Assert.assertEquals(&quot;ID-2&quot;, IdGenerator.next()) }&#10;    @Test fun resets() { IdGenerator.next(); IdGenerator.reset(); Assert.assertEquals(&quot;ID-1&quot;, IdGenerator.next()) }&#10;}&#10;&#10;//sampleStart&#10;object IdGenerator {&#10;    fun next(): String = TODO()&#10;    fun reset() {&#10;        TODO()&#10;    }&#10;}&#10;//sampleEnd" data-solution="object IdGenerator {&#10;    private var counter = 0&#10;    fun next(): String {&#10;        counter++&#10;        return &quot;ID-$counter&quot;&#10;    }&#10;    fun reset() {&#10;        counter = 0&#10;    }&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">A singleton ID generator</h3>
<div class="kt-ex__task">

Complete the `IdGenerator` object so `next()` returns `"ID-1"`, then `"ID-2"`, and so on. `reset()` starts counting again from 1.

</div>
</div>

</section>
