---
title: Visibility, Extensions and Delegation
tagline: Control access, add functions to any class, and reuse behaviour with by.
order: 17
stage: 3
minutes: 20
topics:
- Visibility Modifiers
- Extension Functions
- Extension Properties
- Class Delegation
- Delegated Properties
- Operator Overloading and infix
optional:
- Operator Overloading and infix
quiz:
- q: What does internal mean?
  options:
  - Visible only inside the class
  - Visible inside the same module (for example, the same Gradle module)
  - Visible to subclasses only
  - Visible everywhere
  answer: 1
  why: internal is visible across a whole module but not to code that uses the module as a library.
- q: What does this print?
  code: "fun String.shout() = uppercase() + \"!\"\n\nfun main() {\n    println(\"hello\".shout())\n}\n"
  options:
  - hello
  - HELLO!
  - hello!
  - 'Compile error: String has no shout()'
  answer: 1
  why: An extension function adds shout() to String without changing the String class.
- q: Can an extension function access a class's private members?
  options:
  - 'Yes'
  - No, only its public API
  - Only private val properties
  - Only in the same file as main
  answer: 1
  why: Extensions are ordinary functions that receive the object; they don't get inside the class.
exercises:
- string-extension
---


## Visibility Modifiers
Visibility modifiers decide **who can use** a class, function or property:

| Modifier | Visible to |
|---|---|
| `public` (default) | everyone |
| `internal` | code in the same **module** (an app or library module) |
| `protected` | the class and its subclasses |
| `private` | inside the class only; at top level, inside the same file |

<div class="kt-code" data-output="false&#10;false&#10;KOT01">

```kotlin
open class Account(private val pin: Int) {
    protected var failedAttempts = 0
    internal val bankCode = "KOT01"

    fun unlock(guess: Int): Boolean {
        if (guess == pin) return true
        failedAttempts++
        return false
    }
}

class SavingsAccount(pin: Int) : Account(pin) {
    fun locked() = failedAttempts >= 3      // protected: allowed in a subclass
}

fun main() {
    val acc = SavingsAccount(1234)
    println(acc.unlock(1111))
    println(acc.locked())
    println(acc.bankCode)
    // println(acc.pin)   // error: pin is private
}
```

</div>

Start with the most restrictive visibility that works and widen it only when needed. Hidden details can change later without breaking anyone.

## Extension Functions
An **extension function** adds a function to an existing class, even one you can't edit like `String`. Write the type you're extending, a dot, then the function name. Inside, **`this`** is the object it was called on.

<div class="kt-code" data-output="true&#10;false&#10;false&#10;4">

```kotlin
fun String.isValidEmail(): Boolean = contains("@") && substringAfter("@").contains(".")

fun Int.isEven() = this % 2 == 0

fun List<Int>.secondLargest(): Int? = sortedDescending().distinct().getOrNull(1)

fun main() {
    println("asha@example.com".isValidEmail())
    println("not-an-email".isValidEmail())
    println(7.isEven())
    println(listOf(4, 9, 2, 9).secondLargest())
}
```

</div>

Extensions don't really change the class; they're regular functions that you call with dot syntax. So they can only use the class's **public** members, and they're resolved by the variable's declared type, not the runtime type.

Much of Kotlin's standard library is extensions: `filter`, `map`, `let` and `isNullOrEmpty` are all extension functions.

You can extend **nullable** types too, and check for null inside:

<div class="kt-code" data-output="—&#10;Delhi">

```kotlin
fun String?.orPlaceholder() = if (this.isNullOrBlank()) "—" else this

fun main() {
    val missing: String? = null
    println(missing.orPlaceholder())
    println("Delhi".orPlaceholder())
}
```

</div>

## Extension Properties
Extension **properties** work the same way. They can't store a value, so they need a getter:

<div class="kt-code" data-output="5&#10;300000">

```kotlin
val String.wordCount: Int
    get() = trim().split(Regex("\\s+")).count { it.isNotEmpty() }

val Int.minutesInMs: Long
    get() = this * 60_000L

fun main() {
    println("Kotlin is a  modern language".wordCount)
    println(5.minutesInMs)
}
```

</div>

## Class Delegation
**Class delegation** implements an interface by handing the work to another object, using **`by`**. You only write the parts you want to change:

<div class="kt-code" data-output="INFO  Started&#10;ERROR Disk full&#10;ERROR Retry failed&#10;Errors: 2">

```kotlin
interface Logger {
    fun info(msg: String)
    fun error(msg: String)
}

class ConsoleLogger : Logger {
    override fun info(msg: String) = println("INFO  $msg")
    override fun error(msg: String) = println("ERROR $msg")
}

class CountingLogger(private val inner: Logger) : Logger by inner {
    var errors = 0
    override fun error(msg: String) {
        errors++
        inner.error(msg)
    }
}

fun main() {
    val log = CountingLogger(ConsoleLogger())
    log.info("Started")          // forwarded automatically
    log.error("Disk full")
    log.error("Retry failed")
    println("Errors: ${log.errors}")
}
```

</div>

This is the **decorator** pattern without writing a forwarding function for every interface member. It's a common alternative to inheritance: compose objects instead of extending classes.

## Delegated Properties
A **delegated property** hands its getter and setter to another object with **`by`**. The standard library provides useful delegates:

<div class="kt-code" data-output="dark&#10;Volume 5 → 8&#10;0&#10;Asha">

```kotlin
import kotlin.properties.Delegates

class Settings(values: Map<String, Any?>) {
    val theme: String by lazy { "dark" }                  // computed on first use

    var volume: Int by Delegates.observable(5) { _, old, new ->
        println("Volume $old → $new")                      // runs on every change
    }

    var age: Int by Delegates.vetoable(0) { _, _, new -> new >= 0 }   // rejects bad values

    val name: String by values                             // read from a map
}

fun main() {
    val s = Settings(mapOf("name" to "Asha"))
    println(s.theme)
    s.volume = 8
    s.age = -4
    println(s.age)
    println(s.name)
}
```

</div>

- `by lazy` → computed once, on first read ([Lazy Properties](/learn/kotlin/classes#lazy-properties)).
- `Delegates.observable` → react to every change, for example to update the UI.
- `Delegates.vetoable` → accept or reject each new value.
- `by map` → read properties from a map, useful with parsed JSON or settings.

In Android, `by viewModels()` and Compose's `by remember { mutableStateOf(...) }` are delegated properties too.

## Operator Overloading and infix
Give your classes operators like `+`, `[]` or `in` by writing functions with special names, marked **`operator`**:

<div class="kt-code" data-output="₹50.00&#10;₹148.50&#10;60">

```kotlin
data class Money(val paise: Long) {
    operator fun plus(other: Money) = Money(paise + other.paise)
    operator fun times(n: Int) = Money(paise * n)
    override fun toString() = "₹${paise / 100}.${(paise % 100).toString().padStart(2, '0')}"
}

infix fun Int.percentOf(total: Int) = total * this / 100

fun main() {
    val price = Money(4_950)
    println(price + Money(50))
    println(price * 3)
    println(20 percentOf 300)       // infix: no dot or parentheses
}
```

</div>

| Expression | Function |
|---|---|
| `a + b`, `a - b`, `a * b` | `plus`, `minus`, `times` |
| `a[i]`, `a[i] = v` | `get`, `set` |
| `x in a` | `contains` |
| `a < b` | `compareTo` |

An **`infix`** function takes one parameter and can be called without a dot or parentheses, like `to` in `"a" to 1`. Use both features only where the meaning is obvious.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-string-extension" data-ex="string-extension" data-title="Write an extension function" data-hint="`split(&quot; &quot;)`, take `first()` of each word, uppercase it, and `joinToString(&quot;&quot;)`. Skip empty words with `filter { it.isNotEmpty() }`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestStringExtension {&#10;    @Test fun twoWords() { Assert.assertEquals(&quot;AK&quot;, &quot;akshat kacodia&quot;.initials()) }&#10;    @Test fun threeWords() { Assert.assertEquals(&quot;NSU&quot;, &quot;netaji subhas university&quot;.initials()) }&#10;}&#10;&#10;//sampleStart&#10;fun String.initials(): String {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="fun String.initials(): String =&#10;    split(&quot; &quot;).filter { it.isNotEmpty() }.joinToString(&quot;&quot;) { it.first().uppercase() }">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Write an extension function</h3>
<div class="kt-ex__task">

Write an extension function `String.initials()` that returns the first letter of each word, in uppercase. `"akshat kacodia".initials()` returns `"AK"`.

</div>
</div>

</section>
