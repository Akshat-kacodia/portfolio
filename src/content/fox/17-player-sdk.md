---
title: "Building a Player SDK"
tagline: "What changes when your player is a library used by several Fox apps: architecture, public API, versioning, the sample app, and tests."
order: 17
stage: 5
track: Fox
minutes: 23
topics:
  - "Why an SDK Is Different"
  - "Architecture: Core Plus Wrappers"
  - "Designing the Public API"
  - "Versioning and Compatibility"
  - "Compatibility Rules for Kotlin Library Authors"
  - "Publishing the SDK as an AAR"
  - "The Sample App and Developer Tools"
  - "Testing a Player"
optional: []
quiz:
  - q: "In Tubi's player architecture, what does each PlayerHandlerWrapper add?"
    options: ["A new ExoPlayer instance", "One feature (ads, event tracking, error handling, TTS) around a core PlayerHandler", "A DRM scheme", "A UI theme"]
    answer: 1
    why: "Features are layered as wrappers with shared state in PlayerContext elements modelled on CoroutineContext."
  - q: "You rename a public function in the player SDK. Under semantic versioning that's…"
    options: ["A patch release", "A minor release", "A major (breaking) release, unless you keep a deprecated alias", "Not a change"]
    answer: 2
    why: "Removing or renaming public API breaks consumers; deprecate first, remove in a major version."
  - q: "Which Media3 test helper runs a real ExoPlayer with a controllable clock in unit tests?"
    options: ["EventLogger", "TestExoPlayerBuilder with a FakeClock (media3-test-utils)", "Macrobenchmark", "LeakCanary"]
    answer: 1
    why: "Combined with Robolectric and TestPlayerRunHelper you can advance playback deterministically."
  - q: "You add a default parameter to a published Kotlin function. What breaks?"
    options: ["Nothing: defaults are always compatible", "Binary compatibility: already-compiled callers hit NoSuchMethodError", "Only Java callers", "Only source compatibility"]
    answer: 1
    why: "The JVM signature changes. Add a manual overload, or use @IntroducedAt; @JvmOverloads doesn't protect Kotlin callers."
  - q: "Why avoid data classes in a public SDK API?"
    options: ["They're slow", "Adding a property changes the constructor, copy() and componentN() signatures", "They can't be serialised", "Java can't use them"]
    answer: 1
    why: "Use a regular class with a builder, as Media3 does with MediaItem.Builder."
sources:
  - { t: "Tubi's new Android player architecture", u: "https://code.tubitv.com/tubis-new-android-player-architecture-supports-all-playback-scenarios-322ee3a7153c", k: fox }
  - { t: "Publish an Android library", u: "https://developer.android.com/build/publish-library", k: guide }
  - { t: "Kotlin API guidelines for library authors", u: "https://kotlinlang.org/docs/api-guidelines-introduction.html", k: guide }
  - { t: "Kotlin binary-compatibility-validator", u: "https://github.com/Kotlin/binary-compatibility-validator", k: tool }
  - { t: "androidx/media: source, demo apps and tests", u: "https://github.com/androidx/media", k: tool }
  - { t: "Intern – Android (R50029200)", u: "https://www.foxcareers.com/Search/JobDetail/R50029200", k: fox }
  - { t: "Configure publication variants", u: "https://developer.android.com/build/publish-library/configure-pub-variants", k: guide }
  - { t: "Upload your library", u: "https://developer.android.com/build/publish-library/upload-library", k: guide }
  - { t: "Kotlin backward-compatibility guidelines", u: "https://kotlinlang.org/docs/api-guidelines-backward-compatibility.html", k: guide }
---

Your posting: contribute to **"our SDK, sample apps, and internal developer tools"** <span class="ev ev--c">Confirmed</span>. Fox's player is reused across FOX One, FOX News, FOX Sports and Tubi's Super Bowl build, so it behaves like a product with other engineers as customers.

> [!BASICS]
> **Writing code other engineers depend on.** An app is used by viewers; an **SDK** (software development kit) is used by other developers. Fox's player SDK is a library the FOX One, FOX News and FOX Sports teams all build their apps on.
>
> That changes the rules:
>
> - Every public function is a promise. Rename it and you break several teams' builds; that's an **API** (the functions you expose) being a contract.
> - Versions must say what changed: **semantic versioning** (major.minor.patch) tells apps whether an upgrade is safe.
> - A bug ships to every app at once, so testing, sample apps, documentation and **feature flags** (switches to turn new behaviour on gradually) matter more than in a single app.

## Why an SDK Is Different
| In an app | In a shared player SDK |
|---|---|
| Change any function freely | Every public function is a contract with other teams |
| One release train | Several apps upgrade on their own schedules |
| Bugs hit one app | Bugs hit every Fox app at once (and on Super Bowl night) |
| UI decisions are yours | Expose hooks; apps own their UI and branding |
| Analytics schema per app | One consistent QoE and ad-event schema across apps |

## Architecture: Core Plus Wrappers
Tubi published the most detailed public design of a Fox-family Android player <span class="ev ev--c">Confirmed</span>:

```dg
canvas 760 300
title "Tubi-style player: core plus feature wrappers"
box app 270 10 220 44 "App screen" "" w
box w1 170 70 420 40 "Error-handling wrapper (chain of responsibility)" "" r
box w2 170 120 420 40 "Event-tracking wrapper (adsEventTracker, QOSEventTracker)" "" a
box w3 170 170 420 40 "Ads wrapper (AdsFetcher, UIController, ads SDK)" "" a
box w4 170 220 420 40 "Text-to-speech wrapper (TV accessibility)" "" p
box core 170 266 420 30 "PlayerHandler core → Media3 ExoPlayer" "" g
box ctx 620 120 130 90 "PlayerContext" "shared state elements\n(like CoroutineContext)" b
arrow app w1
arrow ctx w2 from=l to=r
```

- A core **`PlayerHandler`** owns the ExoPlayer.
- Features are **`PlayerHandlerWrapper`s** chained around it, each adding one thing: ads, event tracking, error handling, text-to-speech.
- Shared state lives in **`PlayerContext`** elements modelled on Kotlin's `CoroutineContext`, so wrappers can read what they need without depending on each other.
- **Error handling is a chain of responsibility:** each handler can recover, transform or pass an error on.
- The **ads library is a separate SDK**; the ads wrapper injects an `AdsFetcher` and a `UIController`; event tracking sets up an `adsEventTracker` and a `QOSEventTracker`.

**What "wrapper" means in code.** Tubi's actual classes aren't public, but the pattern is the classic *decorator*, and a minimal sketch makes it concrete:

```kotlin
interface PlayerHandler {
    fun load(request: PlaybackRequest)
    fun onError(error: PlaybackException): Boolean   // true = handled
    fun release()
}

// The core: the only class that touches ExoPlayer
class CorePlayerHandler(private val player: ExoPlayer) : PlayerHandler {
    override fun load(request: PlaybackRequest) { player.setMediaItem(request.toMediaItem()); player.prepare() }
    override fun onError(error: PlaybackException) = false
    override fun release() = player.release()
}

// A wrapper: implements the same interface, delegates everything, adds one feature
class QosTrackingWrapper(
    private val inner: PlayerHandler,
    private val qos: QosTracker,
) : PlayerHandler by inner {                          // Kotlin's "by" forwards every call to inner…
    override fun load(request: PlaybackRequest) {     // …except the ones it overrides
        qos.sessionStart(request.contentId)
        inner.load(request)
    }
    override fun release() { qos.sessionEnd(); inner.release() }
}

// The app (or a per-app config) decides which features exist, in which order
val handler: PlayerHandler =
    ErrorHandlingWrapper(QosTrackingWrapper(AdsWrapper(CorePlayerHandler(exoPlayer), adsSdk), qos))
```

Each wrapper is small, testable on its own with a fake `inner`, and removable without touching the others. FOX News could build the same chain without `AdsWrapper`; a test can build `QosTrackingWrapper(FakeHandler())` and check its events. The `PlayerContext` idea solves the one thing this sketch doesn't: how wrappers share state (say, "an ad is playing") without holding references to each other. Like `CoroutineContext`, it's a small map from typed keys to values that every wrapper can read.

Why it works for an SDK: features can be **added, removed or flagged per app** (FOX News may not need the same ads stack as Tubi) and tested in isolation.

## Designing the Public API
Lessons from the course's MVI player (Ch. 5) and from library design guidelines:

```kotlin
// A small, stable surface. Apps never touch ExoPlayer directly.
interface FoxPlayer {
    val state: StateFlow<FoxPlayerState>            // immutable snapshot: status, position, tracks, ad state, error
    val events: SharedFlow<FoxPlayerEvent>          // one-off events: AdStarted, Error, LiveEdgeReached…
    fun load(request: PlaybackRequest)              // content ID / URL, DRM, ads, live config, start position
    fun play(); fun pause()
    fun seekTo(positionMs: Long); fun goLive()
    fun selectTrack(selection: TrackChoice)        // Auto, a quality, audio language, captions off/on
    fun attach(surface: Surface); fun detach()
    fun release()
}

data class PlaybackRequest(
    val contentId: String,
    val manifestUrl: String,
    val drm: DrmRequest? = null,
    val ads: AdsRequest? = null,          // CSAI tag, SSAI session, or none
    val live: LiveOptions? = null,
    val startPositionMs: Long? = null,
)
```

(`data class` keeps this example short. For a published SDK, prefer a regular class with a builder; the compatibility rules below explain why.)

Principles:
- **Hide the engine.** No `androidx.media3` types in public signatures, so you can upgrade Media3 (or swap engines) without breaking apps.
- **Immutable state + events**, one source of truth, updated on main.
- **Explicit configuration objects** with defaults (`PlaybackRequest`, a `FoxPlayerConfig` for buffers, ABR caps and flags), instead of dozens of setters.
- **Extension points**, not forks: analytics sinks, error policies and UI overlays passed in as interfaces.
- **Thread rules in the docs** (call from main; callbacks on main).

## Versioning and Compatibility
- **Semantic versioning:** MAJOR for breaking API changes, MINOR for features, PATCH for fixes.
- **Deprecate, then remove:** `@Deprecated(message, ReplaceWith(…))` for at least one minor cycle. For example, starting from **2.3.0**: fixing a caption-timing bug ships as **2.3.1** (apps can upgrade blindly); adding `goLive()` ships as **2.4.0** (nothing existing changes); deprecating `setCaptionLanguage()` in favour of `selectTrack(…)` also happens in a minor release, say **2.5.0**, with a warning; actually deleting it waits for **3.0.0**, which tells every app team "read the migration guide before upgrading".
- **Guard binary compatibility** automatically: Kotlin's binary-compatibility-validator dumps the public API to a file and fails CI if it changes unexpectedly. Kotlin "explicit API mode" forces you to declare visibility.
- **Pin and align Media3** inside the SDK; expose it as `implementation`, not `api`, so apps don't depend on it accidentally.
- **Publish** to an internal Maven repository with release notes and a migration guide.
- **Feature flags** for risky changes (Ch. 15), so a new behaviour can be turned off without every app shipping a new build.

## Compatibility Rules for Kotlin Library Authors
Kotlin's library guidelines define three kinds of compatibility. An SDK used by several Fox apps must think about all three:

| Kind | Promise | Broken by |
|---|---|---|
| **Binary** | An app compiled against v1.4 still runs with v1.5 dropped in | Changing a signature the JVM sees (`NoSuchMethodError` at runtime) |
| **Source** | The app's code still compiles against v1.5 (maybe after a rebuild) | Renames, removed overloads, new abstract members |
| **Behavioural** | Same features and semantics, except bug fixes | Changing defaults (e.g. captions now off by default), reordering events |

Binary matters most for an SDK: a transitive dependency (an ads module, an analytics module) compiled against an older SDK version must keep working.

**The rules, with player-SDK examples:**

| Rule | Why | In a player SDK |
|---|---|---|
| **Declare return and property types explicitly** (or turn on **explicit API mode**) | An inferred type changes silently when the implementation changes | `fun state(): StateFlow<FoxPlayerState>`, never `fun state() = _state` |
| **Don't add parameters to published functions**, even with defaults | `fun load(req)` → `fun load(req, opts = …)` changes the JVM signature; old callers crash | Add an overload, or use `@IntroducedAt("1.5")` (experimental) so the compiler generates hidden overloads. `@JvmOverloads` only helps Java callers |
| **Don't widen or narrow return types** | `List` → `Collection` breaks source; `Number` → `Int` breaks binary | Keep `List<Track>` forever once published |
| **Avoid `data class` in public API** | Adding a property changes the constructor, `copy()` and `componentN()` | Make `PlaybackRequest` a regular class with a **builder** (as Media3 does with `MediaItem.Builder`) |
| **Don't change annotation targets** after release | Unqualified annotations move from field to property | Rare, but bites annotation-driven config |
| **`@PublishedApi internal` is public** | Public inline functions inline it into apps | Treat it as API |
| **Deprecate in stages** | Give apps time | `@Deprecated(level = WARNING)` → `ERROR` → `HIDDEN` across several **minor** releases, with `ReplaceWith`; remove only in a **major** |
| **Mark unstable APIs with opt-in markers** | Sets expectations before an API is final | Your own `@RequiresOptIn annotation class ExperimentalFoxPlayerApi`, like Media3's `@UnstableApi`; separate markers for Preview / Experimental / Delicate |

```kotlin
@RequiresOptIn(message = "This API may change without notice.", level = RequiresOptIn.Level.ERROR)
@Retention(AnnotationRetention.BINARY)
annotation class ExperimentalFoxPlayerApi

@ExperimentalFoxPlayerApi
fun FoxPlayer.enableLowLatencyMode(targetOffsetMs: Long) { /* … */ }

@Deprecated(
    message = "Use selectTrack(TrackChoice.Captions(language)) instead.",
    replaceWith = ReplaceWith("selectTrack(TrackChoice.Captions(language))"),
    level = DeprecationLevel.WARNING,
)
fun FoxPlayer.setCaptionLanguage(language: String) = selectTrack(TrackChoice.Captions(language))
```

**Enforce it in CI.** Turn on explicit API mode, and run the **binary-compatibility-validator**: `apiDump` writes a readable `.api` file of every public signature (commit it); `apiCheck` runs with `check` and fails the build when the compiled API differs. Any API change then shows up as a diff in code review. From Kotlin Gradle plugin 2.2 the same validation is built into the Kotlin plugin.

```kotlin
// build.gradle.kts of the :player module
plugins { id("org.jetbrains.kotlinx.binary-compatibility-validator") version "<version>" }
kotlin { explicitApi() }
```

## Publishing the SDK as an AAR
An Android library module builds an **AAR**: classes, resources, manifest, ProGuard rules and native libraries in one archive. Publishing it takes three pieces.

**1. Library module setup.**

```kotlin
// player/build.gradle.kts
plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
    `maven-publish`
}
android {
    namespace = "com.fox.player"            // must be unique; resources are generated under it
    compileSdk = 36
    defaultConfig {
        minSdk = 23
        consumerProguardFiles("consumer-rules.pro")   // R8 rules shipped to every app that uses the SDK
    }
    publishing {
        singleVariant("release") {
            withSourcesJar()                // lets app developers step into SDK code
            withJavadocJar()
        }
    }
}
dependencies {
    implementation("androidx.media3:media3-exoplayer:1.11.1")   // hidden from apps
    api(project(":player-api"))                                   // types apps must see
}
```

**2. The publication.** Components are created in `afterEvaluate`, so the publication that uses one must be configured there too:

```kotlin
publishing {
    publications {
        register<MavenPublication>("release") {
            groupId = "com.fox.video"
            artifactId = "player"
            version = "2.3.0"
            afterEvaluate { from(components["release"]) }    // name matches singleVariant("release")
        }
    }
    repositories {
        maven {
            name = "internal"
            url = uri("https://maven.example.internal/releases")
            credentials {
                username = providers.gradleProperty("mavenUser").get()
                password = providers.gradleProperty("mavenPassword").get()
            }
        }
        maven { name = "local"; url = uri(layout.buildDirectory.dir("repo")) }   // for testing
    }
}
```

**3. Publish.** Gradle generates one task per publication × repository: `./gradlew :player:publishReleasePublicationToInternalRepository`, or `publishToMavenLocal` to try it in an app on your machine (`./gradlew tasks --group publishing` lists them).

**Variants.** Most SDKs publish only `release`. If you need several (say a `debug` build with extra logging, or flavours), use `multipleVariants { allVariants() }` or list them with `includeBuildTypeValues("debug", "release")` and `includeFlavorDimensionAndValues(…)`. Every flavour dimension must be listed, the names become part of your published API, and this needs Gradle Module Metadata (published by default; AGP 7.1+).

**Things that surprise first-time library authors:**

| Topic | Rule |
|---|---|
| Resources | Every library resource merges into the app. Prefix them (`fox_player_…`) or mark them private, so an app's `ic_play` doesn't silently replace yours |
| Manifest | Library manifests merge into the app's: services (`MediaSessionService`), permissions (`FOREGROUND_SERVICE_MEDIA_PLAYBACK`) and `<queries>` you declare appear in every app |
| R8 | Apps shrink your code. Ship `consumer-rules.pro` for anything used by reflection (e.g. extension renderers loaded by name) |
| `api` vs `implementation` | `api` leaks a dependency's types into apps and makes its upgrades your breaking changes. Default to `implementation` |
| `minSdk` | Your `minSdk` becomes the floor for every app using the SDK |
| Version alignment | Two modules pulling different Media3 versions breaks at runtime; align with a BOM or version catalog |

## The Sample App and Developer Tools
A sample app is the SDK's first customer and its best documentation <span class="ev ev--i">Inferred</span>:

- A **catalogue of test streams**: clear and DRM, HLS and DASH, live and VOD, LL-HLS, CSAI and SSAI ads, captions (608, WebVTT, TTML), 4K/HDR, multi-audio. Google's Media3 demo app is the model.
- A **debug overlay**: current rendition, bandwidth estimate, buffer, dropped frames, live offset, DRM level, decoder name, CDN host (built from `AnalyticsListener`, Ch. 14).
- **Toggles** for config and flags (buffer sizes, ABR caps, low-latency, tunneling) without rebuilding.
- **One-tap bug reports** that bundle `EventLogger` output, device info and the stream URL.

## Testing a Player
| Level | Tools | What to test |
|---|---|---|
| Unit | JUnit, Robolectric, `media3-test-utils`: `TestExoPlayerBuilder`, `FakeClock`, `TestPlayerRunHelper`, `FakeMediaSource` | State mapping, error policies, retry timing, analytics event correctness (deterministically, no network) |
| Integration | Instrumented tests on devices with real streams | Startup, DRM license flow, ad transitions, captions |
| Device matrix | Real Fire TV / Android TV / phones in a lab | Decoders, memory, HDR, passthrough (Ch. 13) |
| Performance | Macrobenchmark, Perfetto in CI | Startup, jank, memory regressions |
| Production | QoE dashboards, staged rollouts, flags | Real-world regressions (Ch. 14) |

```kotlin
@Test fun rebufferIsReportedOnce() {
    val clock = FakeClock(/* isAutoAdvancing = */ true)
    val player = TestExoPlayerBuilder(context).setClock(clock).build()
    val tracker = QoeTracker(player)                         // your analytics component
    player.setMediaSource(FakeMediaSource(/* timeline = */ FakeTimeline(), ExoPlayerTestRunner.VIDEO_FORMAT))
    player.prepare(); player.play()
    TestPlayerRunHelper.run(player).untilState(Player.STATE_READY)
    // …simulate a stall, then assert tracker.rebufferCount == 1
    player.release()
}
```

> [!FOX]
> Fox's quality group is hiring for an **AI-enhanced end-to-end test automation platform** across all FOX digital products, and the FOX News posting lists AI coding tools such as Cursor or Claude Code <span class="ev ev--c">Confirmed</span>. Expect tests to be a first-class part of every player change.
