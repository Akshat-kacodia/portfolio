---
title: Coroutines in Depth
tagline: Threads, cancellation, timeouts and errors.
order: 21
stage: 4
minutes: 26
topics:
- Dispatchers
- withContext
- Sequential, Concurrent and Lazy
- Cancellation
- Timeouts
- Exception Handling
- Coroutines in Android
optional:
- Coroutines in Android
quiz:
- q: Which dispatcher is meant for network and disk work?
  options:
  - Dispatchers.Main
  - Dispatchers.IO
  - Dispatchers.Default
  - Dispatchers.Unconfined
  answer: 1
  why: IO has a large pool for waiting on files and networks. Default is for CPU-heavy work like sorting or parsing.
- q: What does this print?
  code: "import kotlinx.coroutines.*\n\nfun main() = runBlocking {\n    val result = withTimeoutOrNull(300) {\n        delay(1000)\n        \"done\"\n    }\n    println(result)\n}\n"
  options:
  - done
  - 'null'
  - It throws TimeoutCancellationException
  - Nothing
  answer: 1
  why: The block took too long, so withTimeoutOrNull cancels it and returns null.
- q: 'Why doesn''t this loop stop when the job is cancelled: while (i < 5) { if (System.currentTimeMillis() >= next) { ... } }?'
  options:
  - 'Cancellation is cooperative: the loop never suspends or checks isActive'
  - The job wasn't started
  - Loops can't be cancelled
  - cancel() only works with async
  answer: 0
  why: Check isActive, call ensureActive(), or use a suspending function like delay() inside long loops.
exercises:
- timeout-fallback
---


## Dispatchers
A **dispatcher** decides **which thread(s)** a coroutine runs on.

| Dispatcher | Runs on | Use for |
|---|---|---|
| `Dispatchers.Main` | the UI thread (Android, desktop) | updating the UI |
| `Dispatchers.IO` | a large shared pool | network, files, databases |
| `Dispatchers.Default` | a pool sized to your CPU cores | heavy computation: sorting, parsing JSON, image work |

<div class="kt-code" data-output="runBlocking runs on: main&#10;Default runs on: DefaultDispatcher&#10;IO runs on: DefaultDispatcher">

```kotlin
import kotlinx.coroutines.*

fun threadName() = Thread.currentThread().name.substringBefore("-worker")

fun main() = runBlocking {
    println("runBlocking runs on: ${threadName()}")
    launch(Dispatchers.Default) {
        println("Default runs on: ${threadName()}")
    }.join()
    launch(Dispatchers.IO) {
        println("IO runs on: ${threadName()}")
    }.join()
}
```

</div>

`Dispatchers.IO` and `Dispatchers.Default` share threads, which is why both show `DefaultDispatcher`. `Dispatchers.Main` exists only where there's a UI thread, such as Android.

## withContext
**`withContext(dispatcher) { }`** runs a block on another dispatcher, **suspends** until it's done, then returns its result and continues on the original thread. It's the standard way to move work off the main thread:

<div class="kt-code" data-output="Report with 120 rows has 4 words">

```kotlin
import kotlinx.coroutines.*

suspend fun loadReport(): String = withContext(Dispatchers.IO) {
    delay(500)                              // pretend: read a file
    "Report with 120 rows"
}

suspend fun countWords(text: String): Int = withContext(Dispatchers.Default) {
    text.split(" ").size                    // pretend: heavy work
}

fun main() = runBlocking {
    val report = loadReport()
    val words = countWords(report)
    println("$report has $words words")
}
```

</div>

A good rule: **suspend functions should be safe to call from the main thread.** If a function does blocking or heavy work, it switches dispatcher itself with `withContext`, so callers never have to think about it.

## Sequential, Concurrent and Lazy
Suspend calls run **sequentially** by default, one after another. Use `async` when independent calls can run at the same time:

<div class="kt-code" data-output="Sequential: 42&#10;…took about 2 seconds&#10;Concurrent: 42&#10;…took about 1 second">

```kotlin
import kotlinx.coroutines.*
import kotlin.system.measureTimeMillis

suspend fun stepOne(): Int { delay(1000); return 13 }
suspend fun stepTwo(): Int { delay(1000); return 29 }

fun main() = runBlocking {
    val sequential = measureTimeMillis {
        println("Sequential: ${stepOne() + stepTwo()}")
    }
    println("…took about ${sequential / 1000} seconds")

    val concurrent = measureTimeMillis {
        val a = async { stepOne() }
        val b = async { stepTwo() }
        println("Concurrent: ${a.await() + b.await()}")
    }
    println("…took about ${concurrent / 1000} second")
}
```

</div>

Stay sequential when the second call needs the first one's result, like fetching a user and then that user's orders.

`async(start = CoroutineStart.LAZY)` creates a coroutine that only starts when you call `start()` or `await()`. Useful when you may not need the value at all:

<div class="kt-code" data-output="Computing...&#10;Result: 42">

```kotlin
import kotlinx.coroutines.*

fun main() = runBlocking {
    val expensive = async(start = CoroutineStart.LAZY) {
        println("Computing...")
        42
    }
    val needIt = true
    if (needIt) println("Result: ${expensive.await()}")
    else expensive.cancel()
}
```

</div>

## Cancellation
Users leave screens and cancel downloads, so coroutines must stop cleanly. `job.cancel()` requests cancellation; `cancelAndJoin()` also waits until it has stopped.

<div class="kt-code" data-output="Working on item 0&#10;Working on item 1&#10;Working on item 2&#10;User pressed cancel&#10;Cleaning up&#10;Stopped">

```kotlin
import kotlinx.coroutines.*

fun main() = runBlocking {
    val job = launch {
        try {
            repeat(1000) { i ->
                println("Working on item $i")
                delay(500)
            }
        } finally {
            println("Cleaning up")       // runs on cancellation too
        }
    }
    delay(1300)
    println("User pressed cancel")
    job.cancelAndJoin()
    println("Stopped")
}
```

</div>

Cancellation is **cooperative**: a coroutine stops at the next suspension point (like `delay`) or when it checks for cancellation. A loop that never suspends ignores `cancel()` unless it checks `isActive` or calls `ensureActive()`:

<div class="kt-code" data-output="Counting stopped&#10;Done">

```kotlin
import kotlinx.coroutines.*

fun main() = runBlocking {
    val job = launch(Dispatchers.Default) {
        var count = 0L
        while (isActive) {          // check on every round
            count++
        }
        println("Counting stopped")
    }
    delay(200)
    job.cancelAndJoin()
    println("Done")
}
```

</div>

> [!WARNING]
> Cancellation is delivered as a `CancellationException`. If you catch every `Exception` inside a coroutine, rethrow `CancellationException`, or the coroutine won't stop.

## Timeouts
<div class="kt-code" data-output="Request timed out&#10;withTimeout threw: Timed out waiting for 500 ms">

```kotlin
import kotlinx.coroutines.*

suspend fun slowServer(): String {
    delay(2000)
    return "data"
}

fun main(): Unit = runBlocking {
    val result = withTimeoutOrNull(500) { slowServer() }
    println(result ?: "Request timed out")

    try {
        withTimeout(500) { slowServer() }
    } catch (e: TimeoutCancellationException) {
        println("withTimeout threw: ${e.message}")
    }
}
```

</div>

- **`withTimeoutOrNull(ms)`** returns `null` if the time runs out. Usually the most convenient.
- **`withTimeout(ms)`** throws a `TimeoutCancellationException`.

## Exception Handling
Handle errors where they happen with `try`/`catch`, around the suspend call:

<div class="kt-code" data-output="Fallback (Server error 500)">

```kotlin
import kotlinx.coroutines.*

suspend fun fetchData(fail: Boolean): String {
    delay(100)
    if (fail) throw IllegalStateException("Server error 500")
    return "Data"
}

fun main() = runBlocking {
    val result = try {
        fetchData(fail = true)
    } catch (e: IllegalStateException) {
        "Fallback (${e.message})"
    }
    println(result)
}
```

</div>

How an **uncaught** exception travels depends on the builder:

- In **`launch`**, it goes straight to the parent and cancels it, along with the parent's other children.
- In **`async`**, it's thrown when you call **`await()`**, so wrap `await()` in `try`.

To stop one child's failure from cancelling its siblings, use a **supervisor**:

<div class="kt-code" data-output="No photos&#10;12 posts">

```kotlin
import kotlinx.coroutines.*

fun main(): Unit = runBlocking {
    supervisorScope {
        val photos = async<String> { delay(100); throw RuntimeException("Photos failed") }
        val posts = async { delay(200); "12 posts" }

        val p = try { photos.await() } catch (e: RuntimeException) { "No photos" }
        println(p)
        println(posts.await())          // still runs: siblings aren't cancelled
    }
}
```

</div>

A **`CoroutineExceptionHandler`** is a last-resort handler for uncaught exceptions in `launch`, typically used for logging:

<div class="kt-code" data-output="Logged: Bad input&#10;App keeps running">

```kotlin
import kotlinx.coroutines.*

fun main() = runBlocking {
    val handler = CoroutineExceptionHandler { _, e -> println("Logged: ${e.message}") }
    val scope = CoroutineScope(SupervisorJob() + handler)
    scope.launch { throw IllegalArgumentException("Bad input") }.join()
    println("App keeps running")
}
```

</div>

## Coroutines in Android
On Android you don't create scopes by hand. Lifecycle-aware scopes cancel their coroutines automatically:

| Scope | Cancelled when |
|---|---|
| `viewModelScope` | the `ViewModel` is cleared (user left the screen for good) |
| `lifecycleScope` | the `Activity` or `Fragment` is destroyed |
| `rememberCoroutineScope()` (Compose) | the composable leaves the screen |

```kotlin
class ProfileViewModel(private val repo: UserRepository) : ViewModel() {
    var name by mutableStateOf("")
        private set

    fun load() {
        viewModelScope.launch {                 // runs on Dispatchers.Main
            name = try {
                repo.fetchName()                // suspend; repo switches to IO itself
            } catch (e: IOException) {
                "Couldn't load"
            }
        }
    }
}
```

The pattern: start coroutines in the ViewModel, keep suspend functions main-safe with `withContext(Dispatchers.IO)` in the repository, and update UI state on the main thread.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-timeout-fallback" data-ex="timeout-fallback" data-title="Give up after a timeout" data-hint="`withTimeoutOrNull(300) { slowFetch() } ?: &quot;cached&quot;`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;import kotlinx.coroutines.*&#10;&#10;class TestTimeoutFallback {&#10;    @Test fun fallsBack() { Assert.assertEquals(&quot;cached&quot;, runBlocking { loadOrFallback() }) }&#10;}&#10;&#10;//sampleStart&#10;suspend fun slowFetch(): String {&#10;    delay(1000)&#10;    return &quot;fresh&quot;&#10;}&#10;&#10;suspend fun loadOrFallback(): String {&#10;    return slowFetch()&#10;}&#10;//sampleEnd" data-solution="import kotlinx.coroutines.*&#10;&#10;suspend fun slowFetch(): String {&#10;    delay(1000)&#10;    return &quot;fresh&quot;&#10;}&#10;&#10;suspend fun loadOrFallback(): String = withTimeoutOrNull(300) { slowFetch() } ?: &quot;cached&quot;">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Give up after a timeout</h3>
<div class="kt-ex__task">

Complete `loadOrFallback()`. Call `slowFetch()`, but if it takes longer than 300 ms, return `"cached"` instead.

</div>
</div>

</section>
