---
title: Inheritance and Interfaces
tagline: Share behaviour between classes, and define contracts.
order: 14
stage: 3
minutes: 22
topics:
- Inheritance
- Overriding
- Abstract Classes
- Interfaces
- Polymorphism
- Any, equals and toString
optional: []
quiz:
- q: Why doesn't this compile?
  code: 'class Animal

    class Dog : Animal()

    '
  options:
  - Dog needs a constructor
  - Classes are final by default; Animal must be marked open
  - You must write extends
  - Animal needs a function
  answer: 1
  why: In Kotlin, a class can only be inherited from if it's open (or abstract).
- q: What does this print?
  code: "open class Shape {\n    open fun name() = \"shape\"\n}\nclass Circle : Shape() {\n    override fun name() = \"circle\"\n}\n\nfun main() {\n    val s: Shape = Circle()\n    println(s.name())\n}\n"
  options:
  - shape
  - circle
  - Shape
  - Compile error
  answer: 1
  why: The real object is a Circle, so its override runs, even through a Shape variable.
- q: How many interfaces can a class implement?
  options:
  - One
  - Two
  - As many as it likes
  - None, only abstract classes
  answer: 2
  why: A class extends at most one class but can implement any number of interfaces.
exercises:
- shapes-area
---


Inheritance lets one class build on another. Interfaces describe what a class can do without saying how.

## Inheritance
A **subclass** inherits the properties and functions of its **superclass** and can add its own. In Kotlin, classes are **closed (final) by default**; mark a class **`open`** to allow inheritance:

<div class="kt-code" data-output="Tata starts&#10;Beep!&#10;4">

```kotlin
open class Vehicle(val brand: String) {
    fun start() = println("$brand starts")
}

class Car(brand: String, val doors: Int) : Vehicle(brand) {
    fun honk() = println("Beep!")
}

fun main() {
    val car = Car("Tata", 4)
    car.start()          // inherited
    car.honk()           // its own
    println(car.doors)
}
```

</div>

- `: Vehicle(brand)` means "Car extends Vehicle", and calls Vehicle's constructor.
- A class can extend **only one** class.

Closed-by-default is deliberate: changing a class that others inherit from can break them, so you choose which classes are designed for it.

> [!TIP]
> Use inheritance for a true "is a" relationship: a `Car` **is a** `Vehicle`. If one class just **uses** another, give it a property of that type instead (composition). Deep inheritance trees are hard to change.

## Overriding
To change an inherited function in a subclass, the function must be **`open`**, and the subclass must say **`override`**:

<div class="kt-code" data-output="Rex says Woof&#10;Tom says Meow">

```kotlin
open class Animal(val name: String) {
    open fun sound() = "..."
    fun introduce() = println("$name says ${sound()}")
}

class Dog(name: String) : Animal(name) {
    override fun sound() = "Woof"
}

class Cat(name: String) : Animal(name) {
    override fun sound() = "Meow"
}

fun main() {
    Dog("Rex").introduce()
    Cat("Tom").introduce()
}
```

</div>

Use **`super`** to call the parent's version and add to it:

<div class="kt-code" data-output="[09:00] LOG: Started">

```kotlin
open class Logger {
    open fun log(msg: String) = println("LOG: $msg")
}

class TimedLogger : Logger() {
    override fun log(msg: String) {
        print("[09:00] ")
        super.log(msg)
    }
}

fun main() {
    TimedLogger().log("Started")
}
```

</div>

Properties can be overridden too (`open val` / `override val`). An `override` is itself open; write `final override` to stop further overriding.

## Abstract Classes
An **abstract class** can't be created directly. It's a partial blueprint: some members are implemented, others are left **abstract** for subclasses to fill in. Abstract classes and members are open automatically.

<div class="kt-code" data-output="Circle with area 3.14&#10;Square with area 9.00">

```kotlin
abstract class Shape(val name: String) {
    abstract fun area(): Double           // no body: subclasses must implement it

    fun describe() = println("$name with area ${"%.2f".format(area())}")
}

class Circle(val r: Double) : Shape("Circle") {
    override fun area() = Math.PI * r * r
}

class Square(val side: Double) : Shape("Square") {
    override fun area() = side * side
}

fun main() {
    // Shape("x")   // error: cannot create an instance of an abstract class
    Circle(1.0).describe()
    Square(3.0).describe()
}
```

</div>

## Interfaces
An **interface** is a contract: a list of functions and properties a class promises to provide. A class can implement **many** interfaces.

<div class="kt-code" data-output="Save clicked&#10;Ripple effect&#10;Focused with blue">

```kotlin
interface Clickable {
    fun click()
    fun showRipple() = println("Ripple effect")   // a default implementation
}

interface Focusable {
    val focusColor: String
    fun focus() = println("Focused with $focusColor")
}

class Button(val label: String) : Clickable, Focusable {
    override val focusColor = "blue"
    override fun click() = println("$label clicked")
}

fun main() {
    val b = Button("Save")
    b.click()
    b.showRipple()
    b.focus()
}
```

</div>

| | Abstract class | Interface |
|---|---|---|
| A class can have | one | many |
| Constructor and stored state | yes | no (properties are abstract or computed) |
| Use for | a shared base with common code and state | a capability: `Clickable`, `Comparable`, `Repository` |

In app architecture, interfaces are everywhere: a `UserRepository` interface with a real implementation for the app and a fake one for tests.

## Polymorphism
**Polymorphism** means one piece of code works with many types. A variable of a parent type (or interface) can hold any subclass, and calls run the **real object's** version:

<div class="kt-code" data-output="Paid ₹499 via UPI (asha@okbank)&#10;Paid ₹499 with card ending 4242">

```kotlin
interface PaymentMethod {
    fun pay(amount: Int): String
}

class Upi(val id: String) : PaymentMethod {
    override fun pay(amount: Int) = "Paid ₹$amount via UPI ($id)"
}

class Card(val last4: String) : PaymentMethod {
    override fun pay(amount: Int) = "Paid ₹$amount with card ending $last4"
}

fun checkout(method: PaymentMethod, amount: Int) {
    println(method.pay(amount))      // doesn't know or care which kind it is
}

fun main() {
    val methods: List<PaymentMethod> = listOf(Upi("asha@okbank"), Card("4242"))
    for (m in methods) checkout(m, 499)
}
```

</div>

`checkout` never changes when you add a new payment type. Check the actual type with `is` when you really need to ([Smart Casts](/learn/kotlin/null-safety#smart-casts)).

## Any, equals and toString
Every Kotlin class inherits from **`Any`**, which provides three functions you can override:

- `toString()`: the text shown when you print the object.
- `equals(other)`: what `==` uses.
- `hashCode()`: used by sets and map keys; must agree with `equals`.

<div class="kt-code" data-output="Point(1, 2)&#10;true&#10;1">

```kotlin
class Point(val x: Int, val y: Int) {
    override fun toString() = "Point($x, $y)"

    override fun equals(other: Any?): Boolean =
        other is Point && other.x == x && other.y == y

    override fun hashCode() = 31 * x + y
}

fun main() {
    val a = Point(1, 2)
    val b = Point(1, 2)
    println(a)
    println(a == b)
    println(setOf(a, b).size)
}
```

</div>

Without these overrides, `println` shows something like `Point@1b6d3586` and `==` checks whether it's the same object. Writing them by hand is tedious; a [data class](/learn/kotlin/special-classes#data-classes) generates all three for you.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-shapes-area" data-ex="shapes-area" data-title="Shapes with an interface" data-hint="`class Rectangle(val w: Double, val h: Double) : Shape { override fun area() = w * h }`. Then `shapes.sumOf { it.area() }`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;&#10;class TestShapesArea {&#10;    @Test fun rectangle() { Assert.assertEquals(6.0, Rectangle(2.0, 3.0).area(), 0.001) }&#10;    @Test fun circle() { Assert.assertEquals(Math.PI, Circle(1.0).area(), 0.001) }&#10;    @Test fun total() { Assert.assertEquals(6.0 + Math.PI, totalArea(listOf(Rectangle(2.0, 3.0), Circle(1.0))), 0.001) }&#10;}&#10;&#10;//sampleStart&#10;interface Shape {&#10;    fun area(): Double&#10;}&#10;&#10;class Rectangle(val w: Double, val h: Double) : Shape {&#10;    override fun area(): Double = TODO()&#10;}&#10;&#10;class Circle(val r: Double) : Shape {&#10;    override fun area(): Double = TODO()&#10;}&#10;&#10;fun totalArea(shapes: List&lt;Shape&gt;): Double = TODO()&#10;//sampleEnd" data-solution="interface Shape {&#10;    fun area(): Double&#10;}&#10;&#10;class Rectangle(val w: Double, val h: Double) : Shape {&#10;    override fun area(): Double = w * h&#10;}&#10;&#10;class Circle(val r: Double) : Shape {&#10;    override fun area(): Double = Math.PI * r * r&#10;}&#10;&#10;fun totalArea(shapes: List&lt;Shape&gt;): Double = shapes.sumOf { it.area() }">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Shapes with an interface</h3>
<div class="kt-ex__task">

Make `Rectangle` and `Circle` implement the `Shape` interface, then complete `totalArea(shapes)` so it adds up their areas.

</div>
</div>

</section>
