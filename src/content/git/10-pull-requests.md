---
title: "Pull Requests"
tagline: "Propose a change, get it reviewed, merge it."
order: 10
stage: 3
track: GitHub
minutes: 14
topics:
  - "The GitHub Flow"
  - "Open a Pull Request"
  - "Review a Pull Request"
  - "Update a Pull Request"
  - "Merge and Clean Up"
optional: []
practice: []
quiz:
  - q: "A reviewer asks for changes on your open PR. How do you update it?"
    options: ["Close it and open a new one", "Commit to the same branch and push; the PR updates itself", "Edit the code on main", "Email the reviewer a zip"]
    answer: 1
    why: "A PR always shows the latest state of its branch."
  - q: "What does 'Squash and merge' do?"
    options: ["Deletes the PR", "Combines all the PR's commits into one commit on main", "Merges without review", "Rebases main onto the branch"]
    answer: 1
    why: "It keeps main's history to one commit per feature."
  - q: "What does writing 'Fixes #12' in a PR description do?"
    options: ["Nothing", "Closes issue #12 automatically when the PR is merged", "Assigns issue #12 to you", "Makes the PR number 12"]
    answer: 1
    why: "Closes and Resolves work too."
---

A **pull request** (PR) asks to merge one branch into another, usually into `main`. It's where code gets discussed, reviewed and tested before it lands.

## The GitHub Flow
Most teams, and most open-source projects, work like this:

1. **Update main:** `git switch main && git pull`
2. **Branch:** `git switch -c feature/search`
3. **Commit** your work in small steps.
4. **Push** the branch: `git push -u origin feature/search`
5. **Open a pull request** on GitHub.
6. **Review:** teammates comment; you push fixes.
7. **Merge** the PR, then **delete** the branch.

`main` only ever receives reviewed code, so it always works.

## Open a Pull Request
After pushing a branch, GitHub shows a yellow banner: **Compare & pull request**. Click it, or go to the *Pull requests* tab → *New pull request*.

- **base**: the branch you want to merge **into** (usually `main`).
- **compare**: your branch.

Write a description a reviewer can act on:

```markdown
## What
Adds search to the products page.

## Why
Users couldn't find items in long lists. Fixes #12.

## How to test
1. Open /products
2. Type "shoe" in the search box
```

`Fixes #12` closes issue 12 automatically when the PR merges. Add screenshots for anything visual.

Not ready for review yet? Choose **Create draft pull request**.

From the terminal with the GitHub CLI:

```bash
gh pr create --fill          # title and body from your commits
gh pr create --draft
```

## Review a Pull Request
Open the PR's **Files changed** tab:

- Click the **+** next to a line to comment on it.
- Click the ± icon in a comment box to **suggest a change** the author can apply with one click.
- Finish with **Review changes**: *Comment*, *Approve* or *Request changes*.

What to look for: does it do what the description says, could it break something, is it understandable? Be specific and kind: "This loop runs once per item; could we use a set?" helps more than "This is slow."

To try a PR on your own computer:

```bash
gh pr checkout 42
```

## Update a Pull Request
Just commit and push to the same branch. The PR updates itself:

```bash
git add .
git commit -m "Handle empty search"
git push
```

If `main` moved on and GitHub says the branch is out of date or has conflicts, bring `main` into your branch:

```bash
git switch feature/search
git pull origin main          # merge the latest main
# fix any conflicts, then:
git push
```

## Merge and Clean Up
The green merge button has three options:

| Option | Result on main | Use when |
|---|---|---|
| **Create a merge commit** | All commits plus a merge commit | You want the full history |
| **Squash and merge** | One commit for the whole PR | Most feature PRs (keeps main tidy) |
| **Rebase and merge** | The PR's commits, in a line | The commits are already clean |

After merging, click **Delete branch**, then tidy up locally:

```bash
git switch main
git pull
git branch -d feature/search
git fetch --prune        # forget branches deleted on GitHub
```
