---
title: "What Git Is"
tagline: "The problem Git solves, and the one idea that makes the rest easy."
order: 1
stage: 1
track: Git
minutes: 6
topics:
  - "Why Version Control"
  - "Git vs GitHub"
  - "Commits Are Snapshots"
optional: []
practice: []
quiz:
  - q: "Which statement about Git and GitHub is true?"
    options: ["You need GitHub to use Git", "Git runs on your computer; GitHub is a website that hosts Git repositories", "GitHub is the command, Git is the website", "They are two names for the same tool"]
    answer: 1
    why: "Git works fully offline. GitHub (like GitLab or Bitbucket) is where you put a copy to share it."
  - q: "What does a commit store?"
    options: ["Only the lines you changed", "A snapshot of the whole project plus who, when and why", "A zip file of your folder", "A link to GitHub"]
    answer: 1
    why: "Each commit is a full snapshot. Git saves space by reusing files that didn't change."
  - q: "You commit on your laptop with no internet. What happens?"
    options: ["The commit fails", "It's saved locally and can be pushed later", "It's saved to GitHub automatically", "It's lost when you close the terminal"]
    answer: 1
    why: "Committing is local. Pushing to GitHub is a separate step."
---

Three short ideas. Once they click, every command in this course has an obvious reason to exist.

## Why Version Control
Without version control, projects end up like this:

```text
project-final.zip
project-final-v2.zip
project-final-v2-WORKING.zip
project-final-v2-WORKING-sana-edits.zip
```

You can't tell what changed between them, why, or which one is safe to use.

**Version control** keeps one folder and records a history of it. Each saved point has a message saying what changed and why. With it you can:

- **Go back** to any earlier version of one file or the whole project.
- **See exactly what changed**, line by line, and who changed it.
- **Try ideas safely** on a separate line of work, and throw them away if they fail.
- **Work with other people** on the same files without overwriting each other.

**Git** is the version control tool almost everyone uses today. It's free, fast and works offline.

## Git vs GitHub
They sound alike but do different jobs:

- **Git** is a program on your computer. It records history in a hidden `.git` folder inside your project. No account or internet needed.
- **GitHub** is a website that stores copies of Git projects online so you can back them up, share them and collaborate (pull requests, issues, code review).

You'll use both: Git for your daily work, GitHub to share it. GitLab and Bitbucket are alternatives to GitHub. They all host the same Git repositories.

> [!NOTE]
> Everything in Level 1 happens on your computer only. GitHub starts in [Create Your Account](/learn/git/github-start#create-your-account).

## Commits Are Snapshots
A **commit** is a saved snapshot of your whole project at one moment, plus:

- a **message** explaining the change ("Add login page"),
- the **author** and **date**,
- a link to the **previous commit**.

Chained together, commits form your project's history:

```text
Add home page  →  Add login page  →  Fix login typo
   (oldest)                            (newest)
```

Each commit gets a unique ID called a **hash**, like `a1b2c3d`. You use it to look at or return to that exact version.

Two things beginners often get wrong:

- Commits are **not automatic**. Git only records a snapshot when you run `git commit`.
- Commits are **local**. They stay on your computer until you push them to GitHub.

Next, you'll install Git and make your first commit.
