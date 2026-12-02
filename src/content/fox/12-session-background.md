---
title: "MediaSession, Background, PiP, Audio Focus and Cast"
tagline: "Everything that connects the player to the rest of Android: notifications, remotes and Assistant, background audio, picture-in-picture, audio focus, and Chromecast."
order: 12
stage: 4
track: Beyond the course
minutes: 30
topics:
  - "Why a MediaSession"
  - "Adding a MediaSession"
  - "Background Playback with MediaSessionService"
  - "Controlling Playback from Outside"
  - "Session Errors and Playback Resumption"
  - "Audio Focus, Noisy Audio and Wake Locks"
  - "Picture-in-Picture"
  - "Casting to Chromecast"
optional: []
quiz:
  - q: "What does a MediaSession let other components do?"
    options: ["Decode video", "Discover and control your player: notification, Bluetooth buttons, Assistant, Android TV remotes, Wear", "Fetch DRM licenses", "Pick bitrates"]
    answer: 1
    why: "It publishes playback state and accepts commands via IPC, so System UI and other apps can control the player."
  - q: "Which manifest attribute is required for a media playback foreground service on Android 14+?"
    options: ["android:exported=\"false\"", "android:foregroundServiceType=\"mediaPlayback\"", "android:largeHeap", "android:configChanges"]
    answer: 1
    why: "Plus the FOREGROUND_SERVICE_MEDIA_PLAYBACK permission and an intent filter for androidx.media3.session.MediaSessionService."
  - q: "How do you make ExoPlayer handle audio focus automatically?"
    options: ["requestAudioFocus() in onCreate", "setAudioAttributes(AudioAttributes.DEFAULT, /* handleAudioFocus= */ true)", "setWakeMode", "setVolume(1f)"]
    answer: 1
    why: "ExoPlayer then requests focus on play, ducks or pauses on loss, and abandons it on pause/stop."
  - q: "On Android 12+, what makes PiP start smoothly when the user swipes home?"
    options: ["enterPictureInPictureMode() in onPause", "setAutoEnterEnabled(true) plus a sourceRectHint on PictureInPictureParams", "A TextureView", "configChanges"]
    answer: 1
    why: "Auto-enter triggers PiP on gesture navigation; the source rect hint makes the transition animate from the video bounds."
  - q: "Can you use Google Cast on Fire TV devices?"
    options: ["Yes, always", "No, Fire OS has no Google Play services, which the Cast sender SDK needs", "Only with DRM", "Only on Fire OS 8"]
    answer: 1
    why: "Fire TV builds must exclude or guard Play-services-dependent features like Cast."
sources:
  - { t: "Control and advertise playback using a MediaSession", u: "https://developer.android.com/media/media3/session/control-playback", k: guide }
  - { t: "Background playback with a MediaSessionService", u: "https://developer.android.com/media/media3/session/background-playback", k: guide }
  - { t: "Connect to a media app (MediaController)", u: "https://developer.android.com/media/media3/session/connect-to-media-app", k: guide }
  - { t: "Manage audio focus", u: "https://developer.android.com/media/optimize/audio-focus", k: guide }
  - { t: "Picture-in-picture (Views)", u: "https://developer.android.com/develop/ui/views/picture-in-picture", k: guide }
  - { t: "Picture-in-picture in Compose", u: "https://developer.android.com/develop/ui/compose/system/picture-in-picture", k: guide }
  - { t: "Google Cast: Android sender", u: "https://developers.google.com/cast/docs/android_sender", k: vendor }
  - { t: "What's new in Media3 1.11 (sessions, Cast)", u: "https://android-developers.googleblog.com/2026/08/media3-1-11-whats-new.html", k: guide }
---

The course mentions `MediaSession` once, as the "IPC middleman" between the player and System UI's media notification. In a real app (and especially on TV) it's essential, so here's the full picture.

> [!BASICS]
> **The player has to talk to the rest of the phone.** When video plays, Android wants to know about it: to show a media notification, to let headphone buttons pause it, to let Google Assistant or a TV remote control it, and to let other apps' sounds politely interrupt.
>
> - A **MediaSession** is the player's public face: it announces "this is playing, here's the title and position" and accepts commands from outside the app.
> - **Background playback** (audio keeps going when you leave the app) needs a **service**, an Android component that runs without a screen.
> - **Audio focus** is Android's turn-taking rule: when a call comes in, your app should pause.
> - **Picture-in-picture (PiP)** shrinks the video into a floating window, and **Cast** sends it to a TV.

## Why a MediaSession
```dg
canvas 760 250
title "MediaSession as the player's public face"
box pl 30 100 150 56 "ExoPlayer" "your player" g
box ms 260 100 170 56 "MediaSession" "state + commands" b
box n 520 20 220 40 "Media notification / lock screen" "" w
box bt 520 70 220 40 "Bluetooth & headset buttons" "" w
box tv 520 120 220 40 "Android TV / Fire TV remote" "" w
box ga 520 170 220 40 "Google Assistant · Wear · Auto" "" w
box mc 260 190 170 46 "MediaController" "same Player API" a
arrow pl ms both
arrow ms n both from=r to=l fs=-21 mx=455
arrow ms bt both from=r to=l fs=-7 mx=480
arrow ms tv both from=r to=l fs=7 ts=-5
arrow ms ga both from=r to=l fs=21 mx=455
arrow mc ms "IPC" a
```

A `MediaSession` publishes **what's playing and its state**, and accepts **commands** (play, pause, seek, next) from anything on the device: the system media notification, the lock screen, headset and Bluetooth buttons, TV remotes and voice ("Hey Google, pause"), Wear OS and Android Auto. With Media3, the session wraps your `Player`, so commands go straight to ExoPlayer and state flows back automatically.

**One button press, end to end.** The viewer presses pause on the lock screen while a game plays:

1. The lock screen is drawn by **System UI**, a different app. It holds a `MediaController` connected to your session over IPC (inter-process communication).
2. It sends a *pause* command. Your session receives it and, if that controller is allowed the command, calls `player.pause()` on your ExoPlayer.
3. ExoPlayer pauses. `playWhenReady` becomes false and `isPlaying` becomes false.
4. The session notices the player's state changed and **publishes** the new state: paused, at position 1:12:05, with this title and artwork.
5. Every connected controller updates: the lock screen shows a play button, the notification redraws, a connected smartwatch updates too. Your own UI updates through its normal `Player.Listener`.

Nothing in your code handled "lock screen pause". That's the point of the session: you wire the player in once, and every outside surface works through the same `Player` commands.

## Adding a MediaSession
Foreground-only playback (the video stops when you leave the screen) still benefits: media keys, TV remote play/pause, Assistant.

```kotlin
class PlayerViewModel(app: Application) : AndroidViewModel(app) {
    val player = ExoPlayer.Builder(app).build()
    private val session = MediaSession.Builder(app, player)
        .setId("fox-player")                              // unique if you create several
        .build()
    override fun onCleared() {
        session.release()   // release the session…
        player.release()    // …and the player
    }
}
```

Give the session good **`MediaMetadata`** on each `MediaItem` (`setTitle`, `setArtist` or show name, `setArtworkUri`, `setIsPlayable`), because the notification, lock screen and TV "now playing" surfaces render from it.

## Background Playback with MediaSessionService
To keep playing when the app is in the background (audio for news, a game on the radio-style feed), host the player and session in a **`MediaSessionService`**. Media3 then shows and updates the media notification and runs the service in the foreground for you.

```kotlin
class PlaybackService : MediaSessionService() {
    private var session: MediaSession? = null

    override fun onCreate() {
        super.onCreate()
        val player = ExoPlayer.Builder(this)
            .setAudioAttributes(AudioAttributes.DEFAULT, /* handleAudioFocus = */ true)
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()
        session = MediaSession.Builder(this, player).build()
    }
    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo) = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        val p = session?.player
        if (p == null || !p.playWhenReady || p.mediaItemCount == 0) stopSelf()  // don't linger
    }
    override fun onDestroy() {
        session?.run { player.release(); release() }
        session = null
        super.onDestroy()
    }
}
```

```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
<service
    android:name=".PlaybackService"
    android:foregroundServiceType="mediaPlayback"
    android:exported="true">
    <intent-filter>
        <action android:name="androidx.media3.session.MediaSessionService" />
    </intent-filter>
</service>
```

> [!BASICS]
> **What "foreground service" means here.** Android aggressively stops apps that the user isn't looking at, to save battery and memory. A **service** is a part of your app that can run without a screen, and a **foreground** service is one that has promised the user it's doing something they care about, by showing a notification they can see. Media playback is the textbook case: the media notification *is* that promise. Media3's `MediaSessionService` takes care of posting the notification and entering and leaving the foreground state as playback starts and stops, which is why you rarely write that code yourself.

The UI then talks to the service through a **`MediaController`**, which implements `Player`, so your UI code doesn't change:

```kotlin
val token = SessionToken(context, ComponentName(context, PlaybackService::class.java))
val future = MediaController.Builder(context, token).buildAsync()
future.addListener({ playerView.player = future.get() }, ContextCompat.getMainExecutor(context))
// later: MediaController.releaseFuture(future)
```

Why is it asynchronous? The controller has to **bind** to the service (Android may need to start it first) and then complete a small handshake in which the session decides which commands this controller may use (`onConnectAsync`). That can take a few milliseconds or more, so `buildAsync()` returns a future instead of blocking the main thread; you attach the controller to the UI once it's ready.

> [!NOTE]
> Video normally stops in the background; audio-only continuation is a product decision. For a video app, a common pattern is: keep the session in the Activity/ViewModel for video, and only use a service for audio modes. The `onStop` → `stop()` rule from Ch. 5 still applies to video you don't intend to continue.

## Controlling Playback from Outside
- **Who's connecting:** every controller (System UI, Assistant, Bluetooth `com.android.bluetooth`, Android Auto, your own UI) calls `MediaSession.Callback.onConnectAsync(session, controller)`. Accept with `AcceptedResultBuilder(session, controller)` and choose its **available player and session commands**; `controller.isTrusted` flags system controllers, ones with media-control permission, and your own app; `session.isMediaNotificationController(controller)` identifies the controller that drives the platform session (notification, lock screen) — never reject it.
- **Custom commands:** declare a `SessionCommand("SAVE_TO_FAVORITES", Bundle.EMPTY)` in the accepted session commands, handle it in `onCustomCommand` (check `controller.packageName` to see who asked). Custom commands add features; they must never replace standard `Player` commands.
- **Buttons in system UI:** suggest an ordered list of `CommandButton`s with **predefined icons** and a player or session command, optionally pinned to a slot:

  ```kotlin
  val plus15 = CommandButton.Builder(CommandButton.ICON_SKIP_FORWARD_15)
      .setPlayerCommand(Player.COMMAND_SEEK_FORWARD)
      .setSlots(CommandButton.SLOT_FORWARD)
      .build()
  val session = MediaSession.Builder(context, player).setMediaButtonPreferences(ImmutableList.of(plus15)).build()
  ```

  Update them later with `session.setMediaButtonPreferences(…)` (e.g. toggle "Go live" only when behind the edge).
- **Changing default behaviour** (e.g. what "next" means on a live channel) by passing a `ForwardingSimpleBasePlayer` to the session; `session.controllerForCurrentRequest` tells you which controller made the call.
- **Playlists from outside:** Assistant or Auto may add items **without a URI** (just a `mediaId` or a `searchQuery`); resolve them in `onAddMediaItems` / `onSetMediaItems`.
- **Session IDs:** one session needs none; several concurrent sessions need unique `setId(…)` or you get `IllegalStateException: Session ID must be unique`. With Cast, set ExoPlayer as `CastPlayer`'s local player **before** building the session.
- **Security:** since Media3 1.11, if you don't override `onConnect`/`onConnectAsync`, **trusted** controllers (system apps, apps with the media-control permission, your own app) get all commands and **untrusted** ones get **read-only** access. Check what TV launchers, Assistant or partner apps need and grant it explicitly.
- **Restricting commands during ads:** remove `COMMAND_SEEK_*` while `isPlayingAd`, so a headset or notification can't skip an SSAI ad your UI forbids.
- **TV remotes:** Android TV and Fire TV deliver play/pause/fast-forward keys as media key events; with a session they work even if your UI doesn't handle `KEYCODE_MEDIA_*` itself (Ch. 13).

## Session Errors and Playback Resumption
**Fatal errors** propagate automatically: controllers see `STATE_IDLE` and `getPlayerError()`; the platform session (notification, Assistant, TV) shows `STATE_ERROR`. To show a **friendlier message and button label** in system UI, wrap the player:

```kotlin
class FriendlyErrors(private val context: Context, player: Player) : ForwardingSimpleBasePlayer(player) {
    override fun getState(): State {
        val state = super.getState()
        val err = state.playerError ?: return state
        val (msg, button) = when (err.errorCode) {
            PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW -> "You fell behind live" to "Go live"
            else -> "Something went wrong" to "OK"
        }
        val extras = Bundle().apply { putString("button_label", button) }
        return state.buildUpon().setPlayerError(PlaybackException(msg, err.cause, err.errorCode, extras)).build()
    }
}
val session = MediaSession.Builder(context, FriendlyErrors(context, exoPlayer)).build()
```

**Session-level (custom) errors** — e.g. "sign-in expired" for a TV Everywhere session — use `session.setPlaybackException(PlaybackException)` (controllers go IDLE and lose play commands until you clear it with `null`). **Non-fatal** policy errors that shouldn't stop playback use `session.sendError(SessionError(SessionError.ERROR_SESSION_AUTHENTICATION_EXPIRED, message))`, optionally only to the media notification controller; controllers receive them in `MediaController.Listener.onError`.

**Notification rules** (`MediaSessionService`):
- Created automatically once the player has items; a `MediaStyle` notification kept in sync with the session.
- Can't be dismissed while the service is in the foreground; to remove it, `clearMediaItems()` or `release()`.
- If playback is **paused, stopped or failed for 10 minutes** without interaction, the service leaves the foreground so the system may kill it.
- Update metadata without interrupting playback with `replaceMediaItem`.
- From **API 33** the system builds the media notification from the **session** (metadata + button preferences); `MediaNotification.Provider` customisations only apply below 33.
- `onTaskRemoved` default: keep running only if playback is ongoing; call `pauseAllPlayersAndStopSelf()` there if you never want playback to outlive the app (the right choice for video).

**Playback resumption** (Bluetooth play button or the system "resume" card after the app died, even after reboot) is **off by default**. To enable it, declare `androidx.media3.session.MediaButtonReceiver` for `android.intent.action.MEDIA_BUTTON` **and** implement `MediaSession.Callback.onPlaybackResumption(…)`, returning the stored playlist, metadata and start position quickly (after a reboot it's called with `isForPlayback = false` just to build the card, so use local artwork). For a live-first video app you'll often leave this off.

## Audio Focus, Noisy Audio and Wake Locks
Only one app should play audio at a time. Android arbitrates with **audio focus**; let ExoPlayer handle it:

| Event | What ExoPlayer does with `handleAudioFocus = true` |
|---|---|
| `play()` | Requests focus; if denied, playback is suppressed |
| Permanent loss (another media app plays) | Pauses (`playWhenReady` becomes false) |
| Transient loss (a call, a voice prompt) | Suppresses playback temporarily (`playbackSuppressionReason`), resumes after |
| Duck (navigation prompt) | Lowers volume (or pauses for spoken content, depending on `AudioAttributes` usage/content type) |

How Android itself treats focus changed over time, which explains "it works on my phone" bugs:

| Android | Platform behaviour |
|---|---|
| ≤ 7.1 | Nothing enforced: a misbehaving app can keep playing over yours |
| 8.0–11 | **Automatic ducking**: when another app requests `GAIN_TRANSIENT_MAY_DUCK`, the system lowers your volume without telling you (unless you said you'd pause, or play `CONTENT_TYPE_SPEECH`) |
| 12+ | **System-enforced fade-out**: a `USAGE_MEDIA` app is faded out and then told it lost focus when another app requests `AUDIOFOCUS_GAIN`; media still playing when a **call** arrives is muted |
| 15+ (target API 35) | Focus can only be requested by the **top app or a foreground service**, otherwise `AUDIOFOCUS_REQUEST_FAILED` |

The expected reactions: transient loss → pause and resume on regain; can-duck → lower volume or pause; **permanent loss → pause and only resume on explicit user action**. ExoPlayer with `handleAudioFocus = true` does all of this for you.

**A phone call during a live game, step by step** (with `handleAudioFocus = true`):

1. The call arrives. The phone app requests transient audio focus; your app loses focus **transiently**.
2. ExoPlayer suppresses playback: `playbackSuppressionReason` becomes `PLAYBACK_SUPPRESSION_REASON_TRANSIENT_AUDIO_FOCUS_LOSS`, `isPlaying` becomes false, but `playWhenReady` stays **true**, because the user didn't ask to pause.
3. Your play/pause button, driven by `onIsPlayingChanged` or `Util.shouldShowPlayButton`, shows the right icon without special code.
4. The call ends and focus comes back. ExoPlayer clears the suppression and playback resumes by itself. For live, the player is now behind the edge by the length of the call; if that's longer than the live window, it hits `BEHIND_LIVE_WINDOW` on resume (Ch. 8), so a live app may prefer to jump to live here.

If instead the user starts music in another app, that's a **permanent** loss: ExoPlayer sets `playWhenReady` to false, and playback only restarts when the user presses play.

- **`setHandleAudioBecomingNoisy(true)`** pauses when headphones are unplugged or Bluetooth disconnects, instead of blasting the speaker.
- **`setWakeMode(C.WAKE_MODE_NETWORK)`** holds CPU and Wi-Fi locks while playing in the background; use `WAKE_MODE_LOCAL` for local files.
- Set **`AudioAttributes`** to `USAGE_MEDIA` and `AUDIO_CONTENT_TYPE_MOVIE` for video.

## Picture-in-Picture
PiP shrinks your **whole Activity** into a small window. For a video app:

```kotlin
// Android 12+: enter PiP automatically on the home gesture
private fun updatePipParams(videoBounds: Rect, aspect: Rational) {
    setPictureInPictureParams(PictureInPictureParams.Builder()
        .setAspectRatio(aspect)               // e.g. Rational(16, 9), clamped to 2.39:1 … 1:2.39
        .setSourceRectHint(videoBounds)       // smooth animation from the video's bounds
        .setAutoEnterEnabled(isPlaying)       // only when there's something to watch
        .build())
}
// Older versions: enter manually
override fun onUserLeaveHint() {
    if (Build.VERSION.SDK_INT < 31 && player.isPlaying) enterPictureInPictureMode(params)
}
override fun onPictureInPictureModeChanged(isInPip: Boolean, newConfig: Configuration) {
    super.onPictureInPictureModeChanged(isInPip, newConfig)
    showControls(!isInPip)     // hide your UI; PiP shows system controls from the MediaSession
}
```

```xml
<activity android:name=".PlaybackActivity"
    android:supportsPictureInPicture="true"
    android:configChanges="screenSize|smallestScreenSize|screenLayout|orientation" />
```

More from Google's PiP guide:
- Check `packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)`: PiP can be disabled on low-RAM devices.
- Call `setPictureInPictureParams` **early** (first playback, and whenever the aspect ratio changes) instead of waiting for `onUserLeaveHint`; disable auto-enter while paused.
- Keep `sourceRectHint` current with a layout-change listener (or `androidx.activity`'s `trackPipAnimationHintView`); without it the system shows a content overlay during the animation.
- `setSeamlessResizeEnabled(true)` only for content that really resizes seamlessly (video does).
- Hide overlays as the animation starts with `onPictureInPictureUiStateChanged` (`isTransitioningToPip`, Android 15+); `onPictureInPictureModeChanged` fires only when the animation completes.
- If a `MediaSession` is active, PiP shows play/pause/next/previous automatically; extra `RemoteAction`s via `setActions()` are capped at `getMaxNumPictureInPictureActions()`.
- Use `android:launchMode="singleTask"` for the player Activity and handle `onNewIntent` so a new video reuses the PiP window.
- Pause/resume in `onStop`/`onStart` (API 24+), not `onPause`, or check `isInPictureInPictureMode` in `onPause`.
- **Android TV** supports PiP only from **Android 14** (Google TV not at all before 13), and only for declared usage types (`com.google.android.tv.pip.category`: `communication`, `smartHome`, `health`, `ticker`). Google states that **playback of media content isn't allowed in PiP on TV**, so a Fox video player shouldn't offer PiP on TV at all; a score ticker would be the allowed case. PiP must start only on explicit user action, with no navigable UI and no grabbing of audio focus or decoders (Ch. 13).

PiP gotchas: don't `stop()` the player in `onStop` *while in PiP* (the Activity is stopped-but-visible on some versions, so check `isInPictureInPictureMode`); PiP play/pause buttons come from the MediaSession; live streams should show "LIVE" instead of a seek bar.

## Casting to Chromecast
FOX One lists **Chromecast** among supported platforms, and the FOX News app casts from mobile <span class="ev ev--c">Confirmed</span>. With Cast, the phone is a **sender**: the Chromecast's **receiver app** streams directly from the CDN; the phone only sends commands.

- **`CastPlayer`** (`media3-cast`) implements `Player`, so you can swap between `ExoPlayer` and `CastPlayer` when a Cast session starts or ends, transferring the current item and position (`SessionAvailabilityListener`).
- Media3 1.9 rewrote the Cast integration; 1.11 adds `CastParams` configuration, a system output-switcher option and a Compose `MediaRouteButton`.
- **Hard parts:** handing over **DRM** (the receiver gets its own license), **SSAI** (the receiver loads its own session manifest; ad positions must match), live position, and captions.
- **Fire TV has no Google Play services**, so no Cast sender SDK there: Fire TV builds must exclude or guard it (Ch. 13).
