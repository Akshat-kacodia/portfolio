---
title: "Captions and Accessibility"
tagline: "CEA-608/708, WebVTT and TTML, user caption styles, audio description, and the US rules that make captions a legal requirement, not a feature."
order: 11
stage: 3
track: Beyond the course
minutes: 22
topics:
  - "Why Captions Are Non-Negotiable"
  - "The FCC Rules in Detail"
  - "Caption Formats"
  - "Every Text Format ExoPlayer Reads"
  - "Rendering Cues"
  - "Honouring the User's Caption Style"
  - "CaptioningManager and CaptionStyleCompat, Fully"
  - "Caption Menus and Defaults"
  - "Accessibility Beyond Captions"
optional: []
quiz:
  - q: "Which US rule framework requires captions on online video that aired on TV with captions?"
    options: ["GDPR", "The FCC's IP closed-captioning rules under the CVAA", "COPPA", "HIPAA"]
    answer: 1
    why: "The CVAA-based FCC rules also require players to support user caption controls; the FCC fined Pluto TV and ViacomCBS $3.5M in 2021."
  - q: "Where do CEA-608/708 captions usually live in a broadcast HLS stream?"
    options: ["A separate WebVTT file", "Inside the video bitstream (SEI messages)", "In the license", "In the audio track"]
    answer: 1
    why: "They're embedded in the H.264/HEVC video; declare them with #EXT-X-MEDIA:TYPE=CLOSED-CAPTIONS so chunkless preparation finds them."
  - q: "How should the player style captions by default?"
    options: ["Always white Arial", "Follow the system caption settings via CaptioningManager", "Match the app theme", "Random"]
    answer: 1
    why: "Users set size, colour, background, edge and font in system Accessibility settings; the player must apply them."
  - q: "Which track flag marks an audio description track?"
    options: ["C.ROLE_FLAG_MAIN", "C.ROLE_FLAG_DESCRIBES_VIDEO", "C.SELECTION_FLAG_FORCED", "C.ROLE_FLAG_CAPTION"]
    answer: 1
    why: "Audio description tracks carry ROLE_FLAG_DESCRIBES_VIDEO; you can prefer them with setPreferredAudioRoleFlags."
  - q: "Live sports captions on US TV usually arrive as…"
    options: ["Pop-on WebVTT", "Roll-up CEA-608 inside the video stream", "Bitmap DVB subtitles", "SRT side-loaded files"]
    answer: 1
    why: "Live captioning is typed in real time and shown roll-up; it rides in the video's SEI messages as 608/708."
  - q: "Why can't a user restyle PGS or DVB subtitles?"
    options: ["They're encrypted", "They're bitmaps, not text", "ExoPlayer can't parse them", "They're only on Fire TV"]
    answer: 1
    why: "Bitmap cues are pictures, so colour, font and size controls have nothing to change: a compliance gap to raise upstream."
sources:
  - { t: "ExoPlayer supported formats (text)", u: "https://developer.android.com/media/media3/exoplayer/supported-formats", k: guide }
  - { t: "Track selection (text tracks)", u: "https://developer.android.com/media/media3/exoplayer/track-selection", k: guide }
  - { t: "CaptioningManager reference", u: "https://developer.android.com/reference/android/view/accessibility/CaptioningManager", k: guide }
  - { t: "FCC fines Pluto TV and ViacomCBS for captioning violations (DWT)", u: "https://www.dwt.com/blogs/broadband-advisor/2021/10/fcc-closed-captioning-violation-viacomcbs", k: spec }
  - { t: "Samsung TV accessibility guide (FCC IP captioning summary)", u: "https://developer.samsung.com/tv/develop/guides/fundamentals/accessibility", k: spec }
  - { t: "Make apps more accessible (Android)", u: "https://developer.android.com/guide/topics/ui/accessibility/apps", k: guide }
  - { t: "TV app quality guidelines", u: "https://developer.android.com/docs/quality-guidelines/tv-app-quality", k: guide }
---

> [!BASICS]
> **Captions are text versions of what's said and heard**, timed to the video. They exist first for deaf and hard-of-hearing viewers, and they're also used by people watching in noisy bars or with the sound off.
>
> - **Closed captions (CC)** can be switched on or off and include sounds ("[crowd cheering]") and who's speaking. **Subtitles** usually just translate dialogue.
> - Captions arrive in different **formats**: some are hidden inside the video signal (the US broadcast standards **CEA-608/708**), others are separate text files (**WebVTT**, **TTML**).
> - In the US this is the law: the **FCC** requires online TV content to carry captions and players to let viewers change their size, colour and background.
>
> The second half of the chapter covers wider **accessibility**: making the player usable with screen readers, remotes and large text.

## Why Captions Are Non-Negotiable
In the US, the FCC's IP closed-captioning rules (from the **CVAA**) require captions on online video that was shown on TV with captions, and require **players to offer caption user controls** (font, size, colour, opacity, background, edges). The FCC fined **Pluto TV and ViacomCBS $3.5 million** in 2021 over violations <span class="ev ev--c">Confirmed</span>. Fox's live and on-demand TV programming falls squarely under these rules <span class="ev ev--i">Inferred</span>.

> [!FOX]
> Treat caption bugs like outages: captions missing after an ad break, captions not appearing on one device class, or ignoring the user's caption size can be **legal and contractual** problems, not just UX polish. "How are captions styled and tested for FCC user-control compliance?" is on the week-one question list (Ch. 18).

## The FCC Rules in Detail
The **Twenty-First Century Communications and Video Accessibility Act (CVAA, 2010)** told the FCC to extend TV captioning to internet video. Two sets of rules came out of it, and both touch a player engineer.

**Rules for the content (47 CFR §79.4).** Full-length programming that aired on US TV **with** captions must carry captions when it's delivered over IP. The deadlines phased in from 2012 to 2016:

| Content type | Captions required online |
|---|---|
| Prerecorded, unedited for the internet | From Sept 30, 2012 |
| Live and near-live (news, sports) | From Mar 30, 2013 |
| Prerecorded, edited for the internet | From Sept 30, 2013 |
| Archival (already online, later aired on TV with captions) | Within 45 days (2014), 30 days (2015), then **15 days** (2016 onward) |
| "Straight-lift" clips taken from TV programmes | From Jan 1, 2016 |
| Montages of clips | From Jan 1, 2017 |
| Clips of live programming | Within 12 hours of airing (8 hours for near-live), from 2017 |

IP captions must be **at least as good as the TV captions**. The FCC's TV caption quality standards name four properties, and they're also how a QA engineer will judge your player:

| Quality property | What it means | How a player breaks it |
|---|---|---|
| **Accuracy** | Words match the audio, speaker IDs, sound effects | Dropping 608 characters when the decoder misses packets |
| **Synchronicity** | Captions appear with the audio they describe | Wrong timestamp offset after an ad break, or a WebVTT `X-TIMESTAMP-MAP` ignored |
| **Completeness** | Captions run from start to end of the programme | Captions lost after a period transition or a stitched ad |
| **Placement** | Captions don't hide important on-screen content | Captions drawn under the controls or over the score bug |

**Rules for the player (47 CFR §79.103, effective 1 Jan 2014).** Devices that play video, and the apps and plug-ins a distributor offers for its IP video (§79.4(c)), must let users change how captions look. §79.103(c) lists ten required features:

| Required user control | Media3 hook |
|---|---|
| Presentation (roll-up, paint-on, pop-on as authored) | Handled by the 608/708 decoder |
| Character colour (the 64 CEA-708 colours) | `CaptionStyleCompat.foregroundColor` |
| Character opacity | Alpha channel of the foreground colour |
| Character size (a range from **50% to 200%** of the default) | `SubtitleView.setFractionalTextSize` / `setUserDefaultTextSize` |
| Fonts | `CaptionStyleCompat.typeface` |
| Caption background colour and opacity | `CaptionStyleCompat.backgroundColor` (with alpha) |
| Character edge attributes (raised, depressed, uniform, drop shadow) | `CaptionStyleCompat.edgeType` + `edgeColor` |
| Caption window colour | `CaptionStyleCompat.windowColor` |
| Language (choice of caption tracks, including "easy reader" simplified captions) | Text track selection (Ch. 7) |
| Preview and setting retention | Your settings screen shows a live sample, and the choice persists |

> [!TIP]
> On Android phones the system **Settings → Accessibility → Caption preferences** screen already offers most of these, so honouring `CaptioningManager` covers a lot of ground. On TV and Fire TV, where users rarely find the system screen, apps usually ship their **own** caption settings with a live preview. Both must stay in sync with the player.

## Caption Formats
| Format | Where it lives | Notes |
|---|---|---|
| **CEA-608** | Embedded in the video (H.264/HEVC SEI), "line 21" legacy | US broadcast standard; 4 channels (CC1–CC4); limited styling |
| **CEA-708** | Embedded in the video | Digital TV successor: more languages, positioning, styling |
| **WebVTT** | Separate text segments (HLS subtitle playlists) | Common for VOD and web |
| **TTML / IMSC** | XML; DASH (`stpp` in fMP4) | Rich styling; broadcast-friendly |
| **SRT** | Side-loaded file | Simple; Tubi hit SRT edge cases (Ch. 9) |

**What a caption file actually looks like.** Here is a small WebVTT segment from an HLS subtitle playlist, the format you'll read most often:

```text
WEBVTT
X-TIMESTAMP-MAP=MPEGTS:900000,LOCAL:00:00:00.000

00:00:01.200 --> 00:00:03.900 line:85% align:center
<v Announcer>Third and long at the 40.

00:00:04.100 --> 00:00:06.000
[crowd cheering]
```

- `WEBVTT` is the required header.
- `X-TIMESTAMP-MAP` connects the caption clock to the video clock (explained just below).
- Each **cue** is a time range, optional settings and the text. `line:85%` places it 85% of the way down the picture; `align:center` centres it.
- `<v Announcer>` marks the speaker; `[crowd cheering]` is a sound description, which is what makes these *captions* rather than plain subtitles.

**How the clocks line up.** Video in MPEG-TS carries timestamps on a 90,000-ticks-per-second clock that usually doesn't start at zero. `MPEGTS:900000` means "a caption at LOCAL 00:00:00.000 belongs at video timestamp 900,000", i.e. 900,000 ÷ 90,000 = **10 seconds** into the video clock. So the "Third and long" cue at 1.2 s local appears at **11.2 s** of video time. If the packager writes the wrong value, every caption is shifted by the same amount, which is exactly the "captions are 10 seconds late" bug.

**How 608 captions ride inside the video.** CEA-608 data is carried as a few bytes attached to each video frame (in the H.264/HEVC SEI messages): about two characters per frame. At 30 frames per second that's roughly 60 characters per second, which is plenty for speech. Because the text travels *with* the frames, it can't drift out of sync, but it also means captions exist only if the video track you're playing still carries them; some ad creatives and transcodes strip them.

ExoPlayer supports all of these. Side-load a file with `MediaItem.SubtitleConfiguration`:

```kotlin
val sub = MediaItem.SubtitleConfiguration.Builder(vttUri)
    .setMimeType(MimeTypes.TEXT_VTT)
    .setLanguage("en")
    .setSelectionFlags(C.SELECTION_FLAG_DEFAULT)
    .build()
player.setMediaItem(MediaItem.Builder().setUri(videoUri).setSubtitleConfigurations(listOf(sub)).build())
```

> [!WARNING]
> HLS with **muxed 608/708** captions: declare them with `#EXT-X-MEDIA:TYPE=CLOSED-CAPTIONS` in the multivariant playlist, or ExoPlayer's default chunkless preparation won't discover them (Ch. 3). This is a classic "captions work on web but not on Android" bug.

## Every Text Format ExoPlayer Reads
| Format | MIME type | Delivered as | Styling it can carry |
|---|---|---|---|
| WebVTT | `text/vtt` | Side-loaded, HLS subtitle playlists, in MP4 (`wvtt`) | Position, line, alignment, bold/italic/underline, `::cue` CSS classes (limited) |
| TTML / IMSC1 | `application/ttml+xml` | Side-loaded, DASH (`stpp` in fMP4) | Rich: colours, fonts, regions, writing direction |
| SubRip (SRT) | `application/x-subrip` | Side-loaded | Basic tags (`<b>`, `<i>`), `{\an8}` position |
| SSA / ASS | `text/x-ssa` | Side-loaded, Matroska | Positioning and basic styles (not karaoke effects) |
| CEA-608 | `application/cea-608` | SEI messages in H.264/H.265, MPEG-TS, MP4 | 608 colours, italics, underline, roll-up/pop-on/paint-on |
| CEA-708 | `application/cea-708` | SEI messages | Windows, positioning, more colours and languages |
| Tx3g | `application/x-quicktime-tx3g` | MP4 text tracks | Basic styles |
| DVB subtitles | `application/dvbsubs` | MPEG-TS (European broadcast) | **Bitmap** cues |
| PGS | `application/pgs` | Matroska (Blu-ray rips) | **Bitmap** cues |
| VobSub | `application/vobsub` | Matroska | **Bitmap** cues |

**How CEA-608 draws text.** 608 captions come in three display modes, and the player has to reproduce them:

| Mode | Behaviour | Typical use |
|---|---|---|
| **Pop-on** | A whole caption is built off-screen and appears at once | Prerecorded shows |
| **Roll-up** | Lines appear at the bottom and scroll up (2–4 rows) | Live news and **sports** |
| **Paint-on** | Characters appear one by one in place | Rare; some live captioning |

To picture roll-up with two rows: the captioner types "TOUCHDOWN FOX" and it appears on the bottom row. When the next line "WHAT A CATCH" arrives, the first line moves up a row and the new one takes the bottom. When a third line arrives, the top line disappears. The decoder has to track rows, carriage returns and erase commands exactly; a single missed control code leaves stale text on screen or wipes a line too early. Live Fox sports is usually **roll-up 608**, so a decoder bug that only shows up in roll-up mode will only show up during live events.

**Where parsing happens (Media3 1.4+).** Since Media3 1.4, subtitles are parsed **during extraction** (on the loading thread) instead of in the `TextRenderer`, so cues are ready earlier and a slow parser can't stall rendering. You'll still find the old path in older code:

```kotlin
// Legacy behaviour (pre-1.4), only if you must keep an old custom decoder working
val factory = DefaultMediaSourceFactory(context)
    .experimentalParseSubtitlesDuringExtraction(false)
val renderers = object : DefaultRenderersFactory(context) {
    override fun buildTextRenderers(
        context: Context, output: TextOutput, looper: Looper,
        extensionRendererMode: Int, out: ArrayList<Renderer>
    ) {
        out.add(TextRenderer(output, looper).apply { experimentalSetLegacyDecodingEnabled(true) })
    }
}
```

**Side-loaded vs in-manifest.** A side-loaded `SubtitleConfiguration` is merged into the item with a `MergingMediaSource`; its **timestamps are relative to the start of the item**. In-manifest HLS WebVTT uses `X-TIMESTAMP-MAP` to line up with the video's MPEG-TS clock; if the packager writes the wrong value, captions drift by the ad pre-roll or by a fixed offset.

> [!WARNING]
> **Bitmap** formats (DVB, PGS, VobSub) can't be restyled by the user: colour and font controls do nothing. If content arrives with bitmap subtitles only, that's a compliance gap to raise with the content team, not something the player can fix.

## Rendering Cues
The "[crowd cheering]" cue above would arrive as a `Cue` with `text = "[crowd cheering]"`, a `line` near the bottom expressed as a fraction of the picture height (`LINE_TYPE_FRACTION`), a `position` of 0.5 (centred horizontally) and a `textAlignment` of centre. Positions are fractions, not pixels, so the same cue lands in the right place on a phone and on a TV. `SubtitleView` turns these fractions into pixels for the view's size, then applies the user's style on top. The player parses captions into **`Cue`** objects (text, position, line, size, styled spans) and delivers them through `Player.Listener.onCues(cueGroup)`. The course renders them with Media3's `SubtitleView` inside Compose:

```kotlin
override fun onCues(cueGroup: CueGroup) {
    _ui.update { it.copy(currentSubtitles = cueGroup.cues) }
}

// In the player composable
AndroidView(factory = { ctx -> SubtitleView(ctx) },
            update = { view -> view.setCues(ui.currentSubtitles) },
            modifier = Modifier.matchParentSize())
```

Compose alternatives: `ContentFrame`'s subtitle slot, or `CuesState` / `rememberCuesState` from `media3-ui-compose` (Media3 1.12+; on 1.11 use a `Player.Listener` as above). Keep the subtitle view **above the video and below the controls**, and move captions up when controls are visible so they don't overlap.

## Honouring the User's Caption Style
Users set caption preferences in **Settings → Accessibility → Captions**. Read them with `CaptioningManager` and apply them:

```kotlin
val cm = context.getSystemService(CaptioningManager::class.java)
subtitleView.setUserDefaultStyle()     // CaptionStyleCompat from CaptioningManager.userStyle
subtitleView.setUserDefaultTextSize()  // scales with the user's font scale
// Or explicitly:
val style = CaptionStyleCompat.createFromCaptionStyle(cm.userStyle)
subtitleView.setStyle(style)
subtitleView.setFractionalTextSize(SubtitleView.DEFAULT_TEXT_SIZE_FRACTION * cm.fontScale)
// cm.isEnabled → should captions be on by default?
```

`PlayerView` calls `setUserDefaultStyle()` and `setUserDefaultTextSize()` on its `SubtitleView` for you. A **standalone** `SubtitleView` (like the course's `AndroidView` one above) starts with `CaptionStyleCompat.DEFAULT` and ignores the user's settings until you call those two methods yourself. If your app also offers its **own** caption settings (common on TV, where system settings are buried), store them and let them override the system style. Also decide whether embedded styling from the stream (`setApplyEmbeddedStyles`) should win over user preferences: FCC user controls generally mean **the user's choice wins**.

## CaptioningManager and CaptionStyleCompat, Fully
`CaptioningManager` (API 19+) is the system's record of the user's caption choices.

| Member | Returns / does |
|---|---|
| `isEnabled()` | Whether the user turned captions on system-wide |
| `getLocale()` | The preferred caption language, or `null` for "default" |
| `getFontScale()` | Text size multiplier, 1.0 if unset. The system settings screen offers 0.25, 0.5, 1.0, 1.5 and 2.0 |
| `getUserStyle()` | A `CaptionStyle` with the user's colours, edges and font |
| `addCaptioningChangeListener()` / `removeCaptioningChangeListener()` | Get told when any of these change |
| `isSystemAudioCaptioningEnabled()`, `isCallCaptioningEnabled()` | Newer: system-wide Live Caption and call captions (not needed for your own caption tracks) |

`CaptionStyle` fields: `foregroundColor`, `backgroundColor`, `windowColor`, `edgeType`, `edgeColor`, `getTypeface()`, plus `hasForegroundColor()`/`hasBackgroundColor()`/`hasWindowColor()`/`hasEdgeType()`/`hasEdgeColor()` for "the user didn't set this". Edge types: `EDGE_TYPE_NONE`, `EDGE_TYPE_OUTLINE`, `EDGE_TYPE_DROP_SHADOW`, `EDGE_TYPE_RAISED`, `EDGE_TYPE_DEPRESSED` (and `EDGE_TYPE_UNSPECIFIED`).

Media3's `CaptionStyleCompat` mirrors it with the same fields and one extra value, `USE_TRACK_COLOR_SETTINGS`, meaning "use whatever colour the caption track specifies". `CaptionStyleCompat.DEFAULT` is white text on a black background with no window and no edge.

**React when the user changes settings mid-playback:**

```kotlin
class CaptionStyleObserver(
    private val cm: CaptioningManager,
    private val subtitleView: SubtitleView,
) : CaptioningManager.CaptioningChangeListener() {

    fun start() { cm.addCaptioningChangeListener(this); apply() }
    fun stop() = cm.removeCaptioningChangeListener(this)

    private fun apply() {
        subtitleView.setStyle(CaptionStyleCompat.createFromCaptionStyle(cm.userStyle))
        subtitleView.setFractionalTextSize(SubtitleView.DEFAULT_TEXT_SIZE_FRACTION * cm.fontScale)
    }

    override fun onUserStyleChanged(style: CaptioningManager.CaptionStyle) = apply()
    override fun onFontScaleChanged(fontScale: Float) = apply()
    override fun onEnabledChanged(enabled: Boolean) { /* turn the text track on or off */ }
    override fun onLocaleChanged(locale: Locale?) { /* update preferred text language */ }
}
```

**Other `SubtitleView` settings you'll meet:**

| Setting | Effect |
|---|---|
| `setApplyEmbeddedStyles(false)` | Ignore colours and styles from the track, keep the user's |
| `setApplyEmbeddedFontSizes(false)` | Ignore font sizes from the track |
| `setBottomPaddingFraction(f)` | Lift captions off the bottom edge (default 0.08 of the view height); raise it while controls are visible |
| `setFixedTextSize(unit, size)` | Absolute size (avoid; breaks the user's size choice) |
| `setViewType(VIEW_TYPE_CANVAS / VIEW_TYPE_WEB)` | Canvas is the default. The WebView renderer adds features such as vertical text, but Google marks it **very experimental**: it ignores most `Cue` styling and layout |

**Testing caption compliance.** A QA pass should cover every row of the FCC control table on each device class, plus: captions survive an ad break, survive a quality switch, survive backgrounding and PiP, start on by default when `isEnabled` is true, and keep the chosen language across episodes and channel changes.

## Caption Menus and Defaults
- Build the menu from `Tracks` groups of type `C.TRACK_TYPE_TEXT` (Ch. 7), plus an **"Off"** entry.
- **Off:** `setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)`. **On in language X:** enable the type and `setPreferredTextLanguage("es")`, or override a specific track.
- Default to **on** when `CaptioningManager.isEnabled` is true.
- **Forced subtitles** (`C.SELECTION_FLAG_FORCED`) translate on-screen foreign text; show them even when captions are off.
- **Persist the choice** across items, channel switches and **ad breaks**: an ad (especially a stitched one without captions) mustn't turn the user's captions off for the content after it.

## Accessibility Beyond Captions
- **Audio description**: tracks with `C.ROLE_FLAG_DESCRIBES_VIDEO`; offer them in the audio menu and prefer them with `TrackSelectionParameters.Builder.setPreferredAudioRoleFlags(C.ROLE_FLAG_DESCRIBES_VIDEO)` when the user asks.
- **TalkBack (phones):** every control needs a `contentDescription` (Compose `semantics`); announce state changes ("Paused", "Ad, 15 seconds"); keep touch targets ≥ 48 dp.
- **TV:** everything must be reachable with a D-pad, focus must be visible, and screen readers must read the focused item. Tubi's player has a **text-to-speech module** that reads the focused view aloud on TV <span class="ev ev--c">Confirmed</span>.
- **Don't auto-hide** controls while a screen reader is active (`AccessibilityManager.isTouchExplorationEnabled`), and respect reduced-motion for animations.
