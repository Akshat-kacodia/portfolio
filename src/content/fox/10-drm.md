---
title: "DRM and Content Protection"
tagline: "Widevine levels, licenses, PSSH, the trusted execution environment, secure decoders that run out, and how ExoPlayer wires it all together."
order: 10
stage: 3
track: Course + beyond
minutes: 36
topics:
  - "What DRM Protects (and What It Doesn't)"
  - "Schemes and Security Levels"
  - "Licenses and Who Runs Them"
  - "The DRM Workflow, Step by Step"
  - "DRM in Media3"
  - "Secure Decoders Are Scarce"
  - "Clear Ads, Key Rotation and Other Edge Cases"
  - "Debugging DRM"
optional: []
quiz:
  - q: "Can ExoPlayer read the content of a Widevine license request?"
    options: ["Yes, it builds it", "No, it's created and protected inside the DRM system (TEE); ExoPlayer just forwards it", "Only on L3", "Only for DASH"]
    answer: 1
    why: "The CDM in the trusted environment creates and signs the request. ExoPlayer only POSTs it to the license server and hands back the response."
  - q: "Why can't a TextureView show Widevine L1 content?"
    options: ["It doesn't support H.264", "It would copy clear frames into app-accessible memory, violating the secure path", "It's too slow", "It lacks a Surface"]
    answer: 1
    why: "L1 requires frames to stay on the secure hardware path straight to the display."
  - q: "Two DRM players side by side on a Fire TV Stick 4K: one plays, one is black with a decoder init error (-12). Why?"
    options: ["Network", "Only one secure H.264 decoder instance exists system-wide", "Wrong license", "The emulator"]
    answer: 1
    why: "maxSupportedInstances for the secure decoder is 1 on that device; -12 is ENOMEM."
  - q: "What does a DRM license contain?"
    options: ["The video", "The content key plus rules (policy) for its use", "The manifest", "The device's private key"]
    answer: 1
    why: "Key + policy: duration, output protection (HDCP), resolution limits, renewal…"
  - q: "Which MediaItem.DrmConfiguration option handles key rotation?"
    options: ["setKeySetId", "setMultiSession(true)", "setLicenseUri", "setForceDefaultLicenseUri"]
    answer: 1
    why: "Rotating keys need multiple sessions; Google's DRM guide says to pass true to setMultiSession."
sources:
  - { t: "DRM in ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/drm", k: guide }
  - { t: "Media items: protected content", u: "https://developer.android.com/media/media3/exoplayer/media-items", k: guide }
  - { t: "Widevine DRM overview", u: "https://developers.google.com/widevine/drm/overview", k: spec }
  - { t: "MediaDrm reference", u: "https://developer.android.com/reference/android/media/MediaDrm", k: guide }
  - { t: "Fire TV: differences from Android TV development", u: "https://developer.amazon.com/docs/fire-tv/differences-from-android-tv-development.html", k: vendor }
  - { t: "Fire TV FAQ (Widevine and PlayReady)", u: "https://developer.amazon.com/docs/fire-tv/faq-general.html", k: vendor }
  - { t: "Tubi: seamless single player (DRM → clear decoder errors)", u: "https://code.tubitv.com/how-a-seamless-play-single-player-improved-the-tubi-viewing-experience-70933bcb68f9", k: fox }
  - { t: "The evolution of Tubi's video processing platform (packaging + DRM)", u: "https://code.tubitv.com/the-evolution-of-tubis-video-processing-platform-dce0d8f5be73", k: fox }
---

> [!BASICS]
> **The problem DRM solves.** Logging in proves you're *allowed* to watch. HTTPS stops strangers reading the stream on its way to you. Neither stops *you* from recording the screen and posting the game online. Studios and sports leagues require more: **DRM** (digital rights management).
>
> How it works, in plain terms:
>
> - The video is **encrypted** with a secret key, so the downloaded files are useless on their own.
> - To play, the device asks a **license server** for the key. The server checks you're entitled and sends a **license** that only your device's protected chip can open.
> - On good devices (**Widevine L1**), decryption and decoding happen inside sealed hardware: the app, and even Android itself, never sees the unprotected picture.
>
> Analogy: a bank vault (encrypted video), a key handed only to a trusted guard (the device's secure hardware), who shows you the contents through bulletproof glass but never lets you hold them.

## What DRM Protects (and What It Doesn't)
**Digital rights management** controls what a user can do with content *after* they've been allowed to watch it: no recording, no copying, no playing on untrusted devices or outputs.

It is **not**:
- **Authentication or entitlement.** Signing in and "is this user subscribed?" happen before DRM (though the license server usually checks a token you send).
- **HTTPS.** "Clear" in DRM means *the player can access unencrypted media*, regardless of how it travelled. A clear stream over HTTPS can still be screen-recorded; the course demonstrates exactly this with OBS.

<figure class="fx-fig"><img src="/learn/fox/img/https-vs-drm.webp" alt="A phone logs in and downloads video over HTTPS from a server, with the question: isn't this secure enough?" loading="lazy" decoding="async" /><figcaption><b>Login plus HTTPS protects the trip from server to phone. DRM protects what happens after the video arrives: whether it can be copied or recorded.</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>

Fox's live sports and premium shows are licensed content; rights holders require DRM, often with **hardware-level protection for HD and 4K** <span class="ev ev--i">Inferred</span> (industry norm; confirm Fox's exact rules).

## Schemes and Security Levels
| Scheme | Owner | Where |
|---|---|---|
| **Widevine** | Google | Android, Android TV, Chrome, many TVs, Fire TV |
| **PlayReady** | Microsoft | Windows, Xbox, many smart TVs, **Fire TV** and Android TV (SL2000) |
| **FairPlay** | Apple | iOS, tvOS, Safari |

Fox's living-room postings list all three, and Tubi packages content for all three with Shaka Packager and Bento4 <span class="ev ev--c">Confirmed</span>. On Android you'll work with Widevine, and with PlayReady on Fire TV.

**Widevine security levels:**

| Level | Decryption | Decoding | Typical use |
|---|---|---|---|
| **L1** | In the trusted execution environment (TEE) | In secure hardware; frames never reach the OS | HD/4K premium content |
| **L2** | In TEE | In regular (non-secure) hardware | Rare |
| **L3** | In software | In software/regular hardware | SD only on many services; emulators, some cheap/rooted devices |

Nearly all modern Android devices support L1. Support is a property of the device hardware, not of ExoPlayer.

## Licenses and Who Runs Them
**Widevine's architecture** (from Google's Widevine overview) has one rule that surprises people: **a device never talks to Widevine's License Service directly**. The player sends its license request over HTTPS to a **license proxy run by the content provider** (Fox, or its DRM vendor). The proxy authenticates the user (entitlement token), checks business rules (subscription tier, geography, concurrent streams, device type), **attaches the policy** to the request and forwards it to the Widevine Cloud License Service (or a self-hosted License Server SDK). The license that comes back is **individualised to that device** and can't be modified. On the device side, Widevine is built into the platform through components Google calls **Provisioning** (giving each device its certificate), the **Keybox** (factory-installed root of trust) and **OEMCrypto** (the hardware-backed crypto layer the CDM calls).

```dg
canvas 760 170
title "Widevine license path"
box dev 20 60 140 56 "Fox player" "MediaDrm / CDM" g
box proxy 270 60 200 56 "License proxy" "Fox / vendor: auth + rules" a
box wv 560 60 180 56 "Widevine License" "Service or Server SDK" b
arrow dev proxy "request + token" g ly=-14
arrow proxy wv "request + policy" a ly=-14
arrow wv dev "device-specific license" b from=b to=b my=148
```

Where Widevine runs (Google's list): Android phones, TV and Automotive, AOSP, Chromecast, ChromeOS and Chrome, Firefox, Edge, **Roku**, **Fire OS / Fire TV**, PlayStation, and smart TVs (Tizen, webOS). **Not** on Apple TV, Safari, Xbox or Switch (those use FairPlay or PlayReady). Encryption-scheme support: `cenc` everywhere; `cbcs` on **Android 7+** (not 4.4–6.x), Chromecast, smart TVs, Chrome and Firefox. (Media3's own minimum for Widevine `cbcs` is Android 7.1, API 25.)


A **license** is a small encrypted blob with two parts:
1. the **content key** (to decrypt the media);
2. **rules** (policy): how long it's valid, whether it can be persisted offline, required output protection (**HDCP**), max resolution per security level, renewal intervals.

License servers are run by **DRM providers** (the course names Irdeto and BuyDRM; Google, Microsoft and AWS-integrated vendors run others). The player sends a license request and gets a response, but **can't read either**: they're encrypted and signed for the device's DRM module.

**An example policy, in plain words.** A rights holder's rules for a premium live event might read like this (illustrative, not Fox's):

- License valid for the length of the session; it must be **renewed every few minutes** while playing, so a cancelled subscription or a stream-limit breach can cut playback off mid-game.
- **SD** tracks: any security level. **HD**: Widevine **L1** only. **4K/HDR**: L1 plus **HDCP 2.2** on the HDMI link.
- **No offline persistence** for live.

The license server encodes these rules into the license; the device's DRM module enforces them. That's why an L3 phone may silently receive only SD keys: the HD tracks are encrypted with keys it was never given, so ExoPlayer can't select them.

Content is encrypted with **CENC** (Common Encryption, ISO 23001-7): AES-128 in `cenc` (CTR) or `cbcs` (CBC with pattern) mode. `cbcs` lets one encrypted CMAF file serve Widevine, PlayReady *and* FairPlay. Widevine `cbcs` needs Android 7.1 (API 25)+.

**What actually gets encrypted.** Not the whole file. Each video frame is split into **subsamples**: the small headers that tell the decoder what kind of frame it is stay **clear**, and only the bulk picture data is encrypted. That lets the extractor and player read timestamps, frame types and sizes without a key, while the actual image stays locked. `cenc` encrypts every byte of the protected range; `cbcs` uses a **pattern**, typically encrypting 1 block of every 10 (1:9), which is cheaper to decrypt and still makes the picture useless without the key. This is the information ExoPlayer passes in `MediaCodec.CryptoInfo` for every encrypted sample (Ch. 2): which byte ranges are clear, which are encrypted, the key ID, the IV and the mode.

**What the manifest carries.** A DASH `ContentProtection` block for Widevine looks like this:

```xml
<ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cenc"
                   cenc:default_KID="9eb4050d-e44b-4802-932e-27d75083e266"/>
<ContentProtection schemeIdUri="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed">
  <cenc:pssh>AAAAW3Bzc2gAAAAA7e+LqXnWSs6jyCfc1R0h7QAAADsIARIQnrQFDeRLSAKTLifXUIPiZh…</cenc:pssh>
</ContentProtection>
```

- The first element says "this is Common Encryption, and the default key is `9eb4…e266`". It's a **key ID**, a public label, not the key.
- The second element's long UUID (`edef8ba9…`) is **Widevine's system ID**; PlayReady has its own (`9a04f079…`). ExoPlayer looks for the one matching the `DrmConfiguration` you gave it.
- The `pssh` is base64. Decoded, it's a small box saying "Widevine, here are the key IDs (and maybe a content ID/provider)". The DRM module wraps it into the license request so the server knows which keys to send.

**What it costs at start-up.** The license is one extra network round trip before the first protected frame can be decrypted, typically 100–500 ms, which counts against start-up time. Players reduce it by starting the license request as soon as the manifest (or `#EXT-X-SESSION-KEY` in HLS) reveals the key IDs, in parallel with the first segment download, and some services use a short **clear lead** (the first few seconds unencrypted) together with `DrmConfiguration.Builder.setPlayClearContentWithoutKey(true)` so playback can begin before the license arrives.

## The DRM Workflow, Step by Step
The course's walkthrough uses three made-up companies: **PopcornMedia** (owns *Tears of Steel*), **SafeDRM** (a Widevine license provider) and **OnePhone** (a device maker).

<div class="fx-steps" data-fx="steps">

```dg
canvas 760 430
title "Widevine DRM workflow"
zone untrusted 10 10 470 410 "Untrusted world (Android OS + apps)" r
zone trusted 490 160 260 260 "TEE" g
box pm 30 40 140 56 "PopcornMedia" "content owner" a
box sd 330 40 140 56 "SafeDRM" "license server" a
box cdn 22 170 155 56 "CDN" "encrypted segs + MPD" b
box exo 190 270 170 56 "ExoPlayer" "DASH + DefaultDrmSession" w
box om 520 40 220 56 "OnePhone (device maker)" "provisioned keys PRIV / PUB" a
box cdm 520 190 220 56 "DRM session / CDM" "holds PRIV, gets key D1" g
box dec 520 280 220 50 "Secure decoder" "decrypt + decode" g
box disp 520 355 220 48 "Display" "HDCP if external" g
arrow pm sd "key IDs + content ID" a
arrow pm cdn "encrypted with E1" b
arrow om cdm "PRIV stored in TEE" a
arrow cdn exo "MPD +\nsegments" b from=b to=l la=end lx=-54 ly=-30
arrow exo cdm "key ID, content ID" w from=r to=l fs=-15 ts=0 la=end lx=-14
arrow cdm sd "license request (signed)" a from=t to=b fs=-60 ts=30
arrow cdm dec "D1 + rules" g
arrow exo dec "encrypted samples" w from=r to=l fs=15 ts=8
arrow dec disp "clear frames" g
caption "TEE = trusted execution environment: hardware-isolated memory where keys and clear frames stay (Widevine L1)."
```

<ol>
<li data-on="pm pm-cdn">PopcornMedia gets a content key from SafeDRM and <strong>encrypts</strong> the movie with it (the course calls the encryption side E1 and the decryption side D1; with CENC's AES it's one symmetric key identified by a <strong>key ID</strong>). Encrypted segments go to the CDN.</li>
<li data-on="pm sd pm-sd">PopcornMedia registers the <strong>key ID and content ID</strong> with SafeDRM, which now binds them to D1. Any future license request naming these IDs can be answered with D1.</li>
<li data-on="cdn pm-cdn">PopcornMedia's manifest gets a <strong><code>ContentProtection</code></strong> element with a <strong>PSSH</strong> box (Protection System Specific Header) containing the key ID and content ID. It's not secret: decode it with any PSSH tool and you'll see the IDs.</li>
<li data-on="om cdm om-cdm">OnePhone builds Widevine into its phones. Each device is <strong>provisioned</strong> with its own key pair; the private key (PRIV) lives in the <strong>TEE</strong>, a small isolated OS that even Android itself can't read. The whole Android OS and every app are <em>untrusted</em>.</li>
<li data-on="cdn exo cdn-exo">During playback ExoPlayer downloads the MPD, sees <code>ContentProtection</code>, and knows the stream is protected.</li>
<li data-on="exo cdm exo-cdm">ExoPlayer opens a <strong>DRM session</strong> (<code>DefaultDrmSession</code> over Android's <code>MediaDrm</code>) in the TEE and passes it the PSSH (key ID, content ID).</li>
<li data-on="cdm sd cdm-sd">The DRM session creates a <strong>license request</strong> protected and signed with the device key. ExoPlayer POSTs it to SafeDRM's license URL, unable to read it. SafeDRM verifies the signature, finds D1, attaches the rules and returns a response that only this device's TEE can open; ExoPlayer hands it back to the session.</li>
<li data-on="cdm dec exo dec cdm-dec exo-dec">The session extracts <strong>D1 and the rules</strong>. ExoPlayer keeps fetching encrypted segments and queues encrypted samples to the <strong>secure decoder</strong>, which decrypts and decodes inside secure hardware.</li>
<li data-on="disp dec-disp">Clear frames go to the display over a <strong>secure hardware path</strong> the OS can't intercept. For an external screen, the device first negotiates <strong>HDCP</strong> with it. This is why TextureView (which copies frames into app memory) can't play L1, and why screen recorders show black.</li>
</ol>
</div>

The course's original slide shows the same nine steps with the trusted world (content owner, license server, the phone's TEE) above the dotted line and the untrusted world (Android and every app, including ExoPlayer) below it:

<figure class="fx-fig"><img src="/learn/fox/img/drm-workflow.webp" alt="The course DRM workflow slide: nine numbered steps beside a diagram split into a trusted world (PopcornMedia, SafeDRM, the OnePhone TEE) and an untrusted world (Android OS, the Movies app, ExoPlayer)" loading="lazy" decoding="async" /><figcaption><b>Everything below the dotted line, including your app and ExoPlayer, is treated as untrusted. The key D1 and the clear frames only ever exist inside the TEE.</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>

> [!NOTE]
> **DRM doesn't work on the Android emulator**, especially L1: no secure hardware. The course's DRM test shows a blank player on the emulator with either surface type. Test protected streams on real devices.

## DRM in Media3
Supported schemes (Google's DRM guide):

| Scheme | Android | Formats |
|---|---|---|
| Widevine `cenc` | 4.4 (API 19) | DASH, HLS (fMP4 only) |
| Widevine `cbcs` | 7.1 (API 25) | DASH, HLS (fMP4 only) |
| ClearKey `cenc` | 5.0 (API 21) | DASH |
| PlayReady SL2000 `cenc` | Android TV | DASH, SmoothStreaming, HLS (fMP4 only) |

The minimum, from the course's DRM lab:

```kotlin
val mediaItem = MediaItem.Builder()
    .setUri("https://storage.googleapis.com/wvmedia/cenc/h264/tears/tears.mpd")
    .setDrmConfiguration(
        MediaItem.DrmConfiguration.Builder(C.WIDEVINE_UUID)
            .setLicenseUri("https://proxy.uat.widevine.com/proxy?video_id=GTS_HW_SECURE_ALL&provider=widevine_test")
            .build())
    .build()
```

What production adds:

```kotlin
MediaItem.DrmConfiguration.Builder(C.WIDEVINE_UUID)
    .setLicenseUri(licenseUrl)
    .setLicenseRequestHeaders(mapOf("Authorization" to "Bearer $entitlementToken"))  // who is asking
    .setMultiSession(true)                         // key rotation / per-track keys
    .setForceSessionsForAudioAndVideoTracks(true)  // keep secure decoders across clear periods (ads)
    .build()
```

ExoPlayer builds a `DefaultDrmSessionManager` from this. For custom behaviour (a license server that wants a JSON wrapper, extra signing), supply your own via `DefaultMediaSourceFactory(context).setDrmSessionManagerProvider { … }` with a custom `MediaDrmCallback`.

## Secure Decoders Are Scarce
Java heap is limited (Ch. 7); secure decoders are worse:

- On **Fire TV devices there may be only one secure H.264 decoder instance**; on other devices typically 1 or 2.
- The limit is **system-wide**, shared by every app on the device.
- Modern Android lets a **foreground app preempt** a background app's secure decoder, so a background app can't hog it forever.

The course's split-view lab plays two DRM streams side by side on a Fire TV Stick 4K: one plays, the other is black, and logcat shows the decoder failing to initialise with **-12 (`ENOMEM`)**, a Linux "no memory" error meaning no hardware resource. ExoPlayer reports it as `ERROR_CODE_DECODER_INIT_FAILED` (**4001**). The lab checks the limit first:

```kotlin
fun maxSecureH264DecoderInstances(): Int =
    MediaCodecList(MediaCodecList.ALL_CODECS).codecInfos
        .filter { !it.isEncoder && it.name.contains("secure", ignoreCase = true) &&
                  it.supportedTypes.any { t -> t.equals("video/avc", ignoreCase = true) } }
        .maxOfOrNull { it.getCapabilitiesForType("video/avc").maxSupportedInstances } ?: 0
// e.g. "OMX.MTK.VIDEO.DECODER.AVC.secure" → 1 on the course's Fire TV
```

> [!FOX]
> This single fact explains a lot of Fox-family engineering: **multiview** with protected streams can't simply run N players on TV (Ch. 8); **switching from DRM content to a clear ad** can fail if the old secure decoder isn't released in time (Tubi's 4001 errors and codec-retry fix, Ch. 9) <span class="ev ev--c">Confirmed</span>; and a **leaked player** in another screen can break playback here (Ch. 5).

## Clear Ads, Key Rotation and Other Edge Cases
| Situation | What to do |
|---|---|
| Clear ads inside protected content | `setForceSessionsForAudioAndVideoTracks(true)`: placeholder DRM sessions let clear periods use the same secure decoders, avoiding decoder re-creation |
| **Key rotation** on long live streams | `setMultiSession(true)` |
| Multi-key content (different keys for SD/HD/audio) | Best: the license server returns **all keys** for one request (no config needed, seamless ABR). Otherwise `setMultiSession(true)` with extra license requests |
| Offline playback | `setKeySetId(…)` with a persisted license (one offline key set per playback). FOX One's DVR is cloud-based, so likely not your concern |
| Stuttering DRM playback on Android 6–11 | Enable asynchronous buffer queueing (`DefaultRenderersFactory.forceEnableMediaCodecAsynchronousQueueing()`); default on Android 12+ |
| L3-only device | Policy usually caps resolution; ABR must not select tracks the license forbids (often enforced server-side via per-level keys) |
| External display without HDCP | License policy may block output or downgrade resolution |
| Device can't be provisioned / revoked | `ERROR_CODE_DRM_PROVISIONING_FAILED` / `DRM_DEVICE_REVOKED`; show a clear message |

## Debugging DRM
Check the device's Widevine level and properties with Android's `MediaDrm`:

```kotlin
val drm = MediaDrm(C.WIDEVINE_UUID)
Log.d("DRM", "securityLevel=${drm.getPropertyString("securityLevel")} " +   // "L1" or "L3"
    "maxHdcp=${drm.getPropertyString("maxHdcpLevel")} vendor=${drm.getPropertyString("vendor")}")
drm.close()
```

DRM error codes you'll meet (`PlaybackException`):

| Code | Name | Usual cause |
|---|---|---|
| 6000 | `ERROR_CODE_DRM_UNSPECIFIED` | Unknown DRM failure |
| 6001 | `ERROR_CODE_DRM_SCHEME_UNSUPPORTED` | Device lacks the scheme (e.g. PlayReady on a phone) |
| 6002 | `ERROR_CODE_DRM_PROVISIONING_FAILED` | Device couldn't get certificates |
| 6003 | `ERROR_CODE_DRM_CONTENT_ERROR` | Bad PSSH / content protection data |
| 6004 | `ERROR_CODE_DRM_LICENSE_ACQUISITION_FAILED` | License server rejected or unreachable (expired token, not entitled, geo) |
| 6005 | `ERROR_CODE_DRM_DISALLOWED_OPERATION` | Policy forbids it (e.g. HDCP not met) |
| 6006 | `ERROR_CODE_DRM_SYSTEM_ERROR` | CDM/MediaDrm failure |
| 6007 | `ERROR_CODE_DRM_DEVICE_REVOKED` | Device revoked by the DRM vendor |
| 6008 | `ERROR_CODE_DRM_LICENSE_EXPIRED` | License expired during playback |
| 4001 | `ERROR_CODE_DECODER_INIT_FAILED` | No secure decoder available (instance limit, leak, slow release) |

> [!TIP]
**Worked example: a 6004 on resume.** A tester reports that FOX One plays fine at first, but after the app has been in the background for an hour, pressing play shows "Something went wrong". `EventLogger` in Logcat shows an `ERROR_CODE_DRM_LICENSE_ACQUISITION_FAILED` (6004) whose cause is an HTTP **403** from the license proxy. The clear stream works, the device is L1, and the decoder is free, so the chain stops at step two of the checklist below: the request reaches the server and is refused. The proxy refuses because the **entitlement token** in the `Authorization` header was created when playback first started and has since expired. The fix belongs in the app or SDK: fetch a fresh token before re-preparing the player (or build license request headers through a custom `MediaDrmCallback` that always reads the current token), rather than reusing the `MediaItem` built an hour earlier.

> When a protected stream fails, check in this order: clear version of the same stream plays? → license request reaches the server (look at the HTTP status in `EventLogger` / a proxy) → the device's security level → secure decoder availability (`dumpsys media.resource_manager`) → surface type.
