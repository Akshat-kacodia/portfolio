---
title: Coroutines Basics
tagline: Do slow work without freezing your app, in code that reads top to bottom.
order: 20
stage: 4
minutes: 24
topics:
- Why Coroutines
- Suspend Functions
- runBlocking
- launch and Job
- async and await
- Structured Concurrency
optional: []
quiz:
- q: What does this print?
  code: "import kotlinx.coroutines.*\n\nfun main() = runBlocking {\n    launch {\n        delay(100)\n        println(\"B\")\n    }\n    println(\"A\")\n}\n"
  options:
  - 'B

    A'
  - 'A

    B'
  - A
  - B
  answer: 1
  why: launch starts the coroutine and returns immediately, so A prints first; runBlocking then waits for B.
- q: What's the difference between delay(1000) and Thread.sleep(1000) inside a coroutine?
  options:
  - None
  - delay suspends only the coroutine and frees the thread; Thread.sleep blocks the whole thread
  - Thread.sleep is more accurate
  - delay only works on Android
  answer: 1
  why: While a coroutine is suspended, its thread can run other coroutines.
- q: Which builder do you use to get a result back from a coroutine?
  options:
  - launch
  - async
  - runBlocking only
  - Thread
  answer: 1
  why: async returns a Deferred; await() gives you its value. launch returns a Job with no result.
exercises:
- parallel-sum
---


Some work takes time: downloading data, reading a database, a long calculation. **Coroutines** let you run it without freezing the program, while the code still reads like normal top-to-bottom code.

> [!NOTE]
> Coroutines come from the **kotlinx.coroutines** library. Android Studio projects usually include it; in a plain Kotlin project, add `org.jetbrains.kotlinx:kotlinx-coroutines-core` to your Gradle dependencies. The runnable examples here already have it.

## Why Coroutines
An app has one **main thread** that draws the screen and reacts to taps. If you do slow work on it, like a network request, the app freezes until it finishes. Android even shows an "App Not Responding" dialog after a few seconds.

The traditional fix is to start another **thread**. Threads work, but:

- each one uses significant memory (about 1 MB for its stack), so thousands of them are a problem;
- code with callbacks ("when the download finishes, call this, then that...") gets nested and hard to follow;
- cancelling work and handling errors across threads is tricky.

A **coroutine** is a lightweight task that can **pause** (suspend) while it waits and **resume** later, without holding on to a thread while paused. You can run hundreds of thousands of them:

<div class="kt-code" data-output="100,000 coroutines finished after about one second">

```kotlin
import kotlinx.coroutines.*

fun main() = runBlocking {
    val jobs = List(100_000) {
        launch {
            delay(1000)
        }
    }
    jobs.joinAll()
    println("100,000 coroutines finished after about one second")
}
```

</div>

The same with 100,000 threads would likely run out of memory.

## Suspend Functions
A **`suspend` function** can pause without blocking its thread. While it waits, the thread is free to run other code.

<div class="kt-code" data-output="Loading...&#10;Asha scored 40">

```kotlin
import kotlinx.coroutines.*

suspend fun fetchUser(): String {
    delay(1000)              // pretend this is a network call
    return "Asha"
}

suspend fun fetchScore(user: String): Int {
    delay(500)
    return user.length * 10
}

fun main() = runBlocking {
    println("Loading...")
    val user = fetchUser()            // waits here without blocking the thread
    val score = fetchScore(user)
    println("$user scored $score")
}
```

</div>

The code reads like ordinary sequential code, but each call **suspends** while it waits. Two rules:

1. A suspend function can only be called from another suspend function or from a coroutine.
2. **`delay()`** suspends; **`Thread.sleep()`** blocks the whole thread. Never use `Thread.sleep` in a coroutine.

`suspend` doesn't make code run in the background by itself. It only means "this function may pause". Where it runs is decided by [Dispatchers](/learn/kotlin/coroutines-in-depth#dispatchers).

## runBlocking
**`runBlocking`** starts a coroutine and **blocks the current thread** until it and everything inside it finish. It bridges normal code and coroutine code.

<div class="kt-code" data-output="Before&#10;Inside the coroutine&#10;After">

```kotlin
import kotlinx.coroutines.*

fun main() {
    println("Before")
    runBlocking {
        delay(500)
        println("Inside the coroutine")
    }
    println("After")
}
```

</div>

Use it in `main` functions and tests, like the examples in this course. **Don't** use it in Android apps: blocking the main thread is exactly what coroutines are meant to avoid. Apps use scopes like `viewModelScope` instead ([Coroutines in Android](/learn/kotlin/coroutines-in-depth#coroutines-in-android)).

## launch and Job
**`launch`** starts a new coroutine that runs **at the same time** as the code after it ("fire and forget"). It returns a **`Job`**, a handle you can use to wait for it or cancel it.

<div class="kt-code" data-output="Download started&#10;Downloading part 1&#10;Downloading part 2&#10;Downloading part 3&#10;Download complete">

```kotlin
import kotlinx.coroutines.*

fun main() = runBlocking {
    val job = launch {
        repeat(3) { i ->
            println("Downloading part ${i + 1}")
            delay(300)
        }
    }
    println("Download started")
    job.join()                 // wait for it to finish
    println("Download complete")
}
```

</div>

Several `launch`es run concurrently, so the total time is the longest one, not the sum:

<div class="kt-code" data-output="Photos synced&#10;Contacts synced&#10;Took about 1 second">

```kotlin
import kotlinx.coroutines.*
import kotlin.system.measureTimeMillis

fun main() = runBlocking {
    val time = measureTimeMillis {
        val a = launch { delay(1000); println("Photos synced") }
        val b = launch { delay(1000); println("Contacts synced") }
        joinAll(a, b)
    }
    println("Took about ${time / 1000} second")
}
```

</div>

A `Job` has a state you can check: `isActive`, `isCompleted`, `isCancelled`. `job.cancel()` stops it ([Cancellation](/learn/kotlin/coroutines-in-depth#cancellation)).

## async and await
**`async`** is like `launch`, but it **returns a result**. It gives you a `Deferred<T>`; call **`await()`** to get the value, suspending until it's ready.

<div class="kt-code" data-output="Total: ₹1100&#10;Both prices fetched in about 1 second">

```kotlin
import kotlinx.coroutines.*
import kotlin.system.measureTimeMillis

suspend fun getPrice(item: String): Int {
    delay(1000)
    return item.length * 100
}

fun main() = runBlocking {
    val time = measureTimeMillis {
        val laptop = async { getPrice("laptop") }
        val phone = async { getPrice("phone") }
        println("Total: ₹${laptop.await() + phone.await()}")
    }
    println("Both prices fetched in about ${time / 1000} second")
}
```

</div>

Both requests run at the same time, so it takes one second, not two.

| | `launch` | `async` |
|---|---|---|
| Returns | `Job` | `Deferred<T>` |
| Get a result | no | `await()` |
| Use for | work with no result: saving, logging, updating UI | values you need: API calls you combine |

> [!WARNING]
> Calling `await()` immediately, as in `async { a() }.await()`, waits right away and gains nothing. Start all the `async`s first, then await them.

## Structured Concurrency
Every coroutine runs inside a **`CoroutineScope`**, and coroutines started in it become its **children**. This is **structured concurrency**:

- A parent **waits** for all its children to finish.
- **Cancelling** a parent cancels all its children.
- If a child **fails**, the parent and its other children are cancelled, and the error is passed up.

So no coroutine is ever forgotten and left running. **`coroutineScope { }`** creates a scope inside a suspend function and only returns when all its children are done:

<div class="kt-code" data-output="Analytics sent&#10;Profile + Feed&#10;Dashboard ready">

```kotlin
import kotlinx.coroutines.*

suspend fun loadDashboard(): String = coroutineScope {
    val profile = async { delay(400); "Profile" }
    val feed = async { delay(700); "Feed" }
    launch { delay(200); println("Analytics sent") }
    "${profile.await()} + ${feed.await()}"     // returns once every child has finished
}

fun main() = runBlocking {
    println(loadDashboard())
    println("Dashboard ready")
}
```

</div>

```text
runBlocking
 └── coroutineScope (loadDashboard)
      ├── async  profile
      ├── async  feed
      └── launch analytics
```

In Android, `viewModelScope` is cancelled when the ViewModel is cleared, so any coroutine started in it stops automatically when the user leaves the screen.

<section class="kt-practice" id="practice" aria-labelledby="practice-title">
<h2 id="practice-title" class="kt-practice__title">Practise This Chapter</h2>

<div class="kt-ex" id="ex-parallel-sum" data-ex="parallel-sum" data-title="Run work in parallel" data-hint="Inside `coroutineScope { }`, start two `async { fetchPrice(...) }` calls, then return `a.await() + b.await()`." data-code="import org.junit.Assert&#10;import org.junit.Test&#10;import kotlinx.coroutines.*&#10;&#10;class TestParallelSum {&#10;    @Test fun sumIsCorrect() { Assert.assertEquals(130, runBlocking { totalPrice() }) }&#10;    @Test fun runsInParallel() {&#10;        val start = System.currentTimeMillis()&#10;        runBlocking { totalPrice() }&#10;        Assert.assertTrue(&quot;Should take about 500 ms, not 1000&quot;, System.currentTimeMillis() - start &lt; 900)&#10;    }&#10;}&#10;&#10;//sampleStart&#10;suspend fun fetchPrice(item: String): Int {&#10;    delay(500)&#10;    return item.length * 10&#10;}&#10;&#10;suspend fun totalPrice(): Int = coroutineScope {&#10;    TODO(&quot;Fetch \&quot;keyboard\&quot; and \&quot;mouse\&quot; in parallel and add them&quot;)&#10;}&#10;//sampleEnd" data-solution="import kotlinx.coroutines.*&#10;&#10;suspend fun fetchPrice(item: String): Int {&#10;    delay(500)&#10;    return item.length * 10&#10;}&#10;&#10;suspend fun totalPrice(): Int = coroutineScope {&#10;    val keyboard = async { fetchPrice(&quot;keyboard&quot;) }&#10;    val mouse = async { fetchPrice(&quot;mouse&quot;) }&#10;    keyboard.await() + mouse.await()&#10;}">
<p class="kt-ex__label">Exercise</p>
<h3 class="kt-ex__title">Run work in parallel</h3>
<div class="kt-ex__task">

Complete `totalPrice()` so it gets both prices **at the same time** with `async` and returns their sum. Each `fetchPrice` call takes 500 ms, so the function should finish in about 500 ms, not 1000.

</div>
</div>

</section>
