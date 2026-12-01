---
title: Classes and Objects
tagline: Define your own types with properties, constructors and behaviour.
order: 13
stage: 3
minutes: 24
topics:
- Classes and Objects
- Primary Constructor
- init Blocks
- Secondary Constructors
- Getters and Setters
- lateinit
- Lazy Properties
optional:
- Secondary Constructors
quiz:
- q: What does this print?
  code: "class Counter(start: Int) {\n    var value = start\n    init { value *= 10 }\n}\n\nfun main() {\n    println(Counter(3).value)\n}\n"
  options:
  - '3'
  - '30'
  - '0'
  - Compile error
  answer: 1
  why: Property initialisers and init blocks run in order when the object is created.
- q: 'What''s the difference between class User(name: String) and class User(val name: String)?'
  options:
  - None
  - With val, name becomes a property you can read from outside
  - With val, name can be changed
  - Without val it won't compile
  answer: 1
  why: Without val/var it's just a constructor parameter, usable only during initialisation.
- q: What does this print?
  code: "class Config {\n    val value: String by lazy {\n        println(\"Loading\")\n        \"ready\"\n    }\n}\n\nfun main() {\n    val c = Config()\n    println(c.value)\n    println(c.value)\n}\n"
  options:
  - 'Loading

    ready

    ready'
  - 'Loading

    ready

    Loading

    ready'
  - 'ready

    ready'
  - 'Loading

    Loading

    ready'
  answer: 0
  why: A lazy value is computed once, on first access, and remembered.
exercises:
- bank-account
- temperature-getter
---


A **class** is a blueprint; an **object** (or instance) is a thing built from it. `String` and `List` are classes; now you'll write your own.

## Classes and Objects
A class groups **properties** (data) and **functions** (behaviour):

<div class="kt-code" data-output="Rex says woof!&#10;Bruno says woof!">

```kotlin
class Dog {
    var name = "Unnamed"
    var age = 0

    fun bark() {
        println("$name says woof!")
    }
}

fun main() {
    val rex = Dog()          // create an object; no "new" keyword in Kotlin
    rex.name = "Rex"
    rex.age = 3
    rex.bark()

    val bruno = Dog()
    bruno.name = "Bruno"
    bruno.bark()             // each object has its own values
}
```

</div>

Class names start with a capital letter (`Dog`, `BankAccount`). Functions inside a class are called **member functions** or methods, and they can use the class's properties directly.

## Primary Constructor
Setting properties one by one after creating an object is clumsy. The **primary constructor**, in parentheses after the class name, takes values at creation time. Mark parameters with `val` or `var` to turn them straight into properties:

<div class="kt-code" data-output="Asha&#10;true&#10;false">

```kotlin
class Student(val name: String, var marks: Int) {
    fun hasPassed() = marks >= 40
}

fun main() {
    val s = Student("Asha", 72)
    println(s.name)
    println(s.hasPassed())
    s.marks = 35
    println(s.hasPassed())
}
```

</div>

- `val` → a read-only property.
- `var` → a property that can be changed.
- No `val`/`var` → just a parameter, available only while the object is being set up.

Constructor parameters can have **default values**, and callers can use **named arguments**, exactly like functions:

<div class="kt-code" data-output="Medium true []&#10;Large true [Olives]">

```kotlin
class Pizza(val size: String = "Medium", val cheese: Boolean = true, val toppings: List<String> = emptyList())

fun main() {
    val a = Pizza()
    val b = Pizza(size = "Large", toppings = listOf("Olives"))
    println("${a.size} ${a.cheese} ${a.toppings}")
    println("${b.size} ${b.cheese} ${b.toppings}")
}
```

</div>

## init Blocks
An **`init` block** runs code when an object is created: validation, logging, or computing values. Property initialisers and `init` blocks run **from top to bottom**:

<div class="kt-code" data-output="Account for Ravi opened with ₹500&#10;750">

```kotlin
class BankAccount(val owner: String, initialDeposit: Int) {
    var balance = 0
        private set

    init {
        require(initialDeposit >= 0) { "Deposit can't be negative" }
        balance = initialDeposit
        println("Account for $owner opened with ₹$balance")
    }

    fun deposit(amount: Int) {
        balance += amount
    }
}

fun main() {
    val acc = BankAccount("Ravi", 500)
    acc.deposit(250)
    println(acc.balance)
}
```

</div>

> [!WARNING]
> An `init` block can only safely use properties declared **above** it. Properties declared below haven't been set yet when it runs.

`private set` means the property can be read from anywhere but only changed inside the class. More on that in [Getters and Setters](#getters-and-setters).

## Secondary Constructors
A class can have extra constructors with the `constructor` keyword. Each must call the primary constructor with `this(...)`:

<div class="kt-code" data-output="25.0&#10;Converted from 212°F&#10;100.0">

```kotlin
class Temperature(val celsius: Double) {
    constructor(fahrenheit: Int) : this((fahrenheit - 32) / 1.8) {
        println("Converted from $fahrenheit°F")
    }
}

fun main() {
    println(Temperature(25.0).celsius)
    println(Temperature(212).celsius)
}
```

</div>

In Kotlin you rarely need them: **default parameter values** cover most cases. You'll mainly see secondary constructors when extending Java classes, such as Android's custom `View`s.

## Getters and Setters
Every property has a **getter** (and a `var` also has a **setter**) generated for you. You can write your own to compute values or check new ones:

<div class="kt-code" data-output="20&#10;[Sana Khan] 0">

```kotlin
class Rectangle(val width: Int, val height: Int) {
    val area: Int
        get() = width * height        // computed every time it's read
}

class User(name: String) {
    var name: String = name
        set(value) {
            field = value.trim()     // `field` is the stored value
        }

    var age: Int = 0
        set(value) {
            if (value >= 0) field = value   // ignore invalid ages
        }
}

fun main() {
    println(Rectangle(4, 5).area)

    val u = User("Sana")
    u.name = "   Sana Khan  "
    u.age = -3
    println("[${u.name}] ${u.age}")
}
```

</div>

Inside a custom accessor, **`field`** is the actual stored value (the *backing field*). Writing `name = value` inside the setter would call the setter again, forever.

Restrict who can change a property with a private setter:

<div class="kt-code" data-output="10">

```kotlin
class Score {
    var points = 0
        private set           // readable outside, changeable only inside

    fun add(n: Int) { points += n }
}

fun main() {
    val s = Score()
    s.add(10)
    println(s.points)
    // s.points = 99   // error: the setter is private
}
```

</div>

## lateinit
Sometimes a property can't get its value in the constructor but will definitely be set before use, for example a view in an Android `Activity`, or something injected by a framework. **`lateinit var`** lets you declare it without a value:

<div class="kt-code" data-output="Not set up yet&#10;Showing Home">

```kotlin
class Screen {
    lateinit var title: String

    fun setup() {
        title = "Home"
    }

    fun show() {
        if (::title.isInitialized) println("Showing $title")
        else println("Not set up yet")
    }
}

fun main() {
    val s = Screen()
    s.show()
    s.setup()
    s.show()
}
```

</div>

Rules: only on `var`, only for non-null types, and not for primitive types like `Int` or `Boolean`. Reading it before it's set throws an `UninitializedPropertyAccessException`.

## Lazy Properties
**`by lazy { }`** computes a `val` the **first time** it's read, then remembers the result. Use it for values that are expensive to create or not always needed:

<div class="kt-code" data-output="Report created&#10;(computing summary...)&#10;Total 30 from 3 rows&#10;Total 30 from 3 rows">

```kotlin
class Report(private val rows: List<Int>) {
    val summary: String by lazy {
        println("(computing summary...)")
        "Total ${rows.sum()} from ${rows.size} rows"
    }
}

fun main() {
    val r = Report(listOf(5, 10, 15))
    println("Report created")
    println(r.summary)
    println(r.summary)   // not computed again
}
```

</div>

| | `lateinit var` | `by lazy` |
|---|---|---|
| Kind | `var` | `val` |
| Who sets it | your code, later | the lambda, on first read |
| Typical use | set by setup code or a framework | expensive, maybe-unused values |

`lazy` is thread-safe by default: even if several threads read it at once, the block runs only once. It's an example of a [delegated property](/learn/kotlin/extensions-and-delegation#delegated-properties).

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-bank-account" data-ex="bank-account" data-title="A bank account class" data-hint="Inside `withdraw`, check `amount &gt; balance` first. `balance` already has a `private set`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestBankAccount {&#10;    @Test fun depositAdds() { val a = Account(&quot;Asha&quot;); a.deposit(100); Assert.assertEquals(100, a.balance) }&#10;    @Test fun withdrawWorks() { val a = Account(&quot;Asha&quot;); a.deposit(100); Assert.assertTrue(a.withdraw(30)); Assert.assertEquals(70, a.balance) }&#10;    @Test fun cannotOverdraw() { val a = Account(&quot;Asha&quot;); a.deposit(50); Assert.assertFalse(a.withdraw(80)); Assert.assertEquals(50, a.balance) }&#10;}&#10;&#10;//sampleStart&#10;class Account(val owner: String) {&#10;    var balance = 0&#10;        private set&#10;&#10;    fun deposit(amount: Int) {&#10;        TODO()&#10;    }&#10;&#10;    fun withdraw(amount: Int): Boolean {&#10;        TODO()&#10;    }&#10;}&#10;//sampleEnd" data-solution="class Account(val owner: String) {&#10;    var balance = 0&#10;        private set&#10;&#10;    fun deposit(amount: Int) {&#10;        balance += amount&#10;    }&#10;&#10;    fun withdraw(amount: Int): Boolean {&#10;        if (amount &gt; balance) return false&#10;        balance -= amount&#10;        return true&#10;    }&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">A bank account class</h3>
<div class="kt-ex__task">

Complete the `Account` class. `deposit` adds money, `withdraw` removes it and returns `true`, but if there isn't enough money it changes nothing and returns `false`. `balance` must not be settable from outside.

</div>
</div>

<div class="kt-ex" id="ex-temperature-getter" data-ex="temperature-getter" data-title="A computed property" data-hint="`val fahrenheit: Double get() = celsius * 9 / 5 + 32`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestTemperatureGetter {&#10;    @Test fun boiling() { Assert.assertEquals(212.0, Temperature(100.0).fahrenheit, 0.001) }&#10;    @Test fun freezing() { Assert.assertEquals(32.0, Temperature(0.0).fahrenheit, 0.001) }&#10;}&#10;&#10;//sampleStart&#10;class Temperature(val celsius: Double) {&#10;    // add the fahrenheit property here&#10;}&#10;//sampleEnd" data-solution="class Temperature(val celsius: Double) {&#10;    val fahrenheit: Double&#10;        get() = celsius * 9 / 5 + 32&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">A computed property</h3>
<div class="kt-ex__task">

Add a computed property `fahrenheit` to `Temperature` that converts `celsius` using `celsius * 9 / 5 + 32`.

</div>
</div>

</section>
