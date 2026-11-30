---
title: "Fix Mistakes"
tagline: "Undo the common slip-ups without losing work."
order: 5
stage: 1
track: Git
minutes: 14
topics:
  - "Which Undo Do I Need?"
  - "Throw Away Changes"
  - "Fix the Last Commit"
  - "Undo the Last Commit"
  - "Undo a Pushed Commit"
optional: []
practice: [amend, undo-commit, revert]
quiz:
  - q: "You committed with a typo in the message and haven't pushed. Fastest fix?"
    options: ["git revert HEAD", "git commit --amend -m \"Correct message\"", "Delete the .git folder", "git reset --hard HEAD~1"]
    answer: 1
    why: "--amend replaces the last commit. Only do this before pushing."
  - q: "A bad commit is already on GitHub and teammates have pulled it. What should you use?"
    options: ["git reset --hard HEAD~1 and force push", "git revert <hash>", "git commit --amend", "git restore ."]
    answer: 1
    why: "revert adds a new commit that undoes the old one, without rewriting history others already have."
  - q: "What does git restore app.js do?"
    options: ["Recovers a deleted commit", "Discards unstaged edits to app.js, permanently", "Unstages app.js", "Downloads app.js from GitHub"]
    answer: 1
    why: "Edits that were never committed or stashed can't be recovered afterwards."
---

Almost every mistake in Git can be undone. The trick is picking the right command for where the mistake is.

## Which Undo Do I Need?
| What happened | Command |
|---|---|
| Edited a file and want the last committed version back | `git restore file` |
| Staged a file by mistake | `git restore --staged file` |
| Wrong message or forgot a file in the **last** commit (not pushed) | `git commit --amend` |
| Want to undo the last commit but keep the changes (not pushed) | `git reset --soft HEAD~1` |
| A commit that's **already pushed** is wrong | `git revert <hash>` |

The rule that decides most of these: **if you've already pushed, don't rewrite history. Use `git revert`.**

Lost something after a reset or a bad rebase? [The Reflog](/learn/git/recovery#the-reflog) can almost always get it back.

## Throw Away Changes
Discard edits to a file and go back to the last committed version:

```bash
git restore style.css      # one file
git restore .              # every file in the current folder
```

Unstage a file but keep your edits:

```bash
git restore --staged style.css
```

```console
$ echo "oops" >> README.md
$ git status -s
 M README.md
$ git restore README.md
$ git status -s
$ cat README.md
# Shop
```

> [!WARNING]
> `git restore file` can't be undone. Edits that were never committed are gone for good. If you're not sure, use [Save Unfinished Work](/learn/git/branching#save-unfinished-work) instead, which puts them aside.

`git restore` doesn't touch untracked (new) files. Delete those yourself, or preview with `git clean -n` and remove them with `git clean -f`.

## Fix the Last Commit
Wrong message?

```bash
git commit --amend -m "Add login page"
```

Forgot a file?

```bash
git add forgotten.js
git commit --amend --no-edit       # keep the same message
```

`--amend` replaces the last commit with a new one. The old one disappears from your history.

> [!WARNING]
> Only amend commits you haven't pushed. If you already pushed, amending means you'd have to force push, which can break teammates' copies.

<p class="practice"><a href="/learn/git/playground?c=amend" data-challenge="amend"><span>Practice</span>Fix a typo in the last message</a></p>

## Undo the Last Commit
Committed too early, or on the wrong branch? Take the commit back and keep its changes staged:

```bash
git reset --soft HEAD~1
```

```console
$ git log --oneline
f47343f WIP cart
34faf65 Add README
$ git reset --soft HEAD~1
$ git log --oneline
34faf65 Add README
$ git status -s
A  cart.js
```

The commit is gone, and `cart.js` is still staged, ready to commit again properly.

To also throw the changes away completely, use `git reset --hard HEAD~1`. It deletes the work, so be sure. [git reset in Depth](/learn/git/rewriting#git-reset-in-depth) explains all three reset modes.

<p class="practice"><a href="/learn/git/playground?c=undo-commit" data-challenge="undo-commit"><span>Practice</span>Undo a commit, keep the work</a></p>

## Undo a Pushed Commit
`git revert` creates a **new commit** that does the opposite of an old one. History isn't rewritten, so it's safe on branches other people use.

```console
$ git log --oneline
98d6d79 Make everything free
a70bc98 Add README
$ git revert --no-edit HEAD
[main 8e947a7] Revert "Make everything free"
 Date: Tue Mar 3 14:45:00 2026 +0000
 1 file changed, 1 deletion(-)
 delete mode 100644 prices.txt
$ git log --oneline
8e947a7 Revert "Make everything free"
98d6d79 Make everything free
a70bc98 Add README
```

Revert any commit by its hash, not just the latest:

```bash
git revert 3f1d2c9
git push
```

If later commits changed the same lines, Git may stop with a conflict. Resolve it like a merge conflict ([Resolve and Finish](/learn/git/conflicts#resolve-and-finish)), then run `git revert --continue`.

<p class="practice"><a href="/learn/git/playground?c=revert" data-challenge="revert"><span>Practice</span>Safely undo a pushed commit</a></p>
