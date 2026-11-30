---
title: "Write on GitHub"
tagline: "Markdown, a README people read, and a license."
order: 13
stage: 3
track: GitHub
minutes: 10
topics:
  - "Markdown Basics"
  - "A README That Works"
  - "Choose a License"
  - "Wikis and Discussions"
optional: ["Wikis and Discussions"]
practice: []
quiz:
  - q: "What should a README answer first?"
    options: ["Your life story", "What the project is and how to run it", "The full change history", "Every function in the code"]
    answer: 1
    why: "A one-line description, a screenshot, and copy-paste setup steps get most people started."
  - q: "A public repository has no license file. What can others legally do with the code?"
    options: ["Anything", "Very little: by default you keep all rights", "Only sell it", "Only fork it on GitHub"]
    answer: 1
    why: "Add a license such as MIT if you want others to reuse your code."
  - q: "How do you make a task checklist in Markdown?"
    options: ["- [ ] Task", "* Task *", "[Task]", "## Task"]
    answer: 0
    why: "- [x] Task is a ticked box. GitHub renders them as clickable in issues and PRs."
---

Every README, issue, PR and comment on GitHub is written in Markdown.

## Markdown Basics
```markdown
# Heading 1
## Heading 2

**bold**, *italic*, `inline code`

- bullet
1. numbered

- [ ] to-do
- [x] done

[link text](https://example.com)
![screenshot](docs/screenshot.png)

> a quote

| Column | Column |
|--------|--------|
| cell   | cell   |
```

For code, wrap it in three backticks and name the language for colouring:

````markdown
```kotlin
fun main() = println("Hello")
```
````

GitHub extras: `@username` mentions someone, `#12` links an issue, and alert boxes:

```markdown
> [!WARNING]
> Back up your data first.
```

Use the **Preview** tab while editing on GitHub to check how it looks.

## A README That Works
The README is the front page of your repository. In order, it should answer:

```markdown
# Campus Sphere

Android app that puts attendance, timetable and results in one place.

![Screenshot](docs/home.png)

## Features
- Live attendance with bunk calculator
- Timetable with notifications

## Run it locally
1. Clone: `git clone https://github.com/you/campus-sphere.git`
2. Open in Android Studio and press Run.

## Tech
Kotlin · Jetpack Compose · Firebase

## License
MIT
```

What makes the difference: **a screenshot or GIF**, **setup steps that work when copied**, and a link to the live app or download. Keep it short; put long docs in a `docs/` folder.

## Choose a License
Without a license, others can't legally reuse your code, even if the repository is public. Add one when creating the repository, or later with *Add file → Create new file*, name it `LICENSE`, and pick a template.

- **MIT**: do anything, just keep the copyright notice. The most common choice for personal projects.
- **Apache 2.0**: like MIT, plus explicit patent protection.
- **GPL-3.0**: anyone who distributes a modified version must also share its source.

[choosealicense.com](https://choosealicense.com) explains the options in plain language.

## Wikis and Discussions
Two optional features, turned on under *Settings → Features*:

- **Wiki**: multi-page documentation that lives next to the code. Good for guides too long for a README.
- **Discussions**: a forum for questions and ideas, so the *Issues* tab stays focused on actual bugs and tasks.
