---
title: "Ready for Fox: Features, Questions and a Capstone"
tagline: "FOX One's features mapped to player work, what isn't public, the questions to ask in week one, and the project that proves you're ready."
order: 18
stage: 5
track: Fox
minutes: 21
topics:
  - "FOX One Features as Engineering Work"
  - "FOX One in Detail"
  - "How FOX One Was Built"
  - "FIFA World Cup 2026 on FOX One"
  - "Fox's Wider Video Tech"
  - "The Organisation Around You"
  - "What Isn't Public"
  - "Questions for Week One"
  - "The Capstone: MiniStream"
  - "Ready Checklist"
optional: []
quiz:
  - q: "FOX One recently added which ad technology on top of MediaTailor channel assembly?"
    options: ["Banner ads", "Server-side ad insertion", "Interstitial web ads", "No ads"]
    answer: 1
    why: "Fox and AWS describe FOX One on MediaLive, MediaPackage and MediaTailor, with SSAI recently added."
  - q: "Which question is NOT answered by public sources?"
    options: ["Does FOX One support Chromecast?", "Which SSAI path (Yospace or MediaTailor) the Android player handles today", "Is the player built on ExoPlayer?", "What were Super Bowl LIX's rebuffering rates?"]
    answer: 1
    why: "The tech page lists Yospace and FOX One uses MediaTailor; which the Android player handles is internal."
  - q: "Which AWS service does FOX One use for linear channel assembly and personalised server-side ads?"
    options: ["MediaLive", "MediaPackage", "MediaTailor", "MediaConvert"]
    answer: 2
    why: "MediaLive encodes, MediaPackage packages and serves as origin, MediaTailor assembles channels and inserts ads."
sources:
  - { t: "FOX One FAQ and pricing", u: "https://www.fox.com/mlp/fox-one", k: fox }
  - { t: "FOX One now available (press release)", u: "https://www.prnewswire.com/news-releases/fox-one-now-available-to-stream-across-web-mobile-and-connected-tv-devices-302535605.html", k: fox }
  - { t: "Fox One adds new tech ahead of the World Cup (Yahoo Sports)", u: "https://sports.yahoo.com/articles/fox-one-adds-tech-viewing-140447524.html", k: fox }
  - { t: "FOX One and Skreens multiview partnership (SVG)", u: "https://www.sportsvideo.org/2026/04/17/fox-one-and-skreens-announce-multiview-technology-partnership/", k: fox }
  - { t: "Building FOX One with Stripe (Stripe Sessions 2026)", u: "https://stripe.com/en-si/sessions/2026/prime-time-building-infrastructure", k: video }
  - { t: "Fox Tech engineering blog", u: "https://medium.com/fox-tech", k: fox }
  - { t: "Build a media playback app (Google)", u: "https://developer.android.com/media/implement/playback-app", k: guide }
  - { t: "Android TV samples (JetStream)", u: "https://github.com/android/tv-samples", k: tool }
---

> [!BASICS]
> **Putting it all together.** FOX One is Fox's streaming subscription: live channels, sports, news and on-demand shows on phones and TVs. Every feature on its marketing page, from 4K to cloud DVR to multiview, is player work you've now met in earlier chapters.
>
> This last chapter is a checklist: which chapter each feature depends on, what to ask in your first week, and a study plan to go from "I followed a course" to "I can work on Fox's player".

## FOX One Features as Engineering Work
FOX One launched on 21 August 2025 and ran the 2026 World Cup in 4K on "the same stack and platform that supported the Super Bowl on Tubi" <span class="ev ev--c">Confirmed</span>. Each feature maps to chapters in this academy:

<div class="fx-filter" data-fx="filter" data-placeholder="Filter features, e.g. DVR, ads, TV">

| Feature (public) | Player work (inferred) | Chapters |
|---|---|---|
| Live-first, 300+ live feeds, NFL/MLB peaks | Fast channel switching, live-edge handling, manifest prefetch, retry discipline | 8, 15, 16 |
| Ultra-low latency | Target offset, LL-HLS, speed control | 8 |
| Cloud DVR (no storage cap, ~270-day retention) and live scrubbing | Long live windows, seeking in live, start-over, thumbnails | 8 |
| Key Plays Rewind, spoiler-safe catch-up | Clip playlists → live, `seekToDefaultPosition`, hiding scores | 8 |
| Shorts (AI vertical clips) | Feed preloading, memory limits, fast start | 16 |
| Multiview (Skreens Tessera) | One composited stream or several players; decoder limits | 8, 10 |
| 4K and HDR (every World Cup match) | Codec/HDR capability checks, track constraints, TV display path | 2, 7, 13 |
| Server-side ads (MediaTailor), AdRise | Ad markers, beacons, snapback, captions across ads | 9 |
| Widevine / PlayReady | DRM sessions, secure decoders, clear↔protected switches | 10 |
| Captions (FCC) | 608/708, user styles, persistence across ads | 11 |
| Chromecast | `CastPlayer`, session handoff with DRM and SSAI | 12 |
| Phone, Android TV / Google TV (Android 6+ TV), Fire TV (Fire OS 6+) | Device matrix, D-pad, Fire OS differences | 13 |
| Unexpected logouts (user reports) | Token refresh, DRM license auth headers | 10, 15 |
| QoE at scale | Conviva/Mux, beacons, correct metrics | 14 |

</div>

## FOX One in Detail
What the product does today, and where each piece touches the player.

| Area | Facts | Source |
|---|---|---|
| Content | FOX, FOX News, FOX Sports, FS1/FS2, Big Ten Network, FOX Weather, FOX Business and local FOX stations, live and on demand | <span class="ev ev--c">Confirmed</span> Fox press release |
| Plans | **$19.99/month** or **$199.99/year**; FOX Nation bundle $24.99/month; Big Ten add-on $12.99/month; a FOX One + ESPN bundle at $39.99/month since 2 Oct 2025 | <span class="ev ev--c">Confirmed</span> fox.com · ESPN bundle <span class="ev ev--r">Reported</span> |
| Sign-in | Subscription, or **TV-provider** (TV Everywhere) sign-in; Xfinity customers can sign in with an Xfinity ID or be billed through Xfinity | <span class="ev ev--c">Confirmed</span> Xfinity support |
| Home | A live carousel ranked by relevance, with **scores that can be hidden**; a TV-style guide **14 days** ahead | <span class="ev ev--r">Reported</span> StreamTV Insider, CableTV.com |
| Catch-up | Join a game late and get key-play recaps of **90 seconds or less**, with the score hidden until you're caught up, then jump to live | <span class="ev ev--c">Confirmed</span> App Store editorial · <span class="ev ev--r">Reported</span> |
| Cloud DVR | Record leagues, teams and shows with **no storage cap**, **270-day** retention, auto-record favourites, recordings in **My Stuff**; some events can't be recorded for rights reasons | <span class="ev ev--c">Confirmed</span> Roku blog · retention <span class="ev ev--r">Reported</span> |
| Shorts | A vertical-swipe clip feed on mobile, AI-generated from live programmes | <span class="ev ev--c">Confirmed</span> |
| AI | Perplexity-powered search, an "Ask FOX" assistant, Sierra AI customer support, personalised carousels | <span class="ev ev--c">Confirmed</span> Fox press release |
| Devices | Android **7+** phones, Android TV / Google TV **6+**, Fire TV **Fire OS 6+**, Chromecast, plus Apple and Roku devices; Samsung (2019+), LG (2020+) and Vizio (2016+) TV apps are **browser-based** (Chromium 64 / Edge 79 minimum) | <span class="ev ev--c">Confirmed</span> fox.com FAQ |

**What users complain about** (useful as a map of where engineering effort goes): **unexpected logouts** across iOS, Android and CTV, more common on mobile, with reinstalling as the workaround <span class="ev ev--r">Reported</span> Cord Cutters News; playback freezes, cropping or black bars on phones, and DVR and multiview quirks (app-review aggregations, low confidence). Logouts point at token refresh and secure token storage, which is exactly what the Client Android posting stresses; cropping and black bars point at `resizeMode` and aspect-ratio handling (Ch. 6) <span class="ev ev--i">Inferred</span>.

## How FOX One Was Built
**Speed.** Fox had about **seven months** to build FOX One up to a feature set rivals took years to reach, launched into the first weekend of college football, designed for a thundering-herd start, and then put the whole team into **hypercare**, jumping on every bug <span class="ev ev--c">Confirmed</span> John Fiedler, Stripe Sessions 2026. It reused technology from the shelved Venu Sports joint venture and from Tubi <span class="ev ev--r">Reported</span>.

**Video and personalisation services** <span class="ev ev--c">Confirmed</span> AWS, Fox:

| Service | Job |
|---|---|
| AWS Elemental **MediaLive** | Live encoding |
| AWS Elemental **MediaPackage** | Origin and just-in-time packaging (earlier Super Bowls used MediaStore as the origin) |
| AWS Elemental **MediaTailor** | Linear channel assembly and personalised **server-side ad insertion** |
| Amazon **Personalize** | Recommendations |
| AWS (preferred AI cloud, Apr 2026) | Content enrichment, highlight generation, personalised discovery |

**Web sign-up and billing** <span class="ev ev--c">Confirmed</span> Stripe Sessions 2026:

| Step | System |
|---|---|
| Payment form | Stripe Payment Element styled as FOX (keeps card data out of Fox's PCI scope) |
| Sales tax | Stripe Tax, from the ZIP code |
| Payment methods | Cards, Apple Pay, Google Pay; PayPal outside Stripe |
| Fraud and trial abuse | Stripe Radar with custom rules (suspicious IPs and emails, card/address mismatches) |
| Subscriptions | Stripe Billing; payment events update Fox's backend and **entitlements** |
| Analytics | Stripe Data Pipeline to Snowflake every three hours |
| Messaging, CRM | Braze (welcome, receipt, renewal, win-back), Salesforce |
| Products | In-app add-ons (FOX Nation, Big Ten Plus) and partner bundles (ESPN) |

On Android and Fire TV, in-app purchases normally go through **Google Play Billing** and **Amazon In-App Purchasing**, so the Android purchase path probably differs from this web flow <span class="ev ev--i">Inferred</span>. For the player, what matters is the result: an **entitlement** check before `prepare()`, and a clean error when it fails: Media3's built-in `ERROR_CODE_PREMIUM_ACCOUNT_REQUIRED`, `ERROR_CODE_AUTHENTICATION_EXPIRED` or `ERROR_CODE_NOT_AVAILABLE_IN_REGION` (Ch. 15). Fiedler's stated next problem is making sign-up, sign-in and entitlements work when **AI agents** act for users.

**The NAB 2026 talk.** Mayur Srinivasan's "Digital Video at Scale: Insights into Building the FOX One Video Streaming Platform" (21 Apr 2026) covered live-first architecture for NFL and MLB peaks, ultra-low latency, cloud DVR, live scrubbing, AI Shorts and 300+ live feeds <span class="ev ev--c">Confirmed</span>. His stated next challenge is **localisation and translation** for international audiences, which on the player means more audio and caption languages and correct language defaults (Ch. 7, 11).

## FIFA World Cup 2026 on FOX One
The 2026 World Cup (11 June–19 July) was FOX One's first major tournament.

| | |
|---|---|
| Coverage | All **104** matches on FOX (a record 70) and FS1 (34); **every match live and on demand in 4K** on FOX One; Tubi simulcast the opening ceremony and two matches free in 4K, including the USMNT opener <span class="ev ev--c">Confirmed</span> |
| New features | **Key Plays Rewind** (replay a moment, jump back to live), a **Canvas** hub with live standings and schedules, real-time stats, personalised match recommendations, **Skreens multiview** <span class="ev ev--r">Reported</span> |
| Audience | USMNT–Bosnia and Herzegovina: 24.4M viewers, 31.9M peak; group stage averaged 5.1M across FOX, FS1 and Tubi, nearly double 2022 (total TV + digital) <span class="ev ev--r">Reported</span> Forbes |
| Platform | "The same stack and platform that supported the Super Bowl on Tubi" <span class="ev ev--r">Reported</span> Yahoo Sports |
| Streaming QoE | Not published as of late 2026 |

Each new feature is player work: Key Plays Rewind is seeking inside the live window and back to the default position (Ch. 8); Canvas and stats are overlays that must not cover captions (Ch. 11); multiview is either one composited stream or several decoders (Ch. 8, 10); 4K for every match means HEVC/HDR capability checks on every TV (Ch. 2, 13).

## Fox's Wider Video Tech
| Project | What it is | Player relevance |
|---|---|---|
| **AWS Elemental Inference** | About 90% of Fox Sports digital content is watched **vertically**, so Fox co-developed (about 18 months) a service that crops live 16:9 to 9:16 and produces social-ready clips within seconds <span class="ev ev--c">Confirmed</span> | Vertical feeds (Shorts), portrait players, preloading (Ch. 16) |
| **Catch Up With Highlights** | Auto-published 731 recaps across 61 World Cup 2022 matches using Amazon's Media Replay Engine, since expanded <span class="ev ev--c">Confirmed</span> | Clip playlists, catch-up flows |
| **AdRise Brand Intelligence** | Tubi uses AI to recognise brands inside ad video <span class="ev ev--c">Confirmed</span> | Ad metadata, not playback |
| **Tubi on Cobalt** | Tubi's TV apps are a React web app; Tubi has hired to run it on **Cobalt** (the lightweight browser engine behind YouTube on TVs) packaged as a native library **inside its Fire TV Android app** <span class="ev ev--c">Confirmed</span> | On Fox-family TV apps, "Android" and "web" playback can share a device |
| **FOX LOCAL** | Connected-TV local-news apps built in **React Native** <span class="ev ev--c">Confirmed</span> | Native video modules under a JS UI |
| **Verify** | Content-provenance protocol with Polygon Labs that signs Fox articles and images on-chain <span class="ev ev--r">Reported</span> | CMS, not the player |
| **AI and data platform** | SageMaker, Personalize, Bedrock and Titan serving 300M+ monthly users across Fox properties <span class="ev ev--c">Confirmed</span> | Recommendations feeding home rails |

**The business behind the player** (fiscal 2026, to 30 June) <span class="ev ev--c">Confirmed</span> Fox 8-K and earnings call unless marked: record revenue **$17.13B**; Q4 revenue up 28% with advertising up 78% (World Cup and Tubi); **Tubi at 110M monthly active users**, Q4 revenue up 35% on 17% more viewing time, EBITDA-positive every quarter, 350,000+ titles; FOX One "beat expectations" with churn below plan (Antenna estimated ~2.3M subscribers by Oct 2025 <span class="ev ev--r">Reported</span>); combined Tubi and FOX One investment under $200M. Ads are now the growth engine, which is why ad-break playback, beacons and SSAI correctness get engineering priority <span class="ev ev--i">Inferred</span>.

## The Organisation Around You
- **Digital Video Platform** (SVP Mayur Srinivasan): end-to-end video delivery, from signal to multi-screen playback; owns the player framework, QoE and ABR <span class="ev ev--c">Confirmed</span>.
- **Product and Engineering** (EVP John Fiedler): the consumer apps and websites, including FOX One <span class="ev ev--c">Confirmed</span>.
- **Tubi Media Group** (CEO Paul Cheesbrough): Tubi, FOX One, Fox's core digital platforms, product engineering, R&D and the Office of the CTO <span class="ev ev--c">Confirmed</span>.
- **Bengaluru teams** in postings: Digital Video Platform (Android and iOS player engineers, a video SDET), Client Android, Client Web, WebApps, Emerging Technologies and more <span class="ev ev--c">Confirmed</span>.
- Culture line from Fox Tech: "Test, Iterate, Deploy — together" <span class="ev ev--c">Confirmed</span>.

> [!INFO]
> Fox agreed to buy **Roku** in June 2026 (closing expected in the first half of 2027) <span class="ev ev--c">Confirmed</span>. Roku is already a major FOX One and Tubi platform; Android, Android TV and Fire TV remain core. How it affects priorities is a fair question for your manager.

## What Isn't Public
Confirm these internally rather than assuming:

- The player SDK's module structure and public API.
- Which engine each Android surface uses (ExoPlayer is named in every Android posting; Bitmovin on web/CTV per Bitmovin).
- Which of **Conviva or Mux** is live in production.
- Which **SSAI** path the Android player handles: **Yospace**, **MediaTailor**, or both.
- How FOX One purchases work in the Android and Fire TV apps (Play Billing / Amazon IAP vs web).
- The TV Everywhere authentication provider.
- Whether FOX One is integrated with the Fire TV and Google TV live guides.
- How multiview is delivered on Android.

## Questions for Week One
Tick them off as you get answers (saved in this browser):

<div class="fx-check" data-fx="checklist" data-id="week-one">

- Which team am I on, the Digital Video Platform (player SDK) or an app team, and which apps consume our code?
- Is our player a single ExoPlayer instance across content and ads? Client-side ads, SSAI, or both? Which vendors?
- Which QoE analytics do we use, and which dashboards define "healthy" playback?
- What's the minimum SDK and the device test matrix (real Fire TV, low-end Android TV)? Can I get devices?
- How is the SDK released to app teams, and how are breaking changes rolled out?
- Compose vs Views split; any Media3 migration or upgrade still in progress?
- Which Widevine security level do we require for HD and 4K, and what happens on L3?
- How are captions styled and tested for FCC user-control compliance?
- How does Cast handoff work with SSAI and DRM?
- Is there a big-event mode or kill switch, and who can flip it? Is LaunchDarkly the flag tool on Android?
- How does TV-provider authentication work on Android TV and Fire TV? What causes the reported logouts?
- Is the 2026 NAB FOX One talk deck or recording shared internally?

</div>

## The Capstone: MiniStream
One multi-module project that exercises everything in this academy, on **current Media3**. It's the résumé project from the Fox track:

<div class="fx-check" data-fx="checklist" data-id="ministream">

- Phone and TV entry points sharing a `:player` module with a FoxPlayer-style API (Ch. 17)
- HLS live + VOD playback with a custom Compose player UI (`ContentFrame`, state holders) (Ch. 6)
- Quality, audio and caption pickers with Auto/Off, user caption styles (Ch. 7, 11)
- DRM-protected sample stream (Widevine test content) on a real device (Ch. 10)
- IMA client-side ads with markers on the scrubber and "Ad 1 of 2" (Ch. 9)
- Live: go-live button, behind-live-window recovery, target offset config (Ch. 8)
- `MediaSession` + background audio + picture-in-picture on phone (Ch. 12)
- Compose for TV home screen fully usable with only a D-pad (Ch. 13)
- QoE overlay: startup time, bitrate, buffer, dropped frames, rebuffer count (Ch. 14)
- Server-style retry config with backoff + jitter and an offline/online recovery test (Ch. 15)
- Per-device `LoadControl` config tested on a low-heap device or emulator profile (Ch. 7)
- Unit tests with `TestExoPlayerBuilder` + a Macrobenchmark startup test (Ch. 16, 17)

</div>

## Ready Checklist
The "done when" bar from the Fox track. If you can do all of these without notes, you're ready:

<div class="fx-check" data-fx="checklist" data-id="ready">

- Read an HLS multivariant playlist and say which rendition ExoPlayer picks on a 3 Mbps connection, and why
- Explain the 18 steps from `setMediaItem()` to a frame on screen
- Explain every `STATE_*`, and the difference between `playWhenReady` and `isPlaying`
- Choose SurfaceView or TextureView for a screen and justify it
- Fix an `OutOfMemoryError` on a 96 MB Fire TV Stick three different ways
- Make a player recover from a network drop on a live stream and rejoin the live edge
- Explain CSAI vs SSAI vs SGAI, and why live sports usually use SSAI
- Draw the Widevine license flow and explain why a second DRM player fails on Fire TV
- Get captions right: 608 declaration, user style, persistence across ads
- Make a TV screen fully usable with only a D-pad
- Define rebuffer ratio precisely and compute it from `PlaybackStats`
- Design a retry policy that won't create a thundering herd
- Find an ANR in a Perfetto trace and a leaked decoder with `dumpsys media.resource_manager`

</div>

**Where each answer lives.** If an item above isn't automatic yet, this is the section to reread:

| Checklist item | Go back to |
|---|---|
| Which rendition on 3 Mbps | Ch. 3, *How ExoPlayer's ABR Decides* (and its worked example) |
| The 18 steps to a frame | Ch. 4, *The Playback Sequence, Step by Step*; Ch. 1, *What happens in the first second* |
| `STATE_*`, `playWhenReady` vs `isPlaying` | Ch. 5, *The Four Player States* and *A normal session, as the listener sees it* |
| SurfaceView or TextureView | Ch. 6, *Choosing a Video Sink* |
| OOM on a 96 MB stick | Ch. 7, *Fixing OutOfMemoryError* and the Fire TV worked example |
| Network drop on live | Ch. 15, the airplane-mode walkthrough; Ch. 8, *Falling Behind the Live Window* |
| CSAI vs SSAI vs SGAI | Ch. 9, *Three Ways to Insert an Ad* and *What the player actually receives* |
| Widevine flow, second DRM player | Ch. 10, *The DRM Workflow* and *Secure Decoders Are Scarce* |
| Captions | Ch. 11, *Caption Formats*, *Honouring the User's Caption Style*, *Caption Menus and Defaults* |
| D-pad-only TV screen | Ch. 13, *D-pad Focus and Compose for TV* and *Remote Keys and the Player* |
| Rebuffer ratio | Ch. 14, *Quality of Experience in Numbers* and *Reading a Playback Session* |
| Retry policy without a herd | Ch. 15, *Retries Without a Thundering Herd* |
| ANR in Perfetto, leaked decoder | Ch. 16, *ANRs in Media Apps*; Ch. 5, *Finding Leaks* |

**A model answer for the first item**, to show the level of detail to aim for: "With a 3 Mbps estimate, ExoPlayer budgets 70%, so 2.1 Mbps. It filters out variants the device can't decode, then picks the highest `BANDWIDTH` at or under 2.1 Mbps, which in the Ch. 3 playlist is the 1.8 Mbps 540p variant. It uses the peak `BANDWIDTH`, not `AVERAGE-BANDWIDTH`, and it won't move up to 720p later until the estimate supports it *and* at least 10 s is buffered."

> [!TIP]
> Keep the [glossary](/learn/fox/glossary) open during your first weeks: streaming teams speak in acronyms (ABR, CMAF, SCTE-35, EBVS, CDM, PSSH…).
