---
title: "Ads: CSAI, SSAI and SGAI"
tagline: "How ads reach the player, from the course's IMA client-side ads to the server-stitched ads Fox runs on live streams, and the beacons that make them pay."
order: 9
stage: 3
track: Course + beyond
minutes: 36
topics:
  - "Three Ways to Insert an Ad"
  - "Ad Tags: VMAP and VAST"
  - "VAST Versions, Wrappers and Errors"
  - "Client-Side Ads with IMA"
  - "Ads in Playlists and Third-Party SDKs"
  - "Ad Groups on the Timeline"
  - "Server-Side Ad Insertion"
  - "A MediaTailor Session, Byte by Byte"
  - "SSAI in Media3"
  - "HLS Interstitials (SGAI)"
  - "Beacons, Viewability and Ad UI Rules"
  - "Lessons from Tubi's Single Player"
optional: []
quiz:
  - q: "In SSAI, how many stream URLs does the player get?"
    options: ["One per ad", "Two: content and ad tag", "One, with ads already stitched in", "None, ads are pushed"]
    answer: 2
    why: "The server stitches ads into the stream; the player plays one URL and learns ad positions from markers or an SDK."
  - q: "VMAP tells the player…"
    options: ["Which media files the ad uses", "When ad breaks happen (pre/mid/post-roll timing)", "How to decrypt ads", "Which CDN to use"]
    answer: 1
    why: "VMAP is the schedule (AdBreak timeOffset); VAST describes each ad (media files and tracking URLs). Both are IAB standards."
  - q: "How does Timeline.Period mark a post-roll ad group's time?"
    options: ["0", "C.TIME_UNSET", "C.TIME_END_OF_SOURCE", "Long.MAX_VALUE - 1"]
    answer: 2
    why: "getAdGroupTimeUs returns C.TIME_END_OF_SOURCE for post-rolls; the course maps it to contentDuration for the time bar."
  - q: "Why do live sports usually use SSAI?"
    options: ["It's cheaper for the player", "One stream for everyone scales better, ads can't be ad-blocked, and switching is seamless at live scale", "IMA doesn't support video", "VAST is deprecated"]
    answer: 1
    why: "Stitching avoids per-device source switches at break time (a thundering herd of ad requests), works on every device and survives ad blockers."
  - q: "Which ad quartile events does VAST define for tracking?"
    options: ["start, firstQuartile, midpoint, thirdQuartile, complete", "load, play, stop", "pre, mid, post", "impression only"]
    answer: 0
    why: "Players (or SDKs) fire these tracking URLs; missing them is lost revenue."
sources:
  - { t: "Ad insertion in ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/ad-insertion", k: guide }
  - { t: "HLS in ExoPlayer (interstitials)", u: "https://developer.android.com/media/media3/exoplayer/hls", k: guide }
  - { t: "IMA DAI: ExoPlayer extension", u: "https://developers.google.com/ad-manager/dynamic-ad-insertion/sdk/android/exoplayer-extension", k: vendor }
  - { t: "IMA SDK for Android (client-side)", u: "https://developers.google.com/interactive-media-ads/docs/sdks/android/client-side", k: vendor }
  - { t: "AWS Elemental MediaTailor user guide", u: "https://docs.aws.amazon.com/mediatailor/latest/ug/what-is.html", k: vendor }
  - { t: "IAB VAST", u: "https://iabtechlab.com/standards/vast/", k: spec }
  - { t: "IAB Open Measurement SDK", u: "https://iabtechlab.com/standards/open-measurement-sdk/", k: spec }
  - { t: "How a seamless single player improved Tubi's viewing experience", u: "https://code.tubitv.com/how-a-seamless-play-single-player-improved-the-tubi-viewing-experience-70933bcb68f9", k: fox }
  - { t: "How Fox is using AI and a unified ad server for FOX One (Digiday)", u: "https://digiday.com/future-of-tv/future-of-tv-briefing-how-fox-is-using-ai-and-a-unified-ad-server-to-power-up-fox-one/", k: fox }
---

Ads pay for Fox's streams: Q4 fiscal 2026 advertising revenue rose 78% on the World Cup and Tubi <span class="ev ev--c">Confirmed</span>. A playback bug in an ad break is a revenue bug.

> [!BASICS]
> **Why ads matter here.** Ads pay for most of what Fox streams, and Tubi is entirely ad-funded. An ad that doesn't play, or plays but isn't counted, is lost money.
>
> There are three ways to get an ad in front of a viewer:
>
> - **Client-side (CSAI)**: the app pauses the show, fetches an ad video and plays it, then switches back. Flexible, but ad blockers and slow switches are risks.
> - **Server-side (SSAI)**: a server stitches the ads into the stream itself, so the player sees one continuous video. Smooth, and standard for live sports.
> - **Server-guided (SGAI)**: the stream marks *where* ads go, and the player fills each slot with an ad chosen for that viewer.
>
> Two words you'll meet constantly: **VAST**, the standard file describing one ad (its video and tracking links), and **beacons**, the small "the ad started / reached 50% / finished" messages that prove to advertisers their ad ran.

## Three Ways to Insert an Ad
```dg
canvas 760 330
title "CSAI vs SSAI vs SGAI"
zone c 10 10 240 310 "CSAI (client-side)" a
box c1 30 40 200 46 "App: content URL + ad tag" "" w
box c2 30 110 200 46 "Ads SDK fetches VMAP/VAST" "IMA, Tubi's SDK" a
box c3 30 180 200 46 "Player switches sources" "content ⇄ ad URLs" a
box c4 30 250 200 46 "SDK fires beacons" "" a
arrow c1 c2
arrow c2 c3
arrow c3 c4
zone s 260 10 240 310 "SSAI (server-side)" g
box s1 280 40 200 46 "Server stitches ads" "MediaTailor, Yospace" g
box s2 280 110 200 46 "Player gets ONE stream" "ads are just segments" g
box s3 280 180 200 46 "Markers say where ads are" "DATERANGE · SCTE-35 · ID3" g
box s4 280 250 200 46 "Server or client beacons" "" g
arrow s1 s2
arrow s2 s3
arrow s3 s4
zone g 510 10 240 310 "SGAI (server-guided)" b
box g1 530 40 200 46 "One shared manifest" "with ad slots marked" b
box g2 530 110 200 46 "Player fetches the ad" "at playback time" b
box g3 530 180 200 46 "Ads play as interstitials" "HLS interstitials" b
box g4 530 250 200 46 "Player fires beacons" "" b
arrow g1 g2
arrow g2 g3
arrow g3 g4
```

| | CSAI | SSAI / DAI | SGAI |
|---|---|---|---|
| Who joins ad and content | The client | The server (manifest manipulation) | Server marks slots, client fetches ads |
| Player sees | Two sources, switches between them | One continuous stream | One manifest + separate ad assets |
| Personalisation | Per device | Per session (personalised manifests) | Per device, with cacheable content manifest |
| Ad blockers | Can block ad requests | Hard to block | Can block |
| Live at scale | Risky: millions of synchronized ad requests and source switches | **The standard for live sports** | Emerging |
| At Fox | Tubi VOD (its own ads SDK) <span class="ev ev--c">Confirmed</span> | Fox live streams ("ads are part of the Fox stream"); FOX One added SSAI <span class="ev ev--c">Confirmed</span> | Watch this space |

> [!FOX]
> Fox runs both models: **server-side** for Fox's live streams (Super Bowl LIX ads "were part of the Fox stream", MediaTailor for FOX One, Yospace on the tech page) and **client-side** in Tubi's VOD player. Fox is consolidating ad tech around **AdRise**, Tubi's ad platform (ad server: *Rainmaker*), and extending it into FOX One, alongside DAI/SSAI integrations in a FreeWheel ecosystem <span class="ev ev--r">Reported</span>. Which SSAI path the Android player handles today is a week-one question.

## Ad Tags: VMAP and VAST
Both are **IAB** (Interactive Advertising Bureau) XML standards. An **ad tag** is a URL that returns them.

<div class="fx-annot" data-fx="annot">
<p class="fx-title">VMAP: the schedule</p>
<pre class="an"><span data-n="VMAP describes <b>when</b> ad breaks happen in a piece of content.">&lt;vmap:VMAP version="1.0"&gt;</span>
  <span data-n="timeOffset=&quot;start&quot; is a <b>pre-roll</b>: plays before content.">&lt;vmap:AdBreak timeOffset="start" breakType="linear" breakId="preroll"&gt;</span>
    <span data-n="Each break points at an ad source, usually a VAST URL (or inline VAST).">&lt;vmap:AdSource&gt;&lt;vmap:AdTagURI&gt;https://ads.example.com/vast?pos=pre&lt;/vmap:AdTagURI&gt;&lt;/vmap:AdSource&gt;</span>
  &lt;/vmap:AdBreak&gt;
  <span data-n="A <b>mid-roll</b> at 00:00:15 into content. The course's sample tag has mid-rolls at 15 s, which is why ads interrupt quickly in the demo.">&lt;vmap:AdBreak timeOffset="00:00:15.000" breakType="linear" breakId="midroll-1"&gt;</span>
    &lt;vmap:AdSource&gt;&lt;vmap:AdTagURI&gt;https://ads.example.com/vast?pos=mid1&lt;/vmap:AdTagURI&gt;&lt;/vmap:AdSource&gt;
  &lt;/vmap:AdBreak&gt;
  <span data-n="timeOffset=&quot;end&quot; is a <b>post-roll</b>. ExoPlayer marks its ad group time as C.TIME_END_OF_SOURCE.">&lt;vmap:AdBreak timeOffset="end" breakType="linear" breakId="postroll"&gt;</span>
    &lt;vmap:AdSource&gt;&lt;vmap:AdTagURI&gt;https://ads.example.com/vast?pos=post&lt;/vmap:AdTagURI&gt;&lt;/vmap:AdSource&gt;
  &lt;/vmap:AdBreak&gt;
&lt;/vmap:VMAP&gt;</pre>
</div>

<div class="fx-annot" data-fx="annot">
<p class="fx-title">VAST: one ad</p>
<pre class="an">&lt;VAST version="4.2"&gt;
  &lt;Ad id="a-123"&gt;&lt;InLine&gt;
    <span data-n="Fired when the ad starts to render. Advertisers pay per impression, so this beacon is money.">&lt;Impression&gt;https://track.example.com/imp?ad=a-123&lt;/Impression&gt;</span>
    &lt;Creatives&gt;&lt;Creative&gt;&lt;Linear&gt;
      <span data-n="Ad length: 15 seconds.">&lt;Duration&gt;00:00:15&lt;/Duration&gt;</span>
      &lt;TrackingEvents&gt;
        <span data-n="<b>Quartile beacons</b>: start, firstQuartile (25%), midpoint (50%), thirdQuartile (75%), complete. The SDK or your player must fire each one at the right moment.">&lt;Tracking event="start"&gt;https://track…/start&lt;/Tracking&gt;</span>
        &lt;Tracking event="firstQuartile"&gt;https://track…/q1&lt;/Tracking&gt;
        &lt;Tracking event="midpoint"&gt;https://track…/mid&lt;/Tracking&gt;
        &lt;Tracking event="thirdQuartile"&gt;https://track…/q3&lt;/Tracking&gt;
        &lt;Tracking event="complete"&gt;https://track…/complete&lt;/Tracking&gt;
      &lt;/TrackingEvents&gt;
      <span data-n="Where the user goes on 'Learn more', and the click-tracking beacon.">&lt;VideoClicks&gt;&lt;ClickThrough&gt;https://brand.example.com&lt;/ClickThrough&gt;&lt;/VideoClicks&gt;</span>
      &lt;MediaFiles&gt;
        <span data-n="The actual ad video. In CSAI the player plays this URL directly; there may be several renditions, or an HLS/DASH stream. In SSAI the server transcodes it to match the content ladder.">&lt;MediaFile delivery="streaming" type="application/x-mpegURL" width="1920" height="1080"&gt;https://cdn.example.com/ad/a-123.m3u8&lt;/MediaFile&gt;</span>
      &lt;/MediaFiles&gt;
    &lt;/Linear&gt;&lt;/Creative&gt;&lt;/Creatives&gt;
  &lt;/InLine&gt;&lt;/Ad&gt;
&lt;/VAST&gt;</pre>
</div>

A group of ads in one break is an **ad pod** ("Ad 1 of 3").

## VAST Versions, Wrappers and Errors
VAST has evolved with the industry. **VAST 4.3** (put out for public comment in Sept 2022) is the latest IAB Tech Lab release; **4.2** (June 2019) is still what many SDKs and ad servers target. What each step added, and why a player engineer cares:

| Version | Added | Player impact |
|---|---|---|
| VAST 2.0 (2008) | InLine and Wrapper ads; linear, non-linear (overlay) and companion ads; impression and tracking events | The baseline every SDK supports |
| VAST 3.0 (2012) | **Ad pods** (sequenced ads), **skippable** linear ads (`skipoffset`), **Icons** (AdChoices), a much fuller list of **error codes** | "Ad 1 of 3", skip buttons, error reporting |
| VAST 4.0 (2016) | Built with **SSAI** in mind: **mezzanine** file (high-quality master that SSAI servers transcode), **Universal Ad ID**, interactive code separated from the media file (`InteractiveCreativeFile`), `ViewableImpression`, a verification node; **VPAID** deprecation begins | SSAI vendors (MediaTailor) transcode from the mezzanine |
| VAST 4.1 (2018) | Audio ads merged in (DAAST retired), **Open Measurement** through `AdVerifications`, `ClosedCaptionFiles`, ad-request macros; `[CONTENTPLAYHEAD]` deprecated in favour of `[ADPLAYHEAD]`; guidance on headers and beacons for SSAI | OM SDK integration; correct beacon ownership in SSAI |
| VAST 4.2 (June 2019) | Maintenance: macro and measurement clarifications; **SIMID** replaces VPAID for interactivity | — |
| VAST 4.3 (2022) | CTV "are you still there?" viewer-activity signal; earlier access to creative assets | Fewer ads served to an empty room |

Other vocabulary you'll see in ad-tech tickets:
- **Inline vs Wrapper:** an *Inline* ad contains the creative; a *Wrapper* points to another VAST URL (ad networks chain them). Long wrapper chains slow ad loading: IMA's `setVastLoadTimeout` and max-redirects settings exist for this.
- **Macros:** placeholders the player or SDK fills before calling a URL, e.g. `[CACHEBUSTING]` (a random 8-digit number), `[TIMESTAMP]` (ISO 8601, VAST 4), `[ERRORCODE]`, `[ADPLAYHEAD]`.
- **Linear vs non-linear:** linear ads interrupt content (pre/mid/post-rolls); non-linear overlays run alongside it; companions sit outside the player.

**Error codes.** The player pings the ad's `<Error>` URL with `[ERRORCODE]` filled in; ad-ops dashboards are built on these:

<div class="fx-filter" data-fx="filter" data-placeholder="Filter codes, e.g. 40, wrapper, timeout">

| Code | Meaning | Typical cause |
|---|---|---|
| 100 | XML parsing error | Malformed response |
| 101 | Schema validation error | Missing required elements |
| 102 | Response version not supported | Player can't handle that VAST version |
| 200–203 | Trafficking: wrong ad type, linearity, duration or size | Ad set up for a different player or device |
| 300 | General wrapper error | |
| 301 | Wrapper redirect timeout | A wrapper URL didn't answer in time (IMA default 5 s) |
| 302 | Wrapper limit reached | Too many wrappers or a redirect loop |
| 303 | No ad after one or more wrappers | Empty response at the end of the chain |
| 400 | General linear error | Player can't show the ad |
| 401 | Media file not found | Bad creative URL |
| 402 | Media file download timeout | Slow creative hosting |
| 403 | No supported media file | Every `MediaFile` uses a MIME type the device can't play |
| 405 | Media file display error | Corrupt or mis-labelled creative, CORS |
| 406 | Missing required mezzanine file | VAST 4 SSAI ad without a mezzanine |
| 407 | Mezzanine being transcoded | First request for this creative; it will play later |
| 408 | Ad rejected | |
| 409 | Interactive creative didn't execute | |
| 410 | Verification code didn't execute | OM / verification script failed |
| 500–503 | Non-linear ad errors | Overlay too large, resource missing |
| 600–604 | Companion ad errors | Companion doesn't fit or can't load |
| 900 | Undefined error | |
| 901 | General VPAID error | |

</div>

## Client-Side Ads with IMA
The course uses the **IMA extension** (`media3-exoplayer-ima`), which wraps Google's Interactive Media Ads SDK. Wiring it into the player:

```kotlin
private val imaAdsLoader = ImaAdsLoader.Builder(application)
    .setAdEventListener { event -> processAdEvents(event) }
    .build()

private val exoPlayer = ExoPlayer.Builder(application)
    .setMediaSourceFactory(
        DefaultMediaSourceFactory(application)
            .setLocalAdInsertionComponents({ imaAdsLoader }, /* adViewProvider = */ { null }))
    .build()
    .also { imaAdsLoader.setPlayer(it) }

// Content + ad tag on the MediaItem
exoPlayer.setMediaItem(MediaItem.Builder()
    .setUri(streamUrl)
    .setAdsConfiguration(MediaItem.AdsConfiguration.Builder(adTagUrl.toUri()).build())
    .build())
```

Internally `DefaultMediaSourceFactory` wraps your content source in an **`AdsMediaSource`**, which asks the `AdsLoader` for ad positions and splices ads into the timeline. The course passes `{ null }` as the `AdViewProvider` because it draws its own UI; with `PlayerView`, pass the view (it implements `AdViewProvider` and registers overlays).

The course turns IMA events into UI:

```kotlin
private fun processAdEvents(event: AdEvent) {
    when (event.type) {
        AdEvent.AdEventType.AD_PROGRESS -> event.ad?.adPodInfo?.let { pod ->
            showAdBreak(AdBreak(adIndexInGroup = pod.adPosition,   // 1-based
                                totalAdsInGroup = pod.totalAds,
                                playbackPositionInMs = exoPlayer.currentPosition,  // position in the AD
                                durationInMs = exoPlayer.duration))
        }
        AdEvent.AdEventType.COMPLETED -> if (isLastAdInPod()) hideAdBreak()
        else -> {}
    }
}
```

Other useful player-side signals: `player.isPlayingAd`, `currentAdGroupIndex`, `currentAdIndexInAdGroup`, and `onPositionDiscontinuity` with `DISCONTINUITY_REASON_AUTO_TRANSITION` at ad/content boundaries.

### A mid-roll, moment by moment
Here is what happens around a client-side mid-roll scheduled at 15:00 of an episode, so the signals above have a place to live:

1. **Before playback:** the `ImaAdsLoader` requests the ad tag. The VMAP response says there are breaks at the start, at 15:00 and at the end. `AdsMediaSource` turns these into **ad groups** on the timeline, so the seek bar can show markers before any ad has loaded.
2. **About 14:50:** the SDK requests the VAST for the 15:00 break, so the ad's media is ready in time. The player starts buffering the ad's first segments alongside the content.
3. **15:00:00:** the player switches to the ad inside the *same* player. You get `onPositionDiscontinuity(…, DISCONTINUITY_REASON_AUTO_TRANSITION)`, `isPlayingAd` becomes true, and `currentPosition` now counts from 0 inside the ad, while `contentPosition` stays at 15:00. IMA fires the **impression** and **start** beacons.
4. **During the ad:** `AD_PROGRESS` events drive "Ad 1 of 2 · 0:12"; the quartile beacons fire at 25%, 50% and 75% of its duration.
5. **End of the ad:** **complete** fires, the next ad in the pod plays (another discontinuity), and after the last one the player returns to content at exactly 15:00 with another discontinuity; `isPlayingAd` becomes false.
6. **The marker turns grey:** the ad group is now marked played, so seeking back over it later doesn't replay it.

**Snapback in one example:** the viewer is at 10:00 and drags the seek bar to 25:00, past the unplayed 15:00 break. By default ExoPlayer plays the **last unplayed ad group before the target** first, then continues at 25:00. The viewer can skip the content, but not the ad.

> [!DOCS]
> Google: call `ImaSdkFactory.initialize()` as early as possible in the app lifecycle to cut ad load time, with the same settings you later give `ImaAdsLoader`. Use the same `setAdsId` on several playlist items to share ad playback state, so ads play only once.

## Ads in Playlists and Third-Party SDKs
What `AdsMediaSource` gives you (and why Google recommends it over hand-switching players): ad metadata through the `Player` API, automatic ad markers in Media3 UI, UI behaviour changes during ads, and **one consistent buffer across ad↔content transitions**, with no second "background player". For seamless resumption, ad positions should sit on **keyframes** of the content.

**Ad state per item.** By default ads are requested, and ad playback state stored, once per combination of **media ID + content URI + ad tag URI**. Repeat an item and its already-played ads are skipped. Give several items the same `setAdsId(…)` to make them **share** ad state (ads play once across all of them):

```kotlin
val config = MediaItem.AdsConfiguration.Builder(adTagUri).setAdsId(adTagUri).build()
player.addMediaItem(MediaItem.Builder().setUri(part1).setAdsConfiguration(config).build())
player.addMediaItem(MediaItem.Builder().setUri(part2).setAdsConfiguration(config).build())
```

**Another ads SDK (like Tubi's).** First check whether it ships an ExoPlayer integration. If not, Google recommends wrapping it in a **custom `AdsLoader`** (with `ImaAdsLoader` as the reference) to keep all of `AdsMediaSource`'s benefits. The quick-and-simple alternative is a playlist of clips:

```kotlin
player.addMediaItem(MediaItem.fromUri(preRollAdUri))
player.addMediaItem(MediaItem.Builder().setUri(contentUri)
    .setClippingConfiguration(MediaItem.ClippingConfiguration.Builder().setEndPositionMs(120_000).build()).build())
player.addMediaItem(MediaItem.fromUri(midRollAdUri))
player.addMediaItem(MediaItem.Builder().setUri(contentUri)
    .setClippingConfiguration(MediaItem.ClippingConfiguration.Builder().setStartPositionMs(120_000).build()).build())
```

It works, but the player doesn't know which items are ads (no `isPlayingAd`, no markers, no snapback): fine for a prototype, not for a production ads stack. The IMA extension also **doesn't play standalone ads** (use the Google Mobile Ads SDK for that), and lets you show **companion ads** in your own view slots via `ImaAdsLoader.Builder.setCompanionAdSlots(…)`.

## Ad Groups on the Timeline
Ad positions live on `Timeline.Period`. The course builds the yellow scrubber markers from them:

```kotlin
private fun buildAdGroups(): List<AdGroup> {
    val timeline = exoPlayer.currentTimeline
    if (timeline.isEmpty) return emptyList()
    val window = timeline.getWindow(0, Timeline.Window())
    val period = timeline.getPeriod(window.firstPeriodIndex, Timeline.Period())
    return (0 until period.adGroupCount).map { i ->
        val us = period.getAdGroupTimeUs(i)
        val ms = if (us == C.TIME_END_OF_SOURCE) exoPlayer.contentDuration else us / 1000   // post-roll
        AdGroup(timeMs = ms, isPlayed = period.hasPlayedAdGroup(i))
    }
}
// DefaultTimeBar.setAdGroupTimesMs(times, playedFlags, count): yellow = upcoming, grey = played
```

Play with both models. In CSAI, seek past the unplayed mid-roll to see **snapback**:

<div class="fx-box" data-fx="ads"><p class="fx-title">Ad break simulator</p></div>

## Server-Side Ad Insertion
How a manifest-manipulating SSAI service like **AWS MediaTailor** works:

<div class="fx-steps" data-fx="steps">

```dg
canvas 760 280
title "SSAI with MediaTailor"
box pl 20 110 140 56 "Fox player" "ExoPlayer" g
box mt 250 110 150 56 "MediaTailor" "session manifest" a
box org 520 30 220 50 "Origin (MediaPackage)" "content manifest + SCTE-35" b
box ads 520 110 220 50 "Ad decision server" "VAST/VMAP (e.g. Rainmaker, GAM)" a
box tc 520 190 220 50 "Ad transcode" "match content ladder" a
box cdn 250 210 150 50 "CDN" "content + ad segments" b
arrow pl mt "1 GET manifest" g
arrow mt org "2 fetch" b fs=-25 from=r to=l
arrow mt ads "3 which ads?" a ts=3
arrow ads tc "4 creatives" a
arrow cdn pl "6 segments" b from=l to=b
arrow mt cdn "5 personalised manifest" a
```

<ol>
<li data-on="pl mt pl-mt">The player requests a <strong>session manifest</strong> from MediaTailor instead of the origin. Each viewer (or group of viewers) gets a personalised manifest.</li>
<li data-on="mt org mt-org">MediaTailor fetches the <strong>content manifest</strong> from the origin. Ad break opportunities are marked with <strong>SCTE-35</strong> cues (in HLS as <code>#EXT-X-CUE-OUT</code>/<code>DATERANGE</code>, in DASH as <code>EventStream</code>).</li>
<li data-on="ads mt-ads">At each break it asks the <strong>ad decision server</strong> (VAST/VMAP) which ads this viewer should see.</li>
<li data-on="tc ads-tc">Creatives are <strong>transcoded</strong> to match the content's ladder and codecs, so the player can switch seamlessly (and keyframes line up).</li>
<li data-on="cdn mt-cdn">MediaTailor <strong>rewrites the manifest</strong>: content segments, then ad segments (often after an <code>#EXT-X-DISCONTINUITY</code>), then content again.</li>
<li data-on="cdn pl cdn-pl">The player downloads everything from the CDN as one stream. Beacons are sent either by the server (server-side reporting) or by the client using tracking metadata (client-side reporting).</li>
</ol>
</div>

### What the player actually receives
It helps to see the manifests. Here is an illustrative live HLS media playlist from the origin with a 30-second break signalled, and the same window after an SSAI server has stitched two 15-second ads into it:

```text
# From the origin (what MediaTailor reads)        # After stitching (what the player gets)
#EXTINF:2.0,                                       #EXTINF:2.0,
game/seg1000.ts                                    game/seg1000.ts
#EXT-X-CUE-OUT:30                                  #EXT-X-DISCONTINUITY
#EXTINF:2.0,                                       #EXTINF:2.0,
game/seg1001.ts   (slate / local ad)               ads/brandA/seg0.ts
#EXTINF:2.0,                                       … (7 more 2 s ad-A segments, 15 s total)
game/seg1002.ts                                    #EXT-X-DISCONTINUITY
…                                                  #EXTINF:2.0,
#EXT-X-CUE-IN                                      ads/brandB/seg0.ts
#EXTINF:2.0,                                       … (ad-B segments, 15 s total)
game/seg1016.ts                                    #EXT-X-DISCONTINUITY
                                                   #EXTINF:2.0,
                                                   game/seg1016.ts
```

On the left, the break is a stretch of the broadcast (a slate or the network's own ad) between the cue markers. On the right, those segments are replaced by ad segments chosen for this viewer, with a **discontinuity** at each join because the ad was encoded separately and its timestamps start from zero. To the player it's one continuous playlist: there is no "ad" object at all unless something (markers, the tracking URL, a vendor SDK) tells it which seconds were ads. That is the whole reason the next list exists.

What SSAI means for **your player code**:

- **Know where ads are** from markers: `onMetadata` (ID3, EMSG), `Timeline` periods (multi-period DASH), DATERANGE tags, or the vendor SDK's API. ExoPlayer's HLS doesn't parse SCTE-35 itself.
- **Enforce ad rules yourself**: no seeking through an unplayed ad (snapback), hide or lock the scrubber during ads, show "Ad 1 of 3".
- **Fire beacons accurately** if client-side reporting is used: quartiles timed against the *stitched* timeline.
- **Handle discontinuities**: ad segments may come from a different encoder; timestamps reset.
- **Captions** must continue across ads and come back after (an FCC issue, Ch. 11).

## A MediaTailor Session, Byte by Byte
FOX One uses MediaTailor. Here's what a player (or the SDK on its behalf) actually does with it, from AWS's documentation:

**1. Initialise a session** with an HTTP `POST` to the playback configuration's session endpoint, passing targeting data:

```json
POST https://<mediatailor-endpoint>/v1/session/<hashed-account-id>/<origin-id>/<asset>.m3u8
{
  "adsParams": { "deviceType": "androidtv", "uid": "xjhhddli-9189901-uic" },
  "origin_access_token": "abc123",
  "reportingMode": "client"
}
```

- `adsParams` keys are forwarded to the ad decision server (Google Ad Manager, FreeWheel, SpringServe, Publica…) through the ADS URL template, e.g. `https://ads.example.com/vast?device=[player_params.deviceType]`.
- Other top-level keys (like an origin access token) are appended as query parameters to **origin** requests.
- Session features such as `overlayAvails`, `availSuppression` and `adSignaling` can be overridden per session.
- Metadata is **fixed for the session**; mid-session changes must come through SCTE-35 in the stream.
- `reportingMode`: `client` (default: the **player** fires beacons) or `server` (MediaTailor fires them). It can't change mid-session.

**2. The response** gives two relative URLs:

```json
{ "manifestUrl": "/v1/master/<id>/<origin>/<asset>.m3u8?aws.sessionId=<session>",
  "trackingUrl": "/v1/tracking/<id>/<origin>/<session>" }
```

The player plays `manifestUrl`. MediaTailor fetches the origin manifest, calls the ADS (VAST/VMAP response), and returns a manifest with **ads transcoded to match the content ladder**. An ad that isn't transcoded yet is **skipped for this request** and sent to MediaConvert for next time (or you supply "preconditioned" ads).

**3. With client-side reporting, poll the tracking URL**: every **target duration** (HLS) or **minimum update period** (DASH) for live; once, after the first media manifest, for VOD. The JSON lists `avails` (ad breaks) → `ads` → `trackingEvents`, each with `eventType` (`impression`, `start`, `firstQuartile`, `midpoint`, `thirdQuartile`, `complete`), `beaconUrls` and `startTimeInSeconds` on the stream timeline, plus `adVerifications` (OM verification scripts) and `companionAds`. Use `NextToken` paging to fetch only new beacons (tokens expire after 24 h; HTTP 400 means start fresh). With **ad ID decoration** enabled, each ad also gets a DATERANGE (HLS) or EventStream (DASH) marker the player can use as a cue instead of blind polling.

**4. Fire beacons from real playback**: impression when the ad starts rendering, quartiles when the playhead crosses each `startTimeInSeconds`. For example, if the tracking response says a 15-second ad starts at 1,200.0 s on the stream timeline, the beacons are due when playback reaches **1,200.0** (impression and start), **1,203.75** (first quartile), **1,207.5** (midpoint), **1,211.25** (third quartile) and **1,215.0** (complete). "Playback reaches" is the key phrase: compare the *playhead*, not the wall clock, so a viewer who pauses at 1,205 doesn't send the midpoint beacon until they resume and actually watch it. Fire each one once (remember which you've sent), and don't send quartiles for parts of an ad the viewer seeked past. Client-side tracking is also what enables ad countdowns, click-through, skippable ads, VAST privacy icons and blocking scrubbing during ads.

**Server-guided mode.** MediaTailor can also do **SGAI**: set the playback configuration's insertion mode to `PLAYER_SELECT`, then request a guided session with `?aws.insertionMode=GUIDED` (or `"insertionMode": "GUIDED"` in the session POST). Ads are referenced as separate playlists (HLS interstitials with asset lists) and the content manifest stays cacheable. There's no `trackingUrl`; with client reporting, beacons arrive in a `TRACKING` section of each asset-list response. Media3 handles asset lists and live interstitials from 1.8 (see below).

## SSAI in Media3
Media3 has two integration paths:

**1. IMA DAI (Google Ad Manager's SSAI)** through `ImaServerSideAdInsertionMediaSource`:

```kotlin
val defaultFactory = DefaultMediaSourceFactory(context)
val adsLoader = ImaServerSideAdInsertionMediaSource.AdsLoader.Builder(context, adViewProvider).build()
val ssaiFactory = ImaServerSideAdInsertionMediaSource.Factory(adsLoader, defaultFactory)
defaultFactory.setServerSideAdInsertionMediaSourceFactory(ssaiFactory)

val player = ExoPlayer.Builder(context).setMediaSourceFactory(defaultFactory).build()
adsLoader.setPlayer(player)

val ssaiUri = ImaServerSideAdInsertionUriBuilder()
    .setAssetKey(assetKey)              // live stream; VOD uses content source + video IDs
    .setFormat(C.CONTENT_TYPE_HLS)
    .build()                            // an "ssai://" URI
player.setMediaItem(MediaItem.fromUri(ssaiUri))
// …later: adsLoader.release()
```

With this, `player.isPlayingAd`, ad-to-content transitions and "skip already-played ads" work like CSAI. The object doing the work is an **`AdPlaybackState`**: a small table attached to the timeline that says, for each ad group, where it sits in the content (its time), how many ads it has, how long each is, and whether each has been played, skipped or failed. Everything ad-aware in Media3 (markers on the seek bar, `isPlayingAd`, snapback, `contentPosition`) reads that table. For SSAI, your integration's job is to keep the table in step with what the stream actually contains. Limitation: one IMA DAI stream per playlist.

**2. Any other SSAI vendor (MediaTailor, Yospace…)**: Google recommends checking for the vendor's ExoPlayer integration first; otherwise build a custom `MediaSource` for `ssai://` URIs that delegates to the general-purpose **`ServerSideAdInsertionMediaSource`**, which wraps the content source and lets you set and update an **`AdPlaybackState`** describing ad groups. Listen to `Player.Listener.onMetadata` for timed markers. That turns stitched ads into first-class ExoPlayer ads (timeline ad groups, `isPlayingAd`).

## HLS Interstitials (SGAI)
**Server-guided ad insertion** marks ad slots in the manifest with `#EXT-X-DATERANGE:CLASS="com.apple.hls.interstitial"` and an `X-ASSET-URI` (or `X-ASSET-LIST`); the player fetches and plays the ad as an interstitial. The content manifest stays identical for everyone (cache-friendly) while ads stay personal. Media3 1.6+ supports it:

```kotlin
val interstitials = HlsInterstitialsAdsLoader(context)
val factory = HlsInterstitialsAdsLoader.AdsMediaSourceFactory(interstitials, playerView, DefaultMediaSourceFactory(context))
val player = ExoPlayer.Builder(context).setMediaSourceFactory(factory).build()
interstitials.setPlayer(player)
player.setMediaItem(MediaItem.Builder()
    .setUri("https://…/content.m3u8")
    .setAdsConfiguration(MediaItem.AdsConfiguration.Builder("hls://interstitials".toUri())
        .setAdsId("ad-tag-0").build())
    .build())
```

Track interstitial playback with a `HlsInterstitialsAdsLoader.Listener` (`onStart`, `onMetadata` for an ad's timed metadata, `onAdCompleted`, `onStop` with the final `AdPlaybackState`; register with `addListener`). One loader can be reused across player instances (one at a time): create it in `onCreate`, release it in `onDestroy`. To avoid replaying ads after the player is rebuilt, save `adsResumptionStates` before releasing (they're bundleable, so they fit in `onSaveInstanceState`) and restore each with `addAdResumptionState` after recreating the player.

> [!WARNING]
> Support has grown release by release: **Media3 1.6** shipped VOD with `X-ASSET-URI`; **1.8** added **live streams** and `X-ASSET-LIST`; **1.10** added `X-PLAYOUT-LIMIT` and fixed `X-SNAP`. Ad resumption state (`getAdsResumptionStates` / `addAdResumptionState`) is still **VOD-only**: live streams are skipped. Some Google guide pages still describe the 1.6 limits, so go by the release notes for the version you ship.

## Beacons, Viewability and Ad UI Rules
- **Beacons are revenue.** Impression and quartile URLs must fire once, at the right time, even if the app is backgrounded mid-ad, the network drops, or the user seeks. Tubi's player has dedicated `adsEventTracker` and `QOSEventTracker` modules <span class="ev ev--c">Confirmed</span>.
- **Open Measurement (OM SDK)** lets third parties (IAS, DoubleVerify, Moat-style vendors) verify that ads were viewable: the OM SDK reads the VAST `<AdVerifications>` node (VAST 4.1+) or Google's `AdVerifications` extension (VAST 2+), runs the vendors' verification scripts and reports through the OMID API. The IMA SDK for Android bundles it. Anything drawn over the ad counts as an **obstruction** and lowers measured viewability, unless registered as a **friendly obstruction**:

| Register as friendly | Never register |
|---|---|
| A fully transparent tap-capture overlay (`FriendlyObstructionPurpose.NOT_VISIBLE`) | Watermarks, logos |
| Transient play/pause/fullscreen/Cast buttons and the seek bar (`VIDEO_CONTROLS`) | Pop-ups, dialogs, permanent buttons |
| A close button (`CLOSE_AD`) | Anything unrelated to video control |

  Register them **before** ad playback starts (reason strings ≤ 50 chars, letters/digits/spaces) and unregister when done. With Media3, return them from `AdViewProvider.getAdOverlayInfos()` as `AdOverlayInfo.Builder(view, AdOverlayInfo.PURPOSE_CONTROLS).setDetailedReason(reason).build()`; `PlayerView` registers its own controls automatically.
- **IMA's own UI** (skip button, "Learn more") **can't be restyled or moved**, per Google's guide.
- **Controls:** `PlayerView` hides transport controls during ads by default (`setControllerHideDuringAds`).
- **Companion ads** (banners beside video) via `setCompanionAdSlots(…)`.

## Lessons from Tubi's Single Player
Tubi's engineering blog is the most detailed public account of ads in a Fox-family Android player <span class="ev ev--c">Confirmed</span>:

- **Before:** release the content player and create a **new player for each ad break** → black screens and buffering at every transition.
- **After:** **one Media3 ExoPlayer instance** that preloads the next item, with ads integrated through a **custom `AdsLoader`** backed by Tubi's own ads SDK (Media3's "third-party ads SDK" pattern). Result: more ad impressions, more viewing time and revenue, fewer ad and content errors.
- **New problem:** on Android TV, switching from **DRM content to a clear ad** raised `ERROR_CODE_DECODER_INIT_FAILED` (**4001**): the secure decoder hadn't been released when a new one was requested. Fix: a custom `MediaCodecAdapter.Factory` and `RenderersFactory` that **retry codec creation with a longer sleep** (Ch. 10 explains why).
- **Edge cases:** a brief rebuffer when an ad break lands on a **non-keyframe**; a frozen frame at cue points with `.srt` subtitles (fixed with `experimentalUseProgressiveMediaSourceForSubtitles`); subtitles disappearing when one cue's start equals the previous cue's end (fixed by adding 1 µs).

> [!TIP]
> Media3's DRM guide offers another tool for the DRM↔clear switch: `DrmConfiguration.Builder.setForceSessionsForAudioAndVideoTracks(true)` uses placeholder DRM sessions so **clear content reuses the same (secure) decoders** as encrypted content. It's the first thing to try before retries.
