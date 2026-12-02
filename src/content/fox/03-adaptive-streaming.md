---
title: "HLS, DASH and Adaptive Bitrate"
tagline: "Read manifests like the player does, and watch ExoPlayer's ABR pick a rendition as the network changes."
order: 3
stage: 1
track: Course + beyond
minutes: 33
topics:
  - "Progressive vs Adaptive"
  - "Reading an HLS Playlist"
  - "HLS Tag Reference"
  - "Reading a DASH Manifest"
  - "DASH Element Reference"
  - "Segments, CMAF and Byte Ranges"
  - "What ExoPlayer Supports per Protocol"
  - "Creating Sources and Reading Manifests in Code"
  - "How ExoPlayer's ABR Decides"
  - "Track Overrides and Unsupported Tracks"
  - "HLS Options That Bite"
  - "Composing Media Sources"
  - "ABR Algorithms Beyond ExoPlayer's Default"
optional: ["Composing Media Sources", "ABR Algorithms Beyond ExoPlayer's Default"]
quiz:
  - q: "A multivariant HLS playlist offers 0.8, 1.8, 3 and 5 Mbps. The bandwidth estimate is 3 Mbps. With ExoPlayer's default 0.7 bandwidth fraction, which rendition can it pick?"
    options: ["5 Mbps", "3 Mbps", "1.8 Mbps", "0.8 Mbps"]
    answer: 2
    why: "It budgets 3 × 0.7 = 2.1 Mbps, so the highest rendition under that is 1.8 Mbps."
  - q: "In a DASH MPD, what groups the different-quality versions of the same video?"
    options: ["Period", "AdaptationSet", "SegmentTimeline", "BaseURL"]
    answer: 1
    why: "An AdaptationSet holds interchangeable Representations (renditions) of one content type."
  - q: "What is the Representation 'bandwidth' attribute measured in?"
    options: ["Bytes per second", "Bits per second", "Kilobytes per segment", "Frames per second"]
    answer: 1
    why: "Bits per second, like HLS BANDWIDTH."
  - q: "Why might muxed CEA-608 captions not appear in an HLS stream with default ExoPlayer settings?"
    options: ["ExoPlayer can't render 608", "Chunkless preparation only reads the multivariant playlist, which didn't declare the CLOSED-CAPTIONS", "Captions need DRM", "The CDN strips them"]
    answer: 1
    why: "Chunkless preparation is on by default. Declare #EXT-X-MEDIA:TYPE=CLOSED-CAPTIONS, or disable it at the cost of startup time."
  - q: "When the user picks '720p' in a quality menu, what is the app doing in Media3 terms?"
    options: ["Changing the LoadControl", "Setting a TrackSelectionOverride, which disables ABR for that track type", "Creating a new MediaSource", "Lowering the bandwidth estimate"]
    answer: 1
    why: "A track override pins the selection; ABR is bypassed until the override is cleared."
sources:
  - { t: "HLS in ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/hls", k: guide }
  - { t: "DASH in ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/dash", k: guide }
  - { t: "Media sources", u: "https://developer.android.com/media/media3/exoplayer/media-sources", k: guide }
  - { t: "Track selection", u: "https://developer.android.com/media/media3/exoplayer/track-selection", k: guide }
  - { t: "RFC 8216: HTTP Live Streaming", u: "https://datatracker.ietf.org/doc/html/rfc8216", k: spec }
  - { t: "DASH-IF interoperability guidelines", u: "https://dashif.org/guidelines/", k: spec }
  - { t: "Apple HLS example streams", u: "https://developer.apple.com/streaming/examples/", k: tool }
  - { t: "Mux: adaptive bitrate streaming", u: "https://www.mux.com/articles/abr-adaptive-bitrate", k: vendor }
  - { t: "Common Media Client Data (CMCD) in ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/cmcd", k: guide }
---

Fox's posting lists **HLS and DASH** next to ExoPlayer, and the Staff postings name **ABR algorithms** as a core skill <span class="ev ev--c">Confirmed</span>. This chapter is the one to know cold.

> [!BASICS]
> **The problem.** Your network speed keeps changing: strong Wi-Fi at home, weak 4G on a train. If a video came at one fixed quality, it would either look bad on fast connections or freeze on slow ones.
>
> **The solution: adaptive streaming.** The video is prepared at several qualities (say 360p, 720p, 1080p, 4K), and each version is chopped into small pieces of a few seconds. A text file called the **manifest** lists every version and every piece. The player reads the manifest, then picks the next piece's quality based on how fast the last pieces downloaded. If the network slows, the next piece comes from a lower quality; the picture gets softer but never stops.
>
> Analogy: a car with automatic gears. The road (network) changes, and the gearbox (the player's **ABR** logic) shifts up or down every few seconds so the engine never stalls.
>
> - **HLS** (from Apple) and **DASH** (an international standard) are the two ways of writing manifests and pieces. Fox uses both.
> - A **segment** is one piece; a **rendition** is one quality version; the full set of renditions is the **ladder**.

## Progressive vs Adaptive
ExoPlayer chooses a `MediaSource` from the URL or MIME type:

| Type | Format | MediaSource | Module | How it streams |
|---|---|---|---|---|
| **Adaptive** | DASH (`.mpd`) | `DashMediaSource` | `media3-exoplayer-dash` | Many renditions, switch per segment |
| **Adaptive** | HLS (`.m3u8`) | `HlsMediaSource` | `media3-exoplayer-hls` | Many renditions, switch per segment |
| **Adaptive** | SmoothStreaming (`.ism`, `.isml`) | `SsMediaSource` | `media3-exoplayer-smoothstreaming` | Legacy Microsoft format |
| **Progressive** | MP4, MKV, WebM, MP3… | `ProgressiveMediaSource` | core | One file, one quality |

Progressive is fine for a short clip. Everything Fox streams live is adaptive: the same content is encoded at several bitrates (the **ladder**), cut into **segments** of a few seconds, and described by a **manifest**. The player picks a rendition segment by segment as the network changes. `DefaultMediaSourceFactory` builds the right source for you as long as the module is on the classpath.

> [!COURSE]
> The course app depends on `media3-exoplayer`, `-dash`, `-hls`, `-ima` and `media3-ui`. Its demo stream is the DASH version of *Tears of Steel* at `storage.googleapis.com/wvmedia/clear/h264/tears/tears.mpd`.

## Reading an HLS Playlist
HLS has two levels. The **multivariant playlist** (formerly "master") lists renditions; each **media playlist** lists segments.

<div class="fx-annot" data-fx="annot">
<p class="fx-title">Multivariant playlist, annotated</p>
<pre class="an"><span data-n="Every HLS playlist starts with this tag.">#EXTM3U</span>
<span data-n="Lets the player assume each segment starts with a keyframe and can be decoded on its own, which makes switching renditions cleaner.">#EXT-X-INDEPENDENT-SEGMENTS</span>
<span data-n="An <b>alternate audio rendition</b>. GROUP-ID ties it to video variants; DEFAULT/AUTOSELECT drive what plays first. Language tracks show up in onTracksChanged as audio groups.">#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="English",LANGUAGE="en",DEFAULT=YES,AUTOSELECT=YES,URI="audio/en.m3u8"</span>
<span data-n="Declares <b>CEA-608 captions muxed inside the video</b>. Without this line, chunkless preparation (the default) never discovers them. US broadcasts carry 608/708 captions this way.">#EXT-X-MEDIA:TYPE=CLOSED-CAPTIONS,GROUP-ID="cc",NAME="English",LANGUAGE="en",INSTREAM-ID="CC1"</span>
<span data-n="A <b>variant</b> (rendition). BANDWIDTH is peak bits per second, what ABR compares against its estimate. CODECS lets ExoPlayer filter tracks the device can't decode before downloading anything.">#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2",AUDIO="aud",CLOSED-CAPTIONS="cc"</span>
360p/index.m3u8
<span data-n="Same content, more bits. 1.8 Mbps at 960x540.">#EXT-X-STREAM-INF:BANDWIDTH=1800000,RESOLUTION=960x540,CODECS="avc1.4d401f,mp4a.40.2",AUDIO="aud",CLOSED-CAPTIONS="cc"</span>
540p/index.m3u8
<span data-n="3 Mbps 720p. On a 3 Mbps estimate ExoPlayer budgets only 3 × 0.7 = 2.1 Mbps, so it would NOT pick this one.">#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2",AUDIO="aud",CLOSED-CAPTIONS="cc"</span>
720p/index.m3u8
<span data-n="1080p at 60 fps (FRAME-RATE). High profile (0x64) may be unsupported on some Android devices.">#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1920x1080,FRAME-RATE=59.940,CODECS="avc1.64002a,mp4a.40.2",AUDIO="aud",CLOSED-CAPTIONS="cc"</span>
1080p/index.m3u8
<span data-n="4K HDR in HEVC Main10 (hvc1.2…), with VIDEO-RANGE=PQ marking HDR10. Only devices with a capable decoder AND display get this.">#EXT-X-STREAM-INF:BANDWIDTH=16000000,RESOLUTION=3840x2160,FRAME-RATE=59.940,VIDEO-RANGE=PQ,CODECS="hvc1.2.4.L153.B0,mp4a.40.2",AUDIO="aud"</span>
2160p/index.m3u8</pre>
</div>

<div class="fx-annot" data-fx="annot">
<p class="fx-title">Live media playlist, annotated</p>
<pre class="an"><span data-n="Every playlist starts with this.">#EXTM3U</span>
<span data-n="Max segment duration in seconds. For live, the spec says don't start closer than 3 × target duration from the end, so ~6 s here by default.">#EXT-X-TARGETDURATION:2</span>
<span data-n="Sequence number of the first segment listed. In a live sliding window it keeps increasing as old segments drop off the top.">#EXT-X-MEDIA-SEQUENCE:184520</span>
<span data-n="Counts discontinuities that slid out of the window, so the player can keep timestamps consistent across ad/content switches.">#EXT-X-DISCONTINUITY-SEQUENCE:12</span>
<span data-n="Wall-clock time of the next segment. Google recommends it for live: ExoPlayer uses it to compute the live offset accurately (Ch. 8).">#EXT-X-PROGRAM-DATE-TIME:2026-11-29T20:15:02.000Z</span>
<span data-n="One segment: 2.002 seconds long.">#EXTINF:2.002,</span>
seg184520.m4s
#EXTINF:2.002,
seg184521.m4s
<span data-n="An <b>ad break marker</b>. SSAI systems signal breaks with DATERANGE (often carrying SCTE-35 data). HLS interstitials use CLASS=&quot;com.apple.hls.interstitial&quot; (Ch. 9).">#EXT-X-DATERANGE:ID="break-7",START-DATE="2026-11-29T20:15:06.004Z",PLANNED-DURATION=30.0</span>
<span data-n="Timestamps reset here (e.g. a stitched ad from a different encoder). The player must reset its decoder timeline.">#EXT-X-DISCONTINUITY</span>
#EXTINF:2.000,
ad-break-7/seg0.m4s</pre>
</div>

There's no `#EXT-X-ENDLIST` in a live playlist: the player keeps reloading it to discover new segments. VOD playlists end with `#EXT-X-ENDLIST`.

### Watching a live playlist move
A live media playlist is a **sliding window**: every few seconds the packager adds a new segment at the bottom and drops the oldest from the top. Here is what the player sees across two reloads of the playlist above (target duration 2 s, a five-segment window for brevity):

| Reload | `MEDIA-SEQUENCE` | Segments listed | What the player does |
|---|---|---|---|
| 20:15:02 | 184520 | 184520 → 184524 | First load: starts about three target durations (≈6 s) back from the newest segment, so it begins at **184522** (the last three segments, 184522–184524, are its starting buffer) |
| 20:15:04 | 184521 | 184521 → 184525 | 184520 has slid off the top; **184525** is new. The player only downloads segments it hasn't seen, so it fetches 184525 next |
| 20:15:06 | 184522 | 184522 → 184526 | Same again: one segment out, one in |

Three consequences that show up as real bugs:

- The player must **reload on time**. If it reloads too slowly (a slow network, a paused app), the segment it wanted may already have slid off the top. ExoPlayer then throws `BehindLiveWindowException` (Ch. 8, Ch. 15).
- `MEDIA-SEQUENCE` is the glue: the player matches segments across reloads by sequence number, not by file name.
- The **window length** is how far back a viewer can seek (the DVR window). A five-segment window of 2-second segments is only 10 seconds; services that offer "start over" keep hours.

## HLS Tag Reference
The tags you'll actually meet, from RFC 8216 and Apple's low-latency extensions:

<div class="fx-filter" data-fx="filter" data-placeholder="Filter tags, e.g. KEY, PART, live">

| Tag / attribute | Where | Meaning |
|---|---|---|
| `#EXTM3U` | All | Playlist header |
| `#EXT-X-VERSION` | All | Protocol compatibility version (features like fMP4 need ≥ 6/7) |
| `#EXT-X-INDEPENDENT-SEGMENTS` | Multivariant / media | Every segment decodes on its own (starts with a keyframe) |
| `#EXT-X-STREAM-INF` | Multivariant | A variant: `BANDWIDTH` (peak bps), `AVERAGE-BANDWIDTH`, `RESOLUTION`, `FRAME-RATE`, `CODECS`, `VIDEO-RANGE` (SDR/PQ/HLG), `HDCP-LEVEL`, `AUDIO`/`SUBTITLES`/`CLOSED-CAPTIONS` group IDs |
| `#EXT-X-MEDIA` | Multivariant | Alternate rendition: `TYPE` (AUDIO, SUBTITLES, CLOSED-CAPTIONS, VIDEO), `GROUP-ID`, `LANGUAGE`, `NAME`, `DEFAULT`, `AUTOSELECT`, `FORCED`, `CHARACTERISTICS` (e.g. `public.accessibility.describes-video`), `CHANNELS`, `URI`, `INSTREAM-ID` |
| `#EXT-X-I-FRAME-STREAM-INF` | Multivariant | Keyframe-only playlist for trick play / thumbnails |
| `#EXT-X-SESSION-KEY` | Multivariant | DRM key info up front so the license can be fetched early |
| `#EXT-X-CONTENT-STEERING` + `PATHWAY-ID` | Multivariant | Content steering: a `SERVER-URI` that tells players which pathway (CDN) to use; variants are grouped by `PATHWAY-ID`. Supported from Media3 1.11, with pathway cloning |
| `#EXT-X-TARGETDURATION` | Media | Max segment duration (s); drives live reload interval and default hold-back |
| `#EXT-X-MEDIA-SEQUENCE` | Media | Sequence number of the first listed segment |
| `#EXT-X-DISCONTINUITY-SEQUENCE` | Media | How many discontinuities slid out of the window |
| `#EXT-X-PLAYLIST-TYPE` | Media | `VOD` (never changes) or `EVENT` (only appends: start-over possible) |
| `#EXT-X-ENDLIST` | Media | No more segments: the stream is VOD or the event has ended |
| `#EXTINF` | Media | Duration (and title) of the next segment |
| `#EXT-X-BYTERANGE` | Media | Segment is a byte range of a larger file |
| `#EXT-X-MAP` | Media | Initialization segment for fMP4 (the `moov`) |
| `#EXT-X-KEY` | Media | Encryption: `METHOD` (AES-128, SAMPLE-AES, SAMPLE-AES-CTR), `URI`, `KEYFORMAT` (Widevine/PlayReady/FairPlay), `IV` |
| `#EXT-X-PROGRAM-DATE-TIME` | Media | Wall-clock time of the next segment (live offset, SSAI timing) |
| `#EXT-X-DATERANGE` | Media | Timed metadata over a date range: ad breaks (`SCTE35-OUT/IN`), interstitials (`CLASS="com.apple.hls.interstitial"`) |
| `#EXT-X-DISCONTINUITY` | Media | Timestamps/encoding change at the next segment |
| `#EXT-X-GAP` | Media | Segment intentionally missing (encoder failover): skip it |
| `#EXT-X-START` | Either | Preferred start offset (`TIME-OFFSET`) |
| `#EXT-X-SERVER-CONTROL` | Media (LL) | `CAN-BLOCK-RELOAD`, `CAN-SKIP-UNTIL`, `HOLD-BACK`, `PART-HOLD-BACK` |
| `#EXT-X-PART-INF` / `#EXT-X-PART` | Media (LL) | Partial-segment target duration / one partial segment |
| `#EXT-X-PRELOAD-HINT` | Media (LL) | The next part to request before it exists |
| `#EXT-X-RENDITION-REPORT` | Media (LL) | Latest sequence/part of other renditions (fast switching) |
| `#EXT-X-SKIP` | Media (LL) | Delta update: N older segments skipped |

</div>

## Reading a DASH Manifest
DASH puts everything in one XML file, the **MPD**. Its hierarchy is Period → AdaptationSet → Representation.

<div class="fx-annot" data-fx="annot">
<p class="fx-title">DASH MPD (Tears of Steel style), annotated</p>
<pre class="an"><span data-n="type=&quot;static&quot; is VOD; live streams use type=&quot;dynamic&quot; with availabilityStartTime and a timeShiftBufferDepth (the DVR window).">&lt;MPD type="static" mediaPresentationDuration="PT12M14S" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011"&gt;</span>
  <span data-n="A Period is a stretch of the timeline. SSAI often places each ad in its own Period, which ExoPlayer exposes as separate Timeline periods.">&lt;Period&gt;</span>
    <span data-n="The <b>video AdaptationSet</b>: a group of interchangeable renditions. ABR switches only within one AdaptationSet.">&lt;AdaptationSet contentType="video" mimeType="video/mp4" segmentAlignment="true"&gt;</span>
      <span data-n="DRM signalling. For protected content each AdaptationSet carries ContentProtection elements with the scheme UUID and a PSSH box (Ch. 10).">&lt;ContentProtection schemeIdUri="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"/&gt;</span>
      <span data-n="One <b>Representation</b> = one rendition. bandwidth is in <b>bits per second</b>. codecs avc1.42c01e = H.264 Baseline 3.0.">&lt;Representation id="1" bandwidth="227000" width="426" height="182" codecs="avc1.42c01e"&gt;</span>
        <span data-n="Where the media file lives (relative to the MPD).">&lt;BaseURL&gt;tears_h264_baseline_240p_800.mp4&lt;/BaseURL&gt;</span>
        <span data-n="On-demand profile: one MP4 file per rendition. indexRange points at the sidx box listing fragment byte offsets, so the player fetches each segment with an HTTP <b>Range</b> request.">&lt;SegmentBase indexRange="694-905"&gt;&lt;Initialization range="0-693"/&gt;&lt;/SegmentBase&gt;</span>
      &lt;/Representation&gt;
      <span data-n="A higher rung: Main profile 3.1, 1280 wide.">&lt;Representation id="3" bandwidth="1000000" width="1280" height="544" codecs="avc1.4d401f"&gt; … &lt;/Representation&gt;</span>
      <span data-n="Top rung: High profile 4.2 (0x64 / 0x2a). Android only guarantees Main, so some devices drop this track.">&lt;Representation id="5" bandwidth="4000000" width="1920" height="818" codecs="avc1.64002a"&gt; … &lt;/Representation&gt;</span>
    &lt;/AdaptationSet&gt;
    <span data-n="The <b>audio AdaptationSet</b>. Different languages usually get separate AdaptationSets with a lang attribute.">&lt;AdaptationSet contentType="audio" mimeType="audio/mp4" lang="en"&gt;</span>
      &lt;Representation id="6" bandwidth="128000" codecs="mp4a.40.2" audioSamplingRate="44100"&gt; … &lt;/Representation&gt;
    &lt;/AdaptationSet&gt;
  &lt;/Period&gt;
&lt;/MPD&gt;</pre>
</div>

Live DASH usually uses `SegmentTemplate` (URL patterns like `seg-$Number$.m4s`) with a `SegmentTimeline`, instead of one file plus byte ranges.

**Worked example: how a live DASH player knows which segment to ask for.** With a template, the MPD doesn't list segment files at all, so the player *calculates* the URL. Suppose:

```xml
<MPD type="dynamic" availabilityStartTime="2026-11-29T20:00:00Z" …>
  <SegmentTemplate media="video/$RepresentationID$/seg-$Number$.m4s"
                   startNumber="1" duration="2" timescale="1"/>
```

At 20:15:06, the stream has been live for 906 seconds. Each segment is 2 seconds, so the newest *complete* segment is number 906 ÷ 2 = 453 (plus `startNumber` − 1 = 453). The player wants to play a few segments behind that (the live offset, Ch. 8), say segment 450, and requests `video/720p/seg-450.m4s`. This is why **clock accuracy matters in DASH**: if the phone's clock is 10 seconds fast, it asks for segments that don't exist yet and gets HTTP 404s. That's what the `UTCTiming` element is for: it tells the player where to fetch the server's time so it can correct its own clock.

| Concept | HLS | DASH |
|---|---|---|
| Manifest | `.m3u8` (multivariant + media playlists) | `.mpd` (one XML) |
| Rendition | `#EXT-X-STREAM-INF` variant | `Representation` |
| Group of renditions | implicit (+ `GROUP-ID` for audio/subs) | `AdaptationSet` |
| Timeline split | `#EXT-X-DISCONTINUITY` | `Period` |
| Live window | sliding playlist | `timeShiftBufferDepth` |
| DRM | `#EXT-X-KEY` / `#EXT-X-SESSION-KEY` | `ContentProtection` + PSSH |
| Ad markers | `#EXT-X-DATERANGE` (SCTE-35), interstitials | `EventStream` (SCTE-35), multi-period |

## DASH Element Reference
<div class="fx-filter" data-fx="filter" data-placeholder="Filter elements, e.g. Segment, live, Role">

| Element / attribute | Meaning |
|---|---|
| `MPD@type` | `static` (VOD) or `dynamic` (live) |
| `MPD@availabilityStartTime` | Wall-clock anchor for live segment availability |
| `MPD@minimumUpdatePeriod` | How often a live player should re-fetch the MPD |
| `MPD@timeShiftBufferDepth` | Length of the live (DVR) window |
| `MPD@suggestedPresentationDelay` | How far behind live to play (a default target offset) |
| `MPD@minBufferTime` | Minimum buffer the packager assumes |
| `UTCTiming` | Where to get accurate server time (clock sync for live) |
| `ServiceDescription` / `Latency` | Target/min/max latency and playback-rate limits for low-latency DASH (ExoPlayer reads these for live config) |
| `Period` | Timeline section; SSAI often uses one Period per ad. Multi-period is supported |
| `EventStream` / `emsg` (in-band) | Timed events, e.g. SCTE-35 ad markers; surfaced via `onMetadata` |
| `AdaptationSet` | Interchangeable tracks of one type; `lang`, `contentType`, `mimeType`, `segmentAlignment` |
| `Role` | `main`, `alternate`, `commentary`, `caption`, `subtitle`, `description`… → `Format.roleFlags` |
| `Accessibility` | Accessibility signalling, incl. CEA-608/708 channels in fMP4 |
| `Label` | Human-readable track name → `Format.label` |
| `EssentialProperty` / `SupplementalProperty` | Extra semantics (e.g. trick-play tracks, adaptation-set switching) |
| `ContentProtection` | DRM scheme UUID, default KID and PSSH |
| `Representation` | One rendition: `bandwidth` (bps), `width`, `height`, `frameRate`, `codecs` |
| `BaseURL` | Where segments live; several BaseURLs = alternative locations (CDN failover) |
| `SegmentBase` + `indexRange` | One file per rendition; fragments located via the `sidx` index (byte ranges) |
| `SegmentList` | Explicit list of segment URLs |
| `SegmentTemplate` | URL pattern: `$RepresentationID$`, `$Number$`, `$Time$`, `$Bandwidth$` |
| `SegmentTimeline` / `S@t,d,r` | Exact segment start times and durations (with repeats) |

</div>

## Segments, CMAF and Byte Ranges
Segments are typically **2–6 seconds**. Shorter segments mean lower latency and faster ABR reactions, but more requests and less efficient compression (each starts with a keyframe). To feel the trade-off: a 3-hour game cut into **6-second** segments is 1,800 segment requests per viewer for video alone; at **2 seconds** it's 5,400. Multiply by millions of viewers and the CDN request rate triples, even though the total bytes barely change. In return, the player can react to a bandwidth drop within 2 seconds instead of 6, and live latency drops because the player can sit closer to the live edge (it needs a few whole segments in hand). **CMAF** (fragmented MP4 with common rules) lets Fox's packager produce one set of segments that both HLS and DASH manifests point at, halving storage and CDN cache footprint.

The course's 18-step playback sequence (Ch. 4) shows `DashMediaSource` fetching the manifest, then the init segment, then media fragments with **HTTP Range** requests based on `indexRange`. On a live stream, the player also re-fetches the manifest every target duration or so.

> [!TIP]
> **CMCD** (Common Media Client Data, CTA-5004) lets the player tell the CDN about itself on every request: buffer length, bitrate, session ID, whether it's rebuffering. ExoPlayer supports it with `DefaultMediaSourceFactory(context).setCmcdConfigurationFactory(CmcdConfiguration.Factory.DEFAULT)`. Multi-CDN teams like Fox's use it to correlate player QoE with CDN logs.

## What ExoPlayer Supports per Protocol
Straight from Google's supported-formats page, so you know what is and isn't possible before you debug:

| Feature | DASH | HLS | SmoothStreaming |
|---|---|---|---|
| Containers | fMP4, WebM, Matroska (**demuxed only**); **no MPEG-TS** | MPEG-TS, fMP4/CMAF, ADTS (AAC), MP3 | fMP4 (demuxed) |
| Captions / subtitles | TTML, WebVTT (raw or in fMP4); CEA-608/708 in fMP4 with SCTE Accessibility descriptors | CEA-608, CEA-708, WebVTT | TTML in fMP4 |
| Metadata | EMSG | ID3; **SCTE-35 not supported** | |
| DRM | Widevine `cenc` (API 19+), `cbcs` (API 25+); PlayReady SL2000 (Android TV, `cenc`); ClearKey (API 21+) | AES-128; Widevine (API 19+/25+); PlayReady SL2000 (Android TV); **Apple SAMPLE-AES-128 not supported** | PlayReady SL2000 (Android TV) |
| Ads | Multi-period; IMA CSAI + SSAI; **xlink not supported** | IMA CSAI + SSAI; HLS interstitials via `HlsInterstitialsAdsLoader` (VOD and, since Media3 1.8, **live** and `X-ASSET-LIST`) | |
| Live | Regular; **ultra-low-latency CMAF** | Regular; **Apple LL-HLS** (not the community variant); delta updates; blocking reload; blocking preload hints (except open-ended byte ranges) | Regular |
| CMCD | Yes | Yes | Yes |
| Multi-CDN failover | Multiple `BaseURL`s (location fallback) | Content Steering + Pathway Cloning (Media3 1.11+) | |

"Demuxed" means video, audio and text must be in **separate** AdaptationSets (DASH) or renditions; a DASH stream with muxed audio+video won't play.

Progressive files (MP4, M4A, fMP4, WebM, Matroska, MP3, Ogg, WAV, MPEG-TS, MPEG-PS, FLV, ADTS, FLAC, AMR) play directly. FLV can't seek; MP3/ADTS/AMR only seek approximately if you enable `DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true)`. RTSP (live and on-demand, RTP over UDP unicast or TCP-interleaved, H.264/AAC/AC-3) is also supported but irrelevant to Fox.

## Creating Sources and Reading Manifests in Code
Most of the time `MediaItem.fromUri(url)` is enough: `DefaultMediaSourceFactory` infers the type from `.mpd`, `.m3u8` or `.ism`. When the URL has no telltale extension (common with signed CDN URLs or SSAI session URLs), say so:

```kotlin
val item = MediaItem.Builder()
    .setUri(sessionUrl)                       // e.g. https://…/v1/session/abc123
    .setMimeType(MimeTypes.APPLICATION_M3U8)  // or APPLICATION_MPD for DASH
    .build()
```

For protocol-specific options, build the source yourself and pass it with `setMediaSource`:

```kotlin
val http = DefaultHttpDataSource.Factory()
val hls = HlsMediaSource.Factory(http)
    .setAllowChunklessPreparation(true)        // default
    .createMediaSource(MediaItem.fromUri(hlsUri))
val dash = DashMediaSource.Factory(http).createMediaSource(MediaItem.fromUri(dashUri))
player.setMediaSource(hls)   // or setMediaSources(listOf(...)); can mix with addMediaItem()
player.prepare()
```

**Reading the parsed manifest** (e.g. to inspect variants, DATERANGE tags or DASH periods for ad logic):

```kotlin
override fun onTimelineChanged(timeline: Timeline, reason: Int) {
    when (val m = player.currentManifest) {
        is HlsManifest -> m.mediaPlaylist.tags            // raw tags of the current media playlist
            .filter { it.startsWith("#EXT-X-DATERANGE") }.forEach(::handleDateRange)
        is DashManifest -> Log.d("DASH", "periods=${m.periodCount} dynamic=${m.dynamic}")
    }
}
```

`onTimelineChanged` fires once for VOD and on **every manifest refresh** for live, so keep this cheap.

## How ExoPlayer's ABR Decides
ABR is the loop: *measure throughput → estimate bandwidth → pick the best rendition that fits → keep the buffer healthy*. In ExoPlayer, a `BandwidthMeter` (`DefaultBandwidthMeter`) measures each download, and `AdaptiveTrackSelection` (inside `DefaultTrackSelector`) picks a track. Its defaults:

| Parameter | Default | Meaning |
|---|---|---|
| Bandwidth fraction | **0.7** | Only budget 70% of the estimate, leaving headroom |
| Min buffer to switch **up** | **10 s** | Don't move to a higher bitrate until 10 s are buffered |
| Max buffer to switch **down** | **25 s** | With 25 s+ buffered, ride out a dip instead of dropping quality |
| Min buffer to keep after discarding | 25 s | When switching up, keep this much already-buffered lower-quality media |

Play with it. Drop the network mid-stream and watch the buffer absorb the dip before quality falls:

**How the bandwidth estimate is made.** Every time a segment finishes downloading, `DefaultBandwidthMeter` records one sample: *bytes received ÷ time taken*. It doesn't just use the last sample; it keeps a sliding window of recent samples, weighted by size, and takes the **median**. One unusually fast or slow segment barely moves the estimate, which stops quality flapping on a noisy mobile connection. Before any sample exists, it uses an initial guess based on the network type and country.

**Worked example.** Take the multivariant playlist from earlier (0.8, 1.8, 3.0, 6.0 and 16 Mbps variants) on a phone with a 1080p screen:

1. The estimate is **4 Mbps**. The budget is 4 × 0.7 = **2.8 Mbps**. The best variant at or under 2.8 is **1.8 Mbps (540p)**, so that's selected.
2. The network improves and the estimate climbs to **6 Mbps**. Budget: 4.2 Mbps, so 3.0 Mbps (720p) now fits. But the buffer holds only 7 s, below the 10 s needed to switch **up**, so the player stays on 540p for now.
3. A few seconds later the buffer reaches 10 s: it switches up to **720p** at the next segment.
4. The train enters a tunnel and the estimate falls to **1.5 Mbps** (budget 1.05). Only the 0.8 Mbps variant fits. But the buffer holds 28 s, more than the 25 s "max buffer to switch down", so the player **keeps downloading 720p** and lets the buffer absorb the dip. If the buffer drains below 25 s while the estimate is still low, it drops to 360p.

The 4K variant is never considered on this phone at all: it's HEVC Main10 and larger than the screen, so it's filtered out before ABR runs.


<div class="fx-box" data-fx="abr"><p class="fx-title">ABR simulator (simplified ExoPlayer logic)</p></div>

What to notice:

- **Startup** happens at 1 s of buffer (`bufferForPlaybackMs`; 2.5 s before Media3 1.6), always on a low rung because nothing is measured yet. Fox's ~1 s Super Bowl startup took deliberate tuning: start low, start fast.
- **Up-switches wait** for 10 s of buffer: no flapping on a lucky burst.
- **Down-switches are delayed** while the buffer is deep. A sudden drop with 30 s buffered may never rebuffer at all.
- **Rebuffers** happen when the buffer drains before the next segment lands. That's the 0.5% Fox measures.

> [!FOX]
> The Staff video player postings list **ABR algorithms** and **QoE metrics** together <span class="ev ev--c">Confirmed</span>. Bitmovin says Fox tuned ABR "for latency versus quality" on CTV for the Super Bowl <span class="ev ev--r">Reported</span>. Expect your team to tune these parameters per platform and per event type (live sports vs VOD), and to measure the effect in QoE dashboards (Ch. 14).

## Track Overrides and Unsupported Tracks
When a user picks a quality in a menu, you **override** ABR for that track type. The course's `PlayerViewModel` does exactly this:

```kotlin
fun setVideoTrack(track: VideoTrack) {
    val group = videoGroups[track.groupIndex] ?: return
    player.trackSelectionParameters = player.trackSelectionParameters
        .buildUpon()
        .clearOverridesOfType(C.TRACK_TYPE_VIDEO)
        .setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, listOf(track.trackIndex)))
        .build()
}
// "Auto" = clear the override so ABR takes over again
fun setAutoVideo() {
    player.trackSelectionParameters = player.trackSelectionParameters
        .buildUpon().clearOverridesOfType(C.TRACK_TYPE_VIDEO).build()
}
```

What the code is doing, line by line: `trackSelectionParameters` is an immutable settings object, so you never change it in place. `buildUpon()` copies it into a builder; `clearOverridesOfType(C.TRACK_TYPE_VIDEO)` removes any earlier manual video choice; `setOverrideForType(...)` says "for video, use exactly track *N* of this group"; `build()` makes the new settings object; assigning it back to the player triggers a new track selection, which takes effect from the next segment. Leaving the override in place is what turns ABR off for video: the player will stick to that one rendition even if it starts rebuffering, which is why a "manual quality" setting must always offer an **Auto** choice.

Tracks the device can't decode stay in `Tracks` but report `isTrackSupported(i) == false`; hide them from menus. Chapter 7 covers the full `Tracks` and `TrackSelectionParameters` API, including captions and audio languages.

## HLS Options That Bite
A few HLS-specific behaviours from Google's HLS guide that show up in real bugs:

- **Chunkless preparation is on by default.** ExoPlayer prepares from the multivariant playlist alone (fast startup) if `CODECS` are declared. Muxed CEA-608/708 captions **not declared** with `#EXT-X-MEDIA:TYPE=CLOSED-CAPTIONS` won't be found. Fix the playlist, or call `HlsMediaSource.Factory(dataSourceFactory).setAllowChunklessPreparation(false)` and accept slower startup.
- **Supported:** fMP4/CMAF and MPEG-TS, CEA-608/708, WebVTT, ID3, AES-128, Widevine (`cenc` from API 19, `cbcs` from API 25), PlayReady SL2000 on Android TV, delta updates, blocking playlist reload, Apple low-latency HLS, CMCD.
- **Not supported:** **SCTE-35 metadata** in HLS, SAMPLE-AES-128, community LL-HLS. If your SSAI vendor signals breaks only with SCTE-35 in HLS, the SDK or your code must parse markers another way (Ch. 9).
- **Live tips from Google:** use `#EXT-X-PROGRAM-DATE-TIME` and `#EXT-X-DISCONTINUITY-SEQUENCE`, and offer a long live window ("one minute or more is very good").

## Composing Media Sources
Media3 ships wrapper sources for unusual cases. Prefer the simpler API in the right-hand column when it's enough:

| Source | Does | Prefer instead |
|---|---|---|
| `ClippingMediaSource` | Play a time range of another source | `MediaItem.ClippingConfiguration` |
| `FilteringMediaSource` | Expose only some track types | `TrackSelectionParameters` |
| `MergingMediaSource` | Play several sources in parallel (e.g. separate audio) — construct with `adjustPeriodTimeOffsets = true, clipDurations = true` | `MediaItem.SubtitleConfiguration` for side-loaded subtitles |
| `ConcatenatingMediaSource2` | Several sources that should look like **one** item (one `Timeline.Window`) | The playlist API (`addMediaItem`) for separate items |
| `SilenceMediaSource` | Generated silence to fill gaps | |
| `AdsMediaSource` | Client-side ads around content | `MediaItem.AdsConfiguration` (Ch. 9) |
| `ServerSideAdInsertionMediaSource` | Ad metadata on a stitched stream | Vendor integration (Ch. 9) |

You can also implement your own `MediaSource.Factory` and inject it with `ExoPlayer.Builder.setMediaSourceFactory`: its `createMediaSource(MediaItem)` is called for every item added to the playlist, a common hook for SDKs that turn a content ID into a signed URL plus DRM and ads configuration.

## ABR Algorithms Beyond ExoPlayer's Default
ExoPlayer's `AdaptiveTrackSelection` is a **throughput-based** algorithm with buffer guards. The other families you'll hear about:

| Family | Decides by | Strength | Weakness |
|---|---|---|---|
| Throughput-based (ExoPlayer default) | Recent download speed × safety factor | Simple, responsive | Noisy on mobile; one fast burst can overshoot |
| Buffer-based (e.g. BBA, BOLA) | How full the buffer is | Stable quality, fewer switches | Slow to start high; needs a deep buffer (hard in live) |
| Hybrid / model-predictive (MPC, Bitmovin and Shaka variants) | Both, optimising a QoE score | Best average QoE | Complex to tune |

Teams usually keep ExoPlayer's selector and tune it: `AdaptiveTrackSelection.Factory(minDurationForQualityIncreaseMs, maxDurationForQualityDecreaseMs, minDurationToRetainAfterDiscardMs, bandwidthFraction)` passed to `DefaultTrackSelector(context, factory)`, plus a seeded `DefaultBandwidthMeter.Builder(context).setInitialBitrateEstimate(…)` so startup picks a sensible first rung. For live sports, a lower `bandwidthFraction` and shorter up-switch delay trade a little quality for fewer rebuffers; measure the effect in QoE (Ch. 14).
