---
title: "Tracks, Buffers and Memory"
tagline: "Build quality, audio and caption menus from the Tracks API, size buffers with LoadControl, and keep ExoPlayer inside a Fire TV Stick's tiny Java heap."
order: 7
stage: 2
track: Course + beyond
minutes: 33
topics:
  - "The Tracks API"
  - "TrackSelectionParameters"
  - "Constraints vs Specific Tracks"
  - "Building Track Menus"
  - "How LoadControl Buffers"
  - "The Network Stack and Disk Cache"
  - "Where ExoPlayer's Memory Goes"
  - "Heap Limits on Real Devices"
  - "How Android Manages App Memory"
  - "Fixing OutOfMemoryError"
optional: ["The Network Stack and Disk Cache"]
quiz:
  - q: "ExoPlayer's media buffer lives in…"
    options: ["Native memory only", "The Java heap (SampleDataQueue) plus in-flight network requests", "GPU memory", "The CDN"]
    answer: 1
    why: "ExoPlayer, OkHttp and Cronet are Java libraries: buffered samples and unfinished downloads count against the Java heap limit."
  - q: "A Fire TV Stick (2nd gen) has a 96 MB heapgrowthlimit. Default buffers at 2.5 MB/s plus 15 MB of app memory need…"
    options: ["~40 MB, fine", "~140 MB, OutOfMemoryError", "~96 MB exactly", "Nothing, buffers are native"]
    answer: 1
    why: "2.5 MB/s × 50 s + 15 MB ≈ 140 MB, far over 96 MB."
  - q: "Which call caps resolution at 720p without disabling ABR?"
    options: ["setMaxVideoSize(Int.MAX_VALUE, 720) on TrackSelectionParameters", "setBufferDurationsMs(720, …)", "setTrackTypeDisabled(VIDEO)", "largeHeap=true"]
    answer: 0
    why: "ABR still adapts, but only among tracks up to 720 px high."
  - q: "Why can excessive GC drop frames even with a SurfaceView?"
    options: ["GC pauses every Java thread, including ExoPlayer's playback thread", "GC clears the surface", "SurfaceView runs on the UI thread", "It can't"]
    answer: 0
    why: "SurfaceView protects you from UI-thread jank, not from GC pauses that stall the threads feeding the decoder."
  - q: "What does bufferForPlaybackMs (default 1,000 ms since Media3 1.6) control?"
    options: ["Maximum buffer", "How much must be buffered before playback starts or resumes after a seek", "Back buffer", "Bandwidth estimate"]
    answer: 1
    why: "It trades startup time against the risk of an immediate rebuffer. After a rebuffer, the bigger bufferForPlaybackAfterRebufferMs applies."
sources:
  - { t: "Track selection", u: "https://developer.android.com/media/media3/exoplayer/track-selection", k: guide }
  - { t: "DefaultLoadControl reference", u: "https://developer.android.com/reference/androidx/media3/exoplayer/DefaultLoadControl", k: guide }
  - { t: "Customizing ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/customization", k: guide }
  - { t: "Memory overview (heap limits, largeHeap)", u: "https://developer.android.com/topic/performance/memory-overview", k: guide }
  - { t: "Manage your app's memory", u: "https://developer.android.com/topic/performance/memory", k: guide }
  - { t: "Network stacks (OkHttp, Cronet, caching)", u: "https://developer.android.com/media/media3/exoplayer/network-stacks", k: guide }
---

> [!BASICS]
> **Tracks.** One stream usually contains many choices: several video qualities, audio in different languages, caption tracks. Each is a **track**. ExoPlayer lists them all, marks which the device can actually play, and picks one of each kind. You can guide that choice ("prefer Spanish audio", "never above 1080p").
>
> **Buffering.** The **buffer** is video already downloaded but not yet shown, like water in a tank. A full tank keeps playback going through network dips; an empty tank means the dreaded spinner (**rebuffering**). But the tank lives in the app's memory, and cheap TV sticks have very little. Too big a buffer and the app crashes with **OutOfMemoryError**; too small and it stalls. This chapter is about getting that balance right.

## The Tracks API
After the manifest is parsed, `onTracksChanged(tracks)` delivers everything the player could play. The structure:

```dg
canvas 760 200
title "Tracks structure"
box tr 20 70 120 56 "Tracks" "player.currentTracks" w
box g1 200 20 170 52 "Tracks.Group" "type VIDEO" b
box g2 200 80 170 52 "Tracks.Group" "type AUDIO (en)" b
box g3 200 140 170 52 "Tracks.Group" "type TEXT (en CC)" b
box f1 430 20 300 52 "Format[i]: 1280x720, avc1.4d401f, 3 Mbps" "isTrackSupported(i) · isTrackSelected(i)" a
box mtg 430 110 300 52 "group.mediaTrackGroup" "the TrackGroup you pass to an override" g
arrow tr g1 from=r to=l fs=-14 mx=165
arrow tr g2 from=r to=l fs=8
arrow tr g3 from=r to=l fs=20 mx=165
arrow g1 f1 from=r to=l fs=-6 ts=-6
arrow g1 mtg from=r to=l fs=14 mx=400
```

- A **`Tracks.Group`** is one set of interchangeable tracks (a DASH AdaptationSet or HLS variant group) with a `type` (`C.TRACK_TYPE_VIDEO`, `AUDIO`, `TEXT`).
- Each track index has a **`Format`** (`width`, `height`, `bitrate`, `codecs`, `language`, `label`, `roleFlags`), **`isTrackSupported(i)`** (can this device decode it?) and **`isTrackSelected(i)`**.
- **`group.mediaTrackGroup`** is the underlying `TrackGroup`, needed to build overrides.
- Group-level helpers: `group.isSelected` (any track in it chosen), `group.isSupported` (any track playable), `group.isAdaptiveSupported`.

**What it looks like for a real stream.** For the HLS multivariant playlist in Ch. 3 (five video variants, English and Spanish audio, English CEA-608 captions), on a 1080p phone without HEVC Main10 support, `player.currentTracks` would contain roughly:

```text
Group 0  VIDEO  (adaptive)
   [0] 640x360    avc1.4d401e   0.8 Mbps  supported  selected
   [1] 960x540    avc1.4d401f   1.8 Mbps  supported  selected
   [2] 1280x720   avc1.4d401f   3.0 Mbps  supported  selected
   [3] 1920x1080  avc1.64002a   6.0 Mbps  supported  selected
   [4] 3840x2160  hvc1.2.4.L153 16 Mbps   NOT supported
Group 1  AUDIO  en  mp4a.40.2  stereo    supported  selected
Group 2  AUDIO  es  mp4a.40.2  stereo    supported
Group 3  TEXT   en  CEA-608 (CC1)        supported
```

Read it like this: in group 0, *four* tracks are "selected" because ABR is allowed to move between them; only one is actually playing at any moment. Track 4 is listed but unsupported, so ABR will never pick it and your menu should hide it. Only one audio group is selected (English, from the device language), and the caption group isn't selected because captions are off by default. Every menu you build is a view of this structure.

**How tracks are grouped** (Google's rules):
- Tracks in one group present **the same content** in different formats. A main video feed in five bitrates and an alternate camera angle in two bitrates are **two** video groups (5 + 2 tracks). That's exactly how a multi-angle sports feed would appear.
- Audio in **different languages** is never grouped together; same-language audio that differs only in bitrate, sample rate or channel count can be. Same for text.
- **Supported** means this device can decode and render it. Several supported groups of one type are supported *individually*: the player won't necessarily play two at once.
- **Selected** with several tracks in one group means **adaptive playback** across them (only one plays at any moment).

## TrackSelectionParameters
You never pick tracks directly; you set **constraints and preferences** and the selector (plus ABR) obeys them. Always start from the current parameters with `buildUpon()`:

```kotlin
player.trackSelectionParameters = player.trackSelectionParameters.buildUpon()
    .setPreferredAudioLanguage("en")
    .setPreferredTextLanguage("en")                     // auto-enable captions in this language
    .setMaxVideoSize(Int.MAX_VALUE, 1080)              // never above 1080p (ABR still adapts below)
    .setMaxVideoBitrate(8_000_000)                     // cellular data saver
    .setViewportSizeToPhysicalDisplaySize(context, true) // don't fetch 4K for a 720p panel
    .build()
```

| Goal | Call |
|---|---|
| Pin one track (user picked "720p") | `setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, listOf(i)))` |
| Back to Auto (ABR) | `clearOverridesOfType(C.TRACK_TYPE_VIDEO)` |
| Turn captions off | `setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)` (or `setIgnoredTextSelectionFlags`) |
| Captions on in a language | `setTrackTypeDisabled(TEXT, false)` + `setPreferredTextLanguage("es")` |
| Mini-player / split view | `setMaxVideoSize(…, 720)` |
| Data saver | `setMaxVideoBitrate(…)` |
| Audio description track | `setPreferredAudioRoleFlags(C.ROLE_FLAG_DESCRIBES_VIDEO)` (Ch. 11) |

> [!NOTE]
> TV-specific options like **tunneling** live on `DefaultTrackSelector.Parameters` (`setTunnelingEnabled(true)`); Ch. 13.

## Constraints vs Specific Tracks
Google recommends **constraints** (max size, preferred language, max bitrate…) over picking exact tracks wherever possible:

- Constraints can be set **before** the player has prepared anything; specific tracks can only be picked after `onTracksChanged`.
- Constraints apply to **every item in the playlist**, even when items have different tracks. A preferred audio language carries from the pre-roll to the game to the post-game show; a `TrackSelectionOverride` does not.
- ExoPlayer's defaults are already sensible: video is limited to the **display size**, and audio prefers the **system locale's language**.

**Override caveat:** a `TrackSelectionOverride` only applies to items whose `TrackGroup` **exactly matches** the one in the override. After a channel switch or ad break, a "720p" override may silently stop applying. Persist the user's *intent* (e.g. "cap at 720p") and translate it into constraints, or re-apply overrides on `onTracksChanged`.

**Disabling one group** (rather than a whole type): add an empty override, `addOverride(TrackSelectionOverride(group.mediaTrackGroup, listOf()))`.

**Other useful knobs:**
- `setMaxVideoSizeSd()` — shorthand cap for data-saver modes.
- `setForceLowestBitrate(true)` / `setForceHighestSupportedBitrate(true)` — testing and special modes.
- `DefaultTrackSelector.Parameters` `setAllowVideoMixedMimeTypeAdaptiveness(true)` — allow ABR to switch between codecs (e.g. H.264 ↔ HEVC rungs); off by default because a codec switch needs a decoder change.
- **Audio offload** (`TrackSelectionParameters.AudioOffloadPreferences` with `AUDIO_OFFLOAD_MODE_ENABLED`) hands audio decoding to a low-power DSP: big battery wins for long screen-off audio (e.g. a radio-style game feed in the background).

## Building Track Menus
The course's track selector bottom sheet (Ch. 5's `SetVideoTrack`, `SetAudioTrack`, `SetSubtitleTrack`) maps `Tracks` into UI models, adding fake **"Auto"** (video) and **"None"** (subtitles) entries:

```kotlin
override fun onTracksChanged(tracks: Tracks) {
    val video = mutableListOf<VideoTrack>(VideoTrack.Auto)
    tracks.groups.forEachIndexed { gi, group ->
        if (group.type != C.TRACK_TYPE_VIDEO) return@forEachIndexed
        for (i in 0 until group.length) {
            if (!group.isTrackSupported(i)) continue            // hide undecodable tracks
            val f = group.getTrackFormat(i)
            video += VideoTrack(groupIndex = gi, trackIndex = i, label = "${f.height}p",
                selected = group.isTrackSelected(i) && hasVideoOverride())
        }
    }
    _ui.update { it.copy(trackSelectionUiModel = it.trackSelectionUiModel.copy(videoTracks = video)) }
}
```

Details that separate a good menu from a buggy one:

- Mark **Auto** as selected when there's no override, even though ABR has a real track selected.
- **De-duplicate by height**: ladders often have two 1080p rungs (30 and 60 fps, or two bitrates).
- Label audio by `Format.label ?: Locale(language).displayLanguage`, and caption tracks as "English (CC)" when they're CEA-608.
- Rebuild on every `onTracksChanged`: live manifests and ad transitions can change the set.

## How LoadControl Buffers
`DefaultLoadControl` decides when to load more and when playback may start. Its knobs (`setBufferDurationsMs`) with current defaults (Media3 1.6 lowered the two start-up values from the 2,500 / 5,000 ms the course's 1.5.1 used):

| Parameter | Default | Effect |
|---|---|---|
| `minBufferMs` | **50,000** | Keep loading until at least this much is buffered |
| `maxBufferMs` | **50,000** | Stop loading above this |
| `bufferForPlaybackMs` | **1,000** | Needed to **start** or resume after a seek |
| `bufferForPlaybackAfterRebufferMs` | **2,000** | Needed to resume after a **rebuffer** (more cautious) |
| `setTargetBufferBytes` | unset (computed from tracks) | A byte cap on top of the time limits |
| `setBackBuffer(ms, retainFromKeyframe)` | 0 | Keep already-played media for instant rewinds (costs memory) |
| Local files (`file://`, `content://`…) | min 1,000 · max 50,000 · start 1,000 · after rebuffer 1,000 | Separate defaults for on-device media since Media3 1.9 (`…ForLocalPlayback` setters) |

```kotlin
val loadControl = DefaultLoadControl.Builder()
    .setBufferDurationsMs(
        /* minBufferMs = */ 15_000,
        /* maxBufferMs = */ 15_000,
        /* bufferForPlaybackMs = */ DefaultLoadControl.DEFAULT_BUFFER_FOR_PLAYBACK_MS,
        /* bufferForPlaybackAfterRebufferMs = */ DefaultLoadControl.DEFAULT_BUFFER_FOR_PLAYBACK_AFTER_REBUFFER_MS)
    .build()
val player = ExoPlayer.Builder(context).setLoadControl(loadControl).build()
```

**Watching the buffer rules work.** With the defaults (min 50 s, max 50 s, start at 1 s, resume after a stall at 2 s), a VOD session runs like this:

1. `prepare()`: the buffer is empty; the player loads continuously.
2. At **1 s buffered**, it has enough to start (`bufferForPlaybackMs`) and moves to `STATE_READY`; with `play()` already called, the picture starts moving. Loading continues in the background.
3. Loading keeps going while the buffer is under 50 s. As each segment arrives, the buffer grows faster than playback drains it (on a good network).
4. At **50 s buffered** (`maxBufferMs`), loading **pauses**. Nothing is downloaded while the viewer watches.
5. As playback eats into it, the buffer drops below 50 s (`minBufferMs`) and loading **resumes**, one segment at a time. Because min and max are equal, the player tops up in small steps and the buffer hovers just under 50 s.
6. If the network dies, the buffer drains. At 0 s the player enters `STATE_BUFFERING` (a rebuffer). It now waits for **2 s** (`bufferForPlaybackAfterRebufferMs`) before resuming, a bit more cautious than at start-up, so it doesn't stall again a moment later.

If you set min lower than max (say 15 s and 50 s), step 5 changes: the player stops at 50 s and doesn't load again until the buffer falls all the way to 15 s, then downloads a burst back up to 50 s. That "bursty" pattern saves battery on some radios (fewer wake-ups) but means longer periods with the network idle.

The trade-offs Fox cares about: a **smaller `bufferForPlaybackMs`** means faster startup (toward Fox's ~1 s) but more early rebuffers; a **bigger max buffer** survives network dips (fewer rebuffers) but costs memory and, for live, doesn't help much because you can't buffer beyond the live edge (Ch. 8).

> [!COURSE]
> The course's labs wrap this in a `PlayerConfig(minBufferSize, maxBufferSize, maxVideoHeight)` and build both the `LoadControl` and `TrackSelectionParameters.Builder(context).setMaxVideoSize(Int.MAX_VALUE, maxVideoHeight)` from it. The narration once says the default buffer is "15 seconds", but its own arithmetic (2.5 × 50 + 15 = 140 MB) and the library defaults use **50 seconds**.

## The Network Stack and Disk Cache
Every manifest, segment and license goes through a **`DataSource`** made by a `DataSource.Factory`. Swapping the factory swaps the HTTP stack:

| Stack | Protocols | APK cost | Notes |
|---|---|---|---|
| **HttpEngine** (`HttpEngineDataSource`) | HTTP/1.1, HTTP/2, **HTTP/3 (QUIC)** | none | Built into Android 14+ (or S extensions 7); Google's recommended default there |
| **Cronet via Google Play services** (`CronetDataSource`) | HTTP/1.1, 2, 3 | < 100 KB | Recommended elsewhere; **falls back to `DefaultHttpDataSource` without Play services — i.e. on Fire TV** |
| **Cronet embedded** | HTTP/1.1, 2, 3 | ~8 MB | When many users lack Play services, or to pin the version |
| **OkHttp** (`OkHttpDataSource`) | HTTP/1.1, 2 | < 1 MB | Easy to share with the app's Retrofit client; no HTTP/3 |
| Built-in (`DefaultHttpDataSource`) | Usually HTTP/1.1 only | none | Varies by device |

```kotlin
val http = OkHttpDataSource.Factory(appOkHttpClient)          // or CronetDataSource.Factory(engine, executor)
    .setDefaultRequestProperties(mapOf("X-Client" to "fox-android"))
val dataSourceFactory = DefaultDataSource.Factory(context, http)  // adds file/asset/content:// support
val player = ExoPlayer.Builder(context)
    .setMediaSourceFactory(DefaultMediaSourceFactory(context).setDataSourceFactory(dataSourceFactory))
    .build()
```

Google's advice: use **one network stack for the whole app** (one `OkHttpClient`, `CronetEngine` or `HttpEngine`) so connections and sockets are pooled between the player and your API calls. HTTP/2 and HTTP/3 only help if the CDN supports them, but for a multi-CDN live service they cut connection setup time noticeably.

**Disk cache** (re-watching, seeking back, preloading to disk):

```kotlin
// Singletons for the whole app
val databaseProvider = StandaloneDatabaseProvider(context)
val cache = SimpleCache(File(context.cacheDir, "media"), LeastRecentlyUsedCacheEvictor(200L * 1024 * 1024), databaseProvider)
val cached = CacheDataSource.Factory().setCache(cache).setUpstreamDataSourceFactory(http)
```

Never create two `SimpleCache` instances over the same directory, always bound it with an evictor, and remember disk-cached **live** segments are rarely re-used. (Persistent offline downloads are a separate `DownloadManager` API.)

## Where ExoPlayer's Memory Goes
ExoPlayer's Java heap use comes from two places:

1. **The media buffer**, stored in `SampleDataQueue`s: up to `maxBufferMs` worth of compressed samples per track.
2. **Unfinished network requests**: segments being downloaded haven't joined the buffer yet but already occupy memory.

ExoPlayer, **OkHttp** and **Cronet** are all Java libraries, so both count against the **Java heap**, which is capped per app far below the device's physical RAM.

> [!COURSE]
> The course's WebView lab plays the same Tears of Steel stream with **Shaka Player** in a WebView (60 s buffer): the app used 250 MB+ of memory but only **14 MB of Java heap**, because the browser engine buffers in native memory. YouTube does something similar on TVs with its **Cobalt** engine, and Tubi is moving its Fire TV app onto Cobalt as well <span class="ev ev--c">Confirmed</span>. Not a reason to use a WebView, but it explains why some TV apps behave differently.

## Heap Limits on Real Devices
Two system properties set the limit, fixed at manufacture:

- **`dalvik.vm.heapgrowthlimit`**: the max Java heap for a normal app.
- **`dalvik.vm.heapsize`**: the max if the manifest sets **`android:largeHeap="true"`**.

```console
$ adb shell getprop dalvik.vm.heapgrowthlimit
256m
$ adb shell getprop dalvik.vm.heapsize
512m
```

The course's device table:

<div class="fx-filter" data-fx="filter" data-placeholder="Filter devices, e.g. Fire">

| Device | heapgrowthlimit | heapsize (largeHeap) |
|---|---|---|
| Fire TV Stick (2nd gen) | 96 MB | 256 MB |
| Fire TV Stick (3rd gen) | 128 MB | 256 MB |
| Fire TV 4K (1st gen) | 192 MB | 384 MB |
| Pixel 2 | 192 MB | 512 MB |
| Pixel 7 Pro | 256 MB | 512 MB |
| Dynalink TV Box 4K | 256 MB | 384 MB |
| TCL Q7 Google TV | 192 MB | 512 MB |

</div>

The course's rule of thumb:

> **bitrate × buffer duration + other app memory ≪ max heap size**

The "≪" matters: as usage approaches the limit, the runtime **garbage-collects constantly**, and GC pauses all Java threads, including the playback thread, so you get **dropped frames even with a SurfaceView**. Then you get `OutOfMemoryError`.

<div class="fx-box" data-fx="memory"><p class="fx-title">Will it fit? Heap calculator</p></div>

**Worked example: the Fire TV Stick 3rd gen.** Heap cap 128 MB. Suppose the app (UI, images, ads SDK, analytics) already uses about 60 MB.

- **1080p at 6 Mbps with a 50 s buffer:** 6 Mbit/s × 50 s = 300 Mbit = **37.5 MB**, plus audio (128 kbit/s × 50 s ≈ 0.8 MB), plus a segment or two in flight (6 Mbit/s × 6 s ≈ 4.5 MB each). Total player memory ≈ 45 MB, so the app sits around 105 MB of a 128 MB cap: technically under, but close enough that the garbage collector runs constantly and frames drop.
- **Same stream, 15 s buffer:** 6 × 15 = 90 Mbit ≈ 11 MB, plus in-flight ≈ 16 MB. App ≈ 76 MB: comfortable.
- **4K at 16 Mbps, 50 s:** 16 × 50 = 800 Mbit = **100 MB** for the buffer alone. Impossible on this device, and a 4K stick with a 192 MB cap would still struggle.

That's the reason TV SDKs choose buffer size by device class rather than one number for everyone.

## How Android Manages App Memory
Background you need when a Fire TV bug report says "app restarts randomly":

- **Each app has a Java heap cap** (`heapgrowthlimit`), far below physical RAM. Query it at runtime with `ActivityManager.memoryClass` (MB) and `largeMemoryClass` (with `largeHeap`). `ActivityManager.isLowRamDevice()` flags Android Go–class devices.
- **Garbage collection** reclaims unreachable objects. Modern ART collects concurrently, but allocation spikes near the cap still cause pauses and, eventually, `OutOfMemoryError`.
- **Native memory** (bitmaps on Android 8+, codec buffers, WebView) isn't counted in the Java heap cap but **is** counted by the system.
- **Low-memory killer:** when the device runs low, Android kills processes, cached/background ones first. A TV stick with 1–2 GB RAM kills aggressively, so your app in the background (and its player state) may be gone when the user returns: restore playback position from saved state, not from memory.
- **`onTrimMemory(level)`** (`ComponentCallbacks2`) tells you to shed memory: on `TRIM_MEMORY_UI_HIDDEN` release UI caches; under pressure, stop preloading and shrink image caches.
- **`largeHeap` is a last resort**: Google discourages it as a fix for leaks or bloat; bigger heaps mean longer GC pauses, and the OS may still kill you.

## Fixing OutOfMemoryError
Three levers, straight from the course, plus one more:

1. **Raise the ceiling:** `android:largeHeap="true"`. Quick, but not available everywhere you'd want, not a free lunch (bigger heaps mean longer GCs), and some very old API levels behave differently.
2. **Lower the bitrate:** cap resolution with `setMaxVideoSize` or `setMaxVideoBitrate`. The split-view lab caps both players at 720p.
3. **Shrink the buffer:** `setBufferDurationsMs(15_000, 15_000, …)` in the split-view lab.
4. **Shrink everything else:** image caches, leaked Activities, big JSON. The player is only one tenant of the heap.

> [!FOX]
> Fox's FOX One minimums include Android 6 TV devices and **Fire OS 6** <span class="ev ev--c">Confirmed</span>. The course's 96 MB stick (2nd gen) runs Fire OS 5, just below that line, but the supported low end is close: the Fire TV Stick 3rd gen and Lite (Fire OS 7, 1 GB RAM) have a 128 MB heap. A player SDK that ships one LoadControl config for every device will OOM on the low end. Expect per-device-class configs (often delivered through remote config, Ch. 15) and memory checks with `ActivityManager.getMemoryClass()` and `isLowRamDevice()`. "Memory issues across many devices" is literally in your posting.
