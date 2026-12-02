---
title: "Live, DVR and Low Latency"
tagline: "The live window, the live edge and target offset, catching up with playback speed, falling behind the window, and how Fox beats broadcast latency."
order: 8
stage: 3
track: Beyond the course
minutes: 34
topics:
  - "Why Live Is Different"
  - "The Live Window and Live Edge"
  - "Monitoring a Live Stream in Code"
  - "Configuring Live Playback"
  - "Falling Behind the Live Window"
  - "Where Latency Comes From"
  - "Low-Latency HLS and DASH"
  - "DVR, Scrubbing and Catch-Up"
  - "Channel Switching and Multiview"
optional: []
quiz:
  - q: "For a live stream, what does player.duration return?"
    options: ["The length of the whole event", "The length of the current live window", "C.TIME_UNSET always", "Time since the player was created"]
    answer: 1
    why: "Duration is the available window; position is relative to the window start, which is why it 'jumps back' as the window slides."
  - q: "Playback fails with ERROR_CODE_BEHIND_LIVE_WINDOW. The recommended recovery?"
    options: ["release() and rebuild", "seekToDefaultPosition() then prepare()", "Increase maxBufferMs", "Disable ABR"]
    answer: 1
    why: "The media you were on was removed from the window; jump back to the default position near the live edge and prepare again."
  - q: "How does ExoPlayer keep a low-latency stream near its target offset?"
    options: ["By skipping segments", "By nudging playback speed slightly (e.g. 0.97×–1.03×)", "By lowering the bitrate only", "By reloading the manifest faster"]
    answer: 1
    why: "LivePlaybackSpeedControl adjusts speed within min/max limits; after a rebuffer it also moves the target further back."
  - q: "Which HLS tag does Google recommend for accurate live offset calculation?"
    options: ["#EXT-X-ENDLIST", "#EXT-X-PROGRAM-DATE-TIME", "#EXT-X-BYTERANGE", "#EXT-X-VERSION"]
    answer: 1
    why: "Program date time ties segments to wall-clock time so the player can compute the live offset."
  - q: "By default, how close to the end of an HLS live playlist should a player start?"
    options: ["At the very last segment", "About three target durations back", "At the first segment", "10 minutes back"]
    answer: 1
    why: "RFC 8216 says not to start closer than three target durations from the end unless the server specifies a hold-back."
sources:
  - { t: "Live streaming in ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/live-streaming", k: guide }
  - { t: "HLS in ExoPlayer (low-latency support)", u: "https://developer.android.com/media/media3/exoplayer/hls", k: guide }
  - { t: "DASH in ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/dash", k: guide }
  - { t: "RFC 8216: HTTP Live Streaming", u: "https://datatracker.ietf.org/doc/html/rfc8216", k: spec }
  - { t: "Apple HTTP Live Streaming (incl. low-latency HLS)", u: "https://developer.apple.com/streaming/", k: spec }
  - { t: "Fox NAB 2025: Super Bowl LIX insights", u: "http://nabstreamingsummit.com/wp-content/uploads/2025/04/FOX-NAB-2025.pdf", k: fox }
  - { t: "FOX ups resolution, drops latency with AWS", u: "https://aws.amazon.com/blogs/media/fox-ups-resolution-drops-latency-with-aws-powered-streaming", k: fox }
  - { t: "Digital Video at Scale: Building FOX One (NAB 2026)", u: "https://www.nabshow.com/video/digital-video-at-scale-insights-into-building-the-fox-one-video-streaming-platform/", k: video }
  - { t: "Introducing preloading with Media3", u: "https://android-developers.googleblog.com/2025/09/introducing-preloading-with-media3.html", k: guide }
---

The course plays VOD only. FOX One is **live-first**: 300+ live feeds, NFL and MLB peaks, cloud DVR and live scrubbing <span class="ev ev--c">Confirmed</span>. This chapter fills the biggest gap.

> [!BASICS]
> **Live is a moving target.** An on-demand episode exists in full before you press play. A live game is being created *as you watch*: every few seconds a new segment appears and the manifest is updated to list it.
>
> - The **live edge** is the newest moment available, as close to "now" as you can get.
> - **Latency** is how many seconds your screen trails the real event. Lower is better for sports (nobody wants a neighbour cheering a goal before they see it), but sitting too close to the edge leaves no buffer, so playback stalls more.
> - The **live window** is how far back you can rewind. **DVR** features let viewers pause and rewind live TV.
>
> Analogy: watching a train go by through a moving window. You can look a little behind, but never ahead of the engine.

## Why Live Is Different
In VOD the whole timeline exists before you press play. In live, it's being **created as you watch**:

- The manifest is **re-fetched** every segment or so to discover new segments (`onTimelineChanged` fires each time).
- Only a **window** of recent media is available. Old segments fall out of it.
- You **can't buffer ahead of the present**. A 50 s `maxBufferMs` is irrelevant if you're 6 s behind live: the buffer can never exceed your live offset.
- **Latency** (how far behind real life the viewer is) becomes a product metric. Fox advertises being ahead of over-the-air TV.
- Thousands of devices request the **same new segment at the same moment**, so retries and CDN behaviour matter more (Ch. 15).

## The Live Window and Live Edge
```dg
canvas 760 190
title "Live window"
box old 20 70 120 50 "expired" "left the manifest" m
zone win 160 40 520 110 "Live window (duration)" b
box seg1 180 70 90 50 "seg n" "" b
box seg2 280 70 90 50 "seg n+1" "" b
box seg3 380 70 90 50 "seg n+2" "" b
box seg4 480 70 90 50 "seg n+3" "" b
box seg5 580 70 80 50 "seg n+4" "newest" g
box edge 700 64 50 62 "now" "" r
text t1 470 168 "target live offset" a c
text t2 180 30 "window start = position 0" m
arrow seg3 edge "live offset" a from=b to=b my=150
```

| Term | Meaning | API |
|---|---|---|
| **Live window** | The span of media currently available | `player.duration` = window length |
| **Live edge** | The newest available media (≈ real time minus encode/packaging delay) | |
| **Live offset** | Real time minus playback position | `player.currentLiveOffset` |
| **Target live offset** | Where the player tries to stay | `MediaItem.LiveConfiguration.targetOffsetMs` |
| **Default position** | Where playback starts / "Go live" lands, near the edge | `seekToDefaultPosition()` |
| **Is it live?** | | `isCurrentMediaItemLive`, `isCurrentMediaItemDynamic` |

`player.currentPosition` is measured **from the window start**, so as the window slides forward the position appears to **jump backwards** on every manifest refresh. View-based `PlayerView` shows exactly that. In Compose, Media3 **1.12** adds live support to `ProgressSlider` and a `LiveButton` ("at the live edge / go live"); on 1.11 you handle live positions yourself.

<div class="fx-box" data-fx="live"><p class="fx-title">Live window simulator</p></div>

**The numbers, tick by tick.** Take a 2-minute live window with 2-second segments, and a viewer watching 6 seconds behind real time:

| Wall clock | Window covers | `duration` | `currentPosition` | `currentLiveOffset` |
|---|---|---|---|---|
| 20:15:00 | 20:12:58 → 20:14:58 | 120 s | 116 s | 6 s |
| 20:15:02 | 20:13:00 → 20:15:00 | 120 s | 116 s | 6 s |
| 20:15:04 | 20:13:02 → 20:15:02 | 120 s | 116 s | 6 s |

The viewer is watching new action every second, yet `currentPosition` stays at about 116 s, because both the window start and the playhead move forward together. Between refreshes the position creeps up by up to 2 s, then the window slides and it "jumps back". That's why a live seek bar built on `currentPosition` and `duration` looks frozen near the right end, and why live UIs show either the live offset ("−0:06") or the wall-clock time of the playhead instead. (The edge sits a couple of seconds behind the wall clock in this example because the newest segment has to be fully encoded and packaged before it can appear.)

## Monitoring a Live Stream in Code
Every window update fires `onTimelineChanged`. What you can read, per Google's live guide:

| API | Meaning |
|---|---|
| `isCurrentMediaItemLive` (older name `isCurrentWindowLive`) | It's a live stream; **stays true even after the event has ended** |
| `isCurrentMediaItemDynamic` (`isCurrentWindowDynamic`) | Still being updated (usually live that hasn't ended; occasionally VOD that's still growing) |
| `currentLiveOffset` | Real time − playback position (`C.TIME_UNSET` if unknown) |
| `duration` | Length of the live window |
| `currentPosition` | Position relative to the window start |
| `Timeline.Window.liveConfiguration` | Effective target offset and speed limits (media values merged with your overrides) |
| `Timeline.Window.windowStartTimeMs` | Unix time at which the window starts |
| `Timeline.Window.getCurrentUnixTimeMs()` | Current real time, corrected for server/client clock difference |
| `Timeline.Window.defaultPositionMs` | Where playback starts by default ("live") |

```kotlin
override fun onEvents(player: Player, events: Player.Events) {
    if (!events.contains(Player.EVENT_TIMELINE_CHANGED) || !player.isCurrentMediaItemLive) return
    val window = player.currentTimeline.getWindow(player.currentMediaItemIndex, Timeline.Window())
    val atLiveEdge = player.currentLiveOffset != C.TIME_UNSET &&
        player.currentLiveOffset <= window.liveConfiguration.targetOffsetMs + 2_000
    val wallClockOfPlayhead = window.windowStartTimeMs + player.currentPosition  // for "LIVE · 8:42 PM"
    ui.update { it.copy(isAtLiveEdge = atLiveEdge, playheadWallClockMs = wallClockOfPlayhead) }
}
```

**Seeking:** `seekTo(ms)` is relative to the window start (`seekTo(0)` = oldest available media); after a seek the player tries to **keep that live offset** rather than drifting back to the edge. `seekToDefaultPosition()` returns to live.

**Live UI:** `PlayerView` shows window duration and position, which jump backwards on each refresh; to show wall-clock times or "−0:42" offsets you'd fork `PlayerControlView`. In Compose (Media3 **1.12+**), `ProgressSlider` (Material3) handles live streams, `ProgressStateWithTickCount` / `ProgressStateWithTickInterval` expose `isLive` and `liveOffsetMs`, and `LiveButton` gives you the "LIVE / go to live" pill. On 1.11, read `isCurrentMediaItemLive` and `currentLiveOffset` yourself.

> [!NOTE]
> All of this applies to **adaptive** live streams (HLS/DASH). A progressive live stream (an endless MP3/TS over HTTP) has no window and can only play at one position.

## Configuring Live Playback
ExoPlayer reads live parameters from three places, first match wins:

1. **Per `MediaItem`:** `MediaItem.Builder().setLiveConfiguration(…)`
2. **Global defaults** on `DefaultMediaSourceFactory`: `DefaultMediaSourceFactory(context).setLiveTargetOffsetMs(5_000)` (also `setLiveMinOffsetMs`, `setLiveMaxOffsetMs`, `setLiveMinSpeed`, `setLiveMaxSpeed`)
3. **The media itself:** DASH `ServiceDescription`, HLS `EXT-X-SERVER-CONTROL` `HOLD-BACK` / `PART-HOLD-BACK`, otherwise defaults such as 3 × target duration for HLS.

```kotlin
val mediaItem = MediaItem.Builder()
    .setUri("https://…/live/master.m3u8")
    .setLiveConfiguration(
        MediaItem.LiveConfiguration.Builder()
            .setTargetOffsetMs(6_000)     // stay ~6 s behind real time
            .setMinOffsetMs(3_000)        // never closer than this
            .setMaxOffsetMs(20_000)       // never further than this while adjusting
            .setMinPlaybackSpeed(0.97f)   // slow down to back off after rebuffers
            .setMaxPlaybackSpeed(1.03f)   // speed up to catch up
            .build())
    .build()

val player = ExoPlayer.Builder(context)
    .setLivePlaybackSpeedControl(
        DefaultLivePlaybackSpeedControl.Builder()
            .setFallbackMaxPlaybackSpeed(1.04f)
            .setTargetLiveOffsetIncrementOnRebufferMs(500)   // be more careful after each stall
            .build())
    .build()
```

**How long catching up takes.** Suppose a rebuffer leaves the viewer 10 s behind live when the target is 6 s. At a maximum speed of 1.03×, the player gains 0.03 s on real time for every second it plays, so closing the 4 s gap takes about 4 ÷ 0.03 ≈ **133 seconds**, a bit over two minutes. That's deliberate: a big jump would mean skipping action, and anything faster than a few percent becomes audible. If you need to get back to live *now* (a "Go live" button), seek with `seekToDefaultPosition()` instead of waiting.

**Speed adjustment** is how ExoPlayer stays near the target without skipping: after a rebuffer it plays slightly slower (moving away from the edge to build buffer), and when the network is healthy it plays slightly faster to return. It's on by default for low-latency streams; set min and max speed to `1.0f` to disable it, or to other values to enable it for regular live streams. At ±3% viewers don't notice; audio pitch is corrected.

The five `LiveConfiguration` values: `targetOffsetMs` (aim), `minOffsetMs` / `maxOffsetMs` (hard limits even while adapting), `minPlaybackSpeed` / `maxPlaybackSpeed` (how much it may slow down or catch up). `DefaultLivePlaybackSpeedControl`'s own knobs:

| Parameter | Effect |
|---|---|
| `fallbackMinPlaybackSpeed` / `fallbackMaxPlaybackSpeed` | Speed limits used when neither media nor `MediaItem` defines them |
| `proportionalControlFactor` | How hard it corrects: higher = faster but potentially audible; lower = smoother but slower |
| `targetLiveOffsetIncrementOnRebufferMs` | Added to the target after every rebuffer (0 disables): the player backs off from the edge when the network is struggling |
| `minPossibleLiveOffsetSmoothingFactor` | Smoothing for the estimate of how close to live the buffer allows; near 1 = cautious, lower = faster recovery but more rebuffer risk |

You can also implement your own `LivePlaybackSpeedControl` and pass it to `ExoPlayer.Builder.setLivePlaybackSpeedControl`.

## Falling Behind the Live Window
Pause a live stream long enough (or rebuffer for long enough) and the segment you were on drops out of the window. Playback fails with **`PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW`** (1002). Google's recommended handling:

```kotlin
override fun onPlayerError(error: PlaybackException) {
    if (error.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) {
        player.seekToDefaultPosition()   // jump back near the live edge
        player.prepare()                 // errors put the player in IDLE
    } else {
        showError(error)
    }
}
```

**Why it happens, in numbers.** With the 2-minute window from the table above, a viewer who pauses at 6 s behind real time has about 116 s of stream behind them (their `currentPosition`). While they're paused, real time keeps moving and the window slides forward 1 s per second. After about **116 seconds** of pause, the segment they stopped on is no longer in the playlist; when they press play, the player asks for media that the CDN no longer lists, and the error above is raised. A long rebuffer on a very slow network can cause the same thing without any pause.

Also handle the product side: a user who paused a game for 10 minutes on a 2-minute window should land at live with a toast ("You're back at live"), not an error screen. With a long DVR window, resume where they paused instead.

## Where Latency Comes From
"Glass-to-glass" latency is camera to screen. Each stage adds delay:

| Stage | Typical contribution | Who controls it |
|---|---|---|
| Contribution + production | 1–5 s | Broadcast ops (Tempe) |
| Encoding (lookahead, GOP) | 1–4 s | Encoding team |
| Packaging + segment duration | ≈ 1 segment | Packaging |
| CDN propagation | < 1 s | CDN |
| **Player start offset** | **≈ 3 × target duration for HLS** | **Player: target offset** |
| **Player buffer and ABR** | 1 s – tens of s | **Player** |

**Adding it up.** With classic 6-second HLS segments: contribution 2 s + encoding 2 s + packaging one 6 s segment + CDN 0.5 s + the player's default start offset of 3 × 6 = 18 s gives about **28 s** behind real time, before any rebuffers. Cut segments to 2 s and the packaging term becomes 2 s and the start offset 6 s: about **12.5 s**. The player-side terms are the biggest ones, which is why "low latency" is largely a player and packaging problem, and why the next section is about shrinking what the player has to wait for.

> [!FOX]
> Fox says its Super Bowl LIX stream ran about **1 second ahead of over-the-air broadcast**; reading its slide, Tubi's apps ranged from ~1 s ahead (iOS on 5G) to ~+3 s on Fire TV and +19 s on Roku, while third-party live TV services were 30–45 s behind <span class="ev ev--c">Confirmed</span>. For Super Bowl LVII (2023) Fox reported video "less than one second behind the antenna feed", while raising its non-4K default from 720p to 1080p and adding 4K HDR; the stream reached 7M+ viewers, after World Cup tests at up to 2M <span class="ev ev--c">Confirmed</span>. Mayur Srinivasan (then VP, Video and Player Engineering) said the team tuned details like **scorecard visibility and "confetti moments" on poor connections**: the hardest frames to encode are exactly the ones fans care about. Lower latency and fewer rebuffers pull in opposite directions: your target offset and speed limits are that trade-off in code. Fox's 2026 NAB talk on FOX One lists "ultra-low latency" as a pillar.

## Low-Latency HLS and DASH
Shorter segments alone don't get you below a few seconds. The low-latency extensions:

**Low-Latency HLS (Apple's spec, supported by ExoPlayer):**
- **Partial segments** (`#EXT-X-PART`, e.g. 0.33–1 s) published before the full segment is done.
- **Preload hints** (`#EXT-X-PRELOAD-HINT`): the player requests the next part before it exists; the server holds the request open.
- **Blocking playlist reload** (`_HLS_msn` / `_HLS_part` query params): the server answers the playlist request only when the next part is ready, so no polling.
- **Delta updates** (`_HLS_skip`): send only the end of a long playlist.
- `#EXT-X-SERVER-CONTROL:PART-HOLD-BACK=…` tells the player how close to the edge it may play.

**How the pieces work together, request by request.** Say segments are 4 s long and split into four 1-second parts. Segment 100 is being encoded right now:

1. The player asks for the playlist with `?_HLS_msn=100&_HLS_part=2`, meaning "reply when part 2 of segment 100 exists". The server **holds the request open** instead of answering with an unchanged playlist.
2. The moment part 100.2 is published, the server replies with the updated playlist. The playlist ends with a **preload hint** naming part 100.3, which doesn't exist yet.
3. The player immediately requests part 100.3 from the hint. The CDN again holds the request open and starts sending bytes as soon as the encoder produces them.
4. Meanwhile the player asks for the next playlist update (`_HLS_part=3`), and the cycle repeats.

The player never polls blindly and never waits for a whole 4-second segment: new media arrives within a fraction of a second of being encoded, so it can play 2–3 s behind real time instead of 12–30 s.

**Low-latency DASH** uses CMAF chunks delivered with HTTP chunked transfer, plus `ServiceDescription` latency targets in the MPD. ExoPlayer supports both; the "community" LL-HLS variant is not supported.

Costs: many more requests per second per viewer, more CDN load, and less buffer to absorb network blips. Expect low latency to be enabled per event and per platform, not everywhere.

## DVR, Scrubbing and Catch-Up
FOX One features and what they mean for a player <span class="ev ev--c">Confirmed</span> <span class="ev ev--i">Inferred</span>:

| Feature | Player mechanics |
|---|---|
| **Live scrubbing** (seek within a live stream) | A long live window (DASH `timeShiftBufferDepth`, long HLS playlist); seeks with `seekTo(positionInWindow)`; a "Go live" button with `seekToDefaultPosition()` |
| **Cloud DVR** (no storage cap, ~270-day retention) | Recordings are server-side; playback is usually a VOD-style or "event" manifest, not a local download |
| **Key Plays Rewind / catch-up** | Jump to a highlight (often a separate clip or a position in the window), then return to live |
| **Spoiler-safe catch-up** | App hides the score and plays recap clips (90 s or less) before joining live: playlist of clips → live item |
| **Thumbnails while scrubbing** (trick play) | Image tracks or sprite sheets from the packager, or HLS I-frame playlists (`#EXT-X-I-FRAME-STREAM-INF`); check what your packager emits and how your Media3 version exposes it |
| **Start-over** | Seek to window start, or switch to an event playlist (`#EXT-X-PLAYLIST-TYPE:EVENT`) that grows from the start |

> [!TIP]
> A playlist of `MediaItem`s (recap clips, then the live stream) uses ExoPlayer's normal playlist support: `setMediaItems(listOf(clip1, clip2, live))`. Transitions fire `onMediaItemTransition`. Media3 1.6+ decoder pre-warming makes item-to-item transitions smoother.

## Channel Switching and Multiview
**Fast channel switching** on TV (the guide, 300+ feeds) is mostly a startup-time problem: prefetch the manifests of likely next channels, reuse one player with `setMediaItem` instead of rebuilding, keep `bufferForPlaybackMs` low, and consider `DefaultPreloadManager` to prepare neighbours (Ch. 16). Keep the surface attached between channels so the decoder isn't torn down.

**Multiview:** FOX One's multiview is built with Skreens' Tessera platform <span class="ev ev--r">Reported</span>. There are two ways to deliver it, with very different player work:

| Approach | Device does | Risks |
|---|---|---|
| **Server-composited** ("adaptive channel") | Plays **one** stream that already contains the grid | Simple on device; less flexible |
| **Client-composited** | Runs **several players** at once | Hardware decoder instance limits (especially secure ones), memory (Ch. 7's split-view lab), audio focus for one tile |

Which one FOX One uses on Android isn't public; ask in week one.
