---
title: "Android TV, Google TV and Fire TV"
tagline: "D-pad focus, Compose for TV, the Fire TV differences that break assumptions, and TV hardware: decoders, tunneling, HDR, passthrough audio."
order: 13
stage: 4
track: Beyond the course
minutes: 32
topics:
  - "Why TV Is the Hard Part"
  - "Making an App a TV App"
  - "D-pad Focus and Compose for TV"
  - "Remote Keys and the Player"
  - "Google's TV Quality Rules for Video Apps"
  - "Fire TV Is Not Android TV"
  - "TV Hardware: Decoders, HDR, Audio, Frame Rate"
  - "Live Guides and Home Screen Integration"
  - "Testing on Real TV Devices"
optional: ["Live Guides and Home Screen Integration"]
quiz:
  - q: "Which library does Google now recommend for new TV UIs?"
    options: ["Leanback", "Compose for TV (androidx.tv:tv-material)", "WebView", "Flutter"]
    answer: 1
    why: "Leanback is deprecated for new work; Compose for TV provides focus-aware TV components."
  - q: "What's missing on Fire TV that many Android libraries assume?"
    options: ["MediaCodec", "Google Play services (Cast SDK, FCM, Play Billing…)", "Widevine", "Kotlin"]
    answer: 1
    why: "Fire OS ships without GMS. Use Amazon equivalents or guard features."
  - q: "FOX One's minimum Fire OS version is 6. Which Android level is that?"
    options: ["Android 5.1", "Android 7.1 (API 25)", "Android 9", "Android 11"]
    answer: 1
    why: "Fire OS 6 is based on Android 7.1 (API 25); Fire OS 7 on Android 9; Fire OS 8 on Android 10–11; Fire OS 14 on Android 12–14; Fire OS 16 on Android 15–16."
  - q: "What does tunneled playback do?"
    options: ["Encrypts the stream", "Lets the hardware sync audio and video directly, reducing CPU and improving AV sync on supported TVs", "Uses a VPN", "Enables Cast"]
    answer: 1
    why: "DefaultTrackSelector Parameters.setTunnelingEnabled(true); only some TV devices support it, and it needs SurfaceView."
  - q: "Amazon's newest Fire TV Stick 4K Select runs Vega OS. What does that mean for an Android APK?"
    options: ["Runs unchanged", "Vega OS is Linux-based, not Android: apps are built with React Native for Vega", "It needs largeHeap", "It needs PlayReady"]
    answer: 1
    why: "Vega OS isn't AOSP; Fire OS devices continue alongside it."
sources:
  - { t: "Compose for TV", u: "https://developer.android.com/training/tv/playback/compose", k: guide }
  - { t: "TV playback guides", u: "https://developer.android.com/training/tv/playback", k: guide }
  - { t: "TV app quality guidelines", u: "https://developer.android.com/docs/quality-guidelines/tv-app-quality", k: guide }
  - { t: "Android TV samples (JetStream)", u: "https://github.com/android/tv-samples", k: tool }
  - { t: "Fire TV: differences from Android TV development", u: "https://developer.amazon.com/docs/fire-tv/differences-from-android-tv-development.html", k: vendor }
  - { t: "Fire TV FAQ", u: "https://developer.amazon.com/docs/fire-tv/faq-general.html", k: vendor }
  - { t: "Amazon's ExoPlayer port (legacy devices)", u: "https://github.com/amzn/exoplayer-amazon-port", k: vendor }
  - { t: "Fire TV live TV sample (TvInputService)", u: "https://github.com/amzn/ftv-livetv-sample-tv-app", k: vendor }
  - { t: "Vega OS: React Native for Vega overview", u: "https://developer.amazon.com/docs/vega/2.0/vega-rn-overview", k: vendor }
  - { t: "Google I/O 2025: Engage users on Google TV", u: "https://io.google/2025/explore/technical-session-12", k: video }
---

> [!BASICS]
> **The same player, a very different device.** Fox's apps run on TVs through **Android TV / Google TV** (Sony, TCL, Chromecast with Google TV…) and Amazon's **Fire TV** sticks, which run Amazon's version of Android.
>
> What changes on a TV:
>
> - **No touch screen.** Everything is done with a remote's arrow keys (the **D-pad**), so every button must be reachable by moving focus up, down, left and right.
> - **Weaker hardware.** A cheap stick has a fraction of a phone's memory and often a single hardware decoder.
> - **Bigger expectations.** 4K, HDR colour, surround sound and smooth 60 fps sports on a 65-inch screen.
> - **Fire TV is not Android TV.** It has no Google Play services, so Google sign-in, Cast and Play Billing need Amazon alternatives.

## Why TV Is the Hard Part
The same Fox player runs on phones, Android TV / Google TV and Fire TV <span class="ev ev--c">Confirmed</span>. TV is where it breaks first:

- **Weak hardware:** cheap sticks with 96–192 MB heaps (Ch. 7), slow CPUs, one secure decoder (Ch. 10).
- **Long tail of OS versions:** FOX One supports **Android 6 on TV** and **Fire OS 6** <span class="ev ev--c">Confirmed</span>.
- **No touch:** everything via D-pad and remote.
- **Big screens, big expectations:** 4K, HDR, surround sound, frame-rate matching.
- **Live sports peaks** happen on the living-room TV. Tubi's decoder failures were Android-TV-specific <span class="ev ev--c">Confirmed</span>.

## Making an App a TV App
```xml
<manifest>
    <uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
    <application android:banner="@drawable/tv_banner" …>   <!-- 320×180 launcher banner -->
        <activity android:name=".TvMainActivity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
```

- `required="false"` on both features lets one APK serve phones and TVs; check at runtime with `packageManager.hasSystemFeature(PackageManager.FEATURE_LEANBACK)`.
- Use a **separate TV entry Activity** (and usually a separate UI module) while sharing the player SDK, data and domain layers. Expect build flavors or modules for phone / TV / Fire TV <span class="ev ev--i">Inferred</span>.
- Design for **overscan-safe** margins (~5%), 10-foot readability, and dark themes.

## D-pad Focus and Compose for TV
Google has deprecated **Leanback** for new work and recommends **Compose for TV** (`androidx.tv:tv-material`) <span class="ev ev--c">Confirmed</span>. Its components (`Carousel`, `Card`, `Surface`, `NavigationDrawer`, TV `Button`s) are focus-aware.

```kotlin
@Composable
fun Rail(items: List<Show>, onPlay: (Show) -> Unit) {
    val first = remember { FocusRequester() }
    LazyRow(contentPadding = PaddingValues(horizontal = 48.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        itemsIndexed(items) { i, show ->
            Card(onClick = { onPlay(show) },
                 modifier = Modifier.width(240.dp).then(if (i == 0) Modifier.focusRequester(first) else Modifier)) {
                AsyncImage(model = show.poster, contentDescription = show.title)
            }
        }
    }
    LaunchedEffect(Unit) { first.requestFocus() }    // something must have focus on entry
}
```

Focus rules that become bugs:
- **Something must always have focus**, including after content loads asynchronously and after returning from the player.
- **Restore focus** to the item the user came from (`FocusRequester` + saved index, or `focusRestorer`).
- **Visible focus state**: scale, border or glow; never rely on colour alone.
- **Predictable movement**: Left/Right within a rail, Up/Down between rails; trap focus in dialogs.

> [!TIP]
> Google's **JetStream** sample (in `android/tv-samples`) is the reference Compose for TV media app: home rails, details, a player screen. Study its player screen for D-pad controls.

## Remote Keys and the Player
On TV the player screen must handle the remote:

| Key | Expected behaviour |
|---|---|
| Center / Enter | **Play/pause** (and show the progress bar when pausing) |
| Left / Right (single press) | Rewind / fast-forward by N seconds; **keep the playing/paused state** |
| Left / Right (hold) | Scrub backward / forward |
| `KEYCODE_MEDIA_PLAY_PAUSE`, `PLAY`, `PAUSE` | Toggle; a `MediaSession` handles these for you (Ch. 12) |
| `KEYCODE_MEDIA_FAST_FORWARD`, `REWIND` | Seek or trick-play |
| Back | Hide controls first; exit the player second |
| Up / Down | **Peek** info (progress, title) **without pausing**; then menus |

**A sketch of the table in code.** A common pattern: while the controls are hidden, the remote's keys act on the player directly; once the controls are showing, the D-pad moves focus between buttons instead.

```kotlin
override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.action != KeyEvent.ACTION_DOWN || controlsVisible) return super.dispatchKeyEvent(event)
    val canSeek = player.isCommandAvailable(Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM)
    when (event.keyCode) {
        KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER -> {
            Util.handlePlayPauseButtonAction(player)   // play ⇄ pause, replay after ENDED
            showControls()                             // show progress so the user sees what happened
        }
        KeyEvent.KEYCODE_DPAD_LEFT  -> if (canSeek) { player.seekTo(player.currentPosition - 10_000); showProgressOnly() }
        KeyEvent.KEYCODE_DPAD_RIGHT -> if (canSeek) { player.seekTo(player.currentPosition + 10_000); showProgressOnly() }
        KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN -> showInfoPeek()   // never pauses
        else -> return super.dispatchKeyEvent(event)   // media keys, Back: let the system/session handle them
    }
    return true
}
```

Notice what it *doesn't* do: Left and Right seek without touching `playWhenReady`, so a playing stream keeps playing (Google's TV-PC rule); seeking is skipped when the player says it isn't allowed (an ad, live without DVR); and media keys fall through to the `MediaSession`, which already handles them.

Media3 1.11's Compose `Player` supports a `FocusRequester` for D-pad and keyboard navigation. With Views, `PlayerView` handles D-pad via `dispatchKeyEvent`. In live streams, disable seeking keys where there's no DVR window, and map Right on the live edge to nothing.

## Google's TV Quality Rules for Video Apps
Google Play reviews TV apps against a checklist. The items a video player team owns (Tier 3 = required):

| ID | Rule |
|---|---|
| TV-ML / TV-MT | Manifest has `ACTION_MAIN` + `CATEGORY_LEANBACK_LAUNCHER`; touchscreen (and other phone hardware) declared **not required** |
| TV-LB / TV-BN | 320×180 banner containing the app name, plus a 160×160 (xhdpi) icon |
| TV-LO / TV-OV | Landscape without letter/pillarboxing of the UI (**only black bars** around original-format video); nothing cut off at screen edges |
| TV-DP / TV-DM / TV-DB | Fully usable with a **5-way D-pad**; never depend on a Menu button; Back eventually leads to the TV home screen |
| **TV-PC** | Center pauses/resumes; **Left/Right rewind/fast-forward** |
| **TV-PP** | Play/pause **media keys** toggle playback |
| **TV-NP** | Audio may continue in the background **with system media controls**; **video must pause when the user leaves the app** |
| TV-PA | System media controls open a screen where the user can pause |
| **TV-BU / TV-BY** | Prevent **Ambient Mode** (screensaver) only during user-initiated video playback (e.g. `keepScreenOn` while playing), never when paused or idle |
| TV-IE / TV-IH / TV-IQ | PiP on TV is Android 14+ and only for communication, smart-home, health or ticker use (**not media playback**). Where used: **only on explicit user action** (`setAutoEnterEnabled(false)` unless in a call); no navigable UI in PiP; PiP mustn't grab audio focus, interfere with the active session or hog decoders |
| TV-AP / TV-AD | Ads must be operable with the D-pad; full-screen non-video ads dismissible immediately |
| TV-PS / TV-ME | `minSdkVersion` ≤ 31; on low-RAM devices (`isLowRamDevice()`), foreground memory stays within Google's limits |
| TV-BP (Tier 2) | Ship **Baseline Profiles** (startup, jank) |
| TV-FR (Tier 1) | Request the content's **frame rate** so the display switches mode (50 Hz for 50 fps) |
| TV-PI (Tier 1) | Pick the TV's picture profile (cinema for movies, **low latency / high contrast for live sports**) |
| TV-AO (Tier 1) | Switch audio channels seamlessly when the output changes (stereo headphones ↔ 5.1 soundbar) |
| TV-VC (Tier 2) | Voice commands through a `MediaSession` |

Google TV's "engagement" checklist adds: a `MediaSession` (required), Google Cast / Cast Connect, a content feed for discovery (Watch Next / media actions), account linking and entitlement sync, and Play Billing. Live channels can also appear in the system guide via the **TV Input Framework**.

## Fire TV Is Not Android TV
Fire TV runs **Fire OS**, Amazon's fork of Android **without Google Play services** <span class="ev ev--c">Confirmed</span>.

| Fire OS | Based on | API |
|---|---|---|
| Fire OS 5 | Android 5.1 | 22 |
| **Fire OS 6** (FOX One minimum) | Android 7.1 | 25 |
| Fire OS 7 | Android 9 | 28 |
| Fire OS 8 | Android 10 and 11 | 29 and 30 |
| Fire OS 14 | Android 12, 12L, 13 and 14 | 31–34 (target 34) |
| Fire OS 16 | Android 15 and 16 | 35–36 (target 36) |

Older devices stay on earlier Fire OS versions, so the same app runs everywhere from API 25 (Fire OS 6) to API 36.

**What the newest Fire OS versions change for a player app** (Amazon's own lists):

| Fire OS 14 | Fire OS 16 |
|---|---|
| Target SDK 34; apps targeting below 23 can't install | Amazon requires `targetSdkVersion` 36; below 24 may be blocked, 24–27 shows a warning |
| Explicit `android:exported`, `PendingIntent` mutability, receiver export flags, `<queries>` for package visibility | Edge-to-edge enforced (the opt-out is ignored); predictive back (`OnBackInvokedCallback`) |
| Foreground services need `FOREGROUND_SERVICE` plus a declared type | Every foreground service must declare `foregroundServiceType`; `BOOT_COMPLETED` not delivered to stopped apps |
| **Media:** for high-frame-rate or Dolby audio, move from ExoPlayer 2.x to **Media3 (1.5.1+)** and enable **asynchronous MediaCodec queueing** | **Audio passthrough:** Dolby/DTS `AudioTrack`s can be invalidated on routing changes, so handle them |
| 64-bit support; writable dex files blocked | **TLS 1.0/1.1 disallowed** (TLS 1.2+ for manifests, segments, licenses); 16 KB page alignment for native libraries (e.g. FFmpeg extension); `NEARBY_WIFI_DEVICES` for local discovery |

| Assumption | On Fire TV |
|---|---|
| Google Play services | Absent: no Cast sender, FCM, Play Billing, Play Integrity, Google Sign-In. Use Amazon In-App Purchasing, Amazon Device Messaging, or guard the feature |
| Widevine only | **Widevine and PlayReady** both available (e.g. Fire TV Stick 3rd gen: PlayReady 3.0, Widevine L1/L3, HDCP 2.2; 4K Max 2nd gen: PlayReady 3.3, Widevine L1/L3). The 2014 first-gen stick has Widevine **L3 only** |
| Detect with `FEATURE_LEANBACK` | Also check `packageManager.hasSystemFeature("amazon.hardware.fire_tv")` |
| Latest ExoPlayer works everywhere | Amazon publishes a **port of ExoPlayer** with fixes, workarounds and patches for Amazon devices and recommends it over stock ExoPlayer for Fire TV apps; plain `MediaPlayer` also works for basic playback |
| Generous memory | Some sticks have a 96–128 MB `heapgrowthlimit` (course measurements) |
| Plenty of decoders | One secure H.264 instance on some models |

More differences Amazon lists:
- **Leanback** components and `LEANBACK_LAUNCHER` work, but Leanback's `SearchFragment` doesn't. **Voice** goes through Alexa (global search across the **Amazon catalog**, which you integrate through a cloud catalog submission, not a local `ContentProvider`).
- **Audio focus quirk:** music from another app keeps playing when your app starts. Amazon says to register a `MediaButtonReceiver` in the manifest to take audio focus, after which Play/Pause controls your media. Hold focus exactly as long as your `MediaSession` is active, abandon it when playback ends, and duck to about **30–40%** volume if you duck. Voice (Alexa) causes a **transient focus loss** plus `onPause()`: pause or mute, then resume.
- **Remote:** adds Rewind, Fast-forward and **Menu** buttons (Menu opens the Android context menu, which you can override, but Google's TV-DM rule says don't depend on it).
- **Notifications** support heads-up cards with buttons and a Notification Center; accessibility uses **VoiceView** (Amazon's screen reader) rather than TalkBack.
- **Store:** the Amazon Appstore; replace Play Store links. Analytics/crash SDKs that need Play services (parts of Firebase) won't work.
- **Testing:** Amazon's virtual devices in Appstore Quality Central, or real devices over ADB (sideload from Android Studio).

> [!WARNING]
> **Vega OS:** Amazon's Fire TV Stick 4K Select (late 2025) runs **Vega OS**, which is **Linux-based, not Android**; apps target **React Native for Vega**, with a W3C MSE/EME media framework for web-style JS players. Amazon says Fire OS "isn't going anywhere", but an Android APK won't run on Vega devices. Fox's React Native TV work (FOX LOCAL) and web players are the likelier path there <span class="ev ev--i">Inferred</span>.

## TV Hardware: Decoders, HDR, Audio, Frame Rate
- **Decoders:** query instance limits (Ch. 10) and HEVC/AV1/Dolby Vision support (Ch. 2) before offering 4K or multiview. Enable `setEnableDecoderFallback(true)` so a failing hardware decoder can fall back to another.
- **HDR:** check the *display path* (`Display.getHdrCapabilities()`, `Display.isHdr`) as well as the decoder; HDR needs a SurfaceView. The TV or AV receiver may reject HDR over a weak HDMI link.
- **Passthrough audio:** with a soundbar, Dolby Digital / Digital Plus / Atmos should go **bitstream over HDMI** rather than being decoded. ExoPlayer's audio sink reads `AudioCapabilities` (which changes when HDMI devices connect) and chooses passthrough automatically; ensure the ladder offers an E-AC-3 track.
- **Tunneled playback:** `DefaultTrackSelector.Parameters` `setTunnelingEnabled(true)` lets the hardware sync audio and video itself (lower CPU, better A/V sync) on supporting TVs. Needs SurfaceView; test carefully, some devices are buggy.
- **Frame-rate matching:** 23.976 fps movies on a 60 Hz panel judder. `player.setVideoChangeFrameRateStrategy(C.VIDEO_CHANGE_FRAME_RATE_STRATEGY_ONLY_IF_SEAMLESS)` (default) asks the display to switch when it can do so seamlessly; Android 12+ supports non-seamless switching if the user allows it.
- **Output protection:** HDCP over HDMI is enforced by DRM policy (Ch. 10).

> [!BASICS]
> **Three TV terms in plain words.**
>
> - **Passthrough:** normally the TV stick *decodes* audio into plain sound samples and sends those over HDMI. With passthrough it sends the **still-compressed** Dolby stream untouched, and the soundbar decodes it. That's the only way to get Atmos height effects, and it saves the stick's CPU, but the player must be sure the connected device can decode that format, which is what `AudioCapabilities` reports.
> - **Tunneled playback:** usually the app's audio clock decides when each video frame is shown. In tunnel mode, compressed audio and video go into the hardware together and the chip keeps them in sync itself. Less work for the app and better lip-sync, but the app gives up fine control, and some devices implement it badly.
> - **Frame-rate matching:** explained with numbers just below.

**Why 24 fps judders on a 60 Hz screen.** A 60 Hz panel shows a new image 60 times a second. A film has 24 frames a second, and 60 ÷ 24 = 2.5, which isn't a whole number. So the TV has to show the frames for an uneven number of refreshes: frame 1 for 3 refreshes, frame 2 for 2, frame 3 for 3, frame 4 for 2 (called **3:2 pulldown**). Half the frames stay on screen 50% longer than the others, which shows up as a stutter during slow camera pans. If the player asks the display to switch to 24 Hz (or 120 Hz, where every frame gets exactly 5 refreshes), every frame is held for the same time and motion is smooth. Live US sports at 59.94 fps already matches a 60 Hz panel, so frame-rate matching matters most for films and for 50 fps feeds from Europe (such as World Cup matches produced abroad).

## Live Guides and Home Screen Integration
- **Fire TV Live tab and guide:** Fox channels (FOX NOW era) were among the first TV Everywhere channels in Fire TV's Live tab <span class="ev ev--r">Reported</span>. Amazon's sample uses Android's **TV Input Framework** (`TvInputService`) with ExoPlayer for playback <span class="ev ev--c">Confirmed</span>.
- **Google TV:** "Continue watching" and content discovery integrations (Google's Engage SDK sessions at I/O cover this).
- Whether FOX One is integrated with either live guide today isn't public; ask.

## Testing on Real TV Devices
Emulators don't have secure decoders, real HDMI, or slow flash storage. A sensible device matrix:

| Device class | Why |
|---|---|
| Low-end Fire TV Stick in FOX One's range | e.g. Stick 3rd gen / Lite: Fire OS 7, 1 GB RAM, ~128 MB heap, few decoders |
| Fire TV 4K (newer Fire OS) | 4K/HDR/Atmos path |
| Low-end Android TV box (e.g. MediaTek-based) | Slow CPU, OEM codec quirks |
| Google TV (Chromecast with Google TV) | Mainstream Google TV |
| A TV with built-in Android TV (TCL, Sony) | Panel-integrated decoders, frame-rate matching |

> [!FOX]
> Fire TV carried a big share of Fox's Super Bowl streams through Tubi (Fire TV latency was about +3 s in Fox's chart) <span class="ev ev--c">Confirmed</span>. Ask which physical devices are in the team's lab and how to get one on your desk; "works on my Pixel" means little here.
