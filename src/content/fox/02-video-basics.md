---
title: "Codecs, Containers and Compression"
tagline: "Why video needs compression, how H.264, HEVC and AV1 squeeze it, and what MediaCodec, extractors and profiles mean for your player."
order: 2
stage: 1
track: Course + beyond
minutes: 34
topics:
  - "Why Compression Is Everything"
  - "Spatial and Temporal Redundancy"
  - "I, P and B Frames"
  - "The Codecs Fox Uses"
  - "Profiles and Levels"
  - "What Android Guarantees"
  - "Encoding Basics: Bitrate, GOP and Ladders"
  - "Upstream at Tubi: How a Title Becomes a Manifest"
  - "Containers and Extractors"
  - "Inside MediaCodec"
  - "Software Decoder Extensions"
  - "HDR, 4K and Audio Formats"
  - "Checking What a Device Can Decode"
optional: ["HDR, 4K and Audio Formats"]
quiz:
  - q: "Who actually decodes H.264 video during ExoPlayer playback on a phone?"
    options: ["ExoPlayer's Java code", "The hardware decoder, reached through MediaCodec", "The CDN", "The GPU shader in TextureView"]
    answer: 1
    why: "ExoPlayer extracts samples and queues them into MediaCodec buffers; the device's hardware decoder does the decoding."
  - q: "Why does seeking or switching quality usually start at an I-frame?"
    options: ["I-frames are the smallest", "An I-frame can be decoded without any other frame", "B-frames can't be displayed", "MediaCodec only accepts I-frames"]
    answer: 1
    why: "P and B frames depend on other frames. Segments start with a keyframe so a player can join there."
  - q: "A DASH track lists codecs=\"avc1.64002a\". What does 64 tell you?"
    options: ["Bitrate 64 Mbps", "H.264 High profile", "64 frames per second", "Level 6.4"]
    answer: 1
    why: "avc1.PPCCLL: 0x64 = 100 = High profile, 0x2a = 42 = level 4.2. Android only guarantees up to Main profile, so High may be filtered out on some devices."
  - q: "What does an extractor do?"
    options: ["Decrypts DRM content", "Parses a container (e.g. fMP4) to pull out timed samples and track formats", "Downloads segments", "Renders subtitles"]
    answer: 1
    why: "Extractors like FragmentedMp4Extractor read the container and output samples plus Format metadata for each track."
  - q: "Roughly how big is raw 1080p60 RGB video per second?"
    options: ["~3.5 MB", "~35 MB", "~356 MB", "~3.5 GB"]
    answer: 2
    why: "1920 × 1080 × 3 bytes × 60 fps ≈ 356 MB/s. Compressed H.264 brings it to 1–2 MB/s."
sources:
  - { t: "Supported media formats (Android platform)", u: "https://developer.android.com/media/platform/supported-formats", k: guide }
  - { t: "ExoPlayer supported formats", u: "https://developer.android.com/media/media3/exoplayer/supported-formats", k: guide }
  - { t: "MediaCodec reference", u: "https://developer.android.com/reference/android/media/MediaCodec", k: guide }
  - { t: "MediaCodecList / MediaCodecInfo reference", u: "https://developer.android.com/reference/android/media/MediaCodecInfo.CodecCapabilities", k: guide }
  - { t: "howvideo.works", u: "https://howvideo.works/", k: vendor }
  - { t: "FFmpeg documentation (ffprobe, ffmpeg)", u: "https://ffmpeg.org/documentation.html", k: tool }
  - { t: "The evolution of Tubi's video processing platform", u: "https://code.tubitv.com/the-evolution-of-tubis-video-processing-platform-dce0d8f5be73", k: fox }
---

The course spends its "Media Codec" and "Media Container" lectures here. This chapter keeps their figures and adds what a Fox playback engineer needs on top: HEVC and AV1, HDR, audio passthrough and capability checks.

> [!BASICS]
> **Why this chapter exists.** A video is just pictures shown quickly, usually 30 or 60 per second. Stored as-is, one second of HD video is hundreds of megabytes, far too much for any phone network. So video is **compressed**: like zipping a file, but cleverer, because it throws away detail your eye won't miss and only stores what changes from one picture to the next.
>
> Three ideas carry the whole chapter:
>
> - **Codec** = the compression method (the "language" the video is written in). H.264, HEVC, VP9 and AV1 are video codecs; AAC is the usual audio codec. Newer codecs make smaller files at the same quality but need newer hardware.
> - **Container** = the box that holds the compressed video, audio and captions together with timing (MP4, MPEG-TS). Same codec, different box is common.
> - **Decoder** = the chip (or software) on the device that unpacks the codec back into pictures. If the device has no decoder for a codec, that video can't play, which is why Fox always keeps an H.264 version.
>
> Analogy: the codec is the language a book is written in, the container is the book's binding, and the decoder is a reader who speaks that language.

## Why Compression Is Everything
Raw video is enormous. One 1080p frame is 1920 × 1080 pixels × 3 bytes (RGB) ≈ 6.2 MB, and at 60 fps that's about **356 MB every second**. H.264 brings the same picture to roughly **1–2 MB/s**, a 200:1 reduction. Every streaming decision downstream (bitrate ladders, buffers, memory, CDN cost) assumes this compression.

<div class="fx-box" data-fx="bitrate"><p class="fx-title">Raw vs compressed calculator</p></div>

> [!COURSE]
> The course's figure: raw 1080p60 = 1920 × 1080 × 3 × 60 ≈ 356 MB/s, versus 1–2 MB/s compressed. Decoders actually output YUV 4:2:0 (1.5 bytes per pixel), which halves the raw number but doesn't change the lesson.

## Spatial and Temporal Redundancy
Encoders throw away what you won't miss and describe the rest cleverly:

- **Spatial redundancy** (within a frame): neighbouring pixels are similar. A blue sky is described as "this block is this shade of blue" instead of storing every pixel, the way JPEG works.
- **Temporal redundancy** (across frames): most of a frame is the same as the last one. Store the *changes*, as motion vectors plus a small difference.

<figure class="fx-fig"><img src="/learn/fox/img/redundancy.webp" alt="Ten consecutive frames from Tears of Steel: frames 2 to 7 show the same two people on a bridge, frames 8 to 10 a different robot scene" loading="lazy" decoding="async" /><figcaption><b>Frames 2–7 are nearly identical (temporal redundancy), and large areas inside each frame, like the sky and the railing, are one repeated texture (spatial redundancy).</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>

In plain words: an encoder is a very good note-taker. Instead of redrawing the whole scene 60 times a second, it writes "same as before, except the man's arm moved 4 pixels left". Only the scene cut at frame 8 needs a fresh, full description.

Sports are hard for encoders: fast camera pans and crowd shots change most of the frame, so a football broadcast needs a higher bitrate than a talk show for the same quality. That's one reason Fox's 4K and live ladders are tuned per event type <span class="ev ev--i">Inferred</span>.

## I, P and B Frames
Compressed video is a sequence of three frame types, grouped into a **GOP** (group of pictures) that starts with a keyframe.

<div class="fx-box" data-fx="gop"><p class="fx-title">Frame dependencies (tap a frame)</p></div>

| Frame | Encodes | Depends on | Size |
|---|---|---|---|
| **I** (intra, keyframe) | A full picture | Nothing | Largest |
| **P** (predicted) | Changes since an earlier frame | A previous I or P | Medium |
| **B** (bi-directional) | Changes using a past and a future frame | Frames before *and* after | Smallest |

Think of a flipbook. An **I-frame** is a page drawn in full. A **P-frame** is a sticky note saying "like the previous page, but move the ball here". A **B-frame** is a note saying "halfway between the page before and the page after". Notes are tiny, which is where the savings come from; the cost is that you can't read a note without the page it refers to.

<figure class="fx-fig"><img src="/learn/fox/img/frame-dependencies.webp" alt="Ten frames labelled I, P and B with arrows showing which earlier or later frame each one is predicted from" loading="lazy" decoding="async" /><figcaption><b>Each arrow points from a frame to a frame that depends on it. P-frames lean on earlier frames; the B-frames at 6 and 9 lean on frames on both sides. Frame 8 is a new I-frame at the scene cut.</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>

Why this matters for a player:

- **Seeks and ABR switches land on keyframes.** HLS and DASH segments start with an I-frame, so switching renditions at a segment boundary is seamless.
- **Decode order ≠ display order.** With B-frames, the decoder needs the later P-frame first. ExoPlayer feeds MediaCodec in decode order with presentation timestamps; MediaCodec returns frames in display order.

  A concrete case: you *watch* frames in the order I1 B2 B3 P4, but B2 and B3 are built from both I1 and P4, so P4 must be decoded before them. The file therefore stores them as **I1 P4 B2 B3** (decode order), each tagged with a **presentation timestamp** (PTS) saying when it should appear. The decoder works through them in file order, and the timestamps put them back into watching order. This is why a stream's timestamps sometimes look "out of order" in `ffprobe` output: that's normal, not corruption.
- **Ad breaks on a non-keyframe** cause trouble. Tubi saw a brief rebuffer when an ad cue point fell mid-GOP, still unsolved upstream at the time <span class="ev ev--c">Confirmed</span>. Encoders conditioned for SSAI insert keyframes at ad boundaries (Ch. 9).

## The Codecs Fox Uses
Your intern posting names **H.264, HEVC and AV1** <span class="ev ev--c">Confirmed</span>.

| Codec | Also called | Typical size vs H.264 | Android support | Where you'll meet it |
|---|---|---|---|---|
| **H.264** | AVC, `avc1` | baseline | Decoder required on every device | The universal fallback; every ladder has it |
| **HEVC** | H.265, `hvc1`/`hev1` | ~40% smaller | Hardware on most TVs and newer phones, not guaranteed | 4K and HDR on TVs; Tubi supports HEVC profiles <span class="ev ev--c">Confirmed</span> |
| **VP9** | `vp09` | ~similar to HEVC | Widely available (often a software decoder on low-end devices) | YouTube-style ladders; less common in broadcast |
| **AV1** | `av01` | ~50% smaller | Hardware only on recent chips; Media3 ships a software AV1 decoder extension | Future-proofing; bandwidth savings at scale |

### The codecs in context

Each generation of codec squeezes the same picture into fewer bits, at the price of more computing work to encode and decode it, and each needs a decoder on the device. That's why streaming services encode the same title in more than one codec and let the player pick the best one the device supports.

**H.264 / AVC (2003): the universal language.** Created jointly by the two big standards bodies (ITU-T and ISO/IEC MPEG), H.264 made HD streaming practical and became the most widely supported video format on Earth: every phone, browser, TV and streaming stick decodes it in hardware. It's not the most efficient any more, but it's the one format guaranteed to play, so it's always on Fox's ladders as the safe fallback.

**HEVC / H.265 (2013): half the bits, complicated licensing.** The official successor, designed to hit the same quality at about half H.264's bitrate (around 40% savings in practice). That makes 4K and HDR affordable to stream, so it's standard on smart TVs and streaming sticks, and Apple adopted it across its devices. The catch is patents: several competing licensing pools charge for it, which kept it out of most web browsers and led big tech companies to back royalty-free alternatives.

**VP9 (2013): Google's free answer.** Released by Google the same year, roughly as efficient as HEVC and royalty-free. YouTube uses it heavily, and Android has decoded it since 4.4. It's less common in broadcast-style services like Fox's.

**AV1 (2018): the royalty-free future.** Built by the **Alliance for Open Media**, a group founded by Google, Netflix, Amazon, Microsoft, Mozilla, Cisco and Intel, later joined by Apple. AV1 is about 30% more efficient than HEVC or VP9 with no royalties. Encoding it takes a lot of computing, and hardware decoders only arrived in TVs and phones from about 2020–2021 onward, so services send AV1 only to devices that can handle it. Android 10 added a software AV1 decoder, and Android 14 made AV1 decoding mandatory. For a company streaming as much as Fox, 30% fewer bits means real CDN savings and better pictures on weak connections.

**What about audio?** Audio is small next to video (128–384 kbps versus several Mbps), so the choice is about compatibility and surround sound rather than savings. **AAC** is the default every device plays. **Dolby Digital (AC-3)** and **Dolby Digital Plus (E-AC-3)** carry 5.1 surround and **Dolby Atmos** to TVs and soundbars. **Opus** is an efficient royalty-free codec used mostly on the web.

> [!NOTE]
> **ExoPlayer doesn't decode video.** It downloads, extracts and hands compressed samples to **MediaCodec**, which talks to the device's hardware decoder. That's why the same stream can work on a Pixel and fail on a cheap Fire TV Stick: the hardware differs. The software decoders in Media3 extensions (AV1 via dav1d, FFmpeg audio) are the exception.

## Profiles and Levels
A codec string tells you exactly which decoder features a track needs. The course's **Tears of Steel** demo stream (Google's Widevine test content) has four H.264 tracks:

A codec is a big toolbox, and not every device can use every tool. **Profiles** are named subsets of the toolbox: H.264 *Baseline* uses only the simple tools (cheap phones, video calls), *Main* adds more, *High* uses the most powerful ones for the smallest files. **Levels** are speed limits on top: how many pixels per second, and how many bits, the decoder must keep up with. A decoder that supports "High profile, Level 4.1" can play anything up to that pair, roughly 1080p at 30 fps.

| Track | codecs | Profile | Level | Notes |
|---|---|---|---|---|
| Low | `avc1.42c01e` | 0x42 = **Baseline** | 0x1e = 3.0 | Works everywhere |
| Medium | `avc1.4d401f` | 0x4d = **Main** | 0x1f = 3.1 | Android guarantees Main |
| High | `avc1.4d4028` | Main | 0x28 = 4.0 | 1080p capable |
| Top | `avc1.64002a` | 0x64 = **High** | 0x2a = 4.2 | Not guaranteed on Android |

Read `avc1.PPCCLL` as hex: profile (PP), constraint flags (CC), level (LL ÷ 10). The level caps resolution × frame rate × bitrate the decoder must handle.

**Worked example: decoding `avc1.64002a` by hand.**

1. `avc1` → H.264.
2. `64` → hex 64 = decimal 100 = **High** profile (66 = Baseline, 77 = Main, 100 = High).
3. `00` → constraint flags: none set, so no promise of fitting a simpler profile.
4. `2a` → hex 2A = decimal 42 → divide by 10 → **Level 4.2**, enough for 1080p at 60 fps.

So this track says: "you need a High-profile H.264 decoder that can do Level 4.2". A device whose decoder stops at Main profile must skip it. Compare `avc1.42c01e`: 42 → 66 → Baseline, `c0` sets the "also fits Constrained Baseline" flags, 1e → 30 → Level 3.0 (about 720×480 at 30 fps): something any device can play.

HEVC strings follow a different pattern, for example `hvc1.2.4.L153.B0`: `2` is the profile (**Main 10**, needed for HDR), `L153` is the level times 30 (153 ÷ 30 = **Level 5.1**, 4K at 60 fps), and the rest are flags. AV1 strings look like `av01.0.08M.10`: profile 0 (Main), level index 08 (**Level 4.0**, up to 1080p), tier M (main), **10-bit**. You don't need to memorise these; you need to know that every number in the string is a requirement the device's decoder must meet.

<figure class="fx-fig"><img src="/learn/fox/img/tears-of-steel-tracks.webp" alt="Table of four H.264 tracks in Tears of Steel: avc1.42c01e Baseline level 3, avc1.4d401f Main 3.1, avc1.4d4028 Main 4, avc1.64002a High 4.2" loading="lazy" decoding="async" /><figcaption><b>The same four tracks as the course shows them: the codec string on the left decodes to the profile and level on the right.</b> Slide from the Udemy course <i>Android Media Playback with Media3 ExoPlayer</i>.</figcaption></figure>

> [!COURSE]
> Android's compatibility definition only requires H.264 decoding up to **Main** profile, so a device may report a High-profile track as unsupported. ExoPlayer reads the `codecs` attribute from the manifest and **filters out tracks the device can't decode** before ABR ever sees them. In the course app, these show up as `isTrackSupported(i) == false` in `onTracksChanged`.

## What Android Guarantees
The device's `MediaCodec` decoders decide what ExoPlayer can play, so you need to know what Android *guarantees* versus what's merely common. From Android's platform format table:

| Codec | Decoder guaranteed from | Encoder | Containers Android can extract | Notes |
|---|---|---|---|---|
| **H.264 AVC Baseline** | All versions | Android 3.0+ | 3GPP, MP4, MPEG-TS, Matroska | |
| **H.264 AVC Main** | All versions (decoder required) | Android 6.0+ (recommended) | same | High profile is **not** guaranteed |
| **H.265 HEVC** | Android 5.0+ | — | MP4, Matroska | Required level: **Main Profile Level 3 on mobile, Main Profile Level 4.1 on Android TV** |
| **VP8** | Android 2.3.3+ | Android 4.3+ | WebM, Matroska | |
| **VP9** | Android 4.4+ | — | WebM, Matroska, MP4 | |
| **AV1** | Android 10+ | Android 14+ | MP4, Matroska | Decoder and encoder **mandatory from Android 14** |
| **APV** | Android 16+ | Android 16+ | MP4 | New professional codec |

Read the HEVC row carefully: a "required" Level 3 decoder on a phone handles roughly 960×540 at 30 fps. 1080p and 4K HEVC need a higher level that the device may or may not have, which is why ExoPlayer checks each track against the decoder's actual capabilities rather than trusting the MIME type.

Audio you can count on: **AAC-LC** (mono to 5.1, 8–48 kHz) everywhere, **HE-AAC v1/v2**, **xHE-AAC** (Android 9+), **Opus** (decoder Android 5.0+), **FLAC**, **MP3**, **Vorbis**. Dolby formats (AC-3, E-AC-3, AC-4) are **not** in the platform's guaranteed list: they're present on TVs and many phones because manufacturers license them, or passed through to an AV receiver (Ch. 13).

## Encoding Basics: Bitrate, GOP and Ladders
You won't run the encoders at Fox, but every player problem eventually leads back to how the stream was encoded. The vocabulary:

| Term | Meaning | Why the player cares |
|---|---|---|
| **Resolution** | Pixels per frame (1920×1080) | Must be within the decoder's level; drives `Format.width/height` and track menus |
| **Frame rate** | Frames per second (23.976, 29.97, 59.94) | Sports use 59.94 for smooth motion; TVs may switch refresh rate to match (Ch. 13) |
| **Bitrate** | Bits per second of encoded video | What ABR compares with bandwidth; drives memory use (Ch. 7) |
| **CBR / VBR / capped VBR** | Constant, variable, or variable with a ceiling | Streaming uses capped VBR: easy scenes get fewer bits; the manifest's `BANDWIDTH` is the *peak*, `AVERAGE-BANDWIDTH` the average |
| **GOP / keyframe interval** | Distance between I-frames (e.g. 2 s) | Segments must start with a keyframe; a fixed GOP that divides the segment length makes every segment independently decodable |
| **Closed GOP / IDR** | A keyframe that no later frame references across | Required for clean ABR switches and ad insertion points |
| **Ladder** | The set of renditions (e.g. 360p 0.8 Mbps … 2160p 16 Mbps) | ABR picks rungs; too few rungs = big quality jumps, too many = wasted CDN cache |
| **Transcoding** | Re-encoding to other resolutions/bitrates/codecs | Done once per rendition, upstream |
| **Packaging** | Cutting encoded streams into segments + writing manifests + encrypting | Done by MediaPackage/Shaka Packager/Bento4; produces what the player reads |

**Worked example: a ladder and how the player reads it.** A typical live sports ladder might look like this (illustrative numbers, not Fox's):

| Rung | Resolution | Frame rate | Peak bitrate (`BANDWIDTH`) | Average (`AVERAGE-BANDWIDTH`) | Who gets it |
|---|---|---|---|---|---|
| 1 | 416×234 | 30 | 400 kbps | 300 kbps | Very weak mobile signal |
| 2 | 640×360 | 30 | 1.0 Mbps | 0.8 Mbps | Weak mobile |
| 3 | 960×540 | 60 | 2.5 Mbps | 2.0 Mbps | Average mobile |
| 4 | 1280×720 | 60 | 4.5 Mbps | 3.6 Mbps | Good Wi-Fi on a phone |
| 5 | 1920×1080 | 60 | 7.5 Mbps | 6.0 Mbps | TVs, fast Wi-Fi |
| 6 | 3840×2160 HEVC | 60 | 16 Mbps | 12 Mbps | 4K TVs with HEVC and fast broadband |

Read it the way ABR does: if the player measures about 5 Mbps of bandwidth, it can't safely sustain rung 5's *peak* of 7.5 Mbps, so it chooses rung 4. A rung's resolution also has to fit the screen: rung 6 on a phone wastes bandwidth because the screen can't show the extra pixels (ExoPlayer's default track selector caps to the viewport size; Ch. 7).

How segments and GOPs fit together: with **6-second segments and a 2-second GOP**, every segment holds exactly three GOPs and starts with a keyframe. That's what lets the player switch from rung 3 to rung 4 between any two segments without a glitch: the first frame of the new segment is a complete picture, so it doesn't need anything from the old rendition.

**Per-title and per-event encoding:** instead of one ladder for everything, encoders choose rungs per content (a static news desk needs far fewer bits than a football pan). Tubi describes a transcoding layer built on FFmpeg with stages for analysis, encoding and packaging for every DRM scheme <span class="ev ev--c">Confirmed</span>.

## Upstream at Tubi: How a Title Becomes a Manifest
Tubi published how its on-demand catalogue is turned into something an Android player can play. Its platform, **Titan**, is the clearest public view of what sits behind a Fox-family VOD manifest <span class="ev ev--c">Confirmed</span>:

```dg
canvas 760 240
title "Tubi Titan: source file to playable stream"
box p1 10 40 170 60 "1 · Parse" "codecs, tracks, split" m
box p2 200 40 170 60 "2 · Transcode" "Zeus on FFmpeg, VMAF target" b
box p3 390 40 170 60 "3 · Package + DRM" "Shaka Packager, Bento4" r
box p4 580 40 170 60 "4 · Manifests" "HLS + DASH" g
box p5 580 150 170 60 "5 · Breakfinding" "AI ad-break cues" a
box p6 390 150 170 60 "6 · QA" "sync, loudness, DRM" p
box p7 200 150 170 60 "7 · Deliver" "multi-CDN" w
arrow p1 p2
arrow p2 p3
arrow p3 p4
arrow p4 p5 from=b to=t
arrow p5 p6 from=l to=r
arrow p6 p7 from=l to=r
```

| Stage | What happens | Why it matters on Android |
|---|---|---|
| **Media parsing** | Inspects codecs, resolution, audio tracks; flags problems; splits the source into segments | Source quirks surface later as player edge cases |
| **Transcoding** | Segments are encoded **in parallel** into renditions (1080p, 720p, 480p…). **Zeus**, a layer built on FFmpeg, chooses encoder settings to hit a **target VMAF** quality score; **HEVC** is available through processing profiles | This is your ABR ladder; HEVC means device codec checks (above) |
| **Packaging + DRM** | A packaging cluster using **Shaka Packager** and **Bento4** encrypts for FairPlay, Widevine and PlayReady | Android/Android TV use Widevine; Fire TV supports Widevine and PlayReady (Ch. 10) |
| **Manifest server** | Generates HLS and DASH manifests listing renditions, segments and audio tracks | What ExoPlayer actually loads (Ch. 3) |
| **Breakfinding** (AI-assisted) | Finds ad-break candidates from scene changes, fades to black and pauses | Where your ad cue points come from (Ch. 9) |
| **QA cluster** | Automated checks: duration, A/V sync, loudness, stream integrity, DRM playback | Fewer bad streams reach devices |
| **Delivery** | Files replicated across cloud storage providers and served through multiple CDNs | Same multi-CDN failover idea as live (Ch. 15) |

The workflow is a **declarative DAG** (each stage lists its parents) run by an Elixir controller; workers pull jobs over gRPC, Oban persists jobs and retries, reprocessing reuses completed stages, and AI agents use MCP tools to help diagnose failed jobs <span class="ev ev--c">Confirmed</span>.

**VMAF** (Video Multi-method Assessment Fusion, from Netflix) scores perceived quality 0–100 by comparing an encode to the source. Encoding to a VMAF target instead of a fixed bitrate is how "per-title" ladders are built: a cartoon reaches VMAF 93 at a fraction of the bitrate a football match needs.

## Containers and Extractors
A **container** wraps compressed streams with timing and metadata. A **codec** compresses; a container packages.

| Container | Used by | Notes |
|---|---|---|
| **Fragmented MP4 (fMP4 / CMAF)** | DASH, modern HLS | Small self-contained fragments (`moof`+`mdat`). CMAF lets one set of segments serve both HLS and DASH |
| **MPEG-TS** | Classic HLS (`.ts`) | Older, more overhead; still common for live |
| **MP4** | Progressive download | One file; `moov` box has the index |
| **WebM / Matroska** | VP9/AV1 progressive | Less common in broadcast streaming |

```dg
canvas 760 170
title "From bytes to frames"
box seg 20 40 130 60 "Segment bytes" "fMP4 over HTTP" m
box ext 180 40 150 60 "Extractor" "FragmentedMp4Extractor" b
box q 360 40 150 60 "Sample queues" "per track, with Format" b
box rend 540 40 100 60 "Renderer" "Video / Audio" g
box mc 660 40 90 60 "MediaCodec" "hardware" w
arrow seg ext
arrow ext q "samples + timestamps" b ly=54
arrow q rend
arrow rend mc
caption "ExoPlayer's job ends at queueing compressed samples into MediaCodec; the hardware does the decoding."
```

**What's actually inside an fMP4 stream.** MP4 files are made of nested labelled blocks called **boxes** (four-letter names). A fragmented MP4 stream splits them into two kinds of file:

- **Initialization segment** (often `init.mp4`), downloaded once per rendition: `ftyp` (file type) and `moov` (the track descriptions: codec, resolution, timescale and, for DRM, a `pssh` box naming the DRM system). It contains no video at all.
- **Media segments** (`seg-1.m4s`, `seg-2.m4s`…), one per few seconds: each is a `moof` (a small index: which samples, how big, what timestamps) followed by `mdat` (the compressed samples themselves).

A media segment is unreadable without its init segment, the same way a chapter is unreadable without knowing the book's language. When a stream plays audio but no video, or fails with a parsing error right at the start, the init segment is the first thing to check. **CMAF** (Common Media Application Format) is a standard flavour of fMP4 that both HLS and DASH accept, so a service can store one copy of the segments and write two manifests that point at them.

ExoPlayer picks an extractor per format (`FragmentedMp4Extractor`, `TsExtractor`, `Mp4Extractor`, `MatroskaExtractor`…). Extractors output **samples** (compressed frames with timestamps and flags like "keyframe") and a **`Format`** per track (MIME type, codecs, width, height, frame rate, language, DRM info).

> [!TRY]
> Inspect a stream like the encoding team does: `ffprobe -show_streams -show_format https://storage.googleapis.com/wvmedia/clear/h264/tears/tears.mpd`. Your posting lists FFmpeg as a bonus skill; `ffprobe` is the part you'll use most for debugging.

## Inside MediaCodec
ExoPlayer's `MediaCodecRenderer` drives Android's `MediaCodec` for you, but decoder errors, black screens and Fire TV crashes all happen here, so understand its model.

```dg
canvas 760 250
title "MediaCodec state machine"
zone stopped 10 10 330 230 "Stopped" m
zone exec 360 10 390 150 "Executing" g
box un 25 60 115 50 "Uninitialized" "after create…()" w
box cf 190 60 140 50 "Configured" "format + surface" w
box er 25 165 115 50 "Error" "CodecException" r
box fl 375 60 90 50 "Flushed" "start() / flush()" g
box run 510 60 90 50 "Running" "buffers flowing" g
box eos 645 60 100 50 "End of Stream" "EOS flag queued" g
box rel 450 185 160 50 "Released" "release(): terminal" r
arrow un cf "configure()" ly=-34
arrow cf fl "start()" from=t to=t my=30 ts=30 lx=-50
arrow fl run "first input" ly=46
arrow run eos
arrow er un "reset()" r
```

**Buffer flow.** The decoder owns a small pool of input and output buffers. The renderer repeatedly:

In plain words: picture a kitchen with a small number of trays. The renderer takes an empty tray (input buffer), puts one compressed frame on it and slides it into the kitchen (the hardware decoder). Some time later, a finished dish (a decoded picture) comes out on an output tray. The renderer either serves it (renders it on screen at its timestamp) or throws it away (drops it, if it's already too late), and returns the tray. Because there are only a few trays, everything has to keep moving: if the renderer stops taking output, the decoder stops accepting input. The four calls below are exactly those tray movements.


1. `dequeueInputBuffer(timeout)` → borrows an empty input buffer index (or `INFO_TRY_AGAIN_LATER`).
2. Copies one compressed sample in and calls `queueInputBuffer(index, offset, size, presentationTimeUs, flags)` (`BUFFER_FLAG_END_OF_STREAM` on the last one). For DRM content it calls **`queueSecureInputBuffer(index, offset, cryptoInfo, …)`** instead, with a `MediaCodec.CryptoInfo` describing clear and encrypted sub-sample byte ranges, key ID, IV and mode (`CRYPTO_MODE_AES_CTR` for `cenc`, `CRYPTO_MODE_AES_CBC` with a pattern for `cbcs`).
3. `dequeueOutputBuffer(info, timeout)` → a decoded frame index, or `INFO_OUTPUT_FORMAT_CHANGED` (new size/colour info).
4. `releaseOutputBuffer(index, renderTimeNs)` to show it on the Surface at the right time, or `releaseOutputBuffer(index, false)` to **drop** it (that's a dropped frame).

**Synchronous vs asynchronous mode.** The loop above is synchronous polling. In **asynchronous mode** (`setCallback` before `configure`) the codec calls `onInputBufferAvailable` / `onOutputBufferAvailable`, which reduces latency and jank; ExoPlayer uses it by default on Android 12+ and you can force it on older versions (Ch. 16).

**Codec-specific data.** H.264/HEVC parameter sets (SPS/PPS/VPS) and AAC's AudioSpecificConfig are passed as `csd-0`/`csd-1` in the `MediaFormat` or as a first buffer flagged `BUFFER_FLAG_CODEC_CONFIG`. Extractors put them in `Format.initializationData`; a corrupt init segment shows up as a decoder init failure.

**Seeking.** `flush()` drops everything queued and invalidates all buffer indices; decoding resumes from the keyframe at or before the target and frames before the target are decoded but not rendered. That's why seeks into a long GOP feel slow.

**Adaptive playback.** Decoders that support `FEATURE_AdaptivePlayback` can change resolution mid-stream without being torn down: ExoPlayer configures them with `KEY_MAX_WIDTH/HEIGHT` for the largest track so ABR switches are seamless. Without it, a resolution switch means reconfiguring the codec (a visible hiccup).

**Surfaces.** `setOutputSurface(surface)` (API 23+) moves output to a new Surface without recreating the codec, which is how ExoPlayer survives surface changes. Before API 23, a new surface means a new codec.

**Errors.** A `CodecException` is `isRecoverable()` (stop → configure → start), `isTransient()` (retry later), or neither (reset or release and create a new codec). ExoPlayer turns unrecoverable ones into `ERROR_CODE_DECODER_INIT_FAILED` (4001) or `ERROR_CODE_DECODING_FAILED` (4003).

**Resources.** Every codec instance holds hardware. Release it as soon as you're done; instance limits are per device and, for secure decoders, system-wide (Ch. 10).

**Tunneled playback** (TV): configured with `mediaFormat.setFeatureEnabled(CodecCapabilities.FEATURE_TunneledPlayback, true)` plus `MediaFormat.KEY_AUDIO_SESSION_ID`; frames never come back through `dequeueOutputBuffer` because the hardware syncs audio and video itself (Ch. 13).

## Software Decoder Extensions
When a device lacks a hardware decoder, Media3 can bundle software decoders as extension modules (built from the `androidx/media` repo with native code):

| Extension module | Decodes | Typical use |
|---|---|---|
| `decoder_av1` (dav1d since Media3 1.9; libgav1 before) | AV1 | AV1 on devices without hardware AV1 (CPU-heavy: fine for phones at 1080p, not TV sticks at 4K) |
| `decoder_vp9` | VP9 | Old devices |
| `decoder_ffmpeg` | Audio: AAC, AC-3, **E-AC-3**, DTS, TrueHD, Vorbis, Opus, FLAC, ALAC, MP3, AMR… (you choose which at build time) | Dolby audio on devices without a licensed decoder |
| `decoder_opus`, `decoder_flac`, `decoder_iamf`, `decoder_mpegh`, `decoder_midi` | Those formats | Niche |

Enable them with `DefaultRenderersFactory(context).setExtensionRendererMode(EXTENSION_RENDERER_MODE_PREFER)` (or `_ON` to use only as fallback). Software decoding never works for **secure (L1) DRM** content, and burns battery: it's a fallback, not a plan.

> [!WARNING]
> Google's formats page notes a subtle trap: when an HDR stream needs a particular codec **profile**, ExoPlayer's default codec selector picks a decoder that supports that profile even if it's a **software** decoder ranked below a hardware one that lacks the profile. If HDR playback on a device is unexpectedly slow, check which decoder was chosen (`EventLogger` prints it).

## HDR, 4K and Audio Formats
FOX One streams every 2026 World Cup match in 4K, and Super Bowl LIX was 1080p HDR upscaled to 4K <span class="ev ev--c">Confirmed</span>.

> [!BASICS]
> **What HDR actually changes.** Ordinary (SDR) video was designed for old TVs: about 100 nits of brightness and 8 bits per colour, i.e. 256 shades of each primary. Modern TVs can show 1,000 nits or more and far deeper colours. **HDR** (high dynamic range) video carries that extra range: bright highlights (stadium lights, sun on the pitch) and shadow detail at the same time.
>
> Three things make a stream HDR:
>
> - **10-bit samples** (1,024 shades per primary instead of 256), so smooth gradients like a sky don't show bands. That's why HDR needs a 10-bit decoder profile such as HEVC Main10.
> - **A transfer function**, the curve that maps stored numbers to real brightness. **PQ** (used by HDR10 and Dolby Vision) maps to absolute brightness levels; **HLG** is designed so that an ordinary TV still shows a reasonable picture, which suits live broadcast.
> - **Wide colour gamut** (BT.2020), a bigger range of colours than old BT.709.
>
> If any link in the chain is missing (decoder, `SurfaceView`, display, HDMI connection), the device either converts to SDR (tone mapping) or the colours look washed out.

| Format | What it is | Android notes |
|---|---|---|
| **HDR10** | Static HDR metadata, PQ curve, 10-bit | Needs a 10-bit decoder (HEVC Main10, VP9 Profile 2, AV1 Main 10) and an HDR display or TV |
| **HDR10+** | Dynamic metadata per scene | Some Samsung/TV devices |
| **HLG** | Hybrid Log-Gamma, broadcast-friendly, backward-compatible | Common for live sports production |
| **Dolby Vision** | Dynamic metadata, licensed | `video/dolby-vision`; profile/level checks. With no Dolby Vision decoder, ExoPlayer can play the **backward-compatible base layer** of some profiles on a plain HEVC (dvhe.08/dvhe.04), H.264 (dvav.09) or AV1 (dav1.10) decoder |

HDR output requires a **SurfaceView** (Ch. 6). Check the screen with `Display.getHdrCapabilities()` / `Display.isHdr()`; check decoders with MediaCodecList (next section).

**Audio:** AAC is universal. Sports and premium content often add **Dolby Digital (AC-3)**, **Dolby Digital Plus (E-AC-3)** and **Atmos** (E-AC-3 JOC). On Android TV and Fire TV these are usually **passed through** over HDMI to a soundbar rather than decoded on the device; ExoPlayer checks `AudioCapabilities` to decide (Ch. 13).

## Checking What a Device Can Decode
Before picking a 4K HEVC track, the player has to know whether the device can play it. ExoPlayer does this automatically when building the track list, but you'll query it yourself for debugging, analytics or feature gating:

```kotlin
// Can this device decode 4K60 HEVC Main10 in hardware?
val list = MediaCodecList(MediaCodecList.REGULAR_CODECS)
val hevc = list.codecInfos.filter { !it.isEncoder && "video/hevc" in it.supportedTypes }
hevc.forEach { info ->
    val caps = info.getCapabilitiesForType("video/hevc")
    val v = caps.videoCapabilities
    Log.d("Codecs", "${info.name} hw=${info.isHardwareAccelerated} " +
        "4K60=${v.areSizeAndRateSupported(3840, 2160, 60.0)} " +
        "main10=${caps.profileLevels.any { it.profile == MediaCodecInfo.CodecProfileLevel.HEVCProfileMain10 }} " +
        "maxInstances=${caps.maxSupportedInstances}")
}
```

> [!WARNING]
**Reading the output.** On a typical 4K-capable TV the loop prints one line per HEVC decoder, something like:

```text
c2.vendor.hevc.decoder hw=true 4K60=true main10=true maxInstances=4
c2.android.hevc.decoder hw=false 4K60=false main10=false maxInstances=32
```

The first line is the chip's hardware decoder: it can do 4K60 and HDR, but only a few at once. The second is Android's own software decoder (names starting `c2.android.` or `OMX.google.` are software): it can run many copies but can't keep up with 4K, and can never be used for protected content. If only the second kind exists for a codec, that device should be treated as unable to play the codec at high resolutions. ExoPlayer makes the same judgement when it marks tracks as supported or not.

> `isHardwareAccelerated` and `maxSupportedInstances` need API 29+. Hardware decoders are a **shared, limited resource**: secure (DRM) decoders especially. Fire TV devices may allow only one secure H.264 instance system-wide. Ch. 10 shows how this bites when switching from DRM content to clear ads.
