---
title: "Media3 and ExoPlayer Architecture"
tagline: "The modules, the components inside ExoPlayer, its threads, and the 18 steps from setMediaItem() to a frame on screen."
order: 4
stage: 2
track: Course + beyond
minutes: 28
topics:
  - "The Media3 Module Map"
  - "Player vs ExoPlayer"
  - "Every Player Implementation"
  - "MediaItem Anatomy"
  - "Playlists"
  - "Components Inside ExoPlayer"
  - "Threading Rules"
  - "The Playback Sequence, Step by Step"
  - "From the Course's 1.5.1 to Today's 1.11"
optional: []
quiz:
  - q: "Which interface do ExoPlayer, MediaController and CastPlayer all implement?"
    options: ["Renderer", "Player", "MediaSource", "AnalyticsListener"]
    answer: 1
    why: "Player is the shared API contract, which is why UI and session code can work with any of them."
  - q: "What does prepare() do in the course's sequence diagram?"
    options: ["Starts rendering frames immediately", "Configures decoders via the renderer and hands the URL to the MediaSource, which fetches the manifest", "Downloads the whole video", "Requests audio focus"]
    answer: 1
    why: "setMediaItem only records what to play; prepare starts loading: renderer/decoder setup and manifest fetch."
  - q: "From which thread should you call ExoPlayer methods?"
    options: ["Any thread", "The playback thread", "The application thread the player was created on (usually main)", "A Dispatchers.IO coroutine"]
    answer: 2
    why: "ExoPlayer must be accessed from its application thread (getApplicationLooper()). Internally it runs a separate playback thread."
  - q: "Which component decides how much media to buffer?"
    options: ["TrackSelector", "LoadControl", "BandwidthMeter", "Renderer"]
    answer: 1
    why: "LoadControl (DefaultLoadControl) decides when to load and when to start or resume playback."
  - q: "What actually decrypts DRM samples?"
    options: ["DashMediaSource", "FragmentedMp4Extractor", "MediaCodec with a MediaCrypto from the DRM session, in secure hardware", "OkHttp"]
    answer: 2
    why: "Samples stay encrypted until MediaCodec (with MediaCrypto) decrypts and decodes them, for L1 inside the trusted environment."
sources:
  - { t: "Media3 overview", u: "https://developer.android.com/media/media3", k: guide }
  - { t: "Build a media playback app", u: "https://developer.android.com/media/implement/playback-app", k: guide }
  - { t: "The Player interface", u: "https://developer.android.com/media/media3/session/player", k: guide }
  - { t: "ExoPlayer hello world (threading)", u: "https://developer.android.com/media/media3/exoplayer/hello-world", k: guide }
  - { t: "Customizing ExoPlayer (components)", u: "https://developer.android.com/media/media3/exoplayer/customization", k: guide }
  - { t: "What's new in Media3 1.11", u: "https://android-developers.googleblog.com/2026/08/media3-1-11-whats-new.html", k: guide }
  - { t: "What's new in Media3 1.9.0", u: "https://android-developers.googleblog.com/2025/12/media3-190-whats-new.html", k: guide }
  - { t: "Media3 release notes", u: "https://developer.android.com/jetpack/androidx/releases/media3", k: guide }
  - { t: "androidx/media on GitHub (source, demo app)", u: "https://github.com/androidx/media", k: tool }
---

> [!BASICS]
> **What Media3 is.** Android has a basic built-in video player, but serious streaming apps use **Media3**, Google's open-source media library. **ExoPlayer** is the engine inside it. Fox, Tubi, YouTube and most big Android video apps are built on it.
>
> Picture ExoPlayer as a small factory with stations, each doing one job:
>
> - A **MediaItem** is the order slip: "play this URL, with this DRM and these subtitles".
> - A **MediaSource** fetches and opens the stream (it knows how HLS or DASH works).
> - A **track selector** chooses which quality and language to use.
> - A **load control** decides how much video to download ahead (the buffer).
> - **Renderers** turn the data into pictures, sound and caption text.
>
> You talk to the factory through one simple interface, `Player`: `play()`, `pause()`, `seekTo()`. Everything else happens inside, on the player's own background thread.

## The Media3 Module Map
Media3 is a family of libraries (`androidx.media3:*`). ExoPlayer is one of them. Know what each module is for, because a Fox player SDK pulls in a specific set:

| Module | What it gives you | Fox relevance |
|---|---|---|
| `media3-exoplayer` | ExoPlayer core: playback, progressive formats, track selection, buffering | Always |
| `media3-exoplayer-hls` / `-dash` | HLS and DASH media sources (+ HLS interstitials) | Fox streams both |
| `media3-exoplayer-ima` | Google IMA client-side ads and IMA DAI (server-side) | Ads (Ch. 9) |
| `media3-ui` | View-based `PlayerView`, `PlayerControlView`, `DefaultTimeBar`, `SubtitleView`, `AspectRatioFrameLayout` | Course UI pieces |
| `media3-ui-compose` / `-compose-material3` | Compose `PlayerSurface`, `ContentFrame`, button state holders, Material3 `Player` | New UI work (Ch. 6) |
| `media3-session` | `MediaSession`, `MediaSessionService`, `MediaController` | Notifications, background, TV remotes (Ch. 12) |
| `media3-cast` | `CastPlayer` for Chromecast | FOX One supports Chromecast |
| `media3-datasource-okhttp` / `-cronet` / `-ktor` | Alternative HTTP stacks | Connection reuse, HTTP/3 |
| `media3-transformer` | Editing and transcoding on device | Not playback; ignore for now |
| `media3-test-utils` | `TestExoPlayerBuilder`, fake clocks and sources | SDK tests (Ch. 17) |

```kotlin
// build.gradle.kts, version catalog style (the course pins 1.5.1)
dependencies {
    val media3 = "1.11.0"
    implementation("androidx.media3:media3-exoplayer:$media3")
    implementation("androidx.media3:media3-exoplayer-hls:$media3")
    implementation("androidx.media3:media3-exoplayer-dash:$media3")
    implementation("androidx.media3:media3-exoplayer-ima:$media3")
    implementation("androidx.media3:media3-ui:$media3")
    implementation("androidx.media3:media3-session:$media3")
}
```

> [!WARNING]
> Keep **all Media3 modules on the same version**. Mixing versions causes runtime crashes from mismatched internal APIs. Check the exact latest patch on the release notes page before you copy a version number.

## Player vs ExoPlayer
`Player` is the interface; `ExoPlayer` is the implementation that plays locally.

- **`Player`** has everything UI and sessions need: `play()`, `pause()`, `seekTo()`, `setMediaItem()`, `prepare()`, state getters, `Player.Listener`, available commands. `MediaController` (a remote handle to a session) and `CastPlayer` implement it too, which is why a play button works the same against all three.
- **`ExoPlayer`** adds engine controls: `setMediaSource()`, `addAnalyticsListener()`, renderer and track-selector access, `setVideoSurface()`.

```kotlin
val player: ExoPlayer = ExoPlayer.Builder(context).build()
player.setMediaItem(MediaItem.fromUri("https://…/master.m3u8"))
player.prepare()
player.playWhenReady = true   // same as play()
// …
player.release()              // always, or you leak decoders
```

> [!DOCS]
**Why the split matters in practice.** Imagine a play/pause button written against `Player`. On the phone screen it controls an `ExoPlayer`. In the notification it controls a `MediaController` connected to that same player through a session. When the user casts to a TV, the app swaps in a `CastPlayer`. The button's code never changes, because all three are `Player`s. The same goes for analytics or ad rules written against `Player`: they work everywhere. So a useful habit is to type variables as `Player` unless you genuinely need an ExoPlayer-only method.

> Google's "Build a media playback app" guide is the official start-to-finish walkthrough: create the player, attach UI, add a `MediaSession`, release correctly. Read it once end to end; this academy expands every step.

## Every Player Implementation
Because so much of Media3 is written against `Player`, there's a family of implementations. Know when each appears:

| Class | What it is | Where you'd use it |
|---|---|---|
| `ExoPlayer` | The local playback engine | Always, on device |
| `MediaController` | Remote handle to a `MediaSession` (other process or thread) | UI talking to a `MediaSessionService` (Ch. 12) |
| `MediaBrowser` | `MediaController` + content browsing of a `MediaLibrarySession` | Android Auto / browsable catalogues |
| `CastPlayer` / `RemoteCastPlayer` | Local + remote Cast playback / remote only | Chromecast (Ch. 12) |
| `SimpleBasePlayer` | Base class: implement `getState()` and only the `handle…()` methods for commands you support | Custom players, fakes |
| `ForwardingSimpleBasePlayer` | Wraps another player and lets you change its state or block operations | **SDK rules**: e.g. hide `COMMAND_SEEK_*` during SSAI ads, rewrite metadata for notifications |
| `FakePlayer` (`media3-test-utils`) | Test double | Robolectric/UI tests instead of mocking `Player` |

`Player` instances **don't have to support everything**: check `player.isCommandAvailable(Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM)` (and `onAvailableCommandsChanged`) before enabling a button. A live stream without DVR, or an ad, removes seek commands; your UI should follow.

```kotlin
// Block seeking while an ad plays: a small, testable SDK rule
class NoSeekDuringAds(player: Player) : ForwardingSimpleBasePlayer(player) {
    override fun getState(): State {
        val s = super.getState()
        if (!player.isPlayingAd) return s
        return s.buildUpon()
            .setAvailableCommands(s.availableCommands.buildUpon()
                .removeAll(Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM, Player.COMMAND_SEEK_FORWARD, Player.COMMAND_SEEK_BACK)
                .build())
            .build()
    }
}
```

`SimpleBasePlayer` enforces consistent state combinations and notifies listeners for you; call `invalidateState()` when your underlying state changes.

How the `NoSeekDuringAds` wrapper works: whenever anything (the UI, a session, a notification) asks the player what it can do, `getState()` runs. The wrapper first gets the real player's state (`super.getState()`). If no ad is playing, it returns that unchanged. If an ad is playing, it copies the state and removes the three seek commands from the list of available commands. UI that checks `isCommandAvailable` before showing a seek bar now hides it, and a seek request from, say, a TV remote is ignored rather than skipping the ad. `ForwardingSimpleBasePlayer` re-reads the state whenever the wrapped player reports a change (such as an ad starting or ending), so the commands come back automatically when the ad finishes. You then hand the *wrapper*, not the raw ExoPlayer, to your UI and `MediaSession`.

## MediaItem Anatomy
Everything ExoPlayer plays starts as a `MediaItem`, which `DefaultMediaSourceFactory` turns into a `MediaSource`:

| Field | Builder call | Notes |
|---|---|---|
| URI | `setUri` / `MediaItem.fromUri` | Manifest or file URL |
| ID | `setMediaId` | Defaults to the URI string; use your content ID (analytics, sessions) |
| MIME type | `setMimeType(MimeTypes.APPLICATION_M3U8 / _MPD / _SS)` | Required when the URL has no `.m3u8`/`.mpd`/`.ism` extension |
| Tag | `setTag(anyObject)` | App data, read back via `mediaItem.localConfiguration?.tag` (and in every analytics `EventTime`) |
| Metadata | `setMediaMetadata(MediaMetadata.Builder()…)` | Title, artwork for UI, notifications, TV "now playing"; can be updated mid-playback without interrupting it |
| DRM | `setDrmConfiguration(DrmConfiguration.Builder(C.WIDEVINE_UUID)…)` | Only the UUID is required (Ch. 10) |
| Subtitles | `setSubtitleConfigurations(listOf(…))` | Side-loaded; each file becomes its own source merged with the main one via `MergingMediaSource` (parsed during extraction since 1.4); **not supported for multi-period DASH** |
| Clipping | `setClippingConfiguration(…setStartPositionMs/EndPositionMs)` | Start on a keyframe if you can, or the player decodes and discards from the previous one |
| Ads | `setAdsConfiguration(AdsConfiguration.Builder(adTagUri)…)` | Wraps the source in `AdsMediaSource` (Ch. 9) |
| Live | `setLiveConfiguration(…)` | Target offset, speed limits (Ch. 8) |
| Images | `setImageDurationMs(3000)` | Stills in a playlist |

> [!WARNING]
> Side-loaded subtitles, clipping and ad insertion only work when the player uses **`DefaultMediaSourceFactory`** (directly or wrapped). An SDK with a fully custom `MediaSource.Factory` must re-implement them or delegate to the default.

## Playlists
ExoPlayer plays a **playlist** natively, with seamless transitions even between different formats (H.264 → VP9, video → image → audio):

```kotlin
player.setMediaItems(listOf(recap1, recap2, liveGame), /* resetPosition = */ true)
player.addMediaItem(/* index = */ 1, MediaItem.fromUri(promoUri))
player.moveMediaItem(/* currentIndex = */ 2, /* newIndex = */ 0)
player.removeMediaItem(/* index = */ 0)
player.replaceMediaItem(/* index = */ 1, updatedItem)   // no interruption if only metadata changed
player.clearMediaItems()                                 // prepared player goes to ENDED
```

- **Modifying during playback:** moving the current item doesn't interrupt it; removing it jumps to its successor (or ENDED); replacing it is seamless if nothing playback-relevant changed. No need to `prepare()` again.
- **Navigation:** `seekToNextMediaItem()`, `seekToPreviousMediaItem()`, `hasNextMediaItem()`, `nextMediaItemIndex`, `mediaItemCount`, `getMediaItemAt(i)`.
- **Repeat:** `REPEAT_MODE_OFF` (ENDED after the last item), `REPEAT_MODE_ONE` (loop current; `seekToNextMediaItem` still advances), `REPEAT_MODE_ALL`.
- **Shuffle:** `shuffleModeEnabled = true` plays a precomputed order (indices still refer to the original order); custom orders with `setShuffleOrder(DefaultShuffleOrder(intArrayOf(3, 1, 0, 4, 2), seed))`.
- **Transitions:** `onMediaItemTransition(item, reason)` with reasons `AUTO`, `SEEK`, `REPEAT`, `PLAYLIST_CHANGED`.
- **Playlist edits** fire `onTimelineChanged(…, TIMELINE_CHANGE_REASON_PLAYLIST_CHANGED)` immediately (even before `prepare()`); new durations and live manifest refreshes fire `…_SOURCE_UPDATE`.

This is how "spoiler-safe catch-up" (recap clips, then live) and auto-play-next work without rebuilding the player (Ch. 8).

## Components Inside ExoPlayer
ExoPlayer is assembled from injectable components. You change behaviour by passing different ones to `ExoPlayer.Builder`:

```dg
canvas 760 330
title "ExoPlayer's components"
box mi 20 20 150 46 "MediaItem" "URI, DRM, ads, live config" w
box msf 210 20 170 46 "MediaSource.Factory" "DefaultMediaSourceFactory" b
box ms 420 20 150 46 "MediaSource" "Dash / Hls / Progressive" b
box ds 610 20 130 46 "DataSource" "HTTP, cache" b
box ts 20 130 150 52 "TrackSelector" "DefaultTrackSelector + ABR" a
box bm 20 230 150 52 "BandwidthMeter" "throughput estimate" a
box lc 210 130 170 52 "LoadControl" "how much to buffer" a
box lpsc 202 230 186 52 "LivePlaybackSpeedControl" "stay near live edge" a
box impl 420 130 150 52 "ExoPlayerImpl" "playback thread" g
box rend 610 130 130 52 "Renderers" "A/V, text, metadata" g
box mc 610 240 130 46 "MediaCodec" "hardware decode" w
arrow mi msf
arrow msf ms
arrow ms ds "loads" b
arrow ms impl "samples" b
arrow ts impl from=t to=t my=104 ts=-40
arrow lc impl
arrow lpsc impl from=r to=b
arrow bm ts
arrow impl rend
arrow rend mc
```

| Component | Default | Change it when… |
|---|---|---|
| `MediaSource.Factory` | `DefaultMediaSourceFactory` | Adding ads (`setLocalAdInsertionComponents`, `setServerSideAdInsertionMediaSourceFactory`), DRM provider, CMCD, custom `LoadErrorHandlingPolicy`, custom HTTP |
| `TrackSelector` | `DefaultTrackSelector` | Constraining resolution, preferred languages, tunneling (Ch. 7, 13) |
| `LoadControl` | `DefaultLoadControl` | Low-memory devices, faster startup (Ch. 7) |
| `BandwidthMeter` | `DefaultBandwidthMeter` | Seeding an initial estimate from your own data |
| `RenderersFactory` | `DefaultRenderersFactory` | Decoder fallback, async queueing, extension decoders, codec retries (Tubi's 4001 fix) |
| `LivePlaybackSpeedControl` | `DefaultLivePlaybackSpeedControl` | Low-latency tuning (Ch. 8) |
| `DataSource.Factory` | `DefaultDataSource` (HTTP through `DefaultHttpDataSource`) | Auth headers, OkHttp/Cronet, caching |

```kotlin
val player = ExoPlayer.Builder(context)
    .setMediaSourceFactory(DefaultMediaSourceFactory(context).setDataSourceFactory(httpFactory))
    .setTrackSelector(DefaultTrackSelector(context))
    .setLoadControl(DefaultLoadControl.Builder().setBufferDurationsMs(30_000, 30_000, 2_500, 5_000).build())
    .setRenderersFactory(DefaultRenderersFactory(context).setEnableDecoderFallback(true))
    .build()
```

What each line in that builder changes, in plain words:

- `setDataSourceFactory(httpFactory)`: *how* bytes are fetched. Your factory can add auth headers or use OkHttp.
- `DefaultTrackSelector(context)`: *which* quality and language to choose. Passing `context` lets it read the screen size and system caption/language settings.
- `setBufferDurationsMs(30_000, 30_000, 2_500, 5_000)`: the four buffer numbers, in order: keep **at least 30 s** buffered when possible, **at most 30 s**, start playing once **2.5 s** is buffered, and after a stall wait for **5 s** before resuming (so it doesn't immediately stall again). Ch. 7 explains how to choose them.
- `setEnableDecoderFallback(true)`: if the preferred hardware decoder fails to start, try the next decoder on the device instead of failing playback.

### One tick of the playback loop
The components never run by themselves; the playback thread drives them in a loop that repeats roughly every 10 ms while playing. Each pass does, in simplified form:

1. **Ask the `LoadControl`:** "with this much buffered, should I keep downloading?" If yes, the `MediaSource` starts or continues loading the next segment on a loader thread.
2. **At segment boundaries, ask the `TrackSelector`:** "which rendition should the next segment come from?" It consults the `BandwidthMeter`'s current estimate (Ch. 3).
3. **Let each renderer do some work:** read samples from its queue, push them into its decoder, and release decoded frames whose presentation time has arrived.
4. **Update the clock and position:** the audio renderer usually acts as the master clock; video frames are shown or dropped to stay in sync with it.
5. **Check state:** if a renderer has run out of data, move to `STATE_BUFFERING`; once enough is buffered again, move to `STATE_READY`. Any state change is posted to the application thread, where your listeners run.

Almost every playback behaviour you'll tune is one of these five questions answered differently.

## Threading Rules
ExoPlayer uses two threads, and getting this wrong causes crashes and ANRs.

- **Application thread:** the thread that built the player (normally main). Every call to the player and every `Player.Listener` callback happens here. Calling from another thread throws (or logs a warning, depending on settings).
- **Playback thread:** an internal background thread where loading coordination, renderers and MediaCodec interaction happen. Network I/O runs on separate loader threads.

Google's rules, precisely: an ExoPlayer must be accessed from **one application thread**, which must be the **main thread if you use Media3's UI components or the IMA extension**. Pass a `Looper` to `ExoPlayer.Builder.setLooper()` to choose another thread; otherwise it's the thread that built the player (or main, if that thread has no Looper). `player.applicationLooper` tells you which. Break the rule and you get `IllegalStateException: Player is accessed on the wrong thread`, with a stack trace pointing at the offending call.

**Why calls return instantly: state masking.** When you call `player.seekTo(60_000)` on the main thread, the player doesn't wait for the playback thread to finish seeking. It sends a message to the playback thread and immediately updates its own copy of the state, so `player.currentPosition` already returns 60,000 on the very next line. This is called **masking**: the application thread sees the *intended* state until the playback thread reports the real one. It's why the player API feels synchronous and never blocks your UI, and it's also why you shouldn't treat a getter value right after a command as "the engine has done it". Wait for the matching callback (`onPositionDiscontinuity` for seeks, `onPlaybackStateChanged` for readiness) when it matters.

So: calling `player.play()` on main is cheap and correct; doing heavy work *inside* a listener callback blocks main and can cause an ANR. If you must use a background looper, build the player with `setLooper(looper)` and call it only from that looper.

> [!FOX]
> Your posting asks you to fix ANRs <span class="ev ev--c">Confirmed</span>. A classic player ANR: synchronous work in `onPlaybackStateChanged` or `onTracksChanged` (parsing, disk I/O, analytics serialization) on a slow Fire TV Stick. Post heavy work to a background dispatcher; keep callbacks tiny. Ch. 16 shows how to find these with Perfetto.

## The Playback Sequence, Step by Step
This is the course's sequence diagram, with the app added as its own lane. The first three steps happen on the backend before any player runs. Press **Play** or step through:

<div class="fx-steps" data-fx="steps" data-mode="build">

```dg
canvas 1010 640
class seq
title "ExoPlayer playback sequence (DASH, from the course)"
lane srv 56 "Encoding\nserver" a w=104
lane cdn 168 "CDN" a w=104
lane app 280 "App" w w=104
lane exo 392 "ExoPlayer" r w=104
lane ms 504 "DashMedia\nSource" r w=104
lane ext 616 "Fragmented\nMp4Extractor" r w=104
lane rnd 728 "MediaCodec\nRenderer" r w=104
lane mc 840 "MediaCodec" b w=104
lane disp 952 "Display" b w=104
msg m1 srv srv 70 "1 encode raw → H.264" a
msg m2 srv srv 100 "2 package MP4 + MPD" a
msg m3 srv cdn 140 "3 push to CDN" a
msg m4 app exo 170 "4 setMediaItem()" w
msg m5 app exo 200 "5 prepare()" w
msg m6 exo rnd 230 "6 enable renderers" r
msg m7 rnd mc 260 "7 configure(format, surface)" r
msg m8 exo ms 290 "8 hand over URL" r
msg m9 ms cdn 320 "9 GET manifest.mpd" r
msg m10 ms ms 350 "10 parse MPD" r
msg m11 ms cdn 390 "11 GET fMP4 (Range)" r
msg m12 ms ext 420 "12 bytes → extractor" r
msg m13 ext rnd 450 "13 samples + Format" r
msg m14 rnd mc 480 "14 queueInputBuffer()" r
msg m15 mc mc 510 "15 decrypt (DRM)" b
msg m16 mc mc 545 "16 decode" b
msg m17 mc disp 590 "17 render to Surface" b
msg m18 ms cdn 620 "18 fetch more…" r dash
```

<ol>
<li data-on="m1">The media backend takes the raw feed and <strong>encodes</strong> it (H.264 here) at several bitrates.</li>
<li data-on="m2">It <strong>packages</strong> the encoded streams into (fragmented) MP4 files and generates the <strong>DASH manifest</strong>.</li>
<li data-on="m3">Segments and manifest are <strong>pushed to CDNs</strong>, servers close to viewers. Now the content is ready for any player.</li>
<li data-on="m4">The app calls <code>setMediaItem()</code>. ExoPlayer now knows <em>what</em> to play, but nothing is loading yet: the player is still <code>STATE_IDLE</code>.</li>
<li data-on="m5">The app calls <code>prepare()</code>. The player moves to <code>STATE_BUFFERING</code> and starts two things at once.</li>
<li data-on="m6">First, ExoPlayer enables its renderers. The <code>MediaCodecVideoRenderer</code> (a <code>MediaCodecRenderer</code>) will own a decoder.</li>
<li data-on="m7">The renderer <strong>allocates a hardware decoder</strong> and configures it with the track format and the <strong>Surface</strong> from your SurfaceView/TextureView. This is why the surface must be attached for video to appear.</li>
<li data-on="m8">Second, ExoPlayer hands the stream URL to the <code>MediaSource</code>, here <code>DashMediaSource</code> (built by <code>DefaultMediaSourceFactory</code> from the <code>.mpd</code> extension).</li>
<li data-on="m9">The media source <strong>downloads the manifest</strong> from the CDN.</li>
<li data-on="m10">It <strong>parses</strong> the MPD into periods, adaptation sets and representations. The track selector now picks a rendition (ABR, Ch. 3).</li>
<li data-on="m11">It downloads the <strong>initialization segment and media fragments</strong>, using HTTP Range requests for on-demand profiles.</li>
<li data-on="m12">Bytes go to the <code>FragmentedMp4Extractor</code>, which unwraps the container.</li>
<li data-on="m13">The extractor emits <strong>encoded samples with timestamps</strong> and the track <code>Format</code> into sample queues that the renderer reads.</li>
<li data-on="m14">The renderer calls <code>dequeueInputBuffer()</code> to borrow an input buffer from the codec, copies a sample into it and calls <code>queueInputBuffer()</code>. (The course says "queue output buffer" here; the real MediaCodec calls are dequeue/queue <em>input</em> buffer, then <code>releaseOutputBuffer(render = true)</code> for output.)</li>
<li data-on="m15">If the content is DRM-protected, the hardware <strong>decrypts</strong> it using keys from the license (Ch. 10). With Widevine L1 this happens inside the secure environment; your app never sees clear frames.</li>
<li data-on="m16">The hardware decoder <strong>decodes</strong> the frame. ExoPlayer never touches pixels.</li>
<li data-on="m17">The renderer releases the decoded output buffer to the Surface at the right presentation time, and SurfaceFlinger shows it on the <strong>display</strong>. The player reports <code>onRenderedFirstFrame()</code> and moves to <code>STATE_READY</code>.</li>
<li data-on="m18">Playback continues: the media source keeps <strong>fetching more fragments</strong> (and, for live, refreshing the manifest) while <code>LoadControl</code> says there's room in the buffer, until the end.</li>
</ol>
</div>

> [!NOTE]
> Memorise steps 4–7 and 14–17. When video is black but audio plays, the problem is almost always in 7 (no or wrong surface) or 17 (surface destroyed, secure surface mismatch). When nothing plays, look at 9–11 (network, manifest, CORS-like CDN errors) with `EventLogger` (Ch. 16).

## From the Course's 1.5.1 to Today's 1.11
The course was recorded on Media3 **1.5.1** (with AGP 8.8, Kotlin 2.0, Compose BOM 2025.01). Concepts are unchanged; these additions matter for Fox work:

| Release | What changed | Where it matters |
|---|---|---|
| 1.6 (Mar 2025) | **HLS interstitials** (`HlsInterstitialsAdsLoader`), `media3-ui-compose` foundation, decoder pre-warming for smoother playlist transitions; default start-up buffers cut to **1 s** (`bufferForPlaybackMs`) and **2 s** after a rebuffer (were 2.5 s / 5 s) | SGAI ads (Ch. 9), Compose UI (Ch. 6) |
| 1.9 (Dec 2025) | `media3-ui-compose-material3` module (styled buttons, `TimeText`); **rewritten `CastPlayer`** that switches local ↔ Cast automatically (`CastPlayer.Builder().setLocalPlayer(…)`); dav1d-based AV1 decoder extension; `media3-inspector` (`MetadataRetriever`, `FrameExtractor`); PreloadManager **disk caching** (`specifiedRangeCached`) and a **144 MB preload memory cap**; `mute()`/`unmute()`; **`StuckPlayerException`** when playback stalls without progress; **wake-lock handling on by default** (`WAKE_MODE_LOCAL`; streaming apps still want `WAKE_MODE_NETWORK`); separate buffer defaults for local files; `TrackSelectionParameters.selectTextByDefault` | Compose UI, Cast (Ch. 12), feeds (Ch. 16), error handling (Ch. 15) |
| 1.10 (Mar 2026) | Material3 **`Player`** composable (a `ContentFrame` plus top/center/bottom control slots), `ProgressSlider`, `PlaybackSpeedControl` / `PlaybackSpeedToggleButton`; `media3-inspector-frame` | Compose UI (Ch. 6) |
| 1.11 (Aug 2026) | `PlayerDefaults` (`TopControls`, `CenterControls`, `BottomControls`, `ErrorOverlay`) for the Material3 `Player`; `FocusRequester` support for D-pad; `MiniController`; `rememberCurrentMediaItemState`, `rememberPlaylistState`, `rememberErrorState`, `ErrorOverlay`; `PlaybackSpeedState` fast-forward/slow-motion; **`MediaSession.Callback.onConnectAsync`** and a safer default: if you don't override `onConnect`, untrusted controllers get **read-only** access; `CastParams`, Compose `MediaRouteButton`, system Output Switcher option; **`PlayerPool` + `rememberPooledPlayer`** for feeds; `media3-datasource-ktor`; **HLS Content Steering + Pathway Cloning**; experimental HAGC (ST 2094-50) timed HDR metadata for progressive media on API 37+ | Live/Compose UI (Ch. 6, 8), sessions (Ch. 12), feeds (Ch. 16), multi-CDN (Ch. 15) |
| 1.12 (release candidate, 25 Nov 2026) | Central **`Flags`** registry and **Canary mode** for staged rollout of new optimisations; Compose `CuesState`, `TrackSelectionState`, `TrackSelectionParametersState`, live support in `ProgressSlider` plus a `LiveButton`; ads in **multi-period** content (e.g. DASH); `SubtitleConfiguration.timeOffsetUs`; media-button-preferences APIs stabilised; Cast devices in the system output switcher by default | Debugging regressions (Ch. 15), captions (Ch. 11), live UI (Ch. 8), SSAI (Ch. 9) |

> [!TRY]
> Clone the course repo (`composexy/Movies`), bump `media3` in `libs.versions.toml` to the current version, build, and fix whatever breaks. It's the fastest way to learn what moved, and it's the first task on the Fox track reading list.
