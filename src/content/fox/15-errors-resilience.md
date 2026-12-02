---
title: "Errors, Retries and Resilience"
tagline: "Every PlaybackException family, how ExoPlayer retries on its own, server-driven retry policy with jitter, multi-CDN failover and the kill switches that saved Fox's biggest nights."
order: 15
stage: 5
track: Beyond the course
minutes: 28
topics:
  - "How Playback Fails"
  - "Inside a PlaybackException"
  - "The Error Code Map"
  - "The Troubleshooting FAQ, Answered"
  - "What ExoPlayer Retries for You"
  - "DefaultLoadErrorHandlingPolicy, Exactly"
  - "Retries Without a Thundering Herd"
  - "Server-Driven Error Handling"
  - "Measuring Errors the Way Users Feel Them"
  - "Multi-CDN and Failover"
  - "Two Super Bowls, Two Architectures"
  - "Kill Switches and Big-Event Mode"
optional: []
quiz:
  - q: "A segment request returns HTTP 503 once. What does ExoPlayer do by default?"
    options: ["Fails playback immediately", "Retries the load (several times, with growing delay) before reporting a fatal error", "Switches app", "Ignores it forever"]
    answer: 1
    why: "DefaultLoadErrorHandlingPolicy retries loadable errors; only after the minimum retry count is exhausted does it fail."
  - q: "Why add jitter to retry delays?"
    options: ["To make tests flaky", "So millions of clients that failed together don't retry at the same instant and knock the backend down again", "To save battery", "Because exponents are slow"]
    answer: 1
    why: "Synchronised retries create load spikes (thundering herd)."
  - q: "Tubi's published client retry defaults are…"
    options: ["10 retries, 100 ms", "3 retries, 1,500 ms base, exponent 2, 7,500 ms cap, 50% jitter", "Infinite retries", "No retries"]
    answer: 1
    why: "Delivered as a versioned client-error-config.json at launch, so they can change without an app release."
  - q: "PlaybackException 2004 means…"
    options: ["Decoder init failed", "Bad HTTP status (e.g. 403, 404, 500)", "DRM license expired", "Behind live window"]
    answer: 1
    why: "ERROR_CODE_IO_BAD_HTTP_STATUS; the cause is an InvalidResponseCodeException with the response code."
  - q: "Fox's 'last resort' for Super Bowl night was…"
    options: ["Disabling the app", "A remote-config fallback that shows only the Super Bowl, plus a pared-down 'Super Bowl mode'", "Switching to radio", "Shipping a hotfix build"]
    answer: 1
    why: "Remote config changes behaviour instantly without waiting for app-store releases."
  - q: "DefaultLoadErrorHandlingPolicy's retry delay for the 3rd error is…"
    options: ["3 s with jitter", "2 s, no jitter: min((errorCount − 1) × 1000, 5000)", "Exponential: 4 s", "It doesn't retry"]
    answer: 1
    why: "The default backoff is linear, capped at 5 s, with no jitter: override it when millions of devices fail together."
  - q: "A DASH segment returns HTTP 503 and the manifest lists a second BaseURL. What does ExoPlayer do by default?"
    options: ["Fails playback immediately", "Excludes the failing location for 5 minutes and loads from the other BaseURL", "Retries the same URL forever", "Switches to a lower bitrate only"]
    answer: 1
    why: "Location fallback is built in for DASH multi-CDN manifests. HLS needs app-side host switching."
  - q: "For Super Bowl LIV, how did Fox choose a CDN for each viewer?"
    options: ["Round-robin DNS", "A backend service used latency probes plus player rebuffer ratio and error counts at session start", "Whichever CDN was cheapest", "The player measured all five CDNs itself"]
    answer: 1
    why: "Player QoE fed CDN decisioning, with a DNS-based static mode as fallback."
sources:
  - { t: "Troubleshooting ExoPlayer", u: "https://developer.android.com/media/media3/exoplayer/troubleshooting", k: guide }
  - { t: "Customizing ExoPlayer (LoadErrorHandlingPolicy)", u: "https://developer.android.com/media/media3/exoplayer/customization", k: guide }
  - { t: "PlaybackException reference", u: "https://developer.android.com/reference/androidx/media3/common/PlaybackException", k: guide }
  - { t: "Tubi: Client error handling at scale", u: "https://code.tubitv.com/client-error-handling-at-scale-0f3f801d2591", k: fox }
  - { t: "Tubi: Multi-CDN strategy for the Super Bowl", u: "https://code.tubitv.com/scaling-tubi-for-the-super-bowl-implementing-a-multi-cdn-strategy-for-web-and-tv-apps-1dc0ed267cdf", k: fox }
  - { t: "Tubi: How Tubi handled Super Bowl traffic", u: "https://code.tubitv.com/how-tubi-handled-tremendous-super-bowl-traffic-a-deep-dive-into-large-scale-infrastructure-a734a78ac815", k: fox }
  - { t: "Fox NAB 2025: Super Bowl LIX insights", u: "http://nabstreamingsummit.com/wp-content/uploads/2025/04/FOX-NAB-2025.pdf", k: fox }
  - { t: "Fox Tech: Super Bowl LIV streaming architecture", u: "https://medium.com/fox-tech/overview-of-foxs-resilient-low-latency-streaming-video-architecture-for-super-bowl-liv-e51c2e41063c", k: fox }
  - { t: "Tubi smashes the Super Bowl live-stream record (AWS)", u: "https://aws.amazon.com/blogs/media/tubi-smashes-the-super-bowl-live-stream-record-by-teaming-up-with-aws", k: fox }
  - { t: "Refactoring playback error reporting in Tubi Web/OTT player", u: "https://www.besthub.dev/articles/refactoring-playback-error-reporting-metrics-and-recovery-in-tubi-web-ott-player-8f6f797ccff2", k: fox }
---

> [!BASICS]
> **Things will fail; the question is what the viewer sees.** Networks drop, servers overload at kickoff, licenses expire, cheap TVs run out of decoders. A resilient player expects this.
>
> - A **recoverable** error (one segment download failed) is retried quietly; the viewer never notices.
> - A **fatal** error stops playback; the app decides whether to retry, jump back to live, or show a message.
> - **Retry with backoff** means waiting a bit longer before each new attempt, and **jitter** adds randomness so millions of devices don't all retry at the same instant and knock the servers over again (a "thundering herd").
> - **Multi-CDN failover** switches to another delivery network if one is struggling, and **remote config / kill switches** let Fox turn risky features off without shipping an app update.

## How Playback Fails
Failures fall into two kinds:

- **Non-fatal (recoverable):** a segment load fails and is retried, a bitrate is excluded, a decoder falls back. Playback continues; `AnalyticsListener.onLoadError` and friends tell you.
- **Fatal:** retries are exhausted or the error can't be retried. The player calls `onPlayerError(PlaybackException)` and goes to `STATE_IDLE`. Your app decides: retry with `prepare()`, recover (live: `seekToDefaultPosition()`), or show an error.

```kotlin
override fun onPlayerError(error: PlaybackException) {
    when {
        error.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW -> { player.seekToDefaultPosition(); player.prepare() }
        error.errorCode in 2000..2999 && retries.canRetry() -> retries.schedule { player.prepare() }   // IO: back off, then retry
        error.errorCode == PlaybackException.ERROR_CODE_DRM_LICENSE_ACQUISITION_FAILED -> refreshTokenThenRetry()
        else -> showError(error.errorCodeName)
    }
    analytics.fatal(error.errorCodeName, (error.cause as? HttpDataSource.InvalidResponseCodeException)?.responseCode)
}
```

## Inside a PlaybackException
`onPlayerError` gives you a `PlaybackException`. From ExoPlayer it's actually an **`ExoPlaybackException`**, which carries more detail. Read it in layers:

| Field | What it tells you |
|---|---|
| `errorCode` / `errorCodeName` | The category (table below). Log the **name**; it's stable and readable |
| `timestampMs` | When it happened (`elapsedRealtime`) |
| `cause` | The underlying exception: this is where the HTTP status, decoder name or DRM error lives |
| `type` (ExoPlaybackException) | `TYPE_SOURCE` (loading/parsing), `TYPE_RENDERER` (decoder/audio), `TYPE_UNEXPECTED` (a bug), `TYPE_REMOTE` |
| `rendererName`, `rendererIndex`, `rendererFormat`, `rendererFormatSupport` | For renderer errors: which renderer, which format, and whether the device claimed support |
| `mediaPeriodId` | Which item/ad period failed (an error in an ad vs content matters) |

**Unwrap it to something you can act on:**

```kotlin
@OptIn(UnstableApi::class)
fun describe(e: PlaybackException): ErrorReport {
    val exo = e as? ExoPlaybackException
    var http: Int? = null
    var decoder: String? = null
    var c: Throwable? = e.cause
    while (c != null) {                                       // causes nest; walk the chain
        when (c) {
            is HttpDataSource.InvalidResponseCodeException -> http = c.responseCode   // also .headerFields, .responseBody
            is MediaCodecRenderer.DecoderInitializationException ->
                decoder = c.codecInfo?.name ?: "none (${c.mimeType}, secure=${c.secureDecoderRequired})"
            is MediaCodecDecoderException -> decoder = c.codecInfo?.name
        }
        c = c.cause
    }
    return ErrorReport(
        code = e.errorCodeName,
        http = http,
        decoder = decoder,
        format = exo?.rendererFormat?.let { "${it.sampleMimeType} ${it.width}x${it.height} ${it.bitrate}" },
        inAd = exo?.mediaPeriodId?.isAd == true,
    )
}
```

`DecoderInitializationException` also has `diagnosticInfo` (the platform's codec error string) and `fallbackDecoderInitializationException` (the error from the **next** decoder tried), which together explain most "works on Pixel, fails on Fire TV" reports.

(`type`, `rendererName`, `rendererFormat` and `mediaPeriodId` are `@UnstableApi`, so the function needs `@OptIn(UnstableApi::class)`.)

**App-level errors.** Media3 already defines **negative** codes for the errors a streaming app raises itself, mainly for `MediaSession` (`setPlaybackException` / `sendError`, Ch. 12), so system UI, Android Auto and other controllers can show a proper message:

| Code | Name | Fox example |
|---|---|---|
| −102 | `ERROR_CODE_AUTHENTICATION_EXPIRED` | TV-provider or FOX One sign-in expired |
| −103 | `ERROR_CODE_PREMIUM_ACCOUNT_REQUIRED` | Content needs a subscription or add-on |
| −104 | `ERROR_CODE_CONCURRENT_STREAM_LIMIT` | Too many streams on the account |
| −105 | `ERROR_CODE_PARENTAL_CONTROL_RESTRICTED` | Blocked by parental controls |
| −106 | `ERROR_CODE_NOT_AVAILABLE_IN_REGION` | Geo-blocked or blacked-out game |
| −108 | `ERROR_CODE_SETUP_REQUIRED` | User must finish setup (e.g. pick a provider) |
| −2 / −3 / −4 / −6 | `INVALID_STATE` / `BAD_VALUE` / `PERMISSION_DENIED` / `NOT_SUPPORTED` | Generic command failures |
| −100, −107, −109, −110 | `DISCONNECTED`, `SKIP_LIMIT_REACHED`, `END_OF_PLAYLIST`, `CONTENT_ALREADY_PLAYING` | Mostly for audio and controller flows |

For anything else, codes **≥ `PlaybackException.CUSTOM_ERROR_CODE_BASE` (1,000,000)** are reserved for your own use.

## The Error Code Map
`PlaybackException.errorCode` is grouped by thousands. Search it:

<div class="fx-filter" data-fx="filter" data-placeholder="Search codes, e.g. 2004, http, decoder, drm">

| Code | Name | Typical cause | Usual response |
|---|---|---|---|
| 1000 | `ERROR_CODE_UNSPECIFIED` | Unknown | Log, show generic error |
| 1001 | `ERROR_CODE_REMOTE_ERROR` | Error from a remote player (Cast) | Surface the remote error |
| 1002 | `ERROR_CODE_BEHIND_LIVE_WINDOW` | Fell out of the live window | `seekToDefaultPosition()` + `prepare()` |
| 1003 | `ERROR_CODE_TIMEOUT` | Operation timed out (e.g. release) | Retry; investigate device |
| 1004 | `ERROR_CODE_FAILED_RUNTIME_CHECK` | Illegal state / runtime check | Bug: fix the code |
| 2000 | `ERROR_CODE_IO_UNSPECIFIED` | Unknown IO error | Back off and retry |
| 2001 | `ERROR_CODE_IO_NETWORK_CONNECTION_FAILED` | No network, DNS, socket | Wait for connectivity, retry |
| 2002 | `ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT` | Slow or unreachable host | Retry with backoff; maybe another CDN |
| 2003 | `ERROR_CODE_IO_INVALID_HTTP_CONTENT_TYPE` | Wrong content type (often a captive portal HTML page) | Check network; no blind retries |
| 2004 | `ERROR_CODE_IO_BAD_HTTP_STATUS` | 4xx/5xx from origin/CDN | 401/403: refresh token; 404: content gone; 5xx: retry/failover |
| 2005 | `ERROR_CODE_IO_FILE_NOT_FOUND` | Local file missing | Don't retry |
| 2006 | `ERROR_CODE_IO_NO_PERMISSION` | Missing permission | Don't retry |
| 2007 | `ERROR_CODE_IO_CLEARTEXT_NOT_PERMITTED` | HTTP URL blocked by network security config | Fix URL/config |
| 2008 | `ERROR_CODE_IO_READ_POSITION_OUT_OF_RANGE` | Range request outside file | Bad manifest/CDN |
| 3001 | `ERROR_CODE_PARSING_CONTAINER_MALFORMED` | Corrupt segment | Report to packaging; skip/retry |
| 3002 | `ERROR_CODE_PARSING_MANIFEST_MALFORMED` | Broken HLS/DASH manifest | Report upstream |
| 3003 | `ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED` | Unsupported container | Check format |
| 3004 | `ERROR_CODE_PARSING_MANIFEST_UNSUPPORTED` | Unsupported manifest feature | Check format |
| 4001 | `ERROR_CODE_DECODER_INIT_FAILED` | No decoder available (secure instance limit, leak, slow release) | Release other players; retry codec creation (Tubi) |
| 4002 | `ERROR_CODE_DECODER_QUERY_FAILED` | Couldn't query codecs | Device issue |
| 4003 | `ERROR_CODE_DECODING_FAILED` | Decoder crashed mid-stream | Decoder fallback; lower rendition |
| 4004 | `ERROR_CODE_DECODING_FORMAT_EXCEEDS_CAPABILITIES` | Track beyond device capability | Cap resolution |
| 4005 | `ERROR_CODE_DECODING_FORMAT_UNSUPPORTED` | Codec unsupported | Offer another codec rendition |
| 4006 | `ERROR_CODE_DECODING_RESOURCES_RECLAIMED` | The system took the decoder away (another app or a higher-priority process needed it) | Re-`prepare()`; common on TVs with few decoders |
| 5001 | `ERROR_CODE_AUDIO_TRACK_INIT_FAILED` | AudioTrack couldn't start (often passthrough) | Retry without passthrough |
| 5002 | `ERROR_CODE_AUDIO_TRACK_WRITE_FAILED` | Audio output failure | Retry |
| 5003 / 5004 | `ERROR_CODE_AUDIO_TRACK_OFFLOAD_WRITE_FAILED` / `…_OFFLOAD_INIT_FAILED` | Audio offload failed | Disable offload and retry |
| 6000–6008 | `ERROR_CODE_DRM_*` | DRM failures (Ch. 10) | Depends: token refresh, provisioning, policy |
| 7000 | `ERROR_CODE_VIDEO_FRAME_PROCESSOR_INIT_FAILED` | Video effects pipeline couldn't start | Disable effects; device issue |
| 7001 | `ERROR_CODE_VIDEO_FRAME_PROCESSING_FAILED` | Video effects failed mid-stream | Disable effects |

</div>

## The Troubleshooting FAQ, Answered
Every question in Google's ExoPlayer troubleshooting guide, with the fix. Filter it:

<div class="fx-filter" data-fx="filter" data-placeholder="Filter, e.g. seek, TS, HTTP, codec, background">

| Symptom | Cause | Fix |
|---|---|---|
| "Cleartext HTTP traffic not permitted" | Apps targeting API 28+ block `http://` by default | Use HTTPS; or a Network Security Configuration; or `android:usesCleartextTraffic="true"` (debug only) |
| `SSLHandshakeException`, `CertPathValidatorException`, `ERR_CERT_AUTHORITY_INVALID` | The server's TLS certificate (chain, expiry, unknown CA), not ExoPlayer | Fix the server certificate; check old devices' CA stores |
| File isn't seekable | Container has no seek index (some MP3, ADTS, AMR) | `DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true)`, or remux to MP4 |
| Seeking inaccurate in MP3 | VBR headers (XING) are approximate; MP3 has no timestamps | `setMp3ExtractorFlags(Mp3Extractor.FLAG_ENABLE_INDEX_SEEKING)` (slow on large files) or use MP4 |
| Seeking is slow | Must load the new position **and** decode from the previous keyframe | Buffer more / pre-cache; `setSeekParameters(SeekParameters.CLOSEST_SYNC)`; more frequent keyframes; `setScrubbingModeEnabled(true)` while dragging |
| MPEG-TS stuck buffering | Stream lacks access-unit delimiters or IDR keyframes | `setTsExtractorFlags(FLAG_DETECT_ACCESS_UNITS or FLAG_ALLOW_NON_IDR_KEYFRAMES)` (first costs CPU; second may show brief corruption) |
| Captions missing in MPEG-TS | 608 track present but not declared | `setTsSubtitleFormats(listOf(Format.Builder().setSampleMimeType(MimeTypes.APPLICATION_CEA608).setAccessibilityChannel(ch).build()))` |
| MP4 plays with missing or repeated media | Edit lists only partly supported | `Mp4Extractor.FLAG_WORKAROUND_IGNORE_EDIT_LISTS` / `FragmentedMp4Extractor.FLAG_WORKAROUND_IGNORE_EDIT_LISTS` |
| HTTP 301/302 fails | Cross-protocol redirect (HTTPS↔HTTP) is refused | Fix the server, or `DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)`; check with `wget … 2>&1 \| grep Location` |
| `UnrecognizedInputFormatException` | HLS/DASH/SS treated as progressive | Add the module (`media3-exoplayer-hls` etc.) and, if the URL has no extension, `MediaItem.Builder().setMimeType(MimeTypes.APPLICATION_M3U8)` |
| `setPlaybackParameters` choppy | Debug builds on Android ≤ 6 disable an optimisation | Test speed changes on release builds |
| "Player is accessed on the wrong thread" | Called from a thread other than the application looper | Post to the player's looper (Ch. 4) |
| "Unexpected status line: ICY 200 OK" | Old SHOUTcast server | Fix the server or use the OkHttp data source |
| Is this stream live? | — | `isCurrentMediaItemLive()`; still updating: `isCurrentMediaItemDynamic()` |
| Keep audio playing in the background | Process killed / CPU sleeps | Foreground service via `MediaSessionService`; `setWakeMode(C.WAKE_MODE_NETWORK)` (Ch. 12) |
| Plays in app, fails on Cast | Content isn't CORS-enabled | Enable CORS on manifests, segments and licenses |
| Fails silently, no error | Device can't decode the format | `EventLogger` → look for `supported=NO_UNSUPPORTED_TYPE` (Ch. 14) |
| Extension decoder (FFmpeg, AV1) not used | Native library not built or not loaded | Check `.so` files per ABI, NDK version, "Loaded FfmpegAudioRenderer" log, `LibraryLoader` warnings, `EXTENSION_RENDERER_MODE_ON/PREFER` |
| Play YouTube videos? | Not allowed | YouTube IFrame Player API |
| Stuttering video | Device can't decode fast enough | Lower bitrate/resolution; on API 23–30 (esp. DRM, high frame rate) enable asynchronous buffer queueing |
| `@UnstableApi` lint errors | API isn't binary-stable | Use a stable API or `@OptIn(UnstableApi::class)` (`androidx.annotation.OptIn`, not `kotlin.OptIn`); package-wide via `package-info`, project-wide via `lint.xml` |
| Regression after a Media3 upgrade | A new optimisation enabled under Canary mode (Media3 1.12+) | `Flags.setCanaryModeEnabled(false)` or `Flags.disableFlag(flagId)` to isolate it; on 1.11 and earlier, roll back the version or the experimental setter |

</div>

Opting a whole project into unstable APIs, for reference:

```xml
<?xml version="1.0" encoding="utf-8"?>
<lint>
  <issue id="UnsafeOptInUsageError">
    <option name="opt-in" value="androidx.media3.common.util.UnstableApi" />
  </issue>
</lint>
```

## What ExoPlayer Retries for You
Network loads (manifests, segments, licenses go through their own path) use a **`LoadErrorHandlingPolicy`**. The default, `DefaultLoadErrorHandlingPolicy`:

- retries a failed load a **minimum number of times** (3 by default; more for progressive live), with a delay that **grows with each attempt** and is capped (a few seconds);
- doesn't retry errors that can't succeed (e.g. parse errors);
- for adaptive streams, can **exclude** a failing playlist or track for a while (e.g. HTTP 404/410 on an HLS variant) and keep playing other renditions.

Customise it on the media source factory:

```kotlin
val policy = object : DefaultLoadErrorHandlingPolicy() {
    override fun getRetryDelayMsFor(info: LoadErrorHandlingPolicy.LoadErrorInfo): Long {
        val http = info.exception as? HttpDataSource.InvalidResponseCodeException
        if (http?.responseCode in listOf(401, 403)) return C.TIME_UNSET    // don't retry auth errors here
        val base = 1_500.0 * Math.pow(2.0, (info.errorCount - 1).toDouble())
        val capped = minOf(base, 7_500.0)
        return (capped * (0.5 + Math.random())).toLong()                   // ±50% jitter
    }
    override fun getMinimumLoadableRetryCount(dataType: Int) = 3
}
val factory = DefaultMediaSourceFactory(context).setLoadErrorHandlingPolicy(policy)
```

Returning `C.TIME_UNSET` from `getRetryDelayMsFor` means "don't retry, fail now".

## DefaultLoadErrorHandlingPolicy, Exactly
The default policy answers three questions for every failed load:

| Question | Default answer |
|---|---|
| **Retry?** | Yes, unless the exception **or any of its causes** is one that can't succeed on retry: `ParserException`, `FileNotFoundException`, `CleartextNotPermittedException`, `Loader.UnexpectedLoaderException`, or a `DataSourceException` with reason `ERROR_CODE_IO_READ_POSITION_OUT_OF_RANGE`. Then it returns `C.TIME_UNSET` (fail now) |
| **After how long?** | `min((errorCount − 1) × 1000 ms, 5000 ms)`: 0 s, 1 s, 2 s, 3 s, 4 s, then 5 s each time. **No jitter** |
| **How many times before failing?** | `DEFAULT_MIN_LOADABLE_RETRY_COUNT = 3`; `DEFAULT_MIN_LOADABLE_RETRY_COUNT_PROGRESSIVE_LIVE = 6`. This is a **minimum**: after that many retries a retriable error *may* be treated as fatal. Pass your own count to `DefaultLoadErrorHandlingPolicy(minimumLoadableRetryCount)` |
| **Exclude instead of retrying?** | Only for `InvalidResponseCodeException` with HTTP **403, 404, 410, 416, 500 or 503**: exclude the **location** (another CDN) for **5 minutes** (`DEFAULT_LOCATION_EXCLUSION_MS`), or, if no other location exists, the **track** (variant) for **60 s** (`DEFAULT_TRACK_EXCLUSION_MS`). When content steering is active the order flips: track first, then location |

**When a retried error becomes fatal.** A failed segment load doesn't immediately fail playback. The loader keeps retrying in the background while the player plays from its buffer. Only when **both** are true does it become `onPlayerError`: the minimum retry count has been used up, **and** the player has run out of buffered media and genuinely needs that segment to continue. With a deep VOD buffer, a 20-second network blip may never surface as an error at all; on live, where the buffer is only a few seconds deep, the same blip usually does.

Two consequences for Fox-scale traffic:

- The default backoff has **no jitter**, so a million devices that fail together retry together. Override `getRetryDelayMsFor` (as in the example above) when the server side asks for it.
- **Multi-CDN failover can be built in.** A DASH manifest can list several `BaseURL`s (with `serviceLocation`, `dvb:priority` and `dvb:weight`); on one of those HTTP errors the player switches location by itself. For HLS, **Media3 1.11 added HLS Content Steering and Pathway Cloning** (`#EXT-X-CONTENT-STEERING`): the multivariant playlist names a steering server, variants carry a `PATHWAY-ID` (one per CDN), and the server tells players which pathway to prefer. On older Media3 versions, or streams without steering, HLS CDN failover is done by the app.

**CDN failover in the app** (no steering in the stream): rewrite the host after repeated failures with a `ResolvingDataSource`:

```kotlin
class CdnSwitcher(private val hosts: List<String>) {
    @Volatile private var index = 0
    fun current() = hosts[index]
    fun onFailure() { index = (index + 1) % hosts.size }   // call from onLoadError after N failures
}

val cdnHosts = listOf("cdn-a.example.com", "cdn-b.example.com", "cdn-c.example.com")
val switcher = CdnSwitcher(cdnHosts)
val dataSourceFactory = ResolvingDataSource.Factory(DefaultHttpDataSource.Factory()) { spec ->
    val uri = spec.uri
    if (uri.host in cdnHosts) spec.withUri(uri.buildUpon().authority(switcher.current()).build())
    else spec
}
val mediaSourceFactory = DefaultMediaSourceFactory(context).setDataSourceFactory(dataSourceFactory)
```

Each CDN usually needs its **own token** on the URL (Fox built a per-CDN tokenisation service for exactly this reason), so in real code the resolver also re-signs the URL for the new host.

## Retries Without a Thundering Herd
When a CDN edge or API hiccups during a live game, **millions of devices fail at the same second**. If they all retry after exactly 1 s, 2 s, 4 s, each retry wave is a synchronised spike that can knock the recovering service down again. **Jitter** spreads them out.

<div class="fx-box" data-fx="retry"><p class="fx-title">Backoff + jitter explorer</p></div>

**Tubi's published policy, worked out.** 3 retries, 1,500 ms base, exponent 2, 7,500 ms cap, 50% jitter means each delay is `min(1500 × 2^(attempt−1), 7500)` and then multiplied by a random factor between 0.5 and 1.5:

| Retry | Delay before jitter | With ±50% jitter, lands somewhere in |
|---|---|---|
| 1 | 1.5 s | 0.75 – 2.25 s |
| 2 | 3.0 s | 1.5 – 4.5 s |
| 3 | 6.0 s | 3.0 – 9.0 s |
| (4, if allowed) | 7.5 s (capped) | 3.75 – 11.25 s |

Now picture one million devices whose request failed at the same instant. **Without jitter**, all one million retry at exactly 1.5 s, again at 4.5 s and again at 10.5 s: three spikes of a million requests in the same second, each hitting a service that is still recovering. **With jitter**, the first wave is spread over a 1.5-second span, the second over 3 seconds, the third over 6 seconds, so the peak request rate falls with every wave, giving the backend room to recover. The total number of retries is the same; only their timing changes.

> [!FOX]
> Tubi describes Super Bowl traffic going from baseline to millions of concurrent viewers **in under five minutes before kickoff**; capacity was pre-provisioned because autoscaling is too slow <span class="ev ev--c">Confirmed</span>. Synchronised app launches, retries without jitter and aggressive polling from millions of devices can take down healthy backends, which is why Fox and Tubi push retry policy and kill switches into remote config <span class="ev ev--i">Inferred</span>.

## Server-Driven Error Handling
Tubi's "Client Error Handling at Scale" describes the pattern <span class="ev ev--c">Confirmed</span>:

```dg
canvas 760 200
title "Server-driven error config"
box s3 20 70 180 56 "S3 + multi-CDN" "client-error-config.json" b
box app 260 70 180 56 "App at launch" "fetch + cache config" g
box map 520 15 220 50 "HTTP code + API route" "→ a retry strategy" a
box st 520 78 220 50 "Backoff + jitter" "token refresh · sign out" a
box ch 520 141 220 50 "No app release needed" "change behaviour remotely" g
arrow s3 app
arrow app map from=r to=l fs=-15 mx=475
arrow app st from=r to=l fs=5
arrow app ch from=r to=l fs=18 mx=475
```

- At launch, clients fetch a **versioned `client-error-config.json`** from S3 through multiple CDNs.
- It maps **HTTP status codes and specific API routes** to strategies: exponential backoff with jitter, token refresh, sign-off.
- Defaults Tubi published: **3 retries, 1,500 ms base, exponent 2, 7,500 ms cap, 50% jitter**.
- Changing retry behaviour during an incident needs **no app release**, which matters because app-store rollouts take days and many TV users never update.

## Measuring Errors the Way Users Feel Them
Tubi's refactor of its web/OTT player's error handling is a template for the Android side too:

| Metric | Definition |
|---|---|
| **Playback Error Rate** | Share of sessions where the control layer had to handle an error, **including ones it recovered** |
| **Playback Failure Rate** | Share of sessions where the user **saw an error dialog**: recovery failed |

The gap between the two is the value of your recovery logic. Tubi's design:

1. Every error goes into **one enum** (`DRM_ERROR`, `CODEC_ERROR`, `NETWORK_ERROR`, …), each mapped to a recovery strategy.
2. The player core retries first (in ExoPlayer: the `LoadErrorHandlingPolicy`). If that fails, the error escalates to a **control layer**.
3. The control layer runs the type's strategy and asks "limit reached?":
   - **Decoder errors:** switch to an alternative video resource and reload.
   - **Network errors:** limited retries, then a **backup CDN**, then **lower quality**.
   - **Buffer/cache gaps:** clear buffered data and restart loading, rate-limited so it can't loop.
   - **Errors the player recovers from on its own:** suppress the dialog briefly and let it recover.
   - **Unknown types:** treated as "limit reached" → fail.
4. Only when the limit is reached does the session record a **failure** and the UI show a dialog.

Their lessons: report errors **by user perception**, not by count; keep handling in **one** component; delete legacy handling that experiments show does nothing; and A/B test strategies on **device cohorts**, because DRM type and hardware differ across OTT devices.

## Multi-CDN and Failover
Fox used **four CDNs** for Super Bowl LIX with real-time traffic splits <span class="ev ev--c">Confirmed</span>. Mechanisms, from the edge inward:

| Layer | How | Player's part |
|---|---|---|
| DNS steering (NS1-style) | Weighted DNS sends each request to a CDN | None: transparent |
| Manifest-level | Session manifests point to different CDN hostnames | Re-fetch manifest on repeated failures |
| Client-side | App or SDK switches base URL after N failures on one CDN | Custom `DataSource`/`ResolvingDataSource` that rewrites hosts |
| Failsafe assets | Static fallbacks in S3 when origins fail; edge converts Android TV's native-app headers into query parameters in failover mode (Tubi) | Tolerate degraded responses |

Use **CMCD** (Ch. 3) and session IDs so CDN logs can be matched with your player's QoE events when you investigate.

## Two Super Bowls, Two Architectures
**Super Bowl LIV (FOX, Feb 2020)**, from Fox Tech's own write-up. The average audience was **3.4 million viewers per minute**, the largest Super Bowl stream until then.

```dg
canvas 760 250
title "FOX Super Bowl LIV: redundancy at every layer"
box st 10 100 110 56 "Stadium" "Miami" m
box mc 140 100 120 56 "Master Control" "LA: ads, captions" b
box enc 280 40 140 56 "Encoders, region A" "720p60 · 2 s segments" g
box enc2 280 160 140 56 "Encoders, region B" "sync-locked" g
box og 440 100 120 56 "2 origins" "one per region" a
box sh 580 40 170 56 "Origin shield" "+ backup vendor (DNS switch)" a
box cdn 580 160 170 56 "5-CDN pool" "chosen per session" p
arrow st mc
arrow mc enc from=r to=l fs=-12
arrow mc enc2 from=r to=l fs=12
arrow enc og from=r to=l ts=-12
arrow enc2 og from=r to=l ts=12
arrow og sh
arrow sh cdn
```

| Layer | Design |
|---|---|
| Transmission | Stadium → FOX Master Control in LA (commercials, ratings watermarks, captions) → **four diverse fibre paths** to multiple cloud regions |
| Encode | 720p60 AVC input at 20 Mbps; **redundant, sync-locked encoders** in several regions, so switching path or region is seamless |
| Segments | **2-second** segments, **15-segment (30 s)** live window; viewers were **8–12 s** behind Master Control |
| Origin and shield | Two origins (one per region); an origin shield with failover to a backup feed, the other region, or a **second shield vendor** via DNS |
| Delivery | **Five CDNs**. A backend service picked a CDN **at session start** using latency probes (segment-sized test objects on each CDN), **player rebuffer ratio** and **player error counts**; traffic rebalanced near reserved capacity; a DNS-based "static" mode took over if the decision API failed |
| Playback | HLS with a bitrate ladder; audio AAC-LC stereo 96 kbps / 48 kHz; Android, Android TV, Fire TV, Chromecast among the devices |
| Client security | Each CDN needed a different **token** scheme; a tokenisation service signed URLs per CDN |
| Monitoring | Signal health APIs, encoder/origin metrics, CDN logs, synthetic CDN checks, **player QoE dashboards** (rebuffering, start failures, bitrate, frame rate) |
| Testing | Encoder failover tests, **chaos testing** for days, load tests to **30,000 RPS** with failure-mode switching, a scenario-planning document |
| Game day | War room with 12+ partners, run books, a "Ground Control" issue model, and a **second end-to-end workflow on a different stack**; rebuffering stayed **under 1%** with 3M+ concurrent viewers |

The player's role is visible in every row: its QoE data **chose the CDN**, its tokens had to work on every CDN, and its retry behaviour decided whether a failover was invisible.

**Super Bowl LIX (Tubi + FOX, Feb 2025)**, from AWS's case study:

| Fact | Value |
|---|---|
| Peak concurrent streams (Tubi) | **15.5 million** |
| Average minute audience | 13.6 million |
| Unique viewers across game-day programming | 24 million+ |
| Previous Tubi live peak | A few hundred thousand: a **~20×** jump |
| Load-test target | **2×** the expected peak; services built to scale to **1,000×** normal load in minutes |
| Video | AWS Elemental MediaLive, packaged for **29 device types**, cross-region failover, CloudFront delivery |
| Account | Mandatory registration (one fewer branch), DynamoDB for accounts, SES for email |
| Data | Kinesis + Data Firehose for near-real-time analytics; CloudWatch monitoring; Shield + WAF |
| UX rule | The home page was simplified and the app designed so **playback keeps working when a backend service fails** |

Tubi's infrastructure team added the backend side <span class="ev ev--c">Confirmed</span>: traffic went from baseline to **millions of concurrent viewers in under five minutes** before kickoff, so capacity was **pre-provisioned** (autoscaling is too slow). Kubernetes grew from about **100 to 2,000+ nodes** across a primary cluster (user APIs, video services) and a temporary analytics cluster. Testing hit limits nobody sees at normal scale: etcd's 2 GB default quota at ~1,000 nodes, Calico route explosion past 1,024 nodes, Istio sidecars growing from 512 MB to 4 GB+ until each was scoped to the services it calls. Nginx edge proxies ran in three pools (running, stopped-but-configured with ~60 s activation, unprovisioned). There were **15 full-scale load tests over three months** with Tubi's tool Argos and 500+ custom metrics on dashboards.

> [!FOX]
> The common thread across 2020 and 2025: **remove branches** on the critical path, **pre-provision** instead of autoscaling, keep a **degraded mode** ready, and let **player QoE data steer the delivery network**. Each one shows up as player code: fewer startup calls, cached config, jittered retries, CDN switching and accurate analytics.

## Kill Switches and Big-Event Mode
From Fox's own Super Bowl slides <span class="ev ev--c">Confirmed</span>:

- **"Last resort" remote config:** a switch that makes the app show only the Super Bowl if things go wrong.
- **"Super Bowl mode":** a pared-down, heavily cached version of the app for game day.
- **Simplify the critical path:** disable retries and "bells and whistles" on critical-path APIs, cache heavily, multi-CDN even for small objects.
- **Scale targets and rehearsal:** 200K requests/second minimum on every critical API, 10+ production dress rehearsals, load and chaos tests in production, timed disaster drills.
- **Mandatory sign-in** for the big event (Tubi), with account services ready for the surge.

Fox's tech stack lists **LaunchDarkly** <span class="ev ev--c">Confirmed</span>, the likely feature-flag system <span class="ev ev--i">Inferred</span>. In the player SDK, put risky behaviour (new ABR parameters, low-latency mode, a new decoder path) **behind flags**, ship dark, enable gradually, and watch QoE dashboards (Ch. 14). Media3 has its own experimental flags too, and `Flags.getLogString` helps correlate them with analytics.

**What should happen in that test, second by second** (live HLS, 2 s segments, about 6 s behind live):

| Time | Network | Player |
|---|---|---|
| 0 s | Airplane mode on | Still playing from its ~6 s buffer; the next segment and playlist loads fail and are retried (`onLoadError`, non-fatal) |
| ~6 s | Off | Buffer empty: `STATE_BUFFERING`, `isPlaying` false. This counts as **one rebuffer** |
| ~8–12 s | Off | Retries are used up and the player needs data, so `onPlayerError` with **2001** (`IO_NETWORK_CONNECTION_FAILED`); state `IDLE`. Your handler schedules `prepare()` with backoff and keeps the spinner up rather than an error dialog |
| 20 s | On | The next scheduled `prepare()` succeeds in reloading the playlist |
| ~21 s | On | If the live window is long enough, playback resumes where it stopped (now ~26 s behind live) and speed control slowly catches up, or the user taps "Go live". If the window is shorter than the gap, you get **1002** (`BEHIND_LIVE_WINDOW`) and the handler jumps to the live edge |

The analytics for this session should show one rebuffer of about 15 s and **no** playback failure, because the viewer never saw an error dialog: exactly Tubi's "error rate vs failure rate" distinction above.

> [!TRY]
> Build the "Done when" check from the Fox track: play a live HLS test stream, turn on airplane mode for 20 s, turn it off. Your app should recover by itself (IO retry → `prepare()`), rejoin the live edge if it fell behind (1002), and log one rebuffer, not a crash.
