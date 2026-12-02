---
title: "Performance, Memory, ANRs and Startup"
tagline: "The bugs your posting names: find ANRs and leaks with real tools, shave startup to Fox's one second, preload feeds, and stop dropping frames."
order: 16
stage: 5
track: Beyond the course
minutes: 31
topics:
  - "The Toolkit"
  - "ANRs in Media Apps"
  - "ANR Types, Timeouts and Signatures"
  - "Memory Leaks and Heap Pressure"
  - "Fast Startup"
  - "Preloading Feeds and Next Items"
  - "Managing a Preload Manager End to End"
  - "Smooth Frames"
  - "Measuring with Perfetto and Macrobenchmark"
  - "Battery: What Google Measures"
  - "Shrinking Media3"
  - "Inspecting Streams with FFmpeg"
optional: ["Inspecting Streams with FFmpeg"]
quiz:
  - q: "What triggers an ANR for input events?"
    options: ["A crash", "The main thread not responding to an input event for about 5 seconds", "Low memory", "A network timeout"]
    answer: 1
    why: "Blocking the main thread (I/O, locks, heavy work in player callbacks) for ~5 s on input causes an ANR."
  - q: "Which tool gives you a system-wide timeline of threads, binder calls and frames?"
    options: ["Logcat", "Perfetto", "LeakCanary", "ffprobe"]
    answer: 1
    why: "Perfetto traces show what every thread was doing, ideal for ANRs and jank."
  - q: "DefaultPreloadManager suits…"
    options: ["One long movie", "Vertical short-video feeds and carousels where the next items should start instantly", "DRM provisioning", "Audio focus"]
    answer: 1
    why: "It prepares and partially buffers neighbouring items by distance from the current index."
  - q: "What's the safest first step to reduce DRM video stutter on Android 6–11?"
    options: ["Use TextureView", "Enable asynchronous MediaCodec buffer queueing", "Raise maxBufferMs", "Disable ABR"]
    answer: 1
    why: "Async queueing is default on Android 12+, and Google suggests enabling it where you see dropped frames on DRM/high-frame-rate content."
  - q: "Play vitals' overall bad-behaviour threshold for user-perceived ANR rate is…"
    options: ["0.1%", "0.47%", "1.09%", "8%"]
    answer: 1
    why: "0.47% overall, or 8% on any single device model. 1.09% is the crash-rate threshold."
  - q: "Google's battery guide says TextureView can raise playback power by up to…"
    options: ["5%", "10%", "30%", "50%"]
    answer: 2
    why: "Use SurfaceView: display and decoding dominate playback power."
sources:
  - { t: "Diagnose and fix ANRs", u: "https://developer.android.com/topic/performance/anrs/diagnose-and-fix-anrs", k: guide }
  - { t: "Android vitals", u: "https://developer.android.com/topic/performance/vitals", k: guide }
  - { t: "Android Studio profilers", u: "https://developer.android.com/studio/profile", k: tool }
  - { t: "Perfetto documentation", u: "https://perfetto.dev/docs/", k: tool }
  - { t: "LeakCanary", u: "https://square.github.io/leakcanary/", k: tool }
  - { t: "Macrobenchmark overview", u: "https://developer.android.com/topic/performance/benchmarking/macrobenchmark-overview", k: guide }
  - { t: "Create and configure a DefaultPreloadManager", u: "https://developer.android.com/media/media3/exoplayer/preloading-media/preloadmanager/create", k: guide }
  - { t: "A deep dive into Media3 PreloadManager", u: "https://android-developers.googleblog.com/2025/09/a-deep-dive-into-media3-preloadmanager.html", k: guide }
  - { t: "ExoPlayer debug logging", u: "https://developer.android.com/media/media3/exoplayer/debug-logging", k: guide }
  - { t: "Shrinking ExoPlayer with R8", u: "https://developer.android.com/media/media3/exoplayer/shrinking", k: guide }
  - { t: "FFmpeg documentation", u: "https://ffmpeg.org/documentation.html", k: tool }
  - { t: "Manage and play content with PreloadManager", u: "https://developer.android.com/media/media3/exoplayer/preloading-media/preloadmanager/manage-play", k: guide }
  - { t: "ExoPlayer battery consumption", u: "https://developer.android.com/media/media3/exoplayer/battery-consumption", k: guide }
---

Your posting says it plainly: investigate and fix **performance, memory and ANR issues across many Android devices** <span class="ev ev--c">Confirmed</span>.

> [!BASICS]
> **Performance is what users feel but can't name.** A video app can work perfectly in a demo and still feel bad: slow to open, stuttering menus, freezing for a second when you press play, or crashing on an old TV stick.
>
> The problems you'll hunt:
>
> - **ANR** (Application Not Responding): the app's main thread was busy too long, so Android shows the "app isn't responding" dialog.
> - **Jank**: frames drawn late, so scrolling or animations stutter.
> - **Memory leaks and OOM**: memory that's never freed, until the app crashes with OutOfMemoryError.
> - **Slow start-up**: time from tapping play to the first frame.
>
> The chapter is mostly about tools: how to *see* these problems (profilers, traces, logs) before guessing at fixes.

## The Toolkit
| Tool | Use it for |
|---|---|
| **`EventLogger`** | Every player state, track, load and error with timestamps; attach to every bug report |
| **Android Studio Profiler** | Java heap growth, allocations, CPU; the course's leak hunt (Ch. 5) |
| **Perfetto** (`ui.perfetto.dev`, or the Profiler's system trace) | System-wide timeline: main thread, playback thread, MediaCodec, binder, frames |
| **LeakCanary** | Automatic detection of leaked Activities, Views, ViewModels (debug builds) |
| **StrictMode** | Flags disk and network I/O on the main thread in debug builds |
| **Macrobenchmark** + **Baseline Profiles** | Measure and improve startup and jank |
| **Play Console / Android vitals** | ANR and crash rates from real users, per device |
| `adb shell dumpsys media.resource_manager` | Which processes hold decoders (Ch. 5, 10) |
| `adb shell dumpsys SurfaceFlinger` | Surface layers (Ch. 6) |
| `adb shell getprop dalvik.vm.heapgrowthlimit` | Device heap limits (Ch. 7) |
| `ffprobe` | What's really inside a stream |

```console
$ adb logcat -s EventLogger ExoPlayerImpl MediaCodec
$ adb shell am dumpheap <pid> /data/local/tmp/heap.hprof   # heap dump for analysis
$ adb bugreport bugreport.zip                               # includes ANR traces
```

## ANRs in Media Apps
An **ANR** ("Application Not Responding") happens when the main thread is blocked: about **5 seconds** without handling an input event, or a `BroadcastReceiver` / `Service` that doesn't finish in time. Media-specific causes:

- Heavy work **inside player callbacks** (`onTracksChanged`, `onEvents`, ad events) on main: JSON, disk, analytics serialization.
- **Synchronous `release()`** of many players on main, or waiting on a stuck decoder (release can block; ExoPlayer has a release timeout that raises `ERROR_CODE_TIMEOUT`).
- **Binder calls** to slow system services (`MediaDrm` provisioning, `MediaCodecList` queries) on main; query codecs once, off main, and cache.
- **Foreground service** started without calling `startForeground` in time (Media3's `MediaSessionService` handles this if you let it).
- Lock contention between your analytics thread and main.

How to find them: Play Console ANR clusters → reproduce on the same device class → record a **Perfetto trace** → look at what the main thread was doing in the seconds before (long slices, `binder transaction`, `monitor contention`) → move that work off main.

**Worked example: an ANR you could write by accident.** On every track change, this listener rebuilds a quality menu and saves the user's last choice:

```kotlin
// Before: everything on the main thread
override fun onTracksChanged(tracks: Tracks) {
    val json = File(context.filesDir, "prefs.json").readText()        // disk read on main
    val prefs = Json.decodeFromString<QualityPrefs>(json)             // parsing on main
    analytics.send(Json.encodeToString(TrackEvent.from(tracks)))     // serialization + maybe a blocking send
    applyPreferredQuality(prefs)                                      // calls the player
}
```

On a Pixel this takes 20 ms and nobody notices. On a Fire TV Stick with slow flash storage, during a live channel switch while the app is also loading images, the disk read can take seconds. The user presses Back during that time, the input isn't handled within 5 s, and Android raises an ANR. A Perfetto trace shows one long slice on the main thread under `onTracksChanged`, with `read` calls beneath it.

```kotlin
// After: slow work off main, player call back on main
override fun onTracksChanged(tracks: Tracks) {
    val event = TrackEvent.from(tracks)            // cheap: just copy what you need
    scope.launch(Dispatchers.IO) {
        val prefs = prefsStore.read()              // disk + parsing in the background
        analytics.enqueue(event)                   // queued, sent in batches
        withContext(Dispatchers.Main) { applyPreferredQuality(prefs) }   // player is touched on main only
    }
}
```

The callback now returns in microseconds. Even better, read the preferences once at start-up and keep them in memory, so there's nothing to load on a track change.

> [!WARNING]
> Remember the threading rule (Ch. 4): you can't call the player from a background thread. Do the slow work on a background dispatcher, then post the **result** to main and call the player there.

## ANR Types, Timeouts and Signatures
Google lists these ANR types (timeouts for AOSP and Pixel; OEMs can differ):

| ANR type | Timeout | What triggers it |
|---|---|---|
| **Input dispatch** | 5 s | Main thread didn't handle a key or touch in time. The one users see |
| No focused window | 5 s | Input arrived but no window had focus (a window was still being created or was made non-focusable) |
| Broadcast, foreground intent | 10 s (≤ Android 13); 10–20 s (Android 14+) | `onReceive()` (or a `goAsync()` task) didn't finish |
| Broadcast, background intent | 60 s (≤ 13); 60–120 s (14+) | Same, for background broadcasts |
| Execute service | 20 s foreground / 200 s background | `onCreate`, `onStartCommand` or `onBind` too slow, including cold start |
| Content provider | Set by the caller | A provider query on a binder thread too slow |
| Slow job response | Not specified | `JobService.onStartJob`/`onStopJob` or `setNotification()` too slow |

**Play vitals "bad behaviour" thresholds:** user-perceived ANR rate **0.47%** of daily users overall, or **8%** on any single device model (crash rate: 1.09% / 8%), averaged over the last **28 days**. Above them, Play can lower your app's visibility and warn users on that device, so a Fire TV-only decoder hang is still a store problem for the phone app if it ships the same package.

**Reading the cluster signature:**

| Signature in Play Console / Crashlytics | Usually means |
|---|---|
| Your method at the top | Slow code on main: move it off, or make it cheaper |
| `binder transaction` / a system service call at the top | Slow IPC (e.g. `MediaCodecList`, `MediaDrm`, `AudioManager`): call once, off main, cache |
| `Unsafe.park` / `monitor contention` | Main thread waiting for a lock another thread holds |
| `nativePollOnce` ("main thread idle") | Often a late stack dump or system load. Ignore for input clusters; investigate for broadcast/service clusters |
| No stack frames | Dump timed out or process died; look at other clusters or a Perfetto trace |
| `Executing service …MediaSessionService` | Slow service start or `onCreate` |

**View threading violations** (touching a View from a background thread) can leak a sync barrier and freeze the UI with an ANR, a crash or a silent freeze. Fixed in Android 17, but older devices still show it. Catch it in debug builds:

```kotlin
View.registerCalledFromWrongThreadListener(object : View.CalledFromWrongThreadListener {
    override fun onCalledFromWrongThread() {
        Log.e(TAG, "View touched off main thread", Exception())
        View.unregisterCalledFromWrongThreadListener(this)
    }
})
```

**Catch main-thread I/O before users do:**

```kotlin
if (BuildConfig.DEBUG) {
    StrictMode.setThreadPolicy(StrictMode.ThreadPolicy.Builder()
        .detectDiskReads().detectDiskWrites().detectNetwork()
        .penaltyLog().build())
    StrictMode.setVmPolicy(StrictMode.VmPolicy.Builder()
        .detectLeakedClosableObjects().detectActivityLeaks()
        .penaltyLog().build())
}
```

**Learn why the process died last time** (API 30+), including the ANR trace, and send it with your next analytics batch:

```kotlin
val am = context.getSystemService(ActivityManager::class.java)
am.getHistoricalProcessExitReasons(context.packageName, 0, 5).forEach { info ->
    if (info.reason == ApplicationExitInfo.REASON_ANR) {
        val trace = info.traceInputStream?.bufferedReader()?.readText()
        report("anr", info.timestamp, info.description, trace?.take(20_000))
    }
}
```

## Memory Leaks and Heap Pressure
From earlier chapters, the leaks that matter most in a player:

| Leak | Symptom | Fix |
|---|---|---|
| Player never stopped/released | Heap climbs while "nothing" plays; decoders held (Ch. 5) | `stop()` in `onStop`, `release()` when done |
| Activity captured by player/listener/ViewModel | LeakCanary reports Activity leak; OOM on rotation | Application context in long-lived objects; remove listeners |
| Surface not cleared | Black video or codec errors after background | `clearVideoSurface()` on destroy |
| Several players alive at once (feeds, previews) | OOM, decoder 4001 | Pool or reuse players; cap concurrent players |
| Buffer too big for the device | GC churn, dropped frames, OOM (Ch. 7) | Per-device `LoadControl`, `setMaxVideoSize` |

## Fast Startup
Fox went from >5 s video start in 2020 to **~1 s** in 2025 <span class="ev ev--c">Confirmed</span>. Startup time is a sum; attack every term:

```dg
canvas 760 150
title "Where video start time goes"
box a 10 50 110 56 "App/screen" "start" m
box b 130 50 110 56 "Auth +\nentitlement" "API calls" a
box c 250 50 110 56 "Manifest" "fetch + parse" b
box d 370 50 110 56 "DRM license" "request" r
box e 490 50 120 56 "First segments" "to bufferForPlayback" b
box f 620 50 130 56 "Decoder +\nfirst frame" "" g
arrow a b
arrow b c
arrow c d
arrow d e
arrow e f
```

| Term | Techniques |
|---|---|
| App/screen start | Baseline Profiles, lazy init, avoid main-thread I/O; Macrobenchmark `StartupTimingMetric` |
| Auth/entitlement | Cache tokens; prefetch entitlement on the details page |
| Manifest | Prefetch on focus/hover; chunkless preparation (HLS default); CDN caching of manifests |
| DRM license | Pre-fetch licenses for likely next content; reuse sessions; keep license server fast |
| First segments | Start on a **low rendition**; small `bufferForPlaybackMs`; seed `DefaultBandwidthMeter` with a known estimate; short first segments |
| Decoder + first frame | Keep the surface attached; reuse the player; decoder pre-warming (Media3 1.6+) for playlist transitions |

**A worked budget.** Here is a plausible start-up on a phone, before and after the techniques above (illustrative numbers):

| Term | Before | After | What changed |
|---|---|---|---|
| Screen start | 250 ms | 150 ms | Baseline Profile, no main-thread I/O |
| Auth + entitlement | 400 ms | 0 ms | Fetched while the user was on the details page |
| Manifest | 200 ms | 120 ms | Prefetched on focus; HLS chunkless preparation |
| DRM license | 350 ms | 0 ms on the critical path | Requested in parallel with the first segment instead of after it |
| First segments | 900 ms | 350 ms | Start on a low rung; `bufferForPlaybackMs` 1 s; bandwidth estimate seeded from the last session |
| Decoder + first frame | 150 ms | 100 ms | Player and surface already created |
| **Total** | **2.25 s** | **≈ 0.72 s** | |

Two lessons hide in the table. First, the biggest wins came from **removing waits from the critical path** (doing entitlement and the license earlier or in parallel), not from making any one step faster. Second, the first-segment term depends on the rendition: 1 second of video at 1 Mbps is 125 KB, at 6 Mbps it's 750 KB, which on a 10 Mbps connection is the difference between 0.1 s and 0.6 s. That's why players start low and climb.

## Preloading Feeds and Next Items
FOX One's mobile app has a vertical **Shorts** feed <span class="ev ev--c">Confirmed</span>. Feeds need the next video to start instantly without running five full players. Media3's **`DefaultPreloadManager`** prepares neighbours by distance from the current item:

```kotlin
class FeedPreloadControl(var current: Int = 0) :
    TargetPreloadStatusControl<Int, DefaultPreloadManager.PreloadStatus> {
    override fun getTargetPreloadStatus(index: Int): DefaultPreloadManager.PreloadStatus? = when {
        index - current == 1 -> DefaultPreloadManager.PreloadStatus.specifiedRangeLoaded(3_000L) // next: 3 s buffered
        index - current == -1 -> DefaultPreloadManager.PreloadStatus.specifiedRangeLoaded(1_000L)
        abs(index - current) == 2 -> DefaultPreloadManager.PreloadStatus.PRELOAD_STATUS_TRACKS_SELECTED
        abs(index - current) <= 4 -> DefaultPreloadManager.PreloadStatus.PRELOAD_STATUS_SOURCE_PREPARED
        else -> null
    }
}
val control = FeedPreloadControl()
val builder = DefaultPreloadManager.Builder(context, control)
val preloadManager = builder.build()
val player = builder.buildExoPlayer()          // shares components with the preload manager
// add items: preloadManager.add(mediaItem, index); on swipe: update control.current,
// preloadManager.setCurrentPlayingIndex(i); preloadManager.invalidate();
// player.setMediaSource(preloadManager.getMediaSource(mediaItem)!!)
```

Preload stages: **source prepared** (manifest parsed) → **tracks selected** → **range loaded** (n ms in memory) or **range cached** (on disk, needs `setCache`). One builder makes exactly one manager. Media3 1.11 adds `PlayerPool` and `rememberPooledPlayer` for Compose feeds.

> [!TIP]
> Budget preloading against memory (Ch. 7): three neighbours × 3 s × 5 Mbps is ~6 MB, fine on a phone; on a 96 MB Fire TV Stick, preload manifests only.

## Managing a Preload Manager End to End
The full lifecycle, as Google documents it:

| Step | Call | Notes |
|---|---|---|
| 1. Build | `DefaultPreloadManager.Builder(context, control)` → `build()` | A builder makes **one** manager; calling `build()` again throws, even after release |
| 2. Make the player | `builder.buildExoPlayer()` or `builder.buildExoPlayer(ExoPlayer.Builder(context).setSkipSilenceEnabled(true))` | Must come from the **same builder**; the preload builder's shared components win over the player builder's |
| 3. Add items | `addMediaItems(items, rankings)` (batch, starts preloading) or `add(item, rank)` then **`invalidate()`** | Ranking for `DefaultPreloadManager` is the list index |
| 4. Show an item | `getMediaSource(item)` → `player.setMediaSource(it)`; if `null`, `player.setMediaItem(item)` | Returns a source even if nothing is preloaded yet (user jumped far ahead) |
| 5. Item in focus | `player.play()` then `setCurrentPlayingIndex(i)` | The manager re-prioritises around `i` |
| 6. Trim | `removeMediaItems(far)` / `remove(item)`; `reset()` to clear all | e.g. drop items more than 15 positions away |
| 7. Done | `release()` in `onDestroy` | Never call it afterwards; make a **new builder** for a new manager |

```kotlin
val control = FeedPreloadControl()
val builder = DefaultPreloadManager.Builder(context, control)
    .setLoadControl(
        DefaultLoadControl.Builder()
            .setPlayerTargetBufferBytes("preload", 128 * 1024 * 1024)   // cap preload memory (here 128 MiB)
            .build())
    .setCache(simpleCache)                                              // needed for specifiedRangeCached()
val preloadManager = builder.build()
val player = builder.buildExoPlayer()

preloadManager.addMediaItems(firstPage, firstPage.indices.toList())

fun onPageSettled(index: Int, item: MediaItem) {
    val source = preloadManager.getMediaSource(item)
    if (source != null) player.setMediaSource(source) else player.setMediaItem(item)
    player.prepare()
    player.play()
    control.current = index
    preloadManager.setCurrentPlayingIndex(index)
}
```

The five statuses a `TargetPreloadStatusControl` can return: `specifiedRangeLoaded(ms)` (in memory, instant start), `specifiedRangeCached(ms)` (on disk, saves memory; needs `setCache`, else `IllegalStateException`), `PRELOAD_STATUS_TRACKS_SELECTED`, `PRELOAD_STATUS_SOURCE_PREPARED` (manifest only), and `null` / `PRELOAD_STATUS_NOT_PRELOADED`.

## Smooth Frames
- **Dropped frames** (`onDroppedVideoFrames`, `PlaybackStats.totalDroppedFrames`) come from late decoder input, GC pauses, or a busy GPU.
- **Async MediaCodec queueing**: default on Android 12+; enable on 6–11 where you see drops, especially DRM and 50/60 fps: `DefaultRenderersFactory(context).forceEnableMediaCodecAsynchronousQueueing()`.
- **SurfaceView over TextureView** (Ch. 6): no per-frame copy, no UI-thread dependency.
- **GC pressure**: reduce allocations in polling loops (reuse objects; avoid building strings every 100 ms).
- **Decoder fallback**: `setEnableDecoderFallback(true)` when a primary decoder fails to init.
- **Battery**: SurfaceView, hardware decoders, sensible buffer sizes, no wake locks when paused; Google's battery-consumption guide covers ExoPlayer specifics.
- **APK size**: R8 shrinking removes unused Media3 code (only include the modules you use).

## Measuring with Perfetto and Macrobenchmark
**Record a system trace** while reproducing a stutter or slow start: Developer options → **System Tracing** on the device, or from a computer:

```console
$ adb shell perfetto -o /data/misc/perfetto-traces/play.pftrace -t 15s \
    sched freq idle am wm gfx view binder_driver hal dalvik input res memory audio video
$ adb pull /data/misc/perfetto-traces/play.pftrace
# open it at ui.perfetto.dev
```

What to look for in a playback trace:

| Track | Healthy | Problem |
|---|---|---|
| App main thread | Short slices; idle between frames | Long slices during start → ANR risk and slow first frame |
| ExoPlayer playback thread | Regular short `doSomeWork` slices (~every 10 ms) | Long gaps or slices → late decoder input → dropped frames |
| `MediaCodec` / codec process | Steady queue/dequeue | Stalls; codec process starved for CPU |
| `binder transaction` | Rare on main | Many or long on main → move calls off main |
| `SurfaceFlinger` / frame timeline | Frames on time | Missed deadlines = visible jank |
| CPU frequency | Can ramp down while playing | Pinned at max → battery drain from software decoding or busy loops |

**Measure startup and jank in CI with Macrobenchmark**, and generate a **Baseline Profile** so the code on the play path is compiled ahead of time:

```kotlin
@RunWith(AndroidJUnit4::class)
class PlaybackBenchmark {
    @get:Rule val rule = MacrobenchmarkRule()

    @Test fun coldStartToPlaying() = rule.measureRepeated(
        packageName = "com.example.ministream",
        metrics = listOf(StartupTimingMetric(), FrameTimingMetric()),
        iterations = 10,
        startupMode = StartupMode.COLD,
    ) {
        pressHome()
        startActivityAndWait()
        device.findObject(By.res("play")).click()
        device.wait(Until.hasObject(By.res("player_surface")), 5_000)
    }
}

@RunWith(AndroidJUnit4::class)
class BaselineProfileGenerator {
    @get:Rule val rule = BaselineProfileRule()
    @Test fun generate() = rule.collect(packageName = "com.example.ministream") {
        startActivityAndWait()
        device.findObject(By.res("play")).click()   // record the play path too
    }
}
```

**LeakCanary** needs one line, `debugImplementation("com.squareup.leakcanary:leakcanary-android:<version>")`, and then reports leaked Activities, Fragments, Views and ViewModels automatically with the reference chain, which is how a player holding an Activity context shows up.

## Battery: What Google Measures
Google's ExoPlayer battery guidance is short and specific:

| Area | Guidance |
|---|---|
| When it matters | Apps where people watch a little each day: favour features and reliability. Apps where people watch **a lot** (FOX One, Tubi): weigh battery heavily |
| Where power goes | The **display** and **video decoding** dominate |
| Surface | Use **`SurfaceView`**. `TextureView` can raise total playback power by **up to 30%** on some devices |
| Video tunneling | On some **TVs**, tunneling (decode and frame timing on a dedicated hardware path) is more efficient for high-resolution video; device-specific, so test each target TV first |
| Audio | No meaningful impact for short plays or screen-on use. For **long, screen-off** listening, **audio offload** moves decoding to a DSP and saves power; it limits speed changes and silence skipping, and support varies |

Beyond Google's list, the usual suspects in a player: software decoding of a codec the device lacks in hardware (check the decoder name in `EventLogger`), polling the position every few milliseconds, wake locks held while paused (`setWakeMode` releases them correctly), and over-sized buffers that keep the radio awake longer.

## Shrinking Media3
Media3 can be a large part of an APK. Google's steps, in order of payoff:

1. **Depend only on the modules you use**, e.g. a DASH-only app: `media3-exoplayer`, `media3-exoplayer-dash`, `media3-ui`.
2. **Enable R8 code and resource shrinking** for release builds. For a DASH app this cuts ExoPlayer's size contribution by about **40%**.
3. **Name the renderers.** `DefaultRenderersFactory` references every renderer, so none can be removed:

```kotlin
val audioOnly = RenderersFactory { handler, _, audioListener, _, _ ->
    arrayOf(MediaCodecAudioRenderer(context, MediaCodecSelector.DEFAULT, handler, audioListener))
}
val player = ExoPlayer.Builder(context, audioOnly).build()   // video, text, metadata renderers stripped
```

4. **Name the extractors** (progressive media only):

```kotlin
val mp4Only = ExtractorsFactory { arrayOf(Mp4Extractor(DefaultSubtitleParserFactory())) }
val player = ExoPlayer.Builder(context, DefaultMediaSourceFactory(context, mp4Only)).build()
// No progressive content at all? Use ExtractorsFactory.EMPTY
```

5. **Skip `DefaultMediaSourceFactory`** if you build sources yourself: pass your own `MediaSource.Factory`, or `MediaSource.Factory.UNSUPPORTED` and create sources directly:

```kotlin
val player = ExoPlayer.Builder(context, MediaSource.Factory.UNSUPPORTED).build()
val source = HlsMediaSource.Factory(dataSourceFactory).createMediaSource(MediaItem.fromUri(uri))
player.setMediaSource(source)
```

> [!NOTE]
> Removing the text renderer also removes **captions**, and removing the metadata renderer removes ID3/emsg metadata (ad cues in some streams). A shared player SDK like Fox's keeps them; these tricks matter more for small companion apps.

## Inspecting Streams with FFmpeg
FFmpeg is a bonus skill in your posting <span class="ev ev--c">Confirmed</span>, and Tubi's transcoding layer is built on it <span class="ev ev--c">Confirmed</span>. As a player engineer you'll mostly *inspect*:

```console
$ ffprobe -hide_banner -show_streams -select_streams v -of compact "https://…/1080p/seg123.m4s"
$ ffprobe -show_frames -select_streams v -show_entries frame=pict_type,key_frame,pts_time seg.ts | head
$ ffmpeg -i input.mp4 -c:v libx264 -g 48 -keyint_min 48 -sc_threshold 0 -hls_time 2 -hls_playlist_type vod out.m3u8
```

The second command lists I/P/B frames (Ch. 2) to check whether a segment starts on a keyframe; the third makes a small HLS test stream with a fixed 2 s GOP (48 frames at 24 fps) so every segment starts with an I-frame.
