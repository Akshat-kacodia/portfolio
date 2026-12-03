# Akshat Kacodia — personal website

Built with [Astro](https://astro.build). Static HTML, a few KB of hand-written JS, self-hosted fonts (Geist, Geist Mono). Includes a free, interactive Git & GitHub Academy at `/learn/git` the Fox Playback Academy (Media3/ExoPlayer, streaming, ads, DRM, Android TV) at `/learn/fox`, and a Kotlin course (basics to coroutines and Flow, with runnable examples) at `/learn/kotlin`. `/learn` links all three.

## Run

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # → dist/
npm run preview  # serve the build
```

Deploy on Vercel or Netlify: build command `npm run build`, output `dist`. Set `SITE_URL=https://your-domain` to emit canonical / Open Graph URLs.

## Add your real assets (nothing is faked)

Every missing asset shows a dashed placeholder on the page naming the exact file to add. Drop the file in and rebuild; no code changes needed.

| What | Where |
|---|---|
| Hero photo (4:5 portrait) | `public/images/akshat.jpg` (or .png / .webp) |
| Project screenshots | `public/work/<slug>/1.png`, `2.png`, … (phones: 9:19.5; ML projects: 16:10) |
| Résumé | `public/resume.pdf` |
| GitHub / LinkedIn / LeetCode URLs | `src/data/site.ts` |
| Project GitHub / Play Store links | `links` in `src/data/projects.ts` |

Slugs: `campus-sphere`, `ieee-nsut-app`, `farmassist`, `breakhis`, `waste-segregation`, `rag-research-ide`.

## Structure

```
src/
  data/site.ts              name, links, nav, toolkit
  data/projects.ts          projects + case-study writing
  lib/assets.ts             finds real photos/screenshots in /public at build time
  lib/git-course.ts         chapters, topics, summaries and commands for the roadmap
  layouts/Base.astro        SEO, nav, footer, shared JS (`bare` hides the footer)
  pages/index.astro         Hero · Paths · Work · About · Toolkit · Gallery · Contact
  pages/work/[slug].astro   case study per project
  pages/learn/index.astro   Learn hub linking all the courses
  pages/learn/git/          the Academy
    index.astro             roadmap: levels, chapter hubs with topic branches, filters, search, topic drawer
    [slug].astro            one lesson per chapter: live demos, ticks, quiz, practice
    playground.astro        Git simulator with 23 auto-checked challenges
    cheatsheet.astro        searchable cheat sheet (Windows / macOS / Linux), Markdown download
    cheatsheet-print.astro  A4 print version; source of public/git-cheatsheet.pdf
  content/git/*.md          the 19 chapters (frontmatter: stage, topics, optional, practice, quiz)
  data/git-summaries.ts     one-line topic summaries for the roadmap drawer
  scripts/git/
    engine.js               in-browser Git simulator (commits, branches, merge, rebase, stash, remotes…)
    ui.js                   terminal, commit-graph and files views
    challenges.js           scenarios and challenges with their checks
    roadmap.js lesson.js live.js playground.js demo.js progress.js os.js
  styles/global.css         design tokens and shared pieces
  styles/academy.css        Academy styles
  content/fox/*.md          Fox Playback Academy: 18 chapters (frontmatter adds track + sources)
  lib/fox-course.ts         Fox chapters, topics and drawer summaries
  lib/diagram.mjs           ```dg code fences → inline SVG diagrams at build time
  data/fox-glossary.ts      streaming glossary (/learn/fox/glossary)
  pages/learn/fox/          index (roadmap), [slug] (lessons), glossary
  scripts/fox/              progress, roadmap, lesson, widgets (simulators)
  styles/fox.css            diagrams, widgets, callouts for the Fox academy
  content/kotlin/*.md       Kotlin course: 23 chapters (generated, see below)
  lib/kotlin-course.ts      Kotlin chapters, topics, drawer summaries and snippets
  data/kotlin-exercises.json  exercises shown in lessons and on /learn/kotlin/practice
  data/kotlin-summaries.ts  hand-written drawer summaries for some Kotlin topics
  pages/learn/kotlin/       index (roadmap), [slug] (lessons), practice (exercises + free editor)
  scripts/kotlin/kotlin.js  runnable code, exercises and the free editor (Kotlin Playground)
```

## Writing lessons

Each chapter is Markdown in `src/content/git/` (19 chapters in 4 levels). Frontmatter sets `stage` (level 1–4), `topics` (each must match a `## Heading` in the file) and `optional` (topics shown as dashed boxes on the roadmap). Roadmap drawer summaries live in `src/data/git-summaries.ts`.

- Callouts: `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`
- Per-OS instructions (the reader's system is detected and remembered):

  ```html
  <div class="os-tabs" data-os-tabs>
  <div class="os-pane" data-os="windows">

  Markdown for Windows…

  </div>
  <div class="os-pane" data-os="mac linux">

  Markdown for macOS and Linux…

  </div>
  </div>
  ```
- Live demo: `<div class="git-live" data-steps="git status ;; git add ." data-setup="git init ;; …"></div>`
- Practice link: `<p class="practice"><a href="/learn/git/playground?c=rebase" data-challenge="rebase"><span>Practice</span>Rebase a branch</a></p>`

Cheat sheet commands live in `src/data/cheatsheet.ts`. After editing them, regenerate the PDF: run `npm run build && npm run preview`, open `/learn/git/cheatsheet-print` and use *Print → Save as PDF* (A4, margins: default, background graphics on), saving over `public/git-cheatsheet.pdf`.

Progress (topics, chapters, challenges, quiz scores) is stored in the visitor's browser only.

## Writing Fox Playback Academy lessons

Chapters live in `src/content/fox/` (5 levels). Frontmatter: `stage` (1–5), `track` (`Course`, `Beyond the course`, `Course + beyond`, `Fox`), `topics` (each must match a `## Heading`), `optional`, `quiz`, and `sources` (`{ t, u, k }` with `k` = guide, spec, fox, vendor, tool or video). Topic summaries and "Key APIs" in the roadmap drawer are derived from the text.

- Extra callouts: `> [!FOX]`, `> [!COURSE]`, `> [!DOCS]`. Evidence tags: `<span class="ev ev--c">Confirmed</span>` (also `ev--r` Reported, `ev--i` Inferred).
- Diagrams: a ```` ```dg ```` fence (syntax documented at the top of `src/lib/diagram.mjs`): `canvas`, `box`, `zone`, `arrow`, `lane`/`msg` (sequence diagrams), `text`, `line`.
- Step-through diagram: wrap a `dg` fence and an `<ol>` of `<li data-on="ids">` in `<div class="fx-steps" data-fx="steps">` (add `data-mode="build"` to reveal elements step by step).
- Widgets (`src/scripts/fox/widgets.js`): `<div class="fx-box" data-fx="NAME"></div>` with NAME = states, sink, abr, memory, ads, live, retry, bitrate, gop. Annotated code: `<div class="fx-annot" data-fx="annot"><pre class="an"><span data-n="note">line</span>…</pre></div>`. Searchable table: wrap a Markdown table in `<div class="fx-filter" data-fx="filter">`. Saved checklist: wrap a list in `<div class="fx-check" data-fx="checklist" data-id="name">`.

Fox progress is stored separately from Git progress (`fox-academy:v1` in localStorage).

## Kotlin course

Lessons live in `src/content/kotlin/` (4 levels). Frontmatter: `stage` (1–4), `topics` (each must match a `## Heading`), `optional`, `exercises` and `quiz` (items may include `code`, shown above the options).

- Runnable examples are `<div class="kt-code" data-output="…">` wrappers around a Kotlin code block. On the page they become editors from JetBrains' [Kotlin Playground](https://github.com/JetBrains/kotlin-playground) (`kotlin-playground@1.34.0`, loaded from unpkg only when a block scrolls near). Code runs on JetBrains' server, `api.kotlinlang.org`. `data-output` is the output from a real compiler run, shown under "Predict the output, then check it" and as a fallback if the editor can't load.
- Exercises are `<div class="kt-ex" data-code="…" data-solution="…">`. `data-code` is JUnit tests plus the editable part between `//sampleStart` and `//sampleEnd`; when the tests pass, Kotlin Playground's `onTestPassed` marks the exercise solved.
- These files were generated from authoring sources by a script that compiled and ran every example, code quiz and exercise solution with Kotlin 2.4.21, so the outputs and answers are real. If you edit an example by hand, re-check its output.

Kotlin progress is stored separately (`kotlin-academy:v1` in localStorage).

## Study helper (Ask AI)

Every lesson page (Git, Kotlin, Fox) has an AI study helper. Select text and a small toolbar offers **Copy** or **Ask AI**; the **Ask AI** button at the bottom right asks about the section you're reading. The helper sends the question, the selected text and the current section's text to `/api/ask`.

- `api/ask.js` is a Vercel Function, so the API key never reaches the browser. It can use `GEMINI_API_KEY` (free tier from Google AI Studio), `NVIDIA_API_KEY` (free trial key from build.nvidia.com, OpenAI-compatible; `NVIDIA_MODELS` lists the models to try in order) and/or `ANTHROPIC_API_KEY`. With several keys set, the next provider is used when one is rate-limited or down. See `.env.example`.
- NVIDIA's free key is for prototyping and learning only; its trial terms don't allow production use, so switch to Gemini or a paid key before the site goes public.
- It answers only questions about the guide's topic. For anything else, and when the daily limit is reached (20 per browser, plus a best-effort server cap), the helper isn't set up, or the network fails, it shows **Ask ChatGPT** / **Ask Claude** links with the question already filled in.
- `npm run dev` doesn't run Vercel Functions, so locally the helper says it isn't switched on. Use `npx vercel dev` with a `.env.local` to try it end to end.
- Front end: `src/scripts/ask/ask.js` and `src/styles/ask.css`, loaded by the three `[slug].astro` lesson pages.

## Study notes

Select text in any lesson and choose **Add to notes**, or press **Notes** (bottom right) to write one yourself. Answers from **Ask AI** can be saved too. Each note keeps its source: the guide, chapter number and title, and section, with a link that scrolls back to the passage and highlights it. Passages you've noted get a faint highlight in the lesson.

- `/learn/notes` lists every note grouped by guide and chapter, with search, filters, a "New note" form (optionally linked to a chapter), Markdown download, copy as Markdown, print/PDF, and JSON backup and restore.
- Notes are stored in the browser (`localStorage`, key `study-notes:v1`), so they don't sync between devices; use the backup file to move them.
- Code: `src/scripts/notes/` (`store.js` data, `ui.js` cards and forms, `notes.js` lesson panel), `src/scripts/study-dock.js` (the bottom-right buttons), `src/styles/notes.css`, `src/pages/learn/notes.astro`.

