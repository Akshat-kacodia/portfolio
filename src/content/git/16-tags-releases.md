---
title: "Tags and Releases"
tagline: "Mark versions and publish downloads."
order: 16
stage: 4
track: Git & GitHub
minutes: 8
topics:
  - "Tag a Version"
  - "GitHub Releases"
optional: []
practice: [tag]
quiz:
  - q: "You created tag v1.0.0 and ran git push. Is the tag on GitHub?"
    options: ["Yes, always", "No: tags are pushed separately", "Only if it's annotated", "Only on main"]
    answer: 1
    why: "Use git push origin v1.0.0, or git push --tags."
  - q: "Which tag type stores a message, author and date?"
    options: ["Lightweight", "Annotated (git tag -a)", "Both", "Neither"]
    answer: 1
    why: "Use annotated tags for releases."
  - q: "In version 2.4.1, which number goes up for a backwards-compatible bug fix?"
    options: ["2", "4", "1", "All of them"]
    answer: 2
    why: "Semantic versioning: MAJOR.MINOR.PATCH."
---

A **tag** is a permanent name for one commit, like `v1.0.0`. Unlike a branch, it never moves.

## Tag a Version
```bash
git tag -a v1.0.0 -m "First public release"   # annotated tag on the current commit
git tag -a v0.9.0 3f1d2c9 -m "Beta"           # tag an older commit
git tag                                       # list tags
git show v1.0.0                               # see what it points to
```

Use **annotated** tags (`-a`) for releases: they record who tagged, when and why. A plain `git tag name` (lightweight) is just a label.

Tags aren't pushed with `git push`. Push them explicitly:

```bash
git push origin v1.0.0     # one tag
git push --tags            # all of them
```

Delete a tag: `git tag -d v1.0.0`, and on GitHub `git push origin --delete v1.0.0`.

**Version numbers.** Most projects use *semantic versioning*, `MAJOR.MINOR.PATCH`:

- `PATCH` (1.0.**1**): bug fixes only.
- `MINOR` (1.**1**.0): new features, nothing breaks.
- `MAJOR` (**2**.0.0): changes that break existing users.

<p class="practice"><a href="/learn/git/playground?c=tag" data-challenge="tag"><span>Practice</span>Tag a release</a></p>

## GitHub Releases
A **release** turns a tag into a download page with notes and files (an APK, a zip, an installer).

On GitHub: *Releases → Draft a new release*, choose the tag, click **Generate release notes** (it lists every merged PR since the last release), attach files and publish.

From the terminal:

```bash
gh release create v1.0.0 app-release.apk --generate-notes
```

`github.com/you/project/releases/latest` always links to the newest one, which makes a good download link for your README.
