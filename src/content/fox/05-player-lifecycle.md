---
title: "Player States, Events and Lifecycle"
tagline: "The four states, playWhenReady vs isPlaying, every listener callback the course uses, and how not to leak memory and decoders."
order: 5
stage: 2
track: Course
minutes: 30
topics:
  - "The Four Player States"
  - "playWhenReady, isPlaying and Suppression"
  - "Listening to the Player"
  - "onEvents vs Individual Callbacks"
  - "Listening with Coroutines"
  - "Running Code at a Playback Position"
  - "Tracking Position and Time"
  - "Owning the Player: Lifecycle"
  - "Finding Leaks: Heap and Decoders"
  - "The Course App's Architecture"
optional: []
quiz:
  - q: "The user pressed pause. What is playbackState?"
    options: ["STATE_IDLE", "STATE_BUFFERING", "STATE_READY", "STATE_PAUSED"]
    answer: 2
    why: "There is no paused state. A paused player is READY with playWhenReady = false, so isPlaying is false."
  - q: "After a network error, which state is the player in and how do you retry?"
    options: ["ENDED; call play()", "IDLE; call prepare() again", "BUFFERING; wait", "RELEASED; rebuild"]
    answer: 1
    why: "Errors move the player to IDLE with playerError set. prepare() retries with the same playlist."
  - q: "What's the difference between stop() and release()?"
    options: ["No difference", "stop() frees buffers and codecs but the player can be prepared again; release() destroys it permanently", "release() only pauses", "stop() clears the playlist"]
    answer: 1
    why: "stop() returns to IDLE keeping the playlist; release() frees everything and the instance is unusable."
  - q: "Which adb command shows whether your app still holds hardware decoders?"
    options: ["adb shell dumpsys media.resource_manager", "adb logcat -c", "adb shell pm list packages", "adb shell dumpsys battery"]
    answer: 0
    why: "media.resource_manager lists codec resources per process ID. After leaving playback, your PID should hold none."
  - q: "Why does the course create ExoPlayer with the Application context in a ViewModel?"
    options: ["It's required by Media3", "So the player survives configuration changes without leaking an Activity", "To get audio focus", "To enable DRM"]
    answer: 1
    why: "A ViewModel outlives rotation; holding an Activity context there would leak it. The Application context is safe."
sources:
  - { t: "Player events (listening to the player)", u: "https://developer.android.com/media/media3/exoplayer/listening-to-player-events", k: guide }
  - { t: "The Player interface", u: "https://developer.android.com/media/media3/session/player", k: guide }
  - { t: "ExoPlayer hello world (lifecycle)", u: "https://developer.android.com/media/media3/exoplayer/hello-world", k: guide }
  - { t: "Build a media playback app", u: "https://developer.android.com/media/implement/playback-app", k: guide }
  - { t: "Android Studio profilers", u: "https://developer.android.com/studio/profile", k: tool }
  - { t: "Memory overview", u: "https://developer.android.com/topic/performance/memory-overview", k: guide }
  - { t: "Course codebase: composexy/Movies", u: "https://github.com/composexy/Movies", k: tool }
---

> [!BASICS]
> **A player has moods.** At any moment ExoPlayer is in one of four states: **idle** (nothing loaded), **buffering** (waiting for data), **ready** (able to play) or **ended** (finished). Your app's UI reacts to these: show a spinner when buffering, show a replay button when ended. The course explains this with a car: stopped, out of fuel, running, arrived.
>
> Two more ideas matter just as much:
>
> - **Listening**: the player tells you when things change (state, errors, tracks) through a *listener*, a callback object you register.
> - **Lifecycle**: an Android screen (an *Activity*) is created, shown, hidden and destroyed as the user moves around. The player holds heavy, shared resources (hardware decoders, memory), so it must be created and **released** at the right moments. Forget to release it and you get a **memory leak**: memory that can never be freed, which eventually crashes the app.

## The Four Player States
Every `Player` is in exactly one `playbackState`. The course explains them with a car; the simulator below lets you drive it.

```dg
canvas 760 230
title "ExoPlayer state machine"
box idle 30 90 130 52 "STATE_IDLE" "nothing loaded" w
box buf 230 20 150 52 "STATE_BUFFERING" "loading, can't play yet" a
box ready 450 90 140 52 "STATE_READY" "can play now" g
box ended 450 170 140 52 "STATE_ENDED" "reached the end" b
box rel 660 90 90 52 "RELEASED" "final" r
arrow idle buf "prepare()" w from=t to=l
arrow buf ready "enough buffered" g from=r to=t
arrow ready buf "buffer empty / seek" a from=l to=b my=105 ts=20 fs=-10
arrow ready ended "end of playlist" b
arrow ready idle "stop() / error" r from=l to=r fs=16 ts=16
arrow ready rel "release()" r
caption "Errors from any state land in IDLE with playerError set; release() can happen from any state."
```

<figure class="fx-fig"><img src="/learn/fox/img/player-state-machine.webp" alt="Two matching state diagrams: ExoPlayer's Idle, Buffering, Ready, Ended and Released states, and below them a car's Stopped, No fuel, Running, End and Released states" loading="lazy" decoding="async" /><figcaption><b>The course's analogy: prepare() is starting the engine, buffering is waiting for fuel, ready is driving, ended is arriving, and release() is selling the car. A playback error drops you back to idle, like an engine failure.</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>

| State | Means | Car analogy (course) |
|---|---|---|
| `STATE_IDLE` | Initial state, after `stop()`, or after an error. No resources held | Engine off |
| `STATE_BUFFERING` | Wants to play but not enough data buffered | Engine on, waiting for fuel |
| `STATE_READY` | Can play immediately from the current position | Ready to drive (moving only if you press the pedal) |
| `STATE_ENDED` | Finished playing the playlist | Arrived |
| *released* | `release()` called; not a state you can query, the instance is dead | Car scrapped |

<div class="fx-box" data-fx="states"><p class="fx-title">Drive the player: ExoPlayer state simulator</p></div>

Things to try: call `prepare()` before `setMediaItem()` (it goes straight to ENDED), throw an error and retry with `prepare()`, pause and notice the state stays READY, then `release()` and see nothing works any more.

## playWhenReady, isPlaying and Suppression
Three values describe "is it playing", and confusing them causes real bugs:

- **`playWhenReady`**: the user's *intent*. `play()` sets it true, `pause()` false. It doesn't change the state.
- **`playbackState`**: the engine's *capability* (above).
- **`isPlaying`**: the truth on screen: `playbackState == STATE_READY && playWhenReady && playbackSuppressionReason == NONE`.

**Suppression** is the case people forget: playback can be paused by the system without the user, for example on transient audio focus loss (a phone call) when you let ExoPlayer handle focus. `onPlaybackSuppressionReasonChanged` tells you why.

> [!TIP]
> Drive your play/pause button and "is playing" analytics from **`onIsPlayingChanged`**, not from button clicks or `playWhenReady`. The course's `PlayerViewModel` maps `onPlaybackStateChanged` + `onIsPlayingChanged` into one UI enum: `IDLE, PLAYING, PAUSED, BUFFERING, COMPLETED, ERROR`, with IDLE becoming ERROR when `player.playerError != null`.

## Listening to the Player
Register a `Player.Listener` with `player.addListener(listener)`. The callbacks the course relies on, plus the ones you'll meet at Fox:

| Callback | Fires when | Course / Fox use |
|---|---|---|
| `onPlaybackStateChanged(state)` | State changes | Map to UI state; buffering spinner |
| `onIsPlayingChanged(isPlaying)` | Actually starts/stops playing | Play/pause icon, QoE "playing time" |
| `onPlayerError(error)` | Fatal error (player goes IDLE) | Error UI, retry logic, error analytics (Ch. 15) |
| `onVideoSizeChanged(videoSize)` | Decoder reports size | Aspect ratio: `width * pixelWidthHeightRatio / height`; ignore `VideoSize.UNKNOWN` |
| `onTracksChanged(tracks)` | Available/selected tracks change | Build quality, audio and caption menus |
| `onCues(cueGroup)` | Subtitle cues change | Feed `SubtitleView.setCues()` or a Compose caption view |
| `onRenderedFirstFrame()` | First video frame shown | Startup time measurement, hide the poster |
| `onTimelineChanged(timeline, reason)` | Playlist/manifest updates (every live window refresh) | Duration, ad groups, live window |
| `onPositionDiscontinuity(old, new, reason)` | Seek, ad transition, period change | Ad tracking, seek analytics |
| `onMetadata(metadata)` | Timed metadata (ID3, EMSG) | SSAI ad markers (Ch. 9) |
| `onEvents(player, events)` | After any batch of the above | Efficient "update everything once" UI |

```kotlin
player.addListener(object : Player.Listener {
    override fun onEvents(player: Player, events: Player.Events) {
        if (events.containsAny(Player.EVENT_PLAYBACK_STATE_CHANGED, Player.EVENT_IS_PLAYING_CHANGED,
                Player.EVENT_PLAYER_ERROR)) {
            _ui.update { it.copy(playbackState = mapState(player)) }
        }
    }
    override fun onVideoSizeChanged(videoSize: VideoSize) {
        if (videoSize == VideoSize.UNKNOWN || videoSize.height == 0) return
        val ratio = videoSize.width * videoSize.pixelWidthHeightRatio / videoSize.height
        _ui.update { it.copy(videoAspectRatio = ratio) }
    }
})
```

> [!NOTE]
> Listener callbacks run on the application (main) thread. Keep them cheap: update state and return. Several events in one loop iteration are delivered individually *and* summarised in `onEvents`, so don't do the same work twice.

### A normal session, as the listener sees it
It's much easier to use the callbacks once you've seen the order they arrive in. Here is a typical on-demand session, start to finish (attach `EventLogger` from Ch. 16 and you'll see this in Logcat):

| You do | Callbacks you receive (roughly in this order) |
|---|---|
| `setMediaItem(item)` | `onTimelineChanged(…, PLAYLIST_CHANGED)`, `onMediaItemTransition(item, PLAYLIST_CHANGED)` |
| `prepare()` | `onPlaybackStateChanged(STATE_BUFFERING)` |
| (manifest loaded) | `onTimelineChanged(…, SOURCE_UPDATE)`: duration is now known; `onTracksChanged(tracks)`: menus can be built |
| (first segments decoded) | `onVideoSizeChanged(1280×720)`, `onRenderedFirstFrame()`, `onPlaybackStateChanged(STATE_READY)` (the first frame and READY arrive close together; either can come first) |
| `play()` | `onPlayWhenReadyChanged(true, USER_REQUEST)`, `onIsPlayingChanged(true)` |
| (network dips, buffer empties) | `onPlaybackStateChanged(STATE_BUFFERING)`, `onIsPlayingChanged(false)`, … then `STATE_READY`, `onIsPlayingChanged(true)` |
| `seekTo(600_000)` | `onPositionDiscontinuity(old, new, SEEK)`, then usually `STATE_BUFFERING` → `STATE_READY` |
| (ABR switches up) | `onVideoSizeChanged(1920×1080)` when the new rendition reaches the screen |
| (end of content) | `onPlaybackStateChanged(STATE_ENDED)`, `onIsPlayingChanged(false)` |
| (or a fatal error) | `onPlayerError(error)`, then `onPlaybackStateChanged(STATE_IDLE)` |

Two things to notice. First, `onIsPlayingChanged` tracks the *combination* of "user wants to play" and "player is able to play", which is why it flips on every stall: that's exactly what you want for a play/pause icon and for counting watch time. Second, each `onEvents` call wraps up the individual callbacks that happened in the same step, so "STATE_BUFFERING + isPlaying false" arrives as one batch you can handle once.

## onEvents vs Individual Callbacks
`onEvents` is always called **after** the individual callbacks for the same batch. Google's guidance on which to use:

| Use individual callbacks when… | Use `onEvents` when… |
|---|---|
| You need the **reason** (`onPlayWhenReadyChanged(…, reason)`, `onMediaItemTransition(…, reason)`, `onPositionDiscontinuity(old, new, reason)`) | The same logic applies to several events (refresh the whole UI) |
| You only use the new value passed in | You need to call back into the `Player` (e.g. seek after a transition) |
| You feed analytics that need **every** event | You combine several state values, or use `Player` getters with the new `Timeline`: **only safe inside `onEvents`** |
| You want the code to show what triggered it | You care whether events happened together (buffering *because of* a transition) |

You can combine them: record the reason in `onMediaItemTransition`, act in `onEvents`.

Other details from the events guide:
- **`onPlayerError` fires immediately before** the state changes to IDLE. ExoPlayer passes an `ExoPlaybackException` (fields `type` — SOURCE, RENDERER, UNEXPECTED, REMOTE — and `rendererIndex`/`rendererFormat` for decoder failures).
- **HTTP details:** `error.cause` is an `HttpDataSource.HttpDataSourceException`; if it's an `InvalidResponseCodeException`, read `responseCode`, `responseMessage` and `headerFields`.
- **Seeks** produce `onPositionDiscontinuity(…, DISCONTINUITY_REASON_SEEK)` with `PositionInfo` before and after, then *maybe* a state change.
- **Metadata** (`onMediaMetadataChanged`) changes on transitions, in-stream metadata (ID3 titles) or item updates.
- **Scrubbing mode:** `exoPlayer.setScrubbingModeEnabled(true)` while the user drags the seek bar: playback is suppressed (`PLAYBACK_SUPPRESSION_REASON_SCRUBBING`), intermediate seeks may be dropped (`AnalyticsListener.onDroppedSeeksWhileScrubbing`), and seeking feels instant. Turn it off on release of the thumb.

## Listening with Coroutines
`media3-common-ktx` adds suspending listeners, so you don't register/unregister manually:

```kotlin
viewModelScope.launch {
    player.listenTo(Player.EVENT_PLAYBACK_STATE_CHANGED, Player.EVENT_PLAYER_ERROR) { events ->
        // `this` is the Player
        if (events.contains(Player.EVENT_PLAYBACK_STATE_CHANGED)) updateUi(playbackState)
        if (events.contains(Player.EVENT_PLAYER_ERROR)) handleError(playerError)
    }
}
// player.listen { events -> … } receives every event
```

The lambda always runs on the player's application thread, so reading player state inside is safe, and listening stops when the scope is cancelled. The catch: coroutine listeners get `onEvents`-style callbacks only, **without transient arguments** (the `reason` of a transition, `oldPosition` of a discontinuity). Use a `Player.Listener` when you need those.

## Running Code at a Playback Position
To do something exactly at a media position (show a "Key play" overlay, fire a custom beacon, prefetch the next item 10 s before the end), use a **`PlayerMessage`** instead of polling:

```kotlin
player.createMessage { messageType, payload -> showOverlay(payload as KeyPlay) }
    .setLooper(Looper.getMainLooper())                 // default is the playback thread
    .setPosition(/* mediaItemIndex = */ 0, /* positionMs = */ 120_000)
    .setPayload(keyPlay)
    .setDeleteAfterDelivery(false)                      // fire every time (after seeks/repeats), not just once
    .send()
```

How it works: `createMessage` registers a target (the lambda). `setPosition(0, 120_000)` says "deliver this when the first playlist item reaches 2:00". The playback thread checks pending messages as it advances, so delivery is accurate to the frame, without you running a timer. `setLooper(Looper.getMainLooper())` makes the lambda run on the main thread, which you need for UI work like showing an overlay (the default is the playback thread, where touching views would crash). With `setDeleteAfterDelivery(false)` the message stays registered, so a viewer who seeks back past 2:00 sees the overlay again.

## Tracking Position and Time
Position isn't pushed by a callback (it changes every frame), so you poll it. The course polls once a second while playing:

```kotlin
viewModelScope.launch {
    while (isActive) {
        _ui.update { it.copy(timeline = TimelineUiModel(
            durationMs = player.contentDuration,
            currentPositionMs = player.contentPosition,
            bufferedPositionMs = player.contentBufferedPosition)) }
        delay(1_000)
    }
}
```

- Use **`contentPosition` / `contentDuration` / `contentBufferedPosition`** when ads can play: `currentPosition` is the *ad's* position during an ad.
- `duration` is `C.TIME_UNSET` until known; for live it's the **window length**, not the event length (Ch. 8).
- Google's own example polls with `handler.postDelayed` — "the listener interface doesn't include any callbacks to track normal playback progression".
- Compose's `media3-ui-compose` state holders (`ProgressStateWithTickInterval` and friends) do this polling for you, smoothing live positions.

> [!COURSE]
> The course's `Rewind`, `FastForward` and `Seek` actions use `seekTo(currentPosition ± amount)` and a scrubber built on `DefaultTimeBar`, which shows played (0xCCFF0000), buffered (0x77FF0000) and ad markers. Seeking during an ad is blocked.

## Owning the Player: Lifecycle
A player holds two expensive system resources: **memory** for buffered media and **hardware decoders**. Lifecycle mistakes leak both.

```dg
canvas 760 200
title "Who owns what in the course app"
box act 20 30 170 56 "PlaybackActivity" "onStart / onStop" w
box vm 290 30 170 56 "PlayerViewModel" "holds ExoPlayer" g
box exo 560 30 180 56 "ExoPlayer" "Application context" b
box surf 20 130 170 56 "Video surface" "AndroidExternalSurface" w
arrow act vm "Start / Stop\nactions" w ly=-12
arrow vm exo "prepare / stop\n/ release" g ly=-12
arrow surf vm "AttachSurface / DetachSurface" a from=r to=b
caption "The ViewModel survives rotation; the Activity tells it when it is visible; the surface tells it when frames have somewhere to go."
```

The course's pattern, and why each line exists:

| Lifecycle point | Call | Why |
|---|---|---|
| `ViewModel` init | `ExoPlayer.Builder(application).build()` | One player per screen, survives rotation; **Application** context so no Activity leak |
| `Activity.onStart` | `prepare()` + `play()` (course `Start` action) | Only play when the screen is visible |
| `Activity.onStop` | `stop()` (course `Stop` action) | Frees buffers and codecs while in the background. Without this the course app hit `OutOfMemoryError` after re-opening a video a few times |
| Surface created / destroyed | `setVideoSurface(surface)` / `clearVideoSurface()` | Frames need a live surface; a destroyed surface must be detached |
| `ViewModel.onCleared` | `release()` | Gives back everything for good |

```kotlin
// Course-style Compose surface wiring
AndroidExternalSurface(modifier = Modifier.aspectRatio(ui.videoAspectRatio)) {
    onSurface { surface, _, _ ->
        onAction(AttachSurface(surface))          // player.setVideoSurface(surface)
        surface.onDestroyed { onAction(DetachSurface) } // player.clearVideoSurface()
    }
}
```

> [!DOCS]
> Google's hello-world guide recommends initialising the player in `onStart` and releasing it in `onStop` on API 24+ (multi-window means a paused Activity can still be visible). The course instead keeps the instance in a ViewModel and only *stops* it in `onStop`, which avoids rebuilding the player on every background/foreground. Both are valid; what matters is that nothing keeps loading or holding decoders while you're invisible, unless you deliberately support background audio through a `MediaSessionService` (Ch. 12).

### What goes wrong when a lifecycle call is missing
Each row in the table above prevents a specific bug. Knowing the symptom helps you work backwards from a bug report:

| Missing or wrong | Symptom | Why |
|---|---|---|
| No `stop()` (or `pause()` + release) in `onStop` | Battery and data drain in the background; memory climbs each time the user re-opens a video; eventually `OutOfMemoryError` | The player keeps downloading and buffering for a screen nobody can see |
| No `release()` when the screen is gone for good | The *next* video fails with decoder error 4001, especially on Fire TV | The old player still holds the hardware decoder, and the device has only one or two |
| Player built with an **Activity** context and kept in a ViewModel | A whole Activity (and its views) stays in memory after rotation | The ViewModel outlives the Activity but still references it |
| No `clearVideoSurface()` when the surface is destroyed | Black video or a log line like "surface abandoned" when coming back; sometimes a decoder error | The decoder is still trying to draw onto a surface that no longer exists |
| `setMediaItem()` called again in every `onStart` | Returning from the background restarts the video from 0:00 | `setMediaItem()` resets the position by default. After `stop()`, the player keeps its item and position, so calling just `prepare()` + `play()` resumes where the viewer left off |

**Rotation and full screen.** The course sets `android:configChanges="orientation|screenSize"` on `PlaybackActivity`, hides system bars with `WindowInsetsControllerCompat(window, view).hide(WindowInsetsCompat.Type.systemBars())`, and switches `requestedOrientation` for full screen. Without the `configChanges` line, locking to landscape destroys and recreates the Activity, and in the split-view lab the two surfaces left composition without releasing their players: a leak.

## Finding Leaks: Heap and Decoders
The course found its leak two ways. Learn both; you'll use them on Fire TV bugs.

1. **Android Studio Profiler → Memory.** Start playback: Java heap climbs (~12 MB → 120 MB+) as media buffers. Back out and force GC: if the heap keeps climbing, the player is **still downloading**. After adding `stop()` in `onStop`, heap drops on back.
2. **Decoder leaks with adb:**

```console
$ adb shell ps -A | grep movies          # find your app's PID
$ adb shell dumpsys media.resource_manager
```

Look for entries with your PID. While playing you'll see an **audio decoder and a video decoder**. After you leave playback there should be **none**. If they're still listed, something didn't `stop()` or `release()`.

> [!FOX]
> On TV hardware decoders are scarce (Ch. 10: one secure H.264 instance on some Fire TV models). A leaked decoder in one screen can make the *next* screen fail with `ERROR_CODE_DECODER_INIT_FAILED` (4001), which is exactly the error code Tubi chased on Android TV <span class="ev ev--c">Confirmed</span>. Your posting's "memory and ANR issues" line starts here.

## The Course App's Architecture
The course builds a small but realistic MVI-style player screen. It's a good model for how a player SDK exposes state:

```kotlin
sealed interface Action
data class Init(val streamUrl: String, val adTagUrl: String?) : Action
data class Start(val positionInMs: Long? = null) : Action
data object Pause : Action
data object Resume : Action
data object Stop : Action
data class Seek(val targetInMs: Long) : Action
data class Rewind(val amountInMs: Int) : Action
data class FastForward(val amountInMs: Int) : Action
data class AttachSurface(val surface: Surface) : Action
data object DetachSurface : Action
data class SetVideoTrack(val track: VideoTrack) : Action
data class SetAudioTrack(val track: AudioTrack) : Action
data class SetSubtitleTrack(val track: SubtitleTrack) : Action
```

- **One way in:** the UI sends `Action`s to `PlayerViewModel.handleAction()`; nothing calls ExoPlayer directly.
- **One way out:** a `StateFlow<PlayerUiModel>` with `videoAspectRatio`, `playbackState`, `timelineUiModel`, `trackSelectionUiModel`, `adUiModel` (current ad break, ad groups), `currentSubtitles`, `playerControlsVisible` and `isFullScreen`.
- **Player isolation:** ExoPlayer types never leak into composables, so you could swap the engine or fake it in tests.

> [!FOX]
> That boundary is what a shared player SDK needs too: app teams talk to a stable API (actions + observable state), and the SDK team can change ExoPlayer internals underneath. Tubi's design goes further with a `PlayerHandler` core and feature wrappers (Ch. 17).
