---
title: "QoE Metrics and Player Analytics"
tagline: "What startup time, rebuffer ratio and EBVS really measure, how to compute them from ExoPlayer events, and where Fox's player sends them."
order: 14
stage: 5
track: Beyond the course
minutes: 24
topics:
  - "Quality of Experience in Numbers"
  - "Reading a Playback Session"
  - "Collecting Events: AnalyticsListener"
  - "Reading EventLogger Output"
  - "EventTime, Metadata and Custom Events"
  - "Computing Metrics: PlaybackStatsListener"
  - "PlaybackStats Reference"
  - "CMCD: Telling the CDN What the Player Knows"
  - "Where Fox's Player Reports"
  - "Mux Data for Media3, Step by Step"
  - "Event Correctness"
optional: []
quiz:
  - q: "Rebuffer ratio is…"
    options: ["Number of rebuffers per session", "Time spent rebuffering ÷ (playing + rebuffering time)", "Bitrate drops per minute", "Startup time ÷ duration"]
    answer: 1
    why: "Fox's 0.5% Super Bowl figure is a time ratio. Count-based metrics (rebuffers per hour) are reported separately."
  - q: "Which buffering does NOT count as a rebuffer?"
    options: ["Buffering after a network drop mid-playback", "Initial buffering before the first frame, and buffering right after a user seek", "Buffering during live playback", "Buffering in 4K"]
    answer: 1
    why: "Startup is join time; post-seek buffering is seek latency. PlaybackStats separates JOINING, BUFFERING and SEEKING."
  - q: "EBVS means…"
    options: ["Encoded bitrate variance score", "Exits before video start: the user gave up before the first frame", "Error before video seek", "Every buffer validated by server"]
    answer: 1
    why: "Often the clearest signal that startup is too slow."
  - q: "Which Media3 class aggregates playback into states like JOINING_FOREGROUND, PLAYING, BUFFERING, SEEKING?"
    options: ["EventLogger", "PlaybackStatsListener", "DefaultBandwidthMeter", "MediaSession"]
    answer: 1
    why: "It computes PlaybackStats per item and per client-side ad."
  - q: "EventLogger shows a track with supported=NO_UNSUPPORTED_TYPE. What does it mean?"
    options: ["The track exceeds the device's resolution limit", "No decoder on the device handles that MIME type at all", "The DRM scheme is unsupported", "The track is disabled by the user"]
    answer: 1
    why: "NO_EXCEEDS_CAPABILITIES is the resolution/profile case; NO_UNSUPPORTED_DRM is DRM. NO_UNSUPPORTED_TYPE is the classic silent-failure cause."
  - q: "Why does an AnalyticsListener EventTime carry two sets of timeline coordinates?"
    options: ["One for audio, one for video", "Events can belong to an item other than the one playing, e.g. pre-buffering the next episode", "One is in UTC, one in local time", "For ads and content in SSAI"]
    answer: 1
    why: "Attributing a next-item load to the current item corrupts its bandwidth and error numbers."
  - q: "In CMCD, which key lets the CDN join its logs to your player's QoE session?"
    options: ["br", "bl", "sid", "ot"]
    answer: 2
    why: "sid is the session ID. Use the same value in CMCD and in your analytics beacons."
sources:
  - { t: "ExoPlayer analytics", u: "https://developer.android.com/media/media3/exoplayer/analytics", k: guide }
  - { t: "Debug logging (EventLogger)", u: "https://developer.android.com/media/media3/exoplayer/debug-logging", k: guide }
  - { t: "Mux Data for AndroidX Media3", u: "https://www.mux.com/docs/guides/monitor-androidx-media3", k: vendor }
  - { t: "CMCD in ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/cmcd", k: guide }
  - { t: "Fox NAB 2025 Super Bowl insights", u: "http://nabstreamingsummit.com/wp-content/uploads/2025/04/FOX-NAB-2025.pdf", k: fox }
  - { t: "Momento / AWS Super Bowl LIX infographic", u: "https://www.etrigue.com/wp-content/uploads/2025/09/AWS-Momento_Infographic.pdf", k: fox }
  - { t: "Tubi's Android player architecture (event tracking modules)", u: "https://code.tubitv.com/tubis-new-android-player-architecture-supports-all-playback-scenarios-322ee3a7153c", k: fox }
---

Fox's Staff player postings name **video QoE metrics** and the analytics platforms **Conviva and Mux** <span class="ev ev--c">Confirmed</span>. Every change you make to buffering, ABR or startup will be judged by these numbers.

> [!BASICS]
> **How do you know playback is good?** You measure it. **QoE** (quality of experience) is the set of numbers that describes how watching *felt* to real viewers:
>
> - **Start time**: seconds from pressing play to the first picture.
> - **Rebuffering**: how often and how long the spinner appeared.
> - **Picture quality**: which resolutions and bitrates people actually got.
> - **Errors**: how many sessions failed to start or broke midway.
>
> The player sends small reports (**beacons**) about every session to analytics services like **Conviva** and **Mux**, which turn millions of sessions into dashboards. When you change buffering or ABR code, these numbers tell you whether you made things better or worse.

## Quality of Experience in Numbers
| Metric | Definition | Fox's public figure |
|---|---|---|
| **Video start time** (join time) | Play intent → first frame | ~1 s (Super Bowl LIX) |
| **Video start failure (VSF)** | Sessions that never started because of an error | |
| **Exits before video start (EBVS)** | User left before the first frame (startup too slow) | |
| **Rebuffer ratio** | Rebuffer time ÷ (play time + rebuffer time) | **0.5%** |
| **Rebuffer frequency** | Rebuffers per hour (or per session) | |
| **Average bitrate** | Time-weighted bitrate actually played | 28% of viewing in 4K |
| **Bitrate switches** | Number and direction of quality changes | |
| **Dropped frames** | Frames decoded late and skipped | |
| **Playback failure rate (VPF)** | Sessions ending in a fatal error | |
| **Live latency** | Wall clock − playback time | ~1 s ahead of OTA |

Two rules: **define precisely** (exclude post-seek buffering from rebuffers; exclude ad time from content bitrate) and **aggregate correctly** (sum the times across sessions, then divide; don't average per-session ratios).

**Why "sum, then divide" matters, with two sessions:**

| Session | Play time | Rebuffer time | Its own rebuffer ratio |
|---|---|---|---|
| A: a full episode on good Wi-Fi | 600 s | 0 s | 0% |
| B: someone gives up on a train | 60 s | 30 s | 33.3% |

- **Averaging the ratios:** (0% + 33.3%) ÷ 2 = **16.7%**. This says one sixth of all watching was spent staring at a spinner, which is far from true.
- **Summing, then dividing:** 30 s ÷ (660 s + 30 s) = **4.3%**. Of all the time viewers wanted to watch, 4.3% was spent waiting.

Both numbers are "correct arithmetic", but only the second describes the audience. Averaging per session gives a short, bad session the same weight as a long, good one, so a handful of failed starts can make a stable release look like a disaster. `PlaybackStats.merge(…)` sums for you, which is one reason to use it rather than averaging the values you get from each session.

## Reading a Playback Session
Step through a single session and watch which bucket each second lands in:

<div class="fx-steps" data-fx="steps">

```dg
canvas 760 200
title "One playback session, bucketed"
box s1 20 70 90 56 "JOINING" "1.1 s" a
box s2 115 70 140 56 "PLAYING" "120 s · 720p→1080p" g
box s3 260 70 80 56 "BUFFERING" "2 s" r
box s4 345 70 140 56 "PLAYING" "300 s · 1080p" g
box s5 490 70 70 56 "SEEKING" "0.8 s" b
box s6 565 70 80 56 "PAUSED" "60 s" m
box s7 650 70 90 56 "PLAYING" "180 s" g
text t1 20 40 "play() tapped" m
text t2 740 160 "ENDED" m r
```

<ol>
<li data-on="s1">The user taps play. Until the first frame (<code>onRenderedFirstFrame</code>) the session is <strong>joining</strong>: 1.1 s of <em>video start time</em>. If they'd backed out here, that's an <strong>EBVS</strong>.</li>
<li data-on="s2">Playing. ABR starts low and climbs to 1080p after 10 s of buffer: one up-switch, counted in <em>bitrate switches</em>; time at each height feeds <em>average bitrate</em>.</li>
<li data-on="s3">The network dips and the buffer empties: 2 s in <code>STATE_BUFFERING</code> while the user wanted to play. That's a <strong>rebuffer</strong>: count 1, time 2 s.</li>
<li data-on="s4">Playing again.</li>
<li data-on="s5">The user seeks. The buffering that follows is <strong>seek latency</strong>, not a rebuffer, because the user caused it. Mixing the two inflates rebuffer ratio.</li>
<li data-on="s6">Paused for a minute. Paused time is neither playing nor waiting; it's excluded from rebuffer ratio.</li>
<li data-on="s7 s2 s4 s3">Totals: play time 600 s, rebuffer time 2 s → rebuffer ratio = 2 / (600 + 2) ≈ <strong>0.33%</strong>; 1 rebuffer in 10 minutes = 6 per hour; start time 1.1 s. These are the numbers your dashboard shows.</li>
</ol>
</div>

## Collecting Events: AnalyticsListener
`Player.Listener` tells you about state; **`AnalyticsListener`** adds the engine's detail, each with an `EventTime` (wall clock, which item/period/ad it belongs to, positions):

```kotlin
player.addAnalyticsListener(object : AnalyticsListener {
    override fun onLoadCompleted(t: EventTime, load: LoadEventInfo, data: MediaLoadData) {
        // segment URL, bytes, load duration → throughput, CDN timing
    }
    override fun onLoadError(t: EventTime, load: LoadEventInfo, data: MediaLoadData, e: IOException, cancelled: Boolean) {
        // non-fatal network errors (retried) → CDN health signal
    }
    override fun onBandwidthEstimate(t: EventTime, totalLoadTimeMs: Int, totalBytesLoaded: Long, bitrateEstimate: Long) {}
    override fun onDownstreamFormatChanged(t: EventTime, data: MediaLoadData) {
        // bitrate switch: data.trackFormat?.bitrate / height
    }
    override fun onDroppedVideoFrames(t: EventTime, droppedFrames: Int, elapsedMs: Long) {}
    override fun onVideoFrameProcessingOffset(t: EventTime, totalProcessingOffsetUs: Long, frameCount: Int) {}
    override fun onPlayerError(t: EventTime, error: PlaybackException) {}
})
```

Attach your own metadata (content ID, live/VOD, event name) with `MediaItem.Builder.setTag(…)`; it shows up in every `EventTime`.

> [!TIP]
> For debugging, add **`EventLogger`** (`player.addAnalyticsListener(EventLogger())`) and filter logcat for `EventLogger`. It prints every state change, track selection, load and error with timestamps. It's the first thing to attach to a bug report.

## Reading EventLogger Output
ExoPlayer logs **only errors** by default. Attach `EventLogger` and it prints everything the player does:

```kotlin
if (BuildConfig.DEBUG) player.addAnalyticsListener(EventLogger())
```

Filter the noise: in Android Studio's Logcat, select the app and use `EventLogger|ExoPlayerImpl`; from a terminal, `adb logcat EventLogger:* ExoPlayerImpl:* *:s`.

**1. Player identity.** The first and last lines give the Media3 version, device, API level, Canary-mode flag (1.12+) and the modules in the app. Always paste these into a bug report.

```text
ExoPlayerImpl: Init 59a18ab [AndroidXMedia3/1.0.0-rc02] [flame, Pixel 4, Google, 33] [Canary:ON]
ExoPlayerImpl: Release 59a18ab [AndroidXMedia3/1.0.0-rc02] [flame, Pixel 4, Google, 33] [media3.common, media3.datasource, media3.ui, media3.exoplayer, media3.decoder, media3.exoplayer.dash, media3.extractor]
```

**2. State.** Every line carries `eventTime` (seconds since the player was created), `mediaPos` (playback position), `window` and `period`; the last value is the new state.

```text
EventLogger: playWhenReady [eventTime=0.00, mediaPos=0.00, window=0, true, USER_REQUEST]
EventLogger: state [eventTime=0.01, mediaPos=0.00, window=0, BUFFERING]
EventLogger: state [eventTime=0.93, mediaPos=0.00, window=0, period=0, READY]
EventLogger: isPlaying [eventTime=0.93, mediaPos=0.00, window=0, period=0, true]
EventLogger: playWhenReady [eventTime=9.40, mediaPos=8.40, window=0, period=0, false, USER_REQUEST]
EventLogger: isPlaying [eventTime=9.40, mediaPos=8.40, window=0, period=0, false]
EventLogger: state [eventTime=20.40, mediaPos=18.40, window=0, period=0, ENDED]
```

Read it as a story: start-up took **0.93 s** (BUFFERING → READY), the user paused at 9.4 s, and playback ended at 20.4 s. A `BUFFERING` line while `playWhenReady` is true and no seek just happened is a **rebuffer**.

**3. Tracks.** Logged at start and whenever available or selected tracks change. `[X]` means selected; `supported=` tells you whether the device can play it.

```text
EventLogger: tracks [eventTime=0.30, mediaPos=0.00, window=0, period=0,
EventLogger:   group [
EventLogger:     [X] Track:0, id=133, mimeType=video/avc, bitrate=261112, codecs=avc1.4d4015, res=426x240, fps=30.0, supported=YES
EventLogger:     [X] Track:2, id=135, mimeType=video/avc, bitrate=1204535, codecs=avc1.4d401f, res=854x480, fps=30.0, supported=YES
EventLogger:     [ ] Track:4, id=136, mimeType=video/avc, bitrate=2400538, codecs=avc1.4d401f, res=1280x720, fps=30.0, supported=NO_EXCEEDS_CAPABILITIES
EventLogger:   ]
EventLogger:   group [
EventLogger:     [X] Track:1, id=140, mimeType=audio/mp4a-latm, bitrate=127868, codecs=mp4a.40.2, channels=2, sample_rate=44100, supported=YES
EventLogger:   ]
EventLogger: ]
```

| `supported=` value | Meaning | What to do |
|---|---|---|
| `YES` | A decoder can play it | — |
| `NO_EXCEEDS_CAPABILITIES` | Right codec, but resolution/frame rate/profile is beyond this decoder | Expected on low-end devices; ABR skips it |
| `NO_UNSUPPORTED_SUBTYPE` | Codec family known, but this profile or variant isn't (e.g. Dolby Vision profile) | Check the codec string in the manifest |
| `NO_UNSUPPORTED_DRM` | Device can't handle this DRM scheme | Check Widevine level / scheme (Ch. 10) |
| `NO_UNSUPPORTED_TYPE` | No decoder for this MIME type at all | The classic "plays nothing, shows no error" cause |

**4. Adaptation and decoders.** A quality switch shows up as `downstreamFormat`; decoder choice shows the actual codec component, which tells you whether you got a hardware (`OMX.qcom…`, `c2.qti…`) or software (`OMX.google…`, `c2.android…`) decoder.

```text
EventLogger: downstreamFormat [eventTime=3.64, mediaPos=3.00, window=0, period=0, id=134, mimeType=video/avc, bitrate=671331, codecs=avc1.4d401e, res=640x360, fps=30.0]
EventLogger: videoDecoderInitialized [0.77, 0.00, window=0, period=0, video, OMX.qcom.video.decoder.avc]
EventLogger: audioDecoderInitialized [0.79, 0.00, window=0, period=0, audio, OMX.google.aac.decoder]
```

> [!TIP]
> On a production bug with no logs, the same information is in your analytics: start time, `downstreamFormat` history and the decoder name are the three fields most worth attaching to every error beacon.

## EventTime, Metadata and Custom Events
Every `AnalyticsListener` callback gets an `EventTime` with **two** sets of coordinates:

| Field | Meaning |
|---|---|
| `realtimeMs` | Wall-clock time (`elapsedRealtime`) of the event |
| `timeline`, `windowIndex`, `mediaPeriodId` | The playlist item **the event belongs to**. `mediaPeriodId` also says whether it's an ad (`adGroupIndex`, `adIndexInAdGroup`) |
| `eventPlaybackPositionMs` | Position in that item when the event happened |
| `currentTimeline`, `currentWindowIndex`, `currentMediaPeriodId`, `currentPlaybackPositionMs` | The same for the item **currently playing** |

Why two? Because the player pre-buffers. A `onLoadCompleted` for the **next** episode arrives while the current one is still playing; attributing it to the current item corrupts its bandwidth and error numbers.

**Custom events** (a "go live" tap, a quality-menu change) aren't in `PlaybackStats`. Either store them yourself and join them later, or extend `DefaultAnalyticsCollector` so they flow through the same listeners with proper `EventTime`s:

```kotlin
@OptIn(UnstableApi::class)
interface ExtendedListener : AnalyticsListener { fun onCustomEvent(eventTime: EventTime) }

@OptIn(UnstableApi::class)
class ExtendedCollector : DefaultAnalyticsCollector(Clock.DEFAULT) {
    fun customEvent() {
        val eventTime = generateCurrentPlayerMediaPeriodEventTime()
        sendEvent(eventTime, CUSTOM_EVENT_ID) { listener ->
            if (listener is ExtendedListener) listener.onCustomEvent(eventTime)
        }
    }
}

val player = ExoPlayer.Builder(context).setAnalyticsCollector(ExtendedCollector()).build()
(player.analyticsCollector as ExtendedCollector).customEvent()
```

**Tag experiments.** From **Media3 1.12** (release candidate since 25 Nov 2026), new optimisations ship behind a central `Flags` registry, with some switched on in **Canary mode**. Put `Flags.getLogString()` (or `getEnabledOverrides()` / `getDisabledOverrides()`) in session metadata so a QoE change can be traced to a flag, and add your own A/B test IDs next to it.

## Computing Metrics: PlaybackStatsListener
Rather than hand-rolling state machines, let **`PlaybackStatsListener`** bucket a session into extended states:

| Situation | User wants to play | User doesn't |
|---|---|---|
| Before playback | `JOINING_FOREGROUND` | `NOT_STARTED`, `JOINING_BACKGROUND` |
| Playing | `PLAYING` | |
| Interrupted | `BUFFERING`, `SEEKING` | `PAUSED`, `PAUSED_BUFFERING`, `SUPPRESSED`, `SUPPRESSED_BUFFERING`, `INTERRUPTED_BY_AD` |
| Finished | | `ENDED`, `STOPPED`, `FAILED`, `ABANDONED` |

```kotlin
player.addAnalyticsListener(PlaybackStatsListener(/* keepHistory = */ false) { eventTime, stats ->
    val contentId = eventTime.timeline.getWindow(eventTime.windowIndex, Timeline.Window())
        .mediaItem.localConfiguration?.tag
    report(contentId,
        joinTimeMs = stats.meanJoinTimeMs,
        playTimeMs = stats.totalPlayTimeMs,
        rebufferCount = stats.totalRebufferCount,
        rebufferTimeRatio = stats.rebufferTimeRatio,
        meanTimeBetweenRebuffersSec = stats.meanTimeBetweenRebuffers,   // seconds, can be +Infinity
        meanVideoBitrate = stats.meanVideoFormatBitrate,
        droppedFrames = stats.totalDroppedFrames,
        fatalErrors = stats.fatalErrorCount)
})
```

`getTotalWaitTimeMs` covers `JOINING_FOREGROUND` + `BUFFERING` + `SEEKING` (what the user perceived as waiting); `PlaybackStats.merge(…)` aggregates sessions correctly. `keepHistory = true` keeps full state, format and error histories at a memory cost: off in production unless needed.

## PlaybackStats Reference
`PlaybackStatsListener` produces one `PlaybackStats` per media item **and per client-side ad**. Call `getPlaybackStats()` for the live session or `getCombinedPlaybackStats()` for everything since the listener was created; `PlaybackStats.merge(list)` combines sessions (histories are dropped, counters are summed).

**Raw counters** (public fields; these are what you merge):

| Field | Counts |
|---|---|
| `playbackCount`, `foregroundPlaybackCount`, `backgroundJoiningCount` | Sessions, and how many started in the foreground or background |
| `totalValidJoinTimeMs`, `validJoinTimeCount` | Join time summed over sessions that actually joined |
| `abandonedBeforeReadyCount`, `endedCount` | Users who left before first frame; sessions that reached the end |
| `totalPauseCount`, `totalPauseBufferCount` | Pauses, and pauses that happened while buffering |
| `totalSeekCount`, `totalRebufferCount`, `maxRebufferTimeMs` | Seeks, rebuffers, longest single rebuffer |
| `adPlaybackCount` | Ad sessions |
| `totalVideoFormatHeightTimeMs`, `totalVideoFormatHeightTimeProduct` | Inputs for time-weighted mean height |
| `totalVideoFormatBitrateTimeMs`, `totalVideoFormatBitrateTimeProduct` | Inputs for time-weighted mean bitrate (audio: `totalAudioFormatTimeMs`, `totalAudioFormatBitrateTimeProduct`) |
| `initialVideoFormatHeightCount`, `totalInitialVideoFormatHeight` (and bitrate equivalents) | Starting quality |
| `totalBandwidthTimeMs`, `totalBandwidthBytes` | Network use, for mean bandwidth |
| `totalDroppedFrames`, `totalAudioUnderruns` | Rendering problems |
| `fatalErrorPlaybackCount`, `fatalErrorCount`, `nonFatalErrorCount` | Errors that ended playback vs recovered |

**Derived metrics** (methods; computed from the counters):

| Method | Meaning |
|---|---|
| `getMeanJoinTimeMs()` | Average start-up time (your **VST**) |
| `getAbandonedBeforeReadyRatio()` | Share of **foreground** playbacks abandoned before they were ready (your **EBVS**) |
| `getTotalPlayTimeMs()`, `getTotalWaitTimeMs()`, `getTotalPausedTimeMs()` | Time playing, waiting with intent to play, paused |
| `getTotalRebufferTimeMs()`, `getRebufferTimeRatio()` | Rebuffer time, and rebuffer time ÷ (play + wait) time |
| `getRebufferRate()`, `getMeanTimeBetweenRebuffers()` | Rebuffers **per second** of play time (× 3,600 for per hour), and the inverse in **seconds** (may be infinity) |
| `getMeanSingleRebufferTimeMs()`, `getMeanSingleSeekTimeMs()` | How long a typical rebuffer / seek takes |
| `getMeanVideoFormatHeight()`, `getMeanVideoFormatBitrate()`, `getMeanAudioFormatBitrate()` | Time-weighted quality |
| `getMeanInitialVideoFormatHeight()` | Quality at start (low start + high mean = ABR ramps well) |
| `getMeanBandwidth()` | Average network throughput (bits/s) |
| `getDroppedFramesRate()`, `getAudioUnderrunRate()` | Per **second** of play time |
| `getFatalErrorRatio()`, `getFatalErrorRate()`, `getNonFatalErrorRate()` | Share of foreground playbacks with a fatal error; fatal and non-fatal errors **per second** of play time |

**Histories** (only with `keepHistory = true`): `playbackStateHistory` (+ `getPlaybackStateAtTime`), `mediaTimeHistory` (+ `getMediaTimeMsAtRealtimeMs`), `videoFormatHistory`, `audioFormatHistory`, `fatalErrorHistory`, `nonFatalErrorHistory`. Memory grows with session length, so keep it off in production.

**Vendor metric names, decoded.** QoE dashboards use slightly different names for the same ideas:

| Dashboard term | Typical definition | `PlaybackStats` equivalent |
|---|---|---|
| Video Startup Time (VST) / join time | Play intent → first frame | `getMeanJoinTimeMs()` |
| Exits Before Video Start (EBVS) | Left during start-up, no error | `getAbandonedBeforeReadyRatio()` |
| Video Start Failure (VSF) | Fatal error before first frame | Fatal error while `JOINING_FOREGROUND` |
| Video Playback Failure (VPF) / Playback Failure % | Fatal error after start | `getFatalErrorRatio()` (minus VSF) |
| Rebuffering ratio / percentage | Rebuffer time ÷ watch time | `getRebufferTimeRatio()` |
| Rebuffer frequency | Rebuffers per minute or hour | `getRebufferRate()` × 60 or × 3,600 |
| Connection-induced rebuffering (CIRR) | Rebuffering excluding seek/startup | Rebuffers only (seek time excluded) |
| Average bitrate | Time-weighted playing bitrate | `getMeanVideoFormatBitrate()` |
| Upscale / downscale % | Video resolution vs display size | Compare `videoSize` to the surface size yourself |

## CMCD: Telling the CDN What the Player Knows
**Common Media Client Data** (CTA-5004) attaches a small set of player facts to every segment request, so CDN logs can be joined with player sessions and the CDN can prioritise a client that's about to stall. It works for **DASH, HLS and SmoothStreaming** only.

Keys come in four groups (each group is one HTTP header in header mode):

| Group (header) | Key | Meaning |
|---|---|---|
| `CMCD-Request` (changes per request) | `bl` | Buffer length, ms |
| | `dl` | Deadline: ms until the buffer runs dry |
| | `mtp` | Measured throughput, kbps |
| | `nor` / `nrr` | Next object / next byte range the player will request (lets the CDN prefetch) |
| | `su` | Startup: this request is part of start-up or a seek |
| `CMCD-Object` (changes per object) | `br` | Encoded bitrate of this object, kbps |
| | `d` | Object duration, ms |
| | `ot` | Object type. The spec defines `m` manifest, `a` audio, `v` video, `av` muxed, `i` init segment, `c` caption, `tt` timed text, `k` key, `o` other; ExoPlayer sends `m`, `a`, `v`, `av` and `i` |
| | `tb` | Top bitrate available to this player, kbps |
| `CMCD-Status` (rarely changes) | `bs` | Buffer starvation: the buffer ran empty since the last request |
| | `rtp` | Requested maximum throughput, kbps (`KEY_MAXIMUM_REQUESTED_BITRATE` in Media3) |
| `CMCD-Session` (fixed for the session) | `cid` | Content ID |
| | `sid` | Session ID (a UUID; the join key) |
| | `sf` | Streaming format: `d` DASH, `h` HLS, `s` Smooth |
| | `st` | Stream type: `v` VOD, `l` live |
| | `pr` | Playback rate (1 = normal) |
| | `v` | CMCD version |

These are the **18 keys of CMCD version 1**, exactly the set Media3 implements (`CmcdConfiguration.KEY_*`). CMCD version 2 adds more keys (for example response timing and player state) that ExoPlayer doesn't send.

**Turn it on** with the default configuration (all keys, sent as headers):

```kotlin
val mediaSourceFactory = DefaultMediaSourceFactory(context)
    .setCmcdConfigurationFactory(CmcdConfiguration.Factory.DEFAULT)
val player = ExoPlayer.Builder(context).setMediaSourceFactory(mediaSourceFactory).build()
```

**Or control it**: choose keys, add custom data, set IDs you'll also send to analytics, and pick header or query mode (query mode avoids CORS preflights and works through CDNs that strip unknown headers):

```kotlin
val cmcdFactory = CmcdConfiguration.Factory { mediaItem ->
    val requestConfig = object : CmcdConfiguration.RequestConfig {
        override fun isKeyAllowed(key: String) = key in setOf("br", "bl", "bs", "mtp", "ot", "sid", "cid", "st")
        override fun getCustomData(): ImmutableListMultimap<@CmcdConfiguration.HeaderKey String, String> =
            ImmutableListMultimap.of(CmcdConfiguration.KEY_CMCD_OBJECT, "key1=stringValue")
        override fun getRequestedMaximumThroughputKbps(throughputKbps: Int) = 5 * throughputKbps
    }
    CmcdConfiguration(            // return null here instead to turn CMCD off for this item (Media3 1.8+)
        /* sessionId = */ analyticsSessionId,      // same ID your QoE beacons use
        /* contentId = */ mediaItem.mediaId,
        requestConfig,
        CmcdConfiguration.MODE_QUERY_PARAMETER,   // or MODE_REQUEST_HEADER
    )
}
```

What goes over the wire:

```text
Header mode:
CMCD-Request: mtp=25400
CMCD-Object: br=3200,d=4004,ot=v,tb=6000
CMCD-Status: bs,rtp=15000
CMCD-Session: sid="6e2fb550-c457-11e9-bb97-0800200c9a66"

Query mode:
?CMCD=br%3D3200%2Cbs%2Cd%3D4004%2Cmtp%3D25400%2Cot%3Dv%2Crtp%3D15000%2Csid%3D%226e2fb550-c457-11e9-bb97-0800200c9a66%22%2Ctb%3D6000
```

> [!FOX]
> Fox pipes CDN logs into Hydrolix <span class="ev ev--c">Confirmed</span>. Using the **same `sid`** in CMCD and in QoE beacons is what lets an engineer go from "this user rebuffered at 20:41" to "this edge node served that segment in 3.2 s" <span class="ev ev--i">Inferred</span>. Changing headers on segment requests can break CDN caching or token checks, so CMCD changes go through the CDN team.

## Where Fox's Player Reports
```dg
canvas 760 250
title "One player, many destinations"
box pl 20 95 160 60 "Fox player SDK" "AnalyticsListener events" g
box qoe 300 20 200 50 "Conviva / Mux" "QoE dashboards" b
box bea 300 85 200 50 "Fox beaconing (Momento)" "~2M beacons/s" a
box nl 300 150 200 50 "Nielsen" "audience + ad ratings" p
box ads 300 205 200 40 "Ad beacons" "impressions, quartiles" a
box cdn 560 85 180 50 "CDN logs (Hydrolix)" "joined via CMCD/session ID" m
arrow pl qoe from=r to=l fs=-25 mx=230
arrow pl bea from=r to=l fs=-15
arrow pl nl from=r to=l fs=10 mx=260
arrow pl ads from=r to=l fs=25 mx=230
arrow bea cdn dash
```

| Destination | Purpose | Evidence |
|---|---|---|
| **Conviva and/or Mux** | QoE analytics: startup, rebuffering, bitrate, errors | Named in every Fox player posting <span class="ev ev--c">Confirmed</span> (which is live in production: ask) |
| **Fox's own beaconing** | Viewership and playback beacons: 25 billion at ~2 million/second during Super Bowl LIX, built on Momento | <span class="ev ev--c">Confirmed</span> |
| **Nielsen** | Audience and ad measurement advertisers buy against (Tubi uses Nielsen DAR, ONE Ads, Streaming Platform Ratings) | <span class="ev ev--c">Confirmed</span> |
| **Ad tracking** | Impression/quartile beacons (Ch. 9) | Tubi's `adsEventTracker` <span class="ev ev--c">Confirmed</span> |
| **CDN analytics** | CDN logs through Hydrolix; CMCD headers join player and CDN views | <span class="ev ev--c">Confirmed</span> / <span class="ev ev--i">Inferred</span> |

Vendor SDKs attach to the player the same way you do. Mux's Media3 SDK, for example, wraps your `ExoPlayer` and listens to its events, adding device, CDN and session metadata.

## Mux Data for Media3, Step by Step
Fox postings name Mux and Conviva as the QoE vendors. Their SDKs hook into the player exactly like your own listeners. Mux's Media3 SDK shows what any vendor integration needs.

**1. Dependency.** Add Mux's Maven repository (`https://muxinc.jfrog.io/artifactory/default-maven-release-local`) and `com.mux.stats.sdk.muxstats:data-media3:<version>`. Variants like `data-media3-at_1_0` pin the SDK to one Media3 line; the SDK supports Media3 1.0 through 1.11.

**2. Start monitoring** at about the same time as `prepare()`, so start-up time is measured from the right moment:

```kotlin
val customerData = CustomerData().apply {
    customerVideoData = CustomerVideoData().apply { videoId = item.mediaId }
    customerViewData = CustomerViewData().apply { viewSessionId = analyticsSessionId }
    customData = CustomData().apply { customData1 = "live"; customData2 = flagsString }
}
val muxStats = exoPlayer.monitorWithMuxData(
    context = context,
    envKey = "YOUR_ENV_KEY",        // client-side key, not an API secret
    customerData = customerData,
    playerView = playerView,
)
exoPlayer.playWhenReady = true
exoPlayer.prepare()
```

(From Java, pass `new ExoPlayerBinding()` as the last argument.) Title, source URL and poster are collected automatically.

**3. Tell it about changes**:

| Situation | Call |
|---|---|
| New video in the same player (next episode, user picks another title) | `muxStats.videoChange(newCustomerVideoData)`, right after setting the new item |
| New programme inside one live stream (next game on the same channel) | `muxStats.programChange(newCustomerVideoData)` |
| Fullscreen toggled (if not detected automatically) | `muxStats.presentationChange(MuxSDKViewPresentation.FULLSCREEN / NORMAL)` |
| Orientation change | `muxStats.orientationChange(MuxSDKViewOrientation.LANDSCAPE / PORTRAIT)` |
| Casting | `setRemotePlayed(true)` |

A quality switch or format change in the same content needs no call.

**4. Ads.** With IMA, add `data-media3-ima` and attach the monitor to the loader: `ImaAdsLoader.Builder(context).monitorWith(muxStats, myAdErrorListener, myAdEventListener)`. Mux takes over the loader's listeners, so pass yours through.

**5. Errors.** Fatal ExoPlayer errors are tracked automatically. If **your** retry logic recovers from some `PlaybackException`s (Ch. 15), call `muxStats.setAutomaticErrorTracking(false)` and report only when playback is really abandoned: `muxStats.error(MuxErrorException(code, message, context))`. Otherwise every recovered error counts as a failure.

**6. Release** in order: `muxStats.release()` then `player.release()`.

> [!NOTE]
> The pattern generalises. Whatever the vendor (Mux, Conviva, Nielsen, an in-house beacon service), the SDK needs: a session start tied to `prepare()`, a clean "new video" signal, ad context, a policy for recovered vs fatal errors, and release before the player. Most analytics bugs come from getting one of these five wrong.

## Event Correctness
An analytics event is a product feature with a schema and tests. Common bugs:

- **Double counting** (handling both `onPlaybackStateChanged` and `onEvents`; re-registering listeners after rotation).
- **Ad time inside content metrics** (use `EventTime.mediaPeriodId.isAd()` / `INTERRUPTED_BY_AD`).
- **Post-seek buffering reported as rebuffering.**
- **Lost events** on app kill or backgrounding (batch and flush; send critical beacons immediately).
- **Thundering herd of beacons**: millions of devices sending at the same second; batch with jitter (Ch. 15).

> [!FOX]
> A missed impression beacon is lost revenue; a fake rebuffer sends engineers chasing a problem that doesn't exist <span class="ev ev--i">Inferred</span>. When you change player behaviour, check the analytics events in the same PR, and compare QoE dashboards before and after rollout behind a feature flag.
