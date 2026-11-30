---
title: "Recover Anything"
tagline: "Detached HEAD, lost commits and finding the commit that broke things."
order: 15
stage: 4
track: Git
minutes: 12
topics:
  - "Detached HEAD"
  - "The Reflog"
  - "Find a Bug with Bisect"
optional: ["Find a Bug with Bisect"]
practice: [detached, reflog]
quiz:
  - q: "You see 'You are in detached HEAD state'. What does it mean?"
    options: ["Your repository is broken", "You're on a specific commit, not on a branch", "GitHub is unreachable", "HEAD was deleted"]
    answer: 1
    why: "Look around freely. To keep new commits, create a branch with git switch -c."
  - q: "You ran git reset --hard and lost a commit. What finds it?"
    options: ["git log", "git reflog", "git status", "git stash list"]
    answer: 1
    why: "The reflog records every place HEAD has been, including commits no branch points to."
  - q: "What does git bisect do?"
    options: ["Splits a file in two", "Binary-searches history to find the commit that introduced a bug", "Deletes half the branches", "Merges two branches"]
    answer: 1
    why: "Mark a good and a bad commit; Git halves the range each step."
---

Committed work is very hard to lose in Git. These tools get it back.

## Detached HEAD
Normally HEAD points to a branch. If you check out a specific commit or tag, HEAD points straight at that commit instead. That's **detached HEAD**:

```console
$ git switch --detach HEAD~1
HEAD is now at 12b57ba Initial commit
```

It's safe for looking around and testing an old version. The catch: commits you make here belong to no branch, and are easy to lose when you switch away.

```bash
git switch -c experiment     # keep what you did here: put a branch on it
git switch main              # or just go back
```

<p class="practice"><a href="/learn/git/playground?c=detached" data-challenge="detached"><span>Practice</span>Save work from detached HEAD</a></p>

## The Reflog
The **reflog** is Git's private record of everywhere HEAD has been: every commit, checkout, reset, merge and rebase, on your computer.

```console
$ git reset --hard HEAD~1
HEAD is now at 21f6899 Initial commit
$ git log --oneline
21f6899 Initial commit
$ git reflog
21f6899 HEAD@{0}: reset: moving to HEAD~1
4e2b6c2 HEAD@{1}: commit: Add search page
21f6899 HEAD@{2}: commit (initial): Initial commit
$ git reset --hard HEAD@{1}
HEAD is now at 4e2b6c2 Add search page
$ git log --oneline
4e2b6c2 Add search page
21f6899 Initial commit
```

`HEAD@{1}` means "where HEAD was one step ago". Recovery options:

```bash
git reset --hard HEAD@{1}          # move the branch back there
git switch -c rescued 3f1d2c9      # or put a new branch on the lost commit
```

Reflog entries last about 90 days. They're local only, so they can't recover work that was never committed.

<p class="practice"><a href="/learn/git/playground?c=reflog" data-challenge="reflog"><span>Practice</span>Rescue lost commits</a></p>

## Find a Bug with Bisect
Something worked last week and is broken now, with 80 commits in between. `git bisect` binary-searches them: about 7 steps for 80 commits.

```bash
git bisect start
git bisect bad                 # the current commit is broken
git bisect good v1.0           # this tag (or hash) worked
# Git checks out a commit halfway. Test it, then tell Git:
git bisect good                # or: git bisect bad
# ...repeat until Git prints "<hash> is the first bad commit"
git bisect reset               # return to where you started
```

If a command can test it (exit code 0 = good), let Git run the whole search:

```bash
git bisect run npm test
```
