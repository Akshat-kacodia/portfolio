---
title: "Push, Pull and Clone"
tagline: "Keep your computer and GitHub in sync."
order: 9
stage: 2
track: Git & GitHub
minutes: 16
topics:
  - "Remotes and origin"
  - "Push Your Project"
  - "Clone a Repository"
  - "Pull and Fetch"
  - "When Push Is Rejected"
optional: []
practice: [push, teammate]
quiz:
  - q: "What does the -u in git push -u origin main do?"
    options: ["Pushes faster", "Remembers origin/main as the branch's upstream, so later you can just run git push", "Uploads untracked files", "Undoes the last push"]
    answer: 1
    why: "You only need -u the first time you push a branch."
  - q: "Difference between git fetch and git pull?"
    options: ["None", "fetch downloads new commits without changing your files; pull downloads and merges them", "fetch is for branches, pull is for tags", "pull only works on main"]
    answer: 1
    why: "pull = fetch + merge (or + rebase with --rebase)."
  - q: "Your push is rejected with 'fetch first'. What happened?"
    options: ["Your internet is down", "Someone pushed commits you don't have yet", "The branch was deleted", "You aren't signed in"]
    answer: 1
    why: "Pull their work first (git pull --rebase), then push again."
---

You'll put a project on GitHub, download one, and keep both sides up to date.

## Remotes and origin
A **remote** is a copy of your repository somewhere else, usually on GitHub. Its default name is **`origin`**.

```bash
git remote -v                                  # list remotes
git remote add origin https://github.com/you/shop.git
git remote set-url origin <new-url>            # change the address
git remote remove origin
```

Git also keeps **remote-tracking branches** like `origin/main`: your computer's memory of where `main` was on GitHub the last time you talked to it. `git status` compares against it:

```text
Your branch is ahead of 'origin/main' by 2 commits.
```

That means you have two commits GitHub doesn't have yet. Time to push.

## Push Your Project
To put an existing project on GitHub:

1. Create an **empty** repository on GitHub (no README, `.gitignore` or license).
2. Connect and push:

```console
$ git remote add origin https://github.com/alex/demo.git
$ git push -u origin main
branch 'main' set up to track 'origin/main'.
To https://github.com/alex/demo.git
 * [new branch]      main -> main
```

`-u` links your `main` to `origin/main`. After that, just:

```bash
git add .
git commit -m "Add cart page"
git push
```

Push a new branch the same way the first time: `git push -u origin feature/cart`.

Watch `origin/main` follow `main` when you push:

<div class="git-live" data-steps="git status ;; echo &quot;news&quot; &gt; news.md ;; git add . ;; git commit -m &quot;Add news page&quot; ;; git status ;; git push ;; git status" data-setup="git init ;; echo &quot;# Shop&quot; &gt; README.md ;; git add . ;; git commit -m &quot;Initial commit&quot; ;; git remote add origin https://github.com/you/shop.git ;; git push -u origin main"></div>

<p class="practice"><a href="/learn/git/playground?c=push" data-challenge="push"><span>Practice</span>Publish your commits</a></p>

## Clone a Repository
`git clone` downloads a repository with its full history and sets up `origin` for you. Copy the address from GitHub's green **Code** button:

```bash
git clone https://github.com/user/shop.git
cd shop
```

```bash
git clone https://github.com/user/shop.git my-shop   # choose the folder name
git clone --depth 1 https://github.com/user/big.git  # latest version only, much faster
```

> [!NOTE]
> Clone **once**. To get updates later, use `git pull` inside the folder. Don't clone again.

## Pull and Fetch
When others push (or you push from another computer), bring their commits down:

```bash
git pull            # download and merge into your current branch
```

`git pull` is two steps in one:

- `git fetch` downloads new commits and updates `origin/main`, but **doesn't touch your files**. Safe any time.
- Then it merges `origin/main` into your branch.

Fetch first when you want to look before merging:

```bash
git fetch
git log --oneline main..origin/main     # what's new on GitHub
git pull
```

> [!TIP]
> Pull before you start work each day, and before you push.

## When Push Is Rejected
If someone pushed while you were working, your push is refused:

```console
$ git push
To https://github.com/alex/demo.git
 ! [rejected]        main -> main (fetch first)
error: failed to push some refs to 'https://github.com/alex/demo.git'
hint: Updates were rejected because the remote contains work that you do not
hint: have locally. This is usually caused by another repository pushing to
hint: the same ref. If you want to integrate the remote changes, use
hint: 'git pull' before pushing again.
hint: See the 'Note about fast-forwards' in 'git push --help' for details.
```

Bring in their commits, then push again:

```bash
git pull --rebase
git push
```

`--rebase` puts your commits on top of theirs, keeping history in a straight line. Plain `git pull` works too; it adds a merge commit. If the same lines changed, you'll get a conflict to resolve ([Resolve and Finish](/learn/git/conflicts#resolve-and-finish)), then `git rebase --continue`.

To make `--rebase` the default:

```bash
git config --global pull.rebase true
```

> [!WARNING]
> Don't "fix" a rejected push with `git push --force`. It overwrites your teammate's commits on GitHub.

Try it: a teammate pushes, your push fails, you recover.

<div class="git-live" data-steps="git push ;; git pull --rebase ;; git push ;; git log --oneline --graph" data-setup="git init ;; echo &quot;# Shop&quot; &gt; README.md ;; git add . ;; git commit -m &quot;Initial commit&quot; ;; git remote add origin https://github.com/you/shop.git ;; git push -u origin main ;; echo &quot;mine&quot; &gt; mine.txt ;; git add . ;; git commit -m &quot;Add my page&quot; ;; @teammate"></div>

<p class="practice"><a href="/learn/git/playground?c=teammate" data-challenge="teammate"><span>Practice</span>Push after a teammate</a></p>
