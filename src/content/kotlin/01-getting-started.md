---
title: Getting Started
tagline: What Kotlin is, how to install it, and your first program.
order: 1
stage: 1
minutes: 12
topics:
- What Kotlin Is
- Install IntelliJ IDEA
- Your First Program
- How Kotlin Runs
- Comments
optional: []
quiz:
- q: Which function does a Kotlin program start running from?
  options:
  - start()
  - main()
  - run()
  - init()
  answer: 1
  why: Every Kotlin program on the JVM starts at fun main().
- q: What does the Kotlin compiler turn your .kt files into for the JVM?
  options:
  - Machine code for your CPU
  - Java source code
  - Bytecode (.class files)
  - JavaScript
  answer: 2
  why: The JVM runs that bytecode, which is why the same program works on Windows, macOS and Linux.
- q: What is the difference between print and println?
  options:
  - println prints in colour
  - println adds a new line after the text, print doesn't
  - print is faster
  - There is none
  answer: 1
  why: Two print calls in a row stay on the same line; println moves to the next one.
exercises: []
---


You'll set up everything you need and write your first Kotlin program.

## What Kotlin Is
**Kotlin** is a modern programming language made by JetBrains, the company behind IntelliJ IDEA. It's concise, safe and fully compatible with Java.

You'll find it in:

- **Android apps.** Google recommends Kotlin for Android, and Jetpack Compose is written for it.
- **Backend servers**, with frameworks like Spring Boot and Ktor.
- **Multiplatform apps** that share code between Android, iOS, desktop and the web.

Three things make it pleasant to learn:

- **Less code.** No semicolons, and the compiler figures out most types for you.
- **Null safety.** The compiler stops the most common crash in Java, the `NullPointerException`, before your app ever runs.
- **Works with Java.** You can use any Java library, and mix Kotlin and Java files in one project.

> [!TIP]
> Every example in this course with a **Run** button is editable. Change the code, run it again, and see what happens. That's the fastest way to learn.

## Install IntelliJ IDEA
**IntelliJ IDEA** is the IDE (code editor) made by Kotlin's creators. Its core features are free, including everything you need for Kotlin.

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

1. Go to [jetbrains.com/idea/download](https://www.jetbrains.com/idea/download/) and download the Windows installer (`.exe`).
2. Run it. Tick **Create Desktop Shortcut** and **Add "bin" folder to the PATH**, then finish.
3. Open IntelliJ IDEA. You don't need a paid subscription: the free features cover this whole course.

</div>
<div class="os-pane" data-os="mac">

1. Go to [jetbrains.com/idea/download](https://www.jetbrains.com/idea/download/) and download the `.dmg` for your Mac: **Apple Silicon** for M1 and newer, **Intel** for older Macs.
2. Open the `.dmg` and drag **IntelliJ IDEA** into **Applications**.
3. Open it from Applications. You don't need a paid subscription: the free features cover this whole course.

With Homebrew you can instead run `brew install --cask intellij-idea`.

</div>
<div class="os-pane" data-os="linux">

1. Go to [jetbrains.com/idea/download](https://www.jetbrains.com/idea/download/) and download the `.tar.gz`.
2. Extract it, for example to `/opt`, and start it:

```bash
sudo tar -xzf ideaIU-*.tar.gz -C /opt
/opt/idea-*/bin/idea.sh
```

3. In IntelliJ, use **Tools → Create Desktop Entry** so it appears in your app menu.

</div>
</div>

> [!NOTE]
> The **JetBrains Toolbox App** (on the same download page) installs and updates IntelliJ IDEA and Android Studio for you on all three systems.

**Create a project:**

1. Click **New Project** and choose **Kotlin** on the left.
2. Give it a name, for example `kotlin-basics`.
3. **Build system:** Gradle (the standard for Kotlin and Android).
4. **JDK:** if it says *No SDK*, open the list and choose **Download JDK**. Pick a recent LTS version such as **21** or **25**. Any vendor is fine.
5. Click **Create**. Your code goes in `src/main/kotlin`.

Kotlin is also built into **Android Studio**, so if you already use it for Android, you can practise there.

## Your First Program
Every Kotlin program starts in a function called `main`. Click **Run**:

<div class="kt-code" data-output="Hello, Kotlin!">

```kotlin
fun main() {
    println("Hello, Kotlin!")
}
```

</div>

- `fun` declares a function. `main` is the function the program starts from.
- The curly braces `{ }` hold the function's body.
- `println` prints text and moves to a new line. `print` prints without the new line.

<div class="kt-code" data-output="Learning Kotlin!&#10;Second line">

```kotlin
fun main() {
    print("Learning ")
    print("Kotlin")
    println("!")
    println("Second line")
}
```

</div>

In IntelliJ, create a file with **right-click `src/main/kotlin` → New → Kotlin Class/File → File**, type the code, then click the green ▶ next to `fun main`.

> [!NOTE]
> Kotlin doesn't need semicolons at the end of lines. You'll only see one when two statements share a line.

## How Kotlin Runs
Your computer can't run Kotlin source code directly. Two steps happen when you click Run:

1. The **Kotlin compiler** (`kotlinc`) checks your code and turns it into **bytecode**: `.class` files.
2. The **JVM** (Java Virtual Machine) runs that bytecode.

```text
Main.kt  ──kotlinc──▶  MainKt.class (bytecode)  ──JVM──▶  your program runs
```

Because the JVM exists for Windows, macOS and Linux, the same bytecode runs everywhere. That's also why Kotlin works with Java: both compile to the same bytecode.

Many mistakes are caught in step 1, before the program runs. These are **compile-time errors**: a red underline in IntelliJ. Problems that only appear while the program runs, like dividing by zero, are **runtime errors** (exceptions).

> [!INFO]
> The **JDK** (Java Development Kit) contains the JVM plus tools for building programs. That's why IntelliJ asks for one when you create a project. Kotlin can also compile to JavaScript and native code, but this course uses the JVM.

## Comments
Comments are notes for people. The compiler ignores them.

<div class="kt-code" data-output="Comments don&#x27;t change the output">

```kotlin
// A single-line comment

/*
   A comment over
   several lines
*/

/**
 * A documentation comment (KDoc). IntelliJ shows it when
 * you hover over the function.
 */
fun main() {
    println("Comments don't change the output") // also fine at the end of a line
}
```

</div>

Write comments that explain **why** something is done. The code already shows **what** it does.

Press `Ctrl + /` (Windows, Linux) or `Cmd + /` (macOS) in IntelliJ to comment or uncomment the selected lines.
