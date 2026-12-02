---
title: "The Fox Playback Map"
tagline: "Who builds Fox's player, how a live stream reaches a phone or Fire TV, and exactly where your code sits."
order: 1
stage: 1
track: Fox
minutes: 26
topics:
  - "One Player, Many Apps"
  - "The End-to-End Video Path"
  - "Fox's Streaming Scorecard"
  - "How Fox's Streaming Got Here"
  - "Which Engine Runs Where"
  - "What the Playback Intern Does"
  - "How to Read This Academy"
optional: []
quiz:
  - q: "Fox's Android postings say the shared video player runs on which surfaces?"
    options: ["Phones only", "Android phones, Android TV and Fire TV", "Fire TV and Roku", "Android TV only"]
    answer: 1
    why: "The Digital Video Platform group builds one ExoPlayer-based player used across Fox's networks on Android mobile, Android TV and Fire TV."
  - q: "For Super Bowl LIX on Tubi, where did the ads come from?"
    options: ["Tubi's own client-side ads SDK", "They were part of the Fox stream (server-side)", "Google IMA client-side VAST", "There were no ads"]
    answer: 1
    why: "Fox's NAB slides say the Tubi player was not used for the game and ads were part of the Fox stream, i.e. stitched server-side."
  - q: "Which AWS service assembles linear channels and inserts personalised ads for FOX One?"
    options: ["MediaConvert", "MediaTailor", "CloudFront", "MediaStore"]
    answer: 1
    why: "AWS Elemental MediaTailor does channel assembly and server-side ad insertion; MediaLive encodes and MediaPackage packages."
  - q: "Fox's 2025 Super Bowl rebuffering rate was about…"
    options: ["5%", "2%", "0.5%", "0.01%"]
    answer: 2
    why: "Fox reported 0.5% rebuffering at 15.5M peak concurrent streams, down from 1% in 2020."
  - q: "Your intern posting lists which kind of bug fixing explicitly?"
    options: ["iOS crashes", "Performance, memory and ANR issues across many Android devices", "Backend latency", "Web accessibility"]
    answer: 1
    why: "R50029200 asks for investigating and fixing performance, memory and ANR issues across a wide range of Android devices."
sources:
  - { t: "Super Bowl LIX Streaming Insights (Fox, NAB 2025 slides)", u: "http://nabstreamingsummit.com/wp-content/uploads/2025/04/FOX-NAB-2025.pdf", k: fox }
  - { t: "FOX continues to deliver record-breaking Super Bowl broadcasts with AWS", u: "https://aws.amazon.com/blogs/media/fox-continues-to-deliver-record-breaking-super-bowl-broadcasts-with-aws/", k: fox }
  - { t: "FOX ups resolution, drops latency with AWS-powered streaming", u: "https://aws.amazon.com/blogs/media/fox-ups-resolution-drops-latency-with-aws-powered-streaming", k: fox }
  - { t: "Delivering playback at Super Bowl scale: FOX's streaming success (Bitmovin)", u: "https://bitmovin.com/blog/fox-super-bowl-streaming-bitmovin-player/", k: vendor }
  - { t: "Digital Video at Scale: Building the FOX One platform (NAB 2026)", u: "https://www.nabshow.com/video/digital-video-at-scale-insights-into-building-the-fox-one-video-streaming-platform/", k: video }
  - { t: "Intern – Android (R50029200), FOX Careers", u: "https://www.foxcareers.com/Search/JobDetail/R50029200", k: fox }
  - { t: "Staff Video Player Engineer, Android (R50030620)", u: "https://www.foxcareers.com/Search/JobDetail/R50030620/staff-video-player-engineer-android-fox-corporation", k: fox }
  - { t: "Fox Tech: careers and tech stack", u: "https://tech.fox.com", k: fox }
  - { t: "Tubi's new Android player architecture", u: "https://code.tubitv.com/tubis-new-android-player-architecture-supports-all-playback-scenarios-322ee3a7153c", k: fox }
  - { t: "Fox Tech: Super Bowl LIV streaming architecture", u: "https://medium.com/fox-tech/overview-of-foxs-resilient-low-latency-streaming-video-architecture-for-super-bowl-liv-e51c2e41063c", k: fox }
---

Before any API, get the picture straight: what Fox streams, who builds the player, and which part of a very long pipeline is yours. Everything in later chapters hangs off this map.

> [!NOTE]
> Facts here come from public Fox, Tubi and AWS sources. Tags tell you how solid each one is: <span class="ev ev--c">Confirmed</span> a Fox or Tubi primary source, <span class="ev ev--r">Reported</span> press or vendor coverage, <span class="ev ev--i">Inferred</span> reasoning from the sources. Internal details (module names, exact code) aren't public; confirm them in week one.

> [!BASICS]
> **Streaming in one picture.** Think of a live football game travelling to your phone like water through pipes. Cameras at the stadium are the source. Fox's control rooms clean and package the water (encoding). Giant warehouses near every city store copies so the pipes don't burst (CDNs). The **player** on your phone is the tap: it decides how much to pull, how fast, and what to do when the pressure drops. Fox's playback engineers own the tap, and that's the part this academy is about.
>
> Words you'll see everywhere:
>
> - **Stream**: video sent over the internet and watched while it arrives, instead of downloading the whole file first.
> - **Player**: the code inside the app that fetches the video, decodes it and shows it. On Android, Fox's player is built on **ExoPlayer**, a free library from Google.
> - **Live vs on-demand (VOD)**: live is happening now (a game); VOD already exists in full (an episode). They behave very differently.
> - **SDK**: a reusable library other teams build on. Fox writes its player once and several apps share it.

## One Player, Many Apps
Fox ships several Android apps, but **video playback is built once and shared**. A central **Digital Video Platform** group (led by SVP Mayur Srinivasan, largely in Bengaluru) builds the Fox video player framework on ExoPlayer, and app teams build the product around it <span class="ev ev--c">Confirmed</span>.

| App | Android surfaces | Playback notes |
|---|---|---|
| **FOX One** (launched 21 Aug 2025) | Phone, Android TV / Google TV, Fire TV | Live-first: 300+ live feeds, cloud DVR, live scrubbing, multiview, 4K. Subscription or TV-provider sign-in |
| **FOX News** | Phone, TV | Dedicated Android team; ExoPlayer, Android TV in the posting |
| **FOX Sports** | Phone (CTV app retired in 2026 in favour of FOX One) | Live sports with TV-provider sign-in |
| **Tubi** | Phone, Android TV, Fire TV | Free, ad-supported (110M monthly users). Its **own** Media3 player with client-side ads |
| **FOX Weather** | Phone | Live FAST channel embedded in the app |
| **FOX LOCAL** | Android TV, Fire TV | React Native, not native Kotlin |

```dg
canvas 760 316
title "Layers of the Fox player framework"
zone apps 10 10 740 70 "Product apps (app teams)" m
box one 30 34 160 36 "FOX One" w
box news 210 34 160 36 "FOX News" w
box sports 390 34 160 36 "FOX Sports" w
box tubi 570 34 160 36 "Tubi (own player)" m
zone sdk 10 96 740 86 "Fox video player framework (Digital Video Platform)" g
box ui 30 124 130 44 "Player UI" "controls, captions" g
box adsm 174 124 130 44 "Ads" "SSAI markers, beacons" g
box qoe 318 124 130 44 "QoE + analytics" "Conviva / Mux, beacons" g
box cfg 462 124 130 44 "Config" "remote flags, retries" g
box drm 606 124 124 44 "DRM + auth" "licenses, tokens" g
zone eng 10 198 740 64 "Engine per platform" b
box exo 30 220 340 34 "ExoPlayer / Media3 on Android, Android TV, Fire TV" b
box bit 390 220 340 34 "Bitmovin Player on web and many CTVs (reported)" m
box hw 30 274 700 34 "Android platform: MediaCodec (decoders) · MediaDrm (Widevine/PlayReady) · SurfaceFlinger" m
```

> [!FOX]
> The 2022 posting R50018610 described "our Android Media Player used by all the FOX products spanning Android phones, Android TV, and Fire TV", with SSAI experience requested <span class="ev ev--c">Confirmed</span>. Because several apps depend on it, expect a **versioned SDK with a sample app and internal tools**, which is exactly what your intern posting mentions <span class="ev ev--i">Inferred</span>. Chapter 17 covers what that means for code.

## The End-to-End Video Path
This is how a live FOX stream gets from a stadium to a Fire TV, based on Fox's Super Bowl LIX talk and AWS case studies. Fox says FOX One runs on the same stack. Step through it:

<div class="fx-steps" data-fx="steps">

```dg
canvas 760 360
title "How a live Fox stream reaches an Android device"
box cam 20 30 120 56 "Venue feeds" "cameras, trucks" m
box tempe 170 30 120 56 "FOX Tech Center" "Tempe, SMPTE 2110" w
box enc 320 30 120 56 "MediaLive" "encode the ladder" b
box pkg 470 30 120 56 "MediaPackage" "HLS / DASH + DRM" b
box tail 620 30 120 56 "MediaTailor" "SSAI, channels" a
box cdn 560 170 180 56 "Multi-CDN" "CloudFront · Akamai · Qwilt" b
box dev 300 170 180 56 "Fox player SDK" "ExoPlayer / Media3" g
box scr 40 170 200 56 "Your screen" "phone · Android TV · Fire TV" w
box bea 330 280 180 56 "Beacons + QoE" "Momento · Conviva / Mux" a
box cfg 40 280 200 56 "Remote config" "kill switches, retry policy" p
arrow cam tempe
arrow tempe enc
arrow enc pkg
arrow pkg tail
arrow tail cdn "segments" b ts=30
arrow cdn dev "HTTP GETs" b
arrow dev scr "frames" g
arrow dev bea "events" a fs=30
arrow cfg dev "flags" p from=r to=b ts=-70
```

<ol>
<li data-on="cam tempe cam-tempe">Feeds from the venue arrive at the <strong>FOX Tech Center in Tempe, Arizona</strong>, a $200M IP-video (SMPTE ST 2110) plant handling about 50,000 live events a year. One signal serves both broadcast TV and streaming. <span class="ev ev--r">Reported</span></li>
<li data-on="enc tempe-enc"><strong>AWS Elemental MediaLive</strong> encodes the <em>bitrate ladder</em>: the same picture at several resolutions and bitrates (1080p and 4K). For Super Bowl LIX, Fox shot 1080p HDR and upscaled to 4K. <span class="ev ev--c">Confirmed</span></li>
<li data-on="pkg enc-pkg"><strong>Packaging and origin</strong>: segments and HLS/DASH manifests are produced and encrypted for DRM. Super Bowl case studies name MediaStore as origin; FOX One uses <strong>MediaPackage</strong> (just-in-time packaging). <span class="ev ev--c">Confirmed</span></li>
<li data-on="tail pkg-tail"><strong>AWS MediaTailor</strong> assembles linear channels and stitches personalised ads into the stream (SSAI). Fox's tech page also lists Yospace, another SSAI vendor. <span class="ev ev--c">Confirmed</span></li>
<li data-on="cdn tail-cdn"><strong>Four CDNs</strong> share traffic with real-time weighting (CloudFront largest, Akamai, Qwilt). Peak CDN capacity for Super Bowl LIX was <strong>135 Tbps</strong>. DNS steering (NS1) fits multi-CDN switching. <span class="ev ev--c">Confirmed</span></li>
<li data-on="dev cdn-dev"><strong>The Fox player SDK</strong> fetches the manifest and segments over HTTP, picks a rendition (ABR), gets a DRM license and feeds decoders. <strong>This is where you work.</strong></li>
<li data-on="scr dev-scr">Frames reach the screen through a <code>SurfaceView</code> on phones, Android TV and Fire TV. Fox's stream ran about one second <em>ahead</em> of over-the-air broadcast. <span class="ev ev--c">Confirmed</span></li>
<li data-on="bea dev-bea">The player reports back: Fox's own beaconing (Momento, ~2 million beacons per second, 25 billion during the game), QoE analytics (Conviva and Mux are named in postings), audience measurement (Nielsen). <span class="ev ev--c">Confirmed</span></li>
<li data-on="cfg cfg-dev">Behaviour changes without an app release: remote config with kill switches, a pared-down "Super Bowl mode", server-driven retry policy. <span class="ev ev--c">Confirmed</span></li>
</ol>
</div>

Everything left of the green box is shared infrastructure owned by other teams. The Android job is the player and the telemetry it sends back, but you'll debug problems that start upstream (a bad manifest, a CDN error, an ad that won't stitch), so you need to understand the whole chain. That's what Level 1 is for.

### The pipeline words, one line each
If any stage above felt like a name without a meaning, here is what each one actually does to the video:

| Stage | What goes in | What comes out | Why it exists |
|---|---|---|---|
| **Contribution** (venue → Tempe) | Raw camera feeds | Uncompressed or lightly compressed video over Fox's network | Gets the picture to the control room with no quality loss |
| **SMPTE ST 2110** | Video, audio and data | Separate IP streams for each | Lets a broadcast plant move video over ordinary IP networking gear instead of special video cables |
| **Encoding** (MediaLive) | One high-quality feed | The same picture compressed at several sizes (the *ladder*) | Raw video is hundreds of times too big for home internet (Ch. 2) |
| **Packaging** (MediaPackage) | Encoded video | Small files called **segments** (a few seconds each) plus **manifests** that list them | A player can only download files over HTTP, so a continuous feed is cut into files (Ch. 3) |
| **Encryption** | Segments | Encrypted segments | Only players with a DRM license can decode them (Ch. 10) |
| **Origin** | Segments + manifests | Serves them to CDNs | The single "source of truth" the CDNs copy from |
| **SSAI** (MediaTailor) | The manifest | A personalised manifest per viewer with ad segments spliced in | Ads look like part of the stream, so ad blockers and player bugs can't skip them (Ch. 9) |
| **CDN** | Requests from millions of players | Cached copies served from a server near the viewer | One origin can't answer 15 million players; thousands of edge servers can |
| **Player** (you) | Manifest + segments + license | Pictures and sound on screen, plus telemetry | Everything above is wasted if this part stalls |

### What happens in the first second after you press play
The step-through above is the *factory* view. Here is the same journey from the phone's point of view, which is the view you'll debug from. This is the general flow for any DRM-protected HLS or DASH stream on ExoPlayer; Fox-specific service names aren't public.

1. **The app asks its backend what to play.** It sends the content id and the user's sign-in token and gets back a **playback URL** (the manifest address, often with a short-lived token in it), DRM details (license server URL) and ad/analytics settings. If the user isn't entitled, it stops here with an error screen, not a player error.
2. **The app builds a `MediaItem`** from that response and hands it to the player with `setMediaItem()` and `prepare()` (Ch. 4–5). The player moves to `STATE_BUFFERING`.
3. **The player downloads the manifest.** For HLS this is first the *multivariant playlist*, which lists every rendition (360p, 720p, 1080p…), then the *media playlist* for one of them, which lists the actual segment files (Ch. 3).
4. **It picks a starting quality.** With no history of your bandwidth, ABR (adaptive bitrate) starts with a guess, usually a middle rendition, so the first picture appears fast (Ch. 3, Ch. 7).
5. **It downloads the first segments** from the CDN over plain HTTP.
6. **It gets a DRM license.** The segments are encrypted, so the player sends a license request to the license server; the reply contains the decryption keys, which go straight into the device's secure hardware (Ch. 10).
7. **It configures the hardware decoder** (`MediaCodec`) for that codec and resolution (Ch. 2) and attaches it to the screen's `Surface` (Ch. 6).
8. **The first frame is drawn.** The player reaches `STATE_READY`, `isPlaying` becomes true, and the app hides the spinner. The time from tap to here is the **video start-up time** in the scorecard below.
9. **From now on it loops:** download the next segment, measure how fast it arrived, adjust quality, and (for live) re-download the media playlist every few seconds to learn about new segments. Meanwhile it sends **beacons** (small "I'm playing, here's my state" messages) to analytics.

Every bug you'll meet sits at one of these numbered steps. A good first question for any playback problem is "which step did it fail at?"

## Fox's Streaming Scorecard
These are the numbers Fox itself puts on slides. They tell you what "good" means on your team.

| Super Bowl metric | 2020 | 2023 | 2025 |
|---|---|---|---|
| Peak concurrent streams | 3.4M | 7.0M | **15.5M** |
| CDN capacity | 15 Tbps | 41 Tbps | **135 Tbps** |
| Rebuffering rate | 1% | 0.8% | **0.5%** |
| Video start-up time | >5 s | >3 s | **~1 s** |
| Share of viewing in 4K | 14% | 20% | **28%** |

Source: Fox, "Super Bowl LIX Streaming Insights", NAB 2025 <span class="ev ev--c">Confirmed</span>.

### Reading the numbers
Each metric is a measurement of something the player does, so it helps to know exactly what's being counted:

- **Peak concurrent streams**: the most players that were playing *at the same moment*. Each one is a separate connection pulling its own segments, so this number is what the CDNs and APIs must survive.
- **CDN capacity**: the total bandwidth the CDNs could deliver. A quick sanity check: 135 Tbps ÷ 15.5M streams ≈ **8.7 Mbps per stream**, which is roughly a high-quality 1080p-to-4K stream. So the capacity was sized so that everyone could get top quality at once, with headroom.
- **Rebuffering rate**: how much of the viewing time was spent stalled with a spinner. It is usually computed as *stalled time ÷ (stalled time + playing time)*. At 0.5%, a viewer who watched a four-hour broadcast spent about 72 seconds stalled in total, averaged across everyone (most saw none, some saw a lot).
- **Video start-up time**: from the moment the user asks to play to the first frame on screen (step 1 to step 8 above). Under about 2 seconds feels instant; over 5 seconds, a noticeable share of viewers give up.
- **Share of viewing in 4K**: of all the minutes watched, how many were at the 4K rendition. It depends on devices that can decode 4K HEVC, a TV big enough to need it, and bandwidth to sustain it, so it rises slowly year by year.

Notice that the player directly controls the last three: start-up is mostly the player's request chain, rebuffering is ABR and buffering decisions, and 4K share is track selection plus device capability checks.

Each row maps to a later chapter: **start-up time** (Ch. 16 performance and preloading), **rebuffering** (Ch. 7 buffering, Ch. 3 ABR), **4K share** (Ch. 2 codecs, Ch. 13 TV capabilities), **concurrency** (Ch. 15 retries and the "thundering herd"), **latency** (Ch. 8 live).

> [!FOX]
> Fox's design lessons from the game, in its own words: simplify the critical path, disable retries and "bells and whistles" on critical APIs, cache heavily, use multi-CDN even for small objects, and rehearse (10+ production dress rehearsals, load and chaos tests, a 200K requests/second minimum on every critical API). The 2026 World Cup on FOX One ran on "the same stack and platform that supported the Super Bowl on Tubi". <span class="ev ev--c">Confirmed</span>

## How Fox's Streaming Got Here
Each big event forced the next platform upgrade <span class="ev ev--c">Confirmed</span> unless marked:

| Year | Event | What changed |
|---|---|---|
| 2020 | **Super Bowl LIV** (FOX) | 3.4M average per-minute audience; 2-second segments, 5-CDN pool chosen per session from player QoE, two origins, sync-locked encoders, a second "hot/hot" video stack; 80+ Tbps of CDN capacity reserved <span class="ev ev--r">Reported</span>; rebuffering under 1% (Ch. 15) |
| 2022 | **FIFA World Cup** (select streams) | The new cloud workflow tested at up to 2M viewers |
| 2023 | **Super Bowl LVII** (FOX Sports app) | 7M peak digital viewers; **1080p** became the non-4K default (up from 720p); 4K HDR; video **under 1 s behind the antenna feed**. Fox credits the "close coupling" of its **internal player and video backend teams**, and one signal into the cloud feeding both broadcast and digital |
| 2024 | Player shipped into Tubi | The Fox player framework was in the Tubi app on Android and Fire TV by **29 Aug 2024**, five months before the game |
| 2025 | **Super Bowl LIX** (Tubi, free) | 15.5M peak concurrent, 135 Tbps, 0.5% rebuffering, ~1 s start, 28% of viewing in 4K, ~1 s ahead of over-the-air |
| 2025 | **FOX One launch** (21 Aug) | Live-first subscription service built in about seven months on Tubi and Venu Sports technology (Ch. 18) |
| 2026 | **FIFA World Cup** on FOX One | Every match in 4K, on "the same stack and platform that supported the Super Bowl on Tubi" |

The current workflow took **nearly four years** to build.

**Independent latency checks** <span class="ev ev--r">Reported</span>: Phenix measured the FOX Sports app **23.9 s** behind the field in 2023 (other services 54–76 s) and rated Tubi's 2025 stream the **second-lowest latency** of six Super Bowls it had measured. Methods and devices vary, so treat them as directional. Fox's own 2025 chart has Tubi's apps from about 1 s ahead (iOS on 5G) to +3 s on Fire TV and +19 s on Roku, while third-party live-TV services trailed by 30–45 s.

## Which Engine Runs Where
"The Fox video player framework" is a product layer, not necessarily one engine everywhere.

- **Android, Android TV, Fire TV:** every Fox Android posting names **ExoPlayer / Media3** <span class="ev ev--c">Confirmed</span>.
- **Web and many connected TVs:** Bitmovin says Fox used **Bitmovin Player** for Super Bowl LIX on CTV and web, with ABR tuned for latency versus quality and an event API feeding the beaconing <span class="ev ev--r">Reported</span>.
- **Tubi:** its own Media3 player with a client-side ads SDK, a `PlayerHandler` core and feature "wrappers" <span class="ev ev--c">Confirmed</span>. For the Super Bowl, the Fox player framework shipped *inside* the Tubi app (by 29 Aug 2024, five months before the game).

So expect shared concepts (QoE events, ad beacons, config) implemented over different engines. When this academy says "the player", on Android it means ExoPlayer.

> [!BASICS]
> **Engine versus framework.** Think of a car: the *engine* turns fuel into motion, the *dashboard and controls* are what the driver uses. ExoPlayer is the engine: it downloads, decrypts, decodes and renders. The Fox player framework is the dashboard built around that engine: Fox's controls, ad handling, analytics, configuration and error rules. Because the framework talks to the engine through a small set of calls ("play this", "tell me when you stall"), the same framework ideas can sit on ExoPlayer on Android and on Bitmovin on the web. When you read Fox code, it helps to ask of every class: is this engine code (Media3) or framework code (Fox)?

## What the Playback Intern Does
Your posting (R50029200, Bengaluru, "Playback Engineering Intern") is the most playback-specific Android role Fox advertises <span class="ev ev--c">Confirmed</span>:

- Deliver **live and VOD playback**, adaptive bitrate (**ABR**), core player features and tests.
- Contribute to **"our SDK, sample apps, and internal developer tools"**.
- Investigate and fix **performance, memory and ANR** issues across many Android devices.
- Skills: Kotlin or Java, **ExoPlayer/Media3**, **HLS and DASH**, **H.264, HEVC, AV1**; bonus for live video, **FFmpeg** or computer-vision overlays.

| Posting phrase | Where this academy covers it |
|---|---|
| Live and VOD playback | Ch. 4–5 (Media3 core), Ch. 8 (live, DVR, low latency) |
| ABR | Ch. 3 (HLS/DASH and the ABR simulator), Ch. 7 (track selection) |
| HLS, DASH, H.264/HEVC/AV1 | Ch. 2–3 |
| SDK, sample apps, tools | Ch. 17 |
| Performance, memory, ANRs | Ch. 7 (heap and buffers), Ch. 16 |
| QoE metrics (Staff postings) | Ch. 14 |
| SSAI (2022 posting), DRM, captions | Ch. 9–11 |

## How to Read This Academy
Each chapter is tagged by where its content comes from:

- <span class="pill pill--course">Course</span> deepens a section of the Udemy course *Android Media Playback with Media3 ExoPlayer* (its code is the `composexy/Movies` repo, Media3 1.5.1).
- <span class="pill pill--beyond">Beyond the course</span> covers what the course doesn't (live, SSAI, captions, MediaSession, TV, QoE, retries), from Google's guides and specs.
- <span class="pill pill--fox">Fox</span> is about Fox itself.

> [!TIP]
> The course teaches Media3 **1.5.1**. The latest stable release is **1.11.1** (Sept 2026), and **1.12** is in release candidate (25 Nov 2026). The concepts are identical; a few APIs moved (Compose UI modules, Cast, HLS interstitials, preloading). Where it matters, chapters show both, and the official guide is the source of truth.

New words don't have to stop you. The first time a technical term appears in a chapter it has a dotted underline and a small **?**: tap it for a plain-English definition and a link to the chapter that explains it in full. Every chapter also opens with a yellow **The basics** box that explains its topic without jargon; read that first if the subject is new. All the terms live together in the [Streaming Glossary](/learn/fox/glossary).

Use the ticks beside each heading to track what you've learned, step through every diagram, and break each simulator at least once. The sources listed at the bottom of each chapter are there if you want to verify a fact or check for API changes later; everything you need from them is already in the chapter.
