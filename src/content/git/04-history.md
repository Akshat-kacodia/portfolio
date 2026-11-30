---
title: "Look at History"
tagline: "Find what changed, when, and by whom."
order: 4
stage: 1
track: Git
minutes: 12
topics:
  - "git log"
  - "git diff"
  - "git show"
  - "What HEAD Means"
optional: []
practice: [history]
quiz:
  - q: "git log filled the screen and the prompt is gone. How do you get back?"
    options: ["Ctrl + Z", "Press q", "Close the terminal", "Type exit"]
    answer: 1
    why: "Long output opens in a pager. q quits, Space scrolls a page, / searches."
  - q: "You staged a change with git add. Which command shows it?"
    options: ["git diff", "git diff --staged", "git log", "git status -s"]
    answer: 1
    why: "Plain git diff shows only changes that are not staged yet."
  - q: "What is HEAD?"
    options: ["The first commit", "The commit you currently have checked out, usually the tip of your branch", "The newest commit on GitHub", "The top folder of the project"]
    answer: 1
    why: "HEAD~1 is the commit before it, HEAD~2 two before, and so on."
---

Four commands answer almost every question about your project's past.

## git log
`git log` lists commits, newest first:

```console
$ git log
commit 206a2bd1a816ed4558dd9ecbc7d3fbdcf146dc28
Author: Alex Doe <alex@example.com>
Date:   Mon Mar 2 20:20:00 2026 +0000

    Add styles

commit 2c57c7f79d3f1ef53aadbe605d41772ba23cd28e
Author: Alex Doe <alex@example.com>
Date:   Mon Mar 2 19:29:00 2026 +0000

    Add README
```

The compact form you'll use most:

```console
$ git log --oneline
67635cf Add cart
feff7f9 Add styles
af2d02c Add README
```

Useful options:

```bash
git log --oneline --graph --all    # every branch, drawn as a graph
git log -5                         # only the last 5 commits
git log -- style.css               # commits that touched one file
git log --author="Sana"            # commits by one person
git log --grep="login"             # commits whose message mentions "login"
```

> [!TIP]
> When output is longer than the screen, Git shows it in a **pager**. Scroll with the arrow keys or Space, and press **`q`** to quit.

<p class="practice"><a href="/learn/git/playground?c=history" data-challenge="history"><span>Practice</span>Find who changed a file</a></p>

## git diff
`git diff` shows the exact lines that changed:

```console
$ git diff
diff --git a/info.txt b/info.txt
index bc00ffb..a60f156 100644
--- a/info.txt
+++ b/info.txt
@@ -1,2 +1,3 @@
 Welcome
-Open 9-5
+Open 8-6
+Closed Sundays
```

Lines starting with `-` were removed, `+` were added. A changed line shows as one removal and one addition.

Which diff you get depends on where the change is:

```bash
git diff                  # edited but not staged
git diff --staged         # staged, will go into the next commit
git diff HEAD~1 HEAD      # between the previous commit and the latest
git diff main feature     # between two branches
git diff --stat           # just file names and line counts
```

> [!TIP]
> VS Code shows the same information visually: open the **Source Control** panel and click a file.

## git show
`git show` displays one commit: its message, author, date and changes.

```bash
git show              # the latest commit
git show 4e1c2a7      # a specific commit (use the hash from git log)
git show HEAD~1       # the commit before the latest
git show HEAD~1:style.css   # a file as it was in that commit
```

You only need the first 4–7 characters of a hash, as long as they're unique.

## What HEAD Means
**HEAD** means "where you are right now": the commit you have checked out. Normally it points to your current branch, and the branch points to its newest commit.

You can count back from it:

- `HEAD` is the current commit.
- `HEAD~1` is one before it.
- `HEAD~3` is three before it.

```console
$ git log --oneline
326eece Add cart
ff7316e Add styles
2ea279c Add README
$ git show --stat --oneline HEAD~1
ff7316e Add styles
 style.css | 1 +
 1 file changed, 1 insertion(+)
```

You'll see `HEAD` in many commands, especially when undoing things in the next chapter.
