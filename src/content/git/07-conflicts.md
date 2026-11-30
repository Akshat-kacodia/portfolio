---
title: "Merge Conflicts"
tagline: "Why they happen and how to fix one calmly."
order: 7
stage: 2
track: Git
minutes: 10
topics:
  - "Why Conflicts Happen"
  - "Read a Conflict"
  - "Resolve and Finish"
optional: []
practice: [conflict]
quiz:
  - q: "What causes a merge conflict?"
    options: ["Two branches changed the same lines differently", "Two people used the same branch name", "A file is too big", "You forgot to pull"]
    answer: 0
    why: "Changes to different lines or different files merge automatically."
  - q: "You've edited the conflicted file. What's next?"
    options: ["git push", "git add the file, then git commit", "git merge again", "git restore the file"]
    answer: 1
    why: "Staging the file tells Git the conflict is resolved. The commit finishes the merge."
  - q: "You're lost in the middle of a conflicted merge. How do you go back to before it started?"
    options: ["git merge --abort", "Delete the file", "git stash drop", "git branch -D main"]
    answer: 0
    why: "During a rebase, the equivalent is git rebase --abort."
---

Conflicts look scary but they're routine. Git just needs you to make one decision it can't make for you.

## Why Conflicts Happen
Git merges changes automatically when they touch **different files** or **different lines**. It stops only when two branches changed **the same lines** in different ways, because it can't know which version is right.

```text
main:            "Open Mon-Sat 9-5"
feature/hours:   "Open daily 8-6"
```

Conflicts can happen during `git merge`, `git pull`, `git rebase`, `git cherry-pick` and `git revert`. They're fixed the same way every time.

You'll get fewer of them if you pull often, keep branches short-lived and avoid reformatting whole files in the same commit as real changes.

## Read a Conflict
When a merge conflicts, Git tells you which files need attention:

```console
$ git merge longer-hours
Auto-merging info.txt
CONFLICT (content): Merge conflict in info.txt
Automatic merge failed; fix conflicts and then commit the result.
$ git status
On branch main
You have unmerged paths.
  (fix conflicts and run "git commit")
  (use "git merge --abort" to abort the merge)

Unmerged paths:
  (use "git add <file>..." to mark resolution)
	both modified:   info.txt

no changes added to commit (use "git add" and/or "git commit -a")
```

Inside the file, Git marks both versions:

```text
Welcome to the shop
<<<<<<< HEAD
Open Mon-Sat 9-5
=======
Open daily 8-6
>>>>>>> longer-hours
```

- Between `<<<<<<< HEAD` and `=======`: **your** version (the branch you're on).
- Between `=======` and `>>>>>>>`: the version **coming in** from the other branch.

## Resolve and Finish
1. Open the file and edit it to what it **should** say. Keep one side, the other, or a mix. Delete all three marker lines.

   ```text
   Welcome to the shop
   Open Mon-Sat 8-6
   ```

2. Stage the file and commit to finish the merge:

   ```bash
   git add info.txt
   git commit
   ```

   Git suggests the message `Merge branch 'longer-hours'`. Save and close the editor (in Vim: `Esc`, then `:wq`).

Try it here. The merge has already conflicted. The demo overwrites the file with the fixed text, then stages and commits:

<div class="git-live" data-steps="cat info.txt ;; printf &quot;Welcome to the shop\nOpen Mon-Sat 8-6\n&quot; &gt; info.txt ;; git add info.txt ;; git commit -m &quot;Merge longer-hours&quot; ;; git log --oneline --graph" data-setup="git init ;; printf &quot;Welcome to the shop\nOpen daily 9-5\n&quot; &gt; info.txt ;; git add info.txt ;; git commit -m &quot;Add opening hours&quot; ;; git switch -c longer-hours ;; printf &quot;Welcome to the shop\nOpen daily 8-6\n&quot; &gt; info.txt ;; git commit -am &quot;Open longer&quot; ;; git switch main ;; printf &quot;Welcome to the shop\nOpen Mon-Sat 9-5\n&quot; &gt; info.txt ;; git commit -am &quot;Close on Sundays&quot; ;; git merge longer-hours"></div>

**In VS Code**, conflicted files show buttons above each conflict: *Accept Current*, *Accept Incoming* and *Accept Both*. Click one, check the result, save, then stage and commit.

**Want to start over?**

```bash
git merge --abort       # back to how things were before the merge
```

**Shortcut when you want one whole side:**

```bash
git checkout --ours info.txt      # keep your version
git checkout --theirs info.txt    # take the incoming version
git add info.txt
```

> [!TIP]
> Before committing, search the project for `<<<<<<<` to make sure no markers are left behind.

<p class="practice"><a href="/learn/git/playground?c=conflict" data-challenge="conflict"><span>Practice</span>Resolve a merge conflict</a></p>
