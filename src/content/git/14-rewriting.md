---
title: "Rewrite History"
tagline: "Reset, rebase, squash and cherry-pick, and when not to."
order: 14
stage: 4
track: Git
minutes: 18
topics:
  - "git reset in Depth"
  - "Rebase a Branch"
  - "Interactive Rebase"
  - "Cherry-Pick"
  - "Force Push Safely"
optional: []
practice: [rebase, squash, cherry-pick]
quiz:
  - q: "Which reset deletes uncommitted work?"
    options: ["--soft", "--mixed", "--hard", "All of them"]
    answer: 2
    why: "--soft keeps changes staged, --mixed keeps them unstaged, --hard throws them away."
  - q: "What's the golden rule of rebasing?"
    options: ["Always rebase main", "Don't rebase commits other people already have", "Rebase only on Fridays", "Rebase instead of committing"]
    answer: 1
    why: "Rebasing creates new commits; anyone who had the old ones ends up with a confusing duplicate history."
  - q: "After rebasing your own pushed feature branch, how should you push?"
    options: ["git push --force", "git push --force-with-lease", "git push -u", "You can't push"]
    answer: 1
    why: "--force-with-lease refuses if someone else pushed to that branch in the meantime."
---

These commands change commits that already exist. They're safe on your own unpushed work and dangerous on shared branches.

> [!WARNING]
> **The rule:** don't rewrite commits that other people have already pulled. On shared branches, use [Undo a Pushed Commit](/learn/git/undo#undo-a-pushed-commit) instead.

## git reset in Depth
`git reset` moves your branch back to an earlier commit. The mode decides what happens to the changes in the commits you "undo":

| Mode | Commits removed | Their changes are |
|---|---|---|
| `--soft` | yes | kept, **staged** |
| `--mixed` (default) | yes | kept, **unstaged** |
| `--hard` | yes | **deleted**, along with any uncommitted edits |

```bash
git reset --soft HEAD~3    # squash the last 3 commits into one: reset, then commit again
git reset HEAD~1           # undo the last commit, keep edits to re-stage selectively
git reset --hard origin/main   # throw away everything local and match GitHub
```

<div class="git-live" data-steps="git log --oneline ;; git reset --soft HEAD~2 ;; git status ;; git commit -m &quot;Add cart with totals&quot; ;; git log --oneline" data-setup="git init ;; echo &quot;# Shop&quot; &gt; README.md ;; git add . ;; git commit -m &quot;Initial commit&quot; ;; echo &quot;cart&quot; &gt; cart.js ;; git add . ;; git commit -m &quot;WIP cart&quot; ;; echo &quot;total&quot; &gt;&gt; cart.js ;; git commit -am &quot;WIP totals&quot;"></div>

The old commits aren't instantly destroyed; [The Reflog](/learn/git/recovery#the-reflog) can still find them for a few weeks.

## Rebase a Branch
`git rebase main` takes your branch's commits and replays them **on top of** the latest `main`, as if you'd started the branch today.

```text
before:  main  A ── B ── C              after:  main  A ── B ── C
                \                                                  \
         feature D ── E                                    feature  D' ── E'
```

```console
$ git switch feature/cart
Switched to branch 'feature/cart'
$ git rebase main
Successfully rebased and updated refs/heads/feature/cart.
$ git log --oneline --graph --all
* d612d76 Add cart
* 37f70f0 Add home page
* 1e1eaa4 Initial commit
```

**Merge or rebase?** Both bring `main`'s changes into your branch. Merge keeps history exactly as it happened, with merge commits. Rebase gives a straight line that's easier to read. Rebase your **own** branch before opening a PR; merge for everything shared.

If a conflict appears, fix the file, then:

```bash
git add file.txt
git rebase --continue     # or: git rebase --abort to go back
```

<p class="practice"><a href="/learn/git/playground?c=rebase" data-challenge="rebase"><span>Practice</span>Rebase a feature branch</a></p>

## Interactive Rebase
Tidy your last few commits before others see them: combine, reword, reorder or drop.

```bash
git rebase -i HEAD~3
```

Git opens a list in your editor, oldest first. Change the word in front of each commit and save:

```text
pick   a1b2c3d Add cart
squash e4f5a6b Fix typo in cart
squash 9c8d7e6 Fix cart again
```

| Word | Effect |
|---|---|
| `pick` | keep as is |
| `reword` | keep, edit the message |
| `squash` | merge into the commit above, combine messages |
| `fixup` | merge into the commit above, drop its message |
| `drop` | delete the commit |

```console
$ git log --oneline
263af21 Fix cart again
990ad29 Fix typo in cart
a064167 Add cart
be46570 Initial commit
$ git rebase -i HEAD~3
[detached HEAD 5283d91] Add cart
 Date: Wed Mar 4 09:10:00 2026 +0000
 1 file changed, 3 insertions(+)
 create mode 100644 cart.js
Successfully rebased and updated refs/heads/main.
$ git log --oneline
5283d91 Add cart
be46570 Initial commit
```

Three commits became one.

<p class="practice"><a href="/learn/git/playground?c=squash" data-challenge="squash"><span>Practice</span>Squash merge</a></p>

## Cherry-Pick
Copy one specific commit from another branch onto the current one, for example a bug fix you need on `main` without merging the whole feature:

```bash
git log --oneline feature/cart     # find the hash
git switch main
git cherry-pick 3f1d2c9
```

The copy gets a new hash. Pick several with `git cherry-pick A B C`. On a conflict: fix, `git add`, `git cherry-pick --continue`.

<p class="practice"><a href="/learn/git/playground?c=cherry-pick" data-challenge="cherry-pick"><span>Practice</span>Cherry-pick a fix</a></p>

## Force Push Safely
After amending, rebasing or resetting commits you already pushed, a normal push is rejected because GitHub's history no longer matches yours. To replace it:

```bash
git push --force-with-lease
```

`--force-with-lease` only overwrites if GitHub still has what you last saw. If a teammate pushed in the meantime, it refuses instead of deleting their work. Plain `--force` doesn't check.

Only force push **your own** branches. Never force push `main`.
