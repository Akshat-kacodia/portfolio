---
title: "Contribute to Other Projects"
tagline: "Forks, issues and your first open-source pull request."
order: 11
stage: 3
track: GitHub
minutes: 12
topics:
  - "Fork vs Clone"
  - "Issues"
  - "Your First Contribution"
  - "Keep Your Fork Updated"
optional: []
practice: []
quiz:
  - q: "You want to contribute to a project you can't push to. What do you do first?"
    options: ["Clone it and push", "Fork it, then clone your fork", "Ask for admin access", "Download the ZIP"]
    answer: 1
    why: "You push to your fork and open a PR from there to the original."
  - q: "In a fork setup, what does upstream usually point to?"
    options: ["Your fork", "The original project", "Your local main", "GitHub Pages"]
    answer: 1
    why: "origin is your fork; upstream is where you pull new changes from."
  - q: "Before starting work on an issue in a big project, what should you do?"
    options: ["Start coding immediately", "Read CONTRIBUTING.md and comment on the issue", "Open a PR with no code", "Email the maintainer"]
    answer: 1
    why: "It avoids duplicated work and PRs that can't be accepted."
---

You can't push to someone else's repository. Instead you fork it, change your copy, and ask them to pull your change in.

## Fork vs Clone
- **Clone**: copies a repository to your **computer**.
- **Fork**: copies a repository to **your GitHub account**. You can push to your fork freely.

To contribute to a project you don't have write access to: **fork** it on GitHub (the *Fork* button, top right), then **clone your fork**.

```text
original (owner/project)  ──fork──▶  your fork (you/project)  ──clone──▶  your computer
          ▲                                                               │
          └──────────────────────── pull request ◀──── push ──────────────┘
```

If you **do** have write access (your team's repository), skip forking: clone it, push a branch and open a PR.

## Issues
**Issues** are a project's to-do list: bugs, feature ideas and questions. Open one from the *Issues* tab.

A useful bug report has:

- what you did (steps to reproduce),
- what you expected,
- what happened instead (error message, screenshot),
- your system: OS, app or browser version.

Use **labels** (`bug`, `good first issue`), **assignees** and `@username` mentions to organise and notify people. Close issues from a PR with `Fixes #12`.

## Your First Contribution
1. **Find an issue.** Search a project's issues for the `good first issue` label.
2. **Read `CONTRIBUTING.md`.** It explains setup, code style and how PRs are reviewed.
3. **Comment on the issue** that you'd like to work on it.
4. **Fork, clone, branch:**

   ```bash
   git clone https://github.com/you/project.git
   cd project
   git switch -c fix/typo-in-docs
   ```

5. **Make the change, commit and push to your fork:**

   ```bash
   git commit -am "Fix typo in installation guide"
   git push -u origin fix/typo-in-docs
   ```

6. **Open a pull request.** GitHub offers *Compare & pull request*; the base should be the **original** repository's `main`.

Small first PRs (docs fixes, tests, small bugs) get merged fastest.

## Keep Your Fork Updated
The original project keeps moving. Add it as a second remote called **`upstream`**, once:

```bash
git remote add upstream https://github.com/owner/project.git
git remote -v
```

Then, whenever you start new work:

```bash
git switch main
git fetch upstream
git merge upstream/main       # bring in their changes
git push                      # update your fork on GitHub
```

Or click **Sync fork** on your fork's GitHub page, then `git pull`.

> [!TIP]
> Always branch from an up-to-date `main`. Never commit directly to `main` in a fork, or syncing gets messy.
