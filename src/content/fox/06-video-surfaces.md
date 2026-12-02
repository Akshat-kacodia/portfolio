---
title: "Video Surfaces and Player UI"
tagline: "Where decoded frames actually go: SurfaceView vs TextureView, SurfaceFlinger, secure surfaces, and the View and Compose UI pieces of Media3."
order: 6
stage: 2
track: Course + beyond
minutes: 26
topics:
  - "What a Surface Is"
  - "SurfaceView: a Hole in the Window"
  - "TextureView: a Copy Every Frame"
  - "Choosing a Video Sink"
  - "Surface Lifecycles and Android TV Resolution"
  - "Surfaces in Compose"
  - "Media3 UI: Views and Compose"
  - "Building Your Own Controls Correctly"
  - "Aspect Ratio, Resize Modes and Full Screen"
optional: []
quiz:
  - q: "You must play Widevine L1 content. Which sink?"
    options: ["TextureView", "SurfaceView", "Either", "An ImageView"]
    answer: 1
    why: "Secure decoder output can only go to a SurfaceView; frames never enter app-accessible GPU memory."
  - q: "In 'adb shell dumpsys SurfaceFlinger', a TextureView-based player shows how many hardware composer layers for the activity?"
    options: ["One (the activity's local surface)", "Two", "Three", "Zero"]
    answer: 0
    why: "TextureView's buffer is off-screen and copied into the activity surface each frame, so there's no separate on-screen layer."
  - q: "Why is SurfaceView usually cheaper on battery?"
    options: ["It decodes in software", "Frames go straight to SurfaceFlinger with no extra GPU copy or UI-thread work", "It lowers the resolution", "It caches frames"]
    answer: 1
    why: "TextureView copies each frame into the app's surface during the UI draw cycle; SurfaceView composes as its own layer."
  - q: "What does SurfaceView's secure flag do?"
    options: ["Enables DRM", "Blocks screenshots and screen recording of that surface", "Encrypts the network", "Enables HDR"]
    answer: 1
    why: "It's basic capture protection, much weaker than DRM; DRM-protected L1 content is already blocked from capture."
  - q: "Which Compose composable wraps a SurfaceView?"
    options: ["AndroidEmbeddedExternalSurface", "AndroidExternalSurface", "Canvas", "SurfaceTexture"]
    answer: 1
    why: "AndroidExternalSurface wraps SurfaceView; AndroidEmbeddedExternalSurface wraps TextureView."
sources:
  - { t: "Choosing a video surface (Media3)", u: "https://developer.android.com/media/media3/ui/surface", k: guide }
  - { t: "Media3 UI for Compose: core components", u: "https://developer.android.com/media/media3/ui/compose-customization", k: guide }
  - { t: "Media3 UI for Compose", u: "https://developer.android.com/media/media3/ui/compose", k: guide }
  - { t: "PlayerView (Views) and customization", u: "https://developer.android.com/media/media3/ui/playerview", k: guide }
  - { t: "Graphics architecture: SurfaceView and SurfaceFlinger (AOSP)", u: "https://source.android.com/docs/core/graphics", k: spec }
  - { t: "Picture-in-picture", u: "https://developer.android.com/develop/ui/views/picture-in-picture", k: guide }
---

> [!BASICS]
> **Where the picture actually goes.** The decoder produces frames, but something on screen has to show them. That "something" is a **Surface**: a patch of graphics memory the decoder paints into. Android gives you two kinds of view that provide one:
>
> - **SurfaceView** cuts a window in your app's screen and lets the video live on its own layer behind it. Like a TV built into a wall: efficient, and the only option for protected (DRM) and HDR video.
> - **TextureView** copies every frame into your app's normal drawing. Like projecting the TV picture onto a painting you can rotate and fade: flexible, but slower and it can't show secure video.
>
> On top sits the **player UI**: play/pause buttons, the progress bar, subtitles. Media3 ships ready-made pieces (`PlayerView`, Compose's `PlayerSurface`) so you don't build them from scratch.

## What a Surface Is
A **Surface** is a region of graphics memory that something draws into. Your Activity already has one: every View and composable is drawn into the window's surface. A video decoder needs its *own* surface to write frames into, and that's what `SurfaceView` and `TextureView` give you. The decoder receives it in step 7 of the playback sequence (Ch. 4): `MediaCodec.configure(format, surface, …)`.

The system service **SurfaceFlinger** composes all on-screen surfaces (status bar, your window, a video layer) into the final image, often using the display hardware's composer (HWC) without touching the GPU.

## SurfaceView: a Hole in the Window
A `SurfaceView` has two parts:

- a **local** region in your Activity's surface, which is never drawn: `SurfaceView` calls `setWillNotDraw` and then *clears* its area to transparent, **punching a hole** in your UI;
- an **external** surface, a separate window-level layer that the decoder writes into.

<figure class="fx-fig"><img src="/learn/fox/img/surfaceview.webp" alt="Diagram of SurfaceView: the local surface in the app is an empty hole, and a separate external surface holds the video frame" loading="lazy" decoding="async" /><figcaption><b>SurfaceView: your app's own surface (left) keeps an empty hole; the decoder paints into a separate external surface (right), and the system stacks the two.</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>

```dg
canvas 760 250
title "SurfaceView vs TextureView"
zone sv 10 10 360 230 "SurfaceView" g
box swin 30 40 180 70 "Activity surface" "UI + transparent hole" w
box sext 30 150 180 70 "External surface" "decoder writes here" g
box sfa 255 105 100 50 "Surface-\nFlinger" "" b
arrow swin sfa "layer 1" w from=r to=l ts=-12 mx=232 lx=32 ly=-22
arrow sext sfa "layer 2" g from=r to=l ts=12 mx=232 lx=32 ly=22
zone tv 390 10 360 230 "TextureView" a
box text 410 40 160 70 "SurfaceTexture" "off-screen GL buffer" a
box twin 410 150 320 70 "Activity surface" "frame copied in every draw" w
box tfl 600 50 130 40 "SurfaceFlinger" "" b
arrow text twin "copy (UI draw)" a
arrow twin tfl "one layer" b from=t to=b fs=95 lx=30
caption "SurfaceView: two layers composed by SurfaceFlinger. TextureView: one layer, with a per-frame copy through your app's render pipeline."
```

By default the external surface sits **just under** the window (z-order "media"), aligned with the hole, so you see video through it, "like stacking two sheets of paper" as the course puts it. Controls drawn on top of the hole appear over the video.

> [!TRY]
> Run the course's labs with a SurfaceView, then: `adb shell dumpsys SurfaceFlinger`. Under the hardware composer layers you'll see **two layers** for your Activity: the window and the SurfaceView. Switch to TextureView and you'll see **one**.

## TextureView: a Copy Every Frame
A `TextureView` is a normal View backed by a `SurfaceTexture` (an OpenGL texture). ExoPlayer wraps that texture in a `Surface` for the decoder, but the result is an **off-screen buffer**: on every draw pass, the frame is copied into your window's surface.


<figure class="fx-fig"><img src="/learn/fox/img/textureview.webp" alt="Diagram of TextureView: the video frame in an off-screen external surface is copied into the app's local surface" loading="lazy" decoding="async" /><figcaption><b>TextureView: the decoder still paints off-screen, but every frame is copied into your app's own surface, which costs time and battery.</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>

That makes TextureView flexible (it's just a View: rotate it, fade it, animate it), but:

- **extra GPU work and memory bandwidth** per frame, so more battery;
- frames go through your **app's UI render pipeline**, so a janky main thread means janky video;
- **no secure output**: DRM-protected L1 frames can't be copied into your app's buffer (black screen or crash, as the course's DRM lab shows);
- **no HDR**: the app buffer is 8-bit SDR.

## Choosing a Video Sink
The course's decision table:

| Need | SurfaceView | TextureView |
|---|---|---|
| **Widevine L1 (secure) playback** | ✔ only option | ✘ |
| **Alpha / transparency** | ✔ Android 14+ via `SurfaceView.setAlpha()` (not `Modifier.alpha`) | ✔ |
| **Rotation** | ✘ | ✔ only option |
| **Scale** | ✔ (Android 7+) | ✔ |
| **Offset / move** | ✔ | ✔ |
| HDR output | ✔ | ✘ |
| CPU, battery, UI-thread independence | Better | Worse |

**Rule of thumb from the course: if both work, use SurfaceView.** Media3's own default (in `PlayerView` and `ContentFrame`) is SurfaceView.

<div class="fx-box" data-fx="sink"><p class="fx-title">Which sink does your screen need?</p></div>

> [!FOX]
> Fox plays premium, DRM-protected live sports in HD/4K and HDR on phones and TVs, so production playback is SurfaceView territory <span class="ev ev--i">Inferred</span>. TextureView shows up for effects like feed previews or animated mini-players on clear content. If you see a black screen only on protected streams, check the sink first.

**`setSecure(true)`** (`isSecure` in Compose's `AndroidExternalSurface`) marks the surface so screenshots and screen recordings show black. It's basic protection for clear content; DRM-protected L1 output is already blocked from capture by the platform.

## Surface Lifecycles and Android TV Resolution
Google's surface guide adds four facts the course doesn't:

**1. Why SurfaceView wins, in Google's words:** significantly lower power consumption on many devices; more accurate frame timing (smoother video); higher-quality **HDR** output; **secure output** for DRM content; and the ability to render at the **full resolution of the display on Android TV devices that upscale the UI layer**. "`TextureView` should be used only if `SurfaceView` does not meet your needs." Google's suggested split for apps that animate the video: TextureView only below Android 7 (API 24), because SurfaceView wasn't synchronised with view animations before then (contents lagging or turning black when animated).

**2. Android TV UI resolution.** Many TVs run the app UI at 1080p on a 4K panel and upscale it. A TextureView is part of that UI layer, so 4K video drawn into it is **downscaled to 1080p**. A SurfaceView is a separate layer composed at panel resolution. Compare `Util.getCurrentDisplayModeSize(context)` (panel) with the window's display size (UI layer) to see it on a device. In numbers: a 4K stream is 3840 × 2160 ≈ 8.3 million pixels per frame. Drawn into a TextureView on such a TV, it's squeezed into the 1920 × 1080 UI layer (≈ 2.1 million pixels) and then stretched back up to the panel, so **three quarters of the detail the viewer is paying for is thrown away**, even though the player reports it's playing the 4K track.

**3. Surface lifecycles differ.** A SurfaceView's surface follows **view visibility**; a TextureView's follows **window attachment**. In scrolling lists (feeds, rails with autoplay previews) a SurfaceView's surface may be destroyed and recreated as items scroll, slowing playback start. From **Android 14**, `PlayerView` calls `SurfaceView.setSurfaceLifecycle(SURFACE_LIFECYCLE_FOLLOWS_ATTACHMENT)`; do the same if you use SurfaceView directly. Before 14, translate recycled views off-screen instead of hiding them.

**4. Setting the surface from code.** Without Media3 UI, give the player its target with one of `setVideoSurfaceView`, `setVideoTextureView`, `setVideoSurfaceHolder` or `setVideoSurface`, and clear it with the matching `clearVideo…` method. PlayerView's `surface_type` attribute also offers `spherical_gl_surface_view` (360° video), `video_decoder_gl_surface_view` (software extension decoders) and `none` (audio-only: avoids creating an expensive surface).

## Surfaces in Compose
Compose has two wrappers, used directly in the course:

| Composable | Wraps | Key parameters |
|---|---|---|
| `AndroidExternalSurface` | `SurfaceView` | `surfaceSize`, `zOrder` (behind / media overlay / on top), `isSecure`, `onInit { onSurface { surface, w, h -> … } }` |
| `AndroidEmbeddedExternalSurface` | `TextureView` | same callback shape; supports `Modifier` transforms like rotation and alpha |

Google's surface guide says these foundation composables "limit access of the underlying views", which the player needs for the full surface lifecycle, so for new Compose code prefer Media3's own **`PlayerSurface` / `ContentFrame`** (`SURFACE_TYPE_SURFACE_VIEW` or `SURFACE_TYPE_TEXTURE_VIEW`; there's no "none": just leave the composable out). Wrapping `PlayerView` in `AndroidView` is "not guaranteed" to work: on Android 14 (API 34) a common bug is a stretched, cropped or leaked surface that doesn't match its `AspectRatioFrameLayout`; `PlayerView.setEnableComposeSurfaceSyncWorkaround(true)` fixes it at the cost of XML shared-element transitions.

The external surface's lifecycle **does not match** the composable's: it can be destroyed and recreated (backgrounding, resizing). Tell the player immediately each time:

```kotlin
AndroidExternalSurface(modifier = Modifier.fillMaxWidth().aspectRatio(16f / 9)) {
    onSurface { surface, _, _ ->
        player.setVideoSurface(surface)
        surface.onChanged { w, h -> /* size changes, usually nothing to do */ }
        surface.onDestroyed { player.clearVideoSurface(surface) }
    }
}
```

> [!WARNING]
Here is the sequence you're handling, so the callbacks make sense:

| Moment | What happens to the surface | What your code does |
|---|---|---|
| Screen first composes | `onSurface` fires with a new surface | `player.setVideoSurface(surface)`: the decoder starts drawing into it |
| User rotates (with `configChanges` set) | Surface stays, size changes | `onChanged(w, h)`: usually nothing; the player keeps drawing |
| User presses Home | Surface is **destroyed** (the app's windows go away) | `onDestroyed` → `player.clearVideoSurface(surface)`; the decoder stops drawing (and `onStop` stops the player) |
| User comes back | `onSurface` fires again with a **new** surface object | `setVideoSurface(newSurface)` again; ExoPlayer moves the decoder to it (on API 23+ without recreating the codec, Ch. 2) |

The bug pattern is always the same: code that sets the surface once, assuming it lives as long as the screen.

> If a surface is destroyed while the player still writes to it, you get black video or a `MediaCodec` error on the next frame. If the player is never told about the new surface after returning from the background, you get audio with a black screen. Both are common bugs.

## Media3 UI: Views and Compose

<figure class="fx-fig"><img src="/learn/fox/img/media3-ui-components.webp" alt="A Media3 player screen beside a list of its UI parts: playback controls, TimeBar, SubtitleView, AspectRatioFrameLayout and PlayerView" loading="lazy" decoding="async" /><figcaption><b>The building blocks of Media3's View-based UI. PlayerView bundles them all: controls, the time bar with ad markers, subtitles and the aspect-ratio frame.</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>
**View-based (`media3-ui`, used by the course):**

- `PlayerView`: surface + controls + subtitles + artwork + ad overlay in one View. Implements `AdViewProvider` for IMA.
- `PlayerControlView`: the controls alone.
- `DefaultTimeBar`: the scrubber, with buffered position and **ad markers** (`setAdGroupTimesMs`). The course embeds it in Compose with `AndroidView`, coloured scrubber `0xFFFF0000`, played `0xCCFF0000`, buffered `0x77FF0000`, yellow ad markers and grey played-ad markers.
- `SubtitleView`: renders `Cue`s with user caption styles (Ch. 11).
- `AspectRatioFrameLayout`: resizes to the video's ratio.

**Compose (`media3-ui-compose`, `media3-ui-compose-material3`, newer than the course):**

| Piece | Role |
|---|---|
| `PlayerSurface(player, surfaceType = SURFACE_TYPE_SURFACE_VIEW)` | Raw surface wrapping SurfaceView or TextureView, attached to the player for you |
| `ContentFrame(player, contentScale, shutter, …)` | Surface + aspect ratio + shutter (black until first frame) + artwork + subtitle slot |
| `rememberPlayPauseButtonState(player)` and other state holders | Button logic (`showPlay`, `showBuffering`, `showReplay`, `showRetry`, `isEnabled`, `onClick`) without UI opinions |
| `PlayPauseButton`, `SeekBackButton`, `NextButton`, `MuteButton`, `TimeText`… | Building blocks you style yourself |
| Material3 `Player(…)` with `topControls`/`centerControls`/`bottomControls`/`errorOverlay` slots | A complete themed player (1.11) |
| `PresentationState`, `PlaybackSpeedState`; from 1.12 also `CuesState`, `TrackSelectionState` | Aspect ratio, speed; captions and track menus |

```kotlin
@Composable
fun FoxStylePlayer(player: Player) {
    Box(Modifier.fillMaxWidth()) {
        ContentFrame(player = player, contentScale = ContentScale.Fit)   // SurfaceView by default
        val state = rememberPlayPauseButtonState(player)
        IconButton(onClick = state::onClick, enabled = state.isEnabled, modifier = Modifier.align(Alignment.Center)) {
            Icon(if (state.showPlay) Icons.Default.PlayArrow else Icons.Default.Pause,
                contentDescription = if (state.showPlay) "Play" else "Pause")
        }
    }
}
```

> [!DOCS]
> Google's guidance for custom Compose state: make `Player` the single source of truth. A state holder observes it with `player.listen { events -> … }` and updates `mutableStateOf` fields, instead of exposing a `Flow` per property, which can drift out of sync.

**Which Compose module?** Use one:

| | `media3-ui-compose` | `media3-ui-compose-material3` |
|---|---|---|
| Gives you | `PlayerSurface`, `ContentFrame`, state holders (`PlayPauseButtonState`, `CurrentMediaItemState`, `PlaylistState`, `ErrorState`…) | Everything in the left column **plus** `Player`, `MiniController`, Material3 `PlayPauseButton`, `SeekBackButton`, `PositionAndDurationText`, `ErrorText` |
| Styling | You build every control | Theme, colours, icons, `PlayerDefaults` slots |
| Best for | A custom design system (likely for Fox's branded players) | Fast Material 3 players, internal tools, the sample app |

**PlayerView in XML** (what older Fox screens will use):

```xml
<androidx.media3.ui.PlayerView
    android:id="@+id/player_view"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:keepScreenOn="true"
    app:surface_type="surface_view"
    app:resize_mode="fit"
    app:show_buffering="when_playing"
    app:use_controller="true" />
```

`keepScreenOn` (or `ExoPlayer.setWakeMode`) stops the screen sleeping mid-game. `PlayerControlView` lives inside `PlayerView`: customise it through `PlayerView` attributes, by overriding its drawables (resource names are private and may change between versions), or by supplying your own layout containing a view with id `exo_controller`.

## Building Your Own Controls Correctly
Google's UI best practices, which apply whether you write Views or Compose:

```kotlin
// Play/pause: let Media3 decide (handles ENDED → replay, IDLE → prepare, suppression)
playPause.setImageDrawable(if (Util.shouldShowPlayButton(player)) playIcon else pauseIcon)
playPause.setOnClickListener { Util.handlePlayPauseButtonAction(player) }

player.addListener(object : Player.Listener {
    override fun onEvents(player: Player, events: Player.Events) {
        if (events.containsAny(Player.EVENT_PLAY_WHEN_READY_CHANGED, Player.EVENT_PLAYBACK_STATE_CHANGED,
                Player.EVENT_PLAYBACK_SUPPRESSION_REASON_CHANGED)) updatePlayPause()
        if (events.contains(Player.EVENT_AVAILABLE_COMMANDS_CHANGED))
            nextButton.isEnabled = player.isCommandAvailable(Player.COMMAND_SEEK_TO_NEXT)
        if (events.contains(Player.EVENT_TRACKS_CHANGED)) { /* no video track → show shutter/artwork */ }
        if (events.contains(Player.EVENT_RENDERED_FIRST_FRAME)) { /* hide shutter/poster */ }
    }
})
```

- **One update per batch** with `onEvents`, not one per callback.
- **Enable buttons from `isCommandAvailable`**, never from your own assumptions (ads, live without DVR and Cast all remove commands).
- **Shutter:** keep a black shutter or the poster up until `EVENT_RENDERED_FIRST_FRAME`, or users see a flash of the previous content.
- **Scrubbing:** when the user starts dragging a custom seek bar call `setScrubbingModeEnabled(true)`, `seekTo` as they drag, and turn it **off** when the gesture ends or is cancelled (it suppresses playback and holds extra decoder resources). Tune `ScrubbingModeParameters.Builder.setFractionalSeekTolerance` from the bar's width in dp.

## Aspect Ratio, Resize Modes and Full Screen
- **Aspect ratio** comes from `onVideoSizeChanged`: `width * pixelWidthHeightRatio / height` (some streams have non-square pixels). For example, some broadcast HD is encoded as 1440 × 1080 with pixels that are meant to be displayed 4/3 times wider than tall. 1440 ÷ 1080 alone gives 4:3, which would look squashed; with the pixel ratio it's 1440 × 4/3 ÷ 1080 = 1920 ÷ 1080 = **16:9**, which is correct. Until it's known, keep 16:9 and a black shutter or poster.
- **Resize modes** (`AspectRatioFrameLayout.RESIZE_MODE_FIT`, `FILL`, `ZOOM`, `FIXED_WIDTH`, `FIXED_HEIGHT`; `ContentScale.Fit/Crop` in Compose) decide letterboxing vs cropping. A worked example: a 16:9 game on a modern 20:9 phone held sideways. With **FIT**, the whole picture shows and there are black bars on the left and right (the phone is wider than the video). With **ZOOM**, the video is scaled until it fills the width, so about 10% of the picture is cut off at the top and bottom, which can crop the score bug or the ball near the touchline. **FILL** stretches it to fit both ways, making players look wider: almost never what you want. Most sports apps default to FIT and offer pinch-to-zoom. "Cropping or black bars on phones" shows up in FOX One user complaints <span class="ev ev--r">Reported</span>, so this is user-visible.
- **Full screen** in the course: switch `requestedOrientation`, hide system bars with `WindowInsetsControllerCompat`, and declare `android:configChanges="orientation|screenSize"` so the Activity (and the surface) isn't recreated.
- **Picture-in-picture** shrinks the whole Activity window; give it a `sourceRectHint` of the video bounds so the animation is smooth (Ch. 12).
