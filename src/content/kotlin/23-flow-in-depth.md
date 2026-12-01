---
title: Flow in Depth
tagline: Errors, retries, threads, state and using flows in apps.
order: 23
stage: 4
minutes: 26
topics:
- Handling Errors with catch
- Exception Transparency
- retry
- flowOn
- Buffering and Latest Values
- Combining Flows
- StateFlow
- SharedFlow
- Flows in Android
optional:
- Buffering and Latest Values
- Flows in Android
quiz:
- q: What does this print?
  code: "import kotlinx.coroutines.flow.*\nimport kotlinx.coroutines.runBlocking\n\nfun main() = runBlocking {\n    flow {\n        emit(1)\n        throw IllegalStateException(\"Boom\")\n    }\n        .catch { emit(-1) }\n        .collect { println(it) }\n}\n"
  options:
  - '1'
  - '1

    -1'
  - '-1'
  - It crashes
  answer: 1
  why: 1 is emitted normally; catch handles the exception from upstream and emits -1 instead.
- q: Which operator changes the thread the upstream flow runs on?
  options:
  - withContext inside flow { }
  - flowOn
  - launchIn
  - buffer
  answer: 1
  why: Calling withContext inside flow { } to emit is not allowed; flowOn is the correct way.
- q: How is StateFlow different from a regular Flow?
  options:
  - It can't be collected
  - It always has a current value, and collectors get the latest value immediately
  - It's cold
  - It only works on Android
  answer: 1
  why: StateFlow is a hot flow that holds state; it's the usual way a ViewModel exposes UI state.
exercises:
- flow-catch-fallback
- stateflow-counter
---


## Handling Errors with catch
The **`catch`** operator handles exceptions thrown **upstream** (before it in the chain). Inside, you can log, emit a fallback value, or rethrow:

<div class="kt-code" data-output="₹100&#10;₹105&#10;Error: Connection lost&#10;Showing last known price&#10;App still running">

```kotlin
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun prices(): Flow<Int> = flow {
    emit(100)
    emit(105)
    throw RuntimeException("Connection lost")
}

fun main() = runBlocking {
    prices()
        .map { "₹$it" }
        .catch { e ->
            println("Error: ${e.message}")
            emit("Showing last known price")
        }
        .collect { println(it) }
    println("App still running")
}
```

</div>

`catch` only sees exceptions from **above** it. An error inside the `collect { }` block below it isn't caught. To handle those too, move the work into `onEach` before `catch` and call `collect()` with no block:

<div class="kt-code" data-output="24&#10;Bad value: For input string: &quot;x&quot;">

```kotlin
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun main() = runBlocking {
    flowOf("12", "x", "7")
        .onEach { println(it.toInt() * 2) }   // throws on "x"
        .catch { println("Bad value: ${it.message}") }
        .collect()
}
```

</div>

## Exception Transparency
A flow must never **hide** an exception from its collector. That rule, **exception transparency**, means you must not wrap `emit()` in your own `try`/`catch` inside `flow { }`: an error thrown by the collector would be swallowed by the producer.

```kotlin
// ✗ Don't: catches errors from the collector too, and breaks the rules
val bad = flow {
    try {
        emit(1)
    } catch (e: Exception) {
        emit(-1)        // IllegalStateException: Flow exception transparency is violated
    }
}

// ✓ Do: let errors travel downstream and handle them with catch
val good = flow { emit(1) }.catch { emit(-1) }
```

A `try`/`catch` around your **own** risky calls inside `flow { }`, like a network request, is fine, as long as `emit` itself isn't inside the `try`.

## retry
**`retry(n)`** re-collects the flow from the start when an exception occurs, up to `n` times. A condition decides which errors are worth retrying:

<div class="kt-code" data-output="Attempt 1&#10;Attempt 2&#10;Attempt 3&#10;Today&#x27;s headlines">

```kotlin
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking
import java.io.IOException

var attempts = 0

fun fetchNews(): Flow<String> = flow {
    attempts++
    println("Attempt $attempts")
    if (attempts < 3) throw IOException("Network down")
    emit("Today's headlines")
}

fun main() = runBlocking {
    fetchNews()
        .retry(retries = 3) { e ->
            (e is IOException).also { if (it) delay(200) }   // wait, then retry network errors only
        }
        .catch { emit("Couldn't load news") }
        .collect { println(it) }
}
```

</div>

`retryWhen { cause, attempt -> }` gives you the attempt number too, which is handy for increasing the delay each time (exponential backoff).

## flowOn
A flow runs in the coroutine that collects it. To run the **producing** part on another dispatcher, such as reading a database on `IO`, use **`flowOn`**. It affects everything **above** it:

<div class="kt-code" data-output="Producing on DefaultDispatcher&#10;Mapping on DefaultDispatcher&#10;Collecting &#x27;ROW 1&#x27; on main">

```kotlin
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun thread() = Thread.currentThread().name.substringBefore("-worker")

fun main() = runBlocking {
    flow {
        println("Producing on ${thread()}")
        emit("row 1")
    }
        .map { println("Mapping on ${thread()}"); it.uppercase() }
        .flowOn(Dispatchers.IO)                 // everything above runs on IO
        .collect { println("Collecting '$it' on ${thread()}") }
}
```

</div>

> [!WARNING]
> Don't call `withContext` around `emit` inside `flow { }`; it throws an error. `flowOn` is the correct tool.

## Buffering and Latest Values
By default the producer waits while the collector handles each value. When both sides are slow, these operators help:

- **`buffer()`**: the producer keeps going while the collector works, so the two overlap.
- **`conflate()`**: if the collector is busy, intermediate values are dropped; it gets the newest.
- **`collectLatest { }`**: when a new value arrives, the work for the previous one is **cancelled**.

<div class="kt-code" data-output="Results for &#x27;kotlin&#x27;">

```kotlin
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun main() = runBlocking {
    val typing = flow {
        for (query in listOf("k", "ko", "kot", "kotlin")) {
            emit(query)
            delay(100)              // the user types quickly
        }
    }

    typing.collectLatest { query ->
        delay(250)                  // a search that takes 250 ms
        println("Results for '$query'")
    }
}
```

</div>

Only the last query's search finishes; the earlier ones were cancelled as soon as the user typed more. `collectLatest` is ideal for search boxes. With UI state, a slow screen usually only needs the latest value, which is what `conflate()` gives you.

## Combining Flows
- **`zip`** pairs values one-to-one: first with first, second with second.
- **`combine`** emits whenever **either** flow emits, using the latest value of each.

<div class="kt-code" data-output="Asha: 90&#10;Ravi: 75&#10;Zoya: 88&#10;search=&#x27;kot&#x27;, favourites=false">

```kotlin
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.runBlocking

fun main() = runBlocking {
    val names = flowOf("Asha", "Ravi", "Zoya")
    val scores = flowOf(90, 75, 88)
    names.zip(scores) { n, s -> "$n: $s" }.collect { println(it) }

    val query = MutableStateFlow("kot")
    val onlyFavourites = MutableStateFlow(false)
    val filter = combine(query, onlyFavourites) { q, fav -> "search='$q', favourites=$fav" }
    println(filter.first())
}
```

</div>

`combine` is how a screen merges several inputs, like a search query, a filter toggle and the data itself, into one UI state.

## StateFlow
A **`StateFlow`** holds **one current value**. Collectors immediately get the current value, then every new one. It's **hot**: it exists and keeps its value whether or not anyone is collecting.

<div class="kt-code" data-output="Screen shows 0&#10;Screen shows 1&#10;Screen shows 2&#10;Current value: 2">

```kotlin
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

class CounterViewModel {
    private val _count = MutableStateFlow(0)       // private and mutable
    val count: StateFlow<Int> = _count.asStateFlow() // public and read-only

    fun increment() = _count.update { it + 1 }
}

fun main() = runBlocking {
    val vm = CounterViewModel()
    val ui = launch {
        vm.count.collect { println("Screen shows $it") }
    }
    delay(100)
    vm.increment(); delay(100)
    vm.increment(); delay(100)
    println("Current value: ${vm.count.value}")
    ui.cancel()
}
```

</div>

Key facts:

- It always has a value: read it any time with `.value`.
- Setting the same value again doesn't emit (it's `distinctUntilChanged` built in).
- `update { }` changes the value safely even when several coroutines update at once.
- The private `MutableStateFlow` + public `StateFlow` pattern stops the UI from changing state directly.

This is the standard way a ViewModel exposes UI state to Jetpack Compose or Views. Turn any cold flow into one with `stateIn(scope, SharingStarted.WhileSubscribed(5_000), initialValue)`.

## SharedFlow
A **`SharedFlow`** broadcasts values to **all** current collectors, with no "current value". Use it for **events** that should happen once, like showing a toast or navigating:

<div class="kt-code" data-output="Screen A got: Payment successful&#10;Logger got: Payment successful&#10;Screen A got: Navigate to receipt&#10;Logger got: Navigate to receipt">

```kotlin
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val events = MutableSharedFlow<String>()

    val screenA = launch { events.collect { println("Screen A got: $it") } }
    val logger = launch { events.collect { println("Logger got: $it") } }
    delay(100)                     // let both start collecting

    events.emit("Payment successful")
    events.emit("Navigate to receipt")
    delay(100)
    screenA.cancel(); logger.cancel()
}
```

</div>

| | StateFlow | SharedFlow |
|---|---|---|
| Has a current value | yes (`.value`) | no |
| New collector receives | the latest value immediately | only values emitted after it starts (unless `replay` is set) |
| Repeated equal values | skipped | delivered |
| Use for | **state**: what the screen shows | **events**: one-time actions |

## Flows in Android
On Android, collect flows in a way that **stops when the screen isn't visible**, so you don't waste work or update a hidden UI.

In **Jetpack Compose**:

```kotlin
@Composable
fun CounterScreen(viewModel: CounterViewModel) {
    val count by viewModel.count.collectAsStateWithLifecycle()
    Text("Count: $count")
}
```

In a **Fragment or Activity** with Views:

```kotlin
viewLifecycleOwner.lifecycleScope.launch {
    viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
        viewModel.count.collect { binding.counter.text = it.toString() }
    }
}
```

In older code you'll also see **`asLiveData()`**, which turns a Flow into `LiveData` for screens built around LiveData observers:

```kotlin
val countLiveData: LiveData<Int> = repository.countFlow().asLiveData()
```

New code should prefer StateFlow with the lifecycle-aware collection above.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-flow-catch-fallback" data-ex="flow-catch-fallback" data-title="Recover from a failing flow" data-hint="`riskyNumbers().catch { emit(0) }`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;import kotlinx.coroutines.flow.*&#10;import kotlinx.coroutines.runBlocking&#10;&#10;class TestFlowCatchFallback {&#10;    @Test fun recovers() { Assert.assertEquals(listOf(1, 2, 0), runBlocking { safeNumbers().toList() }) }&#10;}&#10;&#10;//sampleStart&#10;fun riskyNumbers(): Flow&lt;Int&gt; = flow {&#10;    emit(1)&#10;    emit(2)&#10;    throw IllegalStateException(&quot;Sensor disconnected&quot;)&#10;}&#10;&#10;fun safeNumbers(): Flow&lt;Int&gt; = riskyNumbers()&#10;//sampleEnd" data-solution="import kotlinx.coroutines.flow.*&#10;import kotlinx.coroutines.runBlocking&#10;&#10;fun riskyNumbers(): Flow&lt;Int&gt; = flow {&#10;    emit(1)&#10;    emit(2)&#10;    throw IllegalStateException(&quot;Sensor disconnected&quot;)&#10;}&#10;&#10;fun safeNumbers(): Flow&lt;Int&gt; = riskyNumbers().catch { emit(0) }">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Recover from a failing flow</h3>
<div class="kt-ex__task">

`riskyNumbers()` emits `1` and `2`, then throws. Complete `safeNumbers()` so it returns a flow that emits `1`, `2`, then `0` instead of failing.

</div>
</div>

<div class="kt-ex" id="ex-stateflow-counter" data-ex="stateflow-counter" data-title="Expose state with StateFlow" data-hint="Keep a `private val _likes = MutableStateFlow(0)` and expose `val likes: StateFlow&lt;Int&gt; = _likes.asStateFlow()`. Use `_likes.update { it + 1 }` and `_likes.value = 0`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;import kotlinx.coroutines.flow.*&#10;&#10;class TestStateflowCounter {&#10;    @Test fun startsAtZero() { Assert.assertEquals(0, LikeCounter().likes.value) }&#10;    @Test fun likesAdd() { val c = LikeCounter(); c.like(); c.like(); Assert.assertEquals(2, c.likes.value) }&#10;    @Test fun resets() { val c = LikeCounter(); c.like(); c.reset(); Assert.assertEquals(0, c.likes.value) }&#10;}&#10;&#10;//sampleStart&#10;class LikeCounter {&#10;    val likes: StateFlow&lt;Int&gt; = TODO()&#10;&#10;    fun like() {&#10;        TODO()&#10;    }&#10;&#10;    fun reset() {&#10;        TODO()&#10;    }&#10;}&#10;//sampleEnd" data-solution="import kotlinx.coroutines.flow.*&#10;&#10;class LikeCounter {&#10;    private val _likes = MutableStateFlow(0)&#10;    val likes: StateFlow&lt;Int&gt; = _likes.asStateFlow()&#10;&#10;    fun like() {&#10;        _likes.update { it + 1 }&#10;    }&#10;&#10;    fun reset() {&#10;        _likes.value = 0&#10;    }&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Expose state with StateFlow</h3>
<div class="kt-ex__task">

Complete `LikeCounter`. It should expose a read-only `likes: StateFlow<Int>` starting at 0. `like()` adds one and `reset()` sets it back to 0.

</div>
</div>

</section>
