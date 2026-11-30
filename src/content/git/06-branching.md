---
title: "Branches"
tagline: "Work on something new without breaking what already works."
order: 6
stage: 2
track: Git
minutes: 16
topics:
  - "What a Branch Is"
  - "Create and Switch"
  - "Merge a Branch"
  - "List, Rename, Delete"
  - "Save Unfinished Work"
optional: []
practice: [branch-commit, ff-merge, merge-commit, rename, delete-branch, stash]
quiz:
  - q: "You want to merge feature/cart into main. Which branch should you be on?"
    options: ["feature/cart", "main", "Either one", "A new branch"]
    answer: 1
    why: "git merge brings another branch into the one you're on. Switch to main first."
  - q: "When does a merge create no merge commit (a fast-forward)?"
    options: ["Always", "When main has no new commits since the branch started", "When there's a conflict", "When you use git merge --no-ff"]
    answer: 1
    why: "Git just moves main forward to the branch's last commit."
  - q: "You need to switch branches but have half-finished edits you don't want to commit. What do you run?"
    options: ["git reset --hard", "git stash", "git branch -D", "git restore ."]
    answer: 1
    why: "stash saves the edits aside. git stash pop brings them back."
---

Branches let you build a feature or try an idea separately, then bring it in when it's ready.

## What a Branch Is
A **branch** is a separate line of commits. Your project starts with one branch, `main`. When you start a feature, you create a new branch; commits you make there don't touch `main` until you merge.

```text
main:            A ── B ── C
                       \
feature/login:          D ── E
```

Under the hood a branch is just a label pointing at a commit, so creating one is instant. Use a branch for every feature or fix, however small. `main` should always work.

## Create and Switch
```bash
git switch -c feature/login     # create a branch and switch to it
git switch main                 # switch to an existing branch
git switch -                    # switch back to the previous branch
```

Watch the graph: the new commit lands on `feature/login` and `main` stays where it was.

<div class="git-live" data-steps="git switch -c feature/login ;; echo &quot;login&quot; &gt; login.html ;; git add login.html ;; git commit -m &quot;Add login page&quot; ;; git switch main ;; ls" data-setup="git init ;; echo &quot;# Shop&quot; &gt; README.md ;; git add . ;; git commit -m &quot;Initial commit&quot;"></div>

When you switch, Git changes the files in your folder to match that branch. `login.html` vanishes on `main` and reappears on `feature/login`. Nothing is lost.

> [!NOTE]
> Older tutorials use `git checkout -b name` and `git checkout name`. They do the same thing. `git switch` is the newer, clearer command.

If you have uncommitted changes that would be overwritten, Git refuses to switch. Commit them or [Save Unfinished Work](#save-unfinished-work) them first.

<p class="practice"><a href="/learn/git/playground?c=branch-commit" data-challenge="branch-commit"><span>Practice</span>Work on a branch</a></p>

## Merge a Branch
When the feature is done, switch to the branch that should **receive** it and merge:

```bash
git switch main
git merge feature/login
```

There are two kinds of merge:

- **Fast-forward.** If `main` hasn't changed since you branched, Git just moves `main` forward. No new commit.
- **Merge commit.** If both branches have new commits, Git combines them in a new commit with two parents.

<div class="git-live" data-steps="echo &quot;home&quot; &gt; home.html ;; git add . ;; git commit -m &quot;Add home page&quot; ;; git merge feature/cart -m &quot;Merge feature/cart&quot; ;; git log --oneline --graph" data-setup="git init ;; echo &quot;# Shop&quot; &gt; README.md ;; git add . ;; git commit -m &quot;Initial commit&quot; ;; git switch -c feature/cart ;; echo &quot;cart&quot; &gt; cart.js ;; git add . ;; git commit -m &quot;Add cart&quot; ;; git switch main"></div>

If both branches changed the same lines, Git stops and asks you to choose. That's a merge conflict, covered in the next chapter.

<p class="practice"><a href="/learn/git/playground?c=ff-merge" data-challenge="ff-merge"><span>Practice</span>Fast-forward merge</a></p>
<p class="practice"><a href="/learn/git/playground?c=merge-commit" data-challenge="merge-commit"><span>Practice</span>Create a merge commit</a></p>

## List, Rename, Delete
```bash
git branch                         # list branches; * marks the current one
git branch -a                      # include branches on GitHub
git branch -m new-name             # rename the current branch
git branch -m old-name new-name    # rename another branch
git branch -d feature/login        # delete a merged branch
git branch -D experiment           # force-delete an unmerged branch
```

Delete branches after merging so the list stays short. `-d` refuses if the branch has commits that aren't merged anywhere, which protects you from losing work. `-D` deletes anyway.

**Naming.** Use short, lowercase names with a type prefix: `feature/cart`, `fix/login-crash`, `docs/readme`.

<p class="practice"><a href="/learn/git/playground?c=rename" data-challenge="rename"><span>Practice</span>Fix a branch name</a></p>
<p class="practice"><a href="/learn/git/playground?c=delete-branch" data-challenge="delete-branch"><span>Practice</span>Clean up a merged branch</a></p>

## Save Unfinished Work
You're halfway through something and need to switch branches, for example to fix an urgent bug. Put your changes aside:

```bash
git stash              # save changes and clean the folder
git switch main        # do the other work...
git switch -           # come back
git stash pop          # bring the changes back
```

<div class="git-live" data-steps="echo &quot;half done&quot; &gt;&gt; README.md ;; git status ;; git stash ;; git status ;; git stash pop ;; git status" data-setup="git init ;; echo &quot;# Shop&quot; &gt; README.md ;; git add . ;; git commit -m &quot;Initial commit&quot;"></div>

More stash commands:

```bash
git stash -u                  # include new, untracked files
git stash push -m "cart wip"  # give it a name
git stash list                # see all stashes
git stash apply stash@{1}     # apply one without removing it
git stash drop stash@{1}      # delete one
```

<p class="practice"><a href="/learn/git/playground?c=stash" data-challenge="stash"><span>Practice</span>Pause your work</a></p>
