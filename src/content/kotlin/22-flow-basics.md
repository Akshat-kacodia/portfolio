---
title: Flow Basics
tagline: 'Streams of values over time: build them, transform them, collect them.'
order: 22
stage: 4
minutes: 24
topics:
- What a Flow Is
- Building Flows
- Collecting a Flow
- Transforming Flows
- Lifecycle Operators
- launchIn
optional: []
quiz:
- q: What does this print?
  code: "import kotlinx.coroutines.flow.*\nimport kotlinx.coroutines.runBlocking\n\nfun main() = runBlocking {\n    val numbers = flow {\n        println(\"Started\")\n        emit(1)\n        emit(2)\n    }\n    println(\"Created\")\n    numbers.collect { println(it) }\n}\n"
  options:
  - 'Started

    Created

    1

    2'
  - 'Created

    Started

    1

    2'
  - 'Created

    1

    2'
  - 'Started

    1

    2

    Created'
  answer: 1
  why: 'Flows are cold: the flow { } block only runs when collect is called.'
- q: Which of these is a terminal operator?
  options:
  - map
  - filter
  - onEach
  - toList
  answer: 3
  why: Terminal operators start the flow and are suspend functions. map, filter and onEach just describe more steps.
- q: What does this print?
  code: "import kotlinx.coroutines.flow.*\nimport kotlinx.coroutines.runBlocking\n\nfun main() = runBlocking {\n    val total = (1..5).asFlow()\n        .filter { it % 2 == 1 }\n        .map { it * it }\n        .reduce { a, b -> a + b }\n    println(total)\n}\n"
  options:
  - '15'
  - '35'
  - '9'
  - '25'
  answer: 1
  why: Odd numbers 1, 3, 5 squared are 1, 9, 25, which add up to 35.
exercises:
- flow-even-squares
---


A suspend function returns **one** value. A **Flow** returns **many values over time**: live search results, a download's progress, new chat messages, a database table that changes.

## What a Flow Is
| | Returns | When |
|---|---|---|
| a normal function | one value | now |
| a `suspend` function | one value | later |
| `List<T>` | many values | all at once, when ready |
| **`Flow<T>`** | many values | **one by one, as they're produced** |

<div class="kt-code" data-output="Got 3&#10;Got 2&#10;Got 1&#10;Lift off!">

```kotlin
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun countdown(): Flow<Int> = flow {
    for (i in 3 downTo 1) {
        delay(300)
        emit(i)             // send a value to whoever is collecting
    }
}

fun main() = runBlocking {
    countdown().collect { value ->
        println("Got $value")
    }
    println("Lift off!")
}
```

</div>

Each value is handled as soon as it's **emitted**, instead of waiting for the whole list. This style, where code reacts to a stream of values, is called **reactive programming**.

Flows are **cold**: the code inside `flow { }` doesn't run until someone **collects** it, and it runs again from the start for every new collector. Creating a flow is just describing it.

> [!NOTE]
> Flow is part of kotlinx.coroutines, so it builds on everything in the coroutines chapters: `collect` is a suspend function, and collecting stops when the coroutine is cancelled.

## Building Flows
<div class="kt-code" data-output="a b c &#10;10 20 30 &#10;tick 1&#10;tick 2&#10;tick 3">

```kotlin
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun main() = runBlocking {
    flowOf("a", "b", "c").collect { print("$it ") }      // fixed values
    println()

    listOf(10, 20, 30).asFlow().collect { print("$it ") }  // from a collection or range
    println()

    val ticks = flow {                                   // full control
        var n = 0
        while (n < 3) {
            emit("tick ${++n}")
            delay(200)
        }
    }
    ticks.collect { println(it) }
}
```

</div>

- **`flowOf(...)`**: from fixed values.
- **`.asFlow()`**: from a list, range or sequence.
- **`flow { emit(...) }`**: any logic you like, including suspend calls like network requests.

A common real pattern is polling, or wrapping a data source:

```kotlin
class PriceRepository(private val api: PriceApi) {
    fun livePrice(symbol: String): Flow<Double> = flow {
        while (true) {
            emit(api.fetchPrice(symbol))   // suspend call
            delay(5_000)
        }
    }
}
```

## Collecting a Flow
**Terminal operators** start the flow and consume its values. They're suspend functions, so they run inside a coroutine:

<div class="kt-code" data-output="Score: 40&#10;Score: 75&#10;Score: 90&#10;Score: 62&#10;[40, 75, 90, 62]&#10;40&#10;75&#10;3&#10;267&#10;74">

```kotlin
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun main() = runBlocking {
    val scores = flowOf(40, 75, 90, 62)

    scores.collect { println("Score: $it") }   // handle each value
    println(scores.toList())                   // gather all into a list
    println(scores.first())                    // first value, then stop
    println(scores.first { it > 70 })
    println(scores.count { it >= 60 })
    println(scores.reduce { a, b -> a + b })    // combine into one value
    println(scores.fold(100) { acc, s -> acc - s / 10 })
}
```

</div>

`first()` and `first { }` **cancel** the flow once they have their value, so the rest is never produced. `single()` expects exactly one value and throws otherwise.

## Transforming Flows
**Intermediate operators** return a new flow and run nothing until it's collected. Many have the same names as collection functions:

<div class="kt-code" data-output="Asha: Hi!&#10;Ravi: Lunch?&#10;Asha: See you">

```kotlin
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

data class Message(val from: String, val text: String)

fun main() = runBlocking {
    val inbox = flowOf(
        Message("Asha", "Hi!"),
        Message("Bot", "Your OTP is 4821"),
        Message("Ravi", "Lunch?"),
        Message("Ravi", "Lunch?"),
        Message("Asha", "See you"),
    )

    inbox
        .filter { it.from != "Bot" }
        .distinctUntilChanged()          // drop consecutive duplicates
        .map { "${it.from}: ${it.text}" }
        .take(3)                         // stop after 3
        .collect { println(it) }
}
```

</div>

| Operator | Does |
|---|---|
| `map { }`, `filter { }`, `take(n)`, `drop(n)` | like their list versions |
| `onEach { }` | runs an action for each value and passes it on |
| `distinctUntilChanged()` | skips a value equal to the previous one |
| `transform { emit(...) }` | emit zero, one or many values per input |
| `debounce(ms)` | waits for a pause, e.g. for a search box |

`transform` is the general tool; you can emit several values, or none, for each input:

<div class="kt-code" data-output="Starting job 1&#10;Job 1 is odd&#10;Starting job 2&#10;Starting job 3&#10;Job 3 is odd">

```kotlin
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun main() = runBlocking {
    (1..3).asFlow()
        .transform { n ->
            emit("Starting job $n")
            if (n % 2 == 1) emit("Job $n is odd")
        }
        .collect { println(it) }
}
```

</div>

## Lifecycle Operators
React to a flow starting, finishing or being empty, which is perfect for showing and hiding a loading spinner:

<div class="kt-code" data-output="Show spinner&#10;Note: Buy milk&#10;Note: Call Ravi&#10;Hide spinner&#10;No notes yet">

```kotlin
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun loadNotes(): Flow<String> = flow {
    delay(300)
    emit("Buy milk")
    emit("Call Ravi")
}

fun main() = runBlocking {
    loadNotes()
        .onStart { println("Show spinner") }
        .onEach { println("Note: $it") }
        .onCompletion { println("Hide spinner") }
        .collect()

    emptyFlow<String>()
        .onEmpty { emit("No notes yet") }
        .collect { println(it) }
}
```

</div>

- **`onStart`** runs before the first value (and can `emit` a placeholder).
- **`onCompletion`** runs when the flow finishes, fails or is cancelled. It receives the exception, or `null` on success.
- **`onEmpty`** runs if the flow completed without emitting anything.

## launchIn
`collect` suspends until the flow ends, so code after it waits. **`launchIn(scope)`** starts collecting in a **new coroutine** and returns a `Job` immediately. Put the handling in `onEach`:

<div class="kt-code" data-output="Collection started; this line doesn&#x27;t wait&#10;Notification 1&#10;Notification 2&#10;Notification 3&#10;All notifications handled">

```kotlin
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val notifications = flow {
        repeat(3) { emit("Notification ${it + 1}"); delay(200) }
    }

    val job = notifications
        .onEach { println(it) }
        .launchIn(this)           // collect in the background

    println("Collection started; this line doesn't wait")
    job.join()
    println("All notifications handled")
}
```

</div>

`flow.launchIn(scope)` is the same as `scope.launch { flow.collect() }`. In Android you'd use `launchIn(viewModelScope)`, so collection stops when the ViewModel is cleared.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-flow-even-squares" data-ex="flow-even-squares" data-title="Transform a flow" data-hint="Chain `filter { it % 2 == 0 }` and `map { it * it }` on the flow." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;import kotlinx.coroutines.flow.*&#10;import kotlinx.coroutines.runBlocking&#10;&#10;class TestFlowEvenSquares {&#10;    @Test fun squaresEvens() { Assert.assertEquals(listOf(4, 16, 36), runBlocking { evenSquares((1..6).asFlow()).toList() }) }&#10;    @Test fun noEvens() { Assert.assertEquals(listOf&lt;Int&gt;(), runBlocking { evenSquares(flowOf(1, 3)).toList() }) }&#10;}&#10;&#10;//sampleStart&#10;fun evenSquares(numbers: Flow&lt;Int&gt;): Flow&lt;Int&gt; {&#10;    TODO()&#10;}&#10;//sampleEnd" data-solution="import kotlinx.coroutines.flow.*&#10;import kotlinx.coroutines.runBlocking&#10;&#10;fun evenSquares(numbers: Flow&lt;Int&gt;): Flow&lt;Int&gt; = numbers.filter { it % 2 == 0 }.map { it * it }">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Transform a flow</h3>
<div class="kt-ex__task">

Complete `evenSquares(numbers)` so it returns a flow of the **squares of the even numbers** from the input flow, in order.

</div>
</div>

</section>
