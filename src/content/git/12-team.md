---
title: "Work in a Team"
tagline: "Habits and settings that keep a shared repository healthy."
order: 12
stage: 3
track: GitHub
minutes: 12
topics:
  - "Commit Messages That Help"
  - "Protect main"
  - "Issue and PR Templates"
  - "Plan with Projects"
  - "Organizations"
optional: ["Issue and PR Templates", "Plan with Projects", "Organizations"]
practice: []
quiz:
  - q: "Which commit message is best?"
    options: ["fixed stuff", "Fix crash when cart is empty", "Updated files", "final final v2"]
    answer: 1
    why: "Imperative mood, specific, short. Add a body below it if the why isn't obvious."
  - q: "What does a branch protection rule on main typically enforce?"
    options: ["Nobody can read main", "Changes go through a PR with approval and passing checks", "main can't be cloned", "Commits must be signed by GitHub"]
    answer: 1
    why: "Set it under Settings → Branches (or Rules → Rulesets)."
  - q: "Where do issue templates live?"
    options: [".github/ISSUE_TEMPLATE/", "README.md", ".gitignore", "The wiki"]
    answer: 0
    why: "A PR template goes in .github/pull_request_template.md."
---

Git works the same alone or in a team. What changes is agreeing on how you use it.

## Commit Messages That Help
Six months from now, `git log` is how you'll find out why something changed. Write messages for that moment.

```text
Fix crash when cart is empty

The total was computed with reduce() without a starting value,
which throws on an empty array. Start from 0 instead.

Fixes #31
```

- **Subject line**: under ~50 characters, starts with a verb in the imperative ("Fix", "Add", "Remove"), no full stop.
- **Blank line**, then an optional **body** explaining *why*, not *how*.

Many teams use the **Conventional Commits** prefixes, which tools can use to build changelogs:

```text
feat: add product search
fix: handle empty cart
docs: explain how to run tests
refactor: split checkout into smaller functions
```

One commit should do one thing. "Fix login and rename variables and update README" should be three commits.

## Protect main
Stop anyone (including you) from pushing broken code straight to `main`. In the repository, open *Settings → Branches → Add rule* (or *Rules → Rulesets*) for `main` and turn on:

- **Require a pull request before merging**, with at least **1 approval**.
- **Require status checks to pass** (your tests in [What Actions Do](/learn/git/actions#what-actions-do)).
- **Block force pushes** and deletion.

Add a **`CODEOWNERS`** file to request reviews from the right people automatically:

```text
# .github/CODEOWNERS
*            @team-lead
/android/    @sana
/docs/       @akshat
```

## Issue and PR Templates
Templates pre-fill new issues and PRs so people include what you need.

```text
.github/
  ISSUE_TEMPLATE/
    bug_report.md
    feature_request.md
  pull_request_template.md
```

```markdown
<!-- .github/pull_request_template.md -->
## What changed

## How to test

- [ ] I ran the app and checked the change
- [ ] Tests pass
```

## Plan with Projects
**GitHub Projects** is a board or table built from your issues and PRs, like Trello inside GitHub. Create one from your profile or organization → *Projects → New project*.

- Use a **Board** with columns such as *Todo*, *In progress*, *Done*.
- Add custom fields: priority, size, sprint, due date.
- Turn on the built-in **workflows** so items move to *Done* automatically when an issue closes or a PR merges.

## Organizations
An **organization** is a shared account for a team, club or company (`github.com/ieee-nsut`). Repositories belong to the organization, not one person, so they survive when members leave.

- Create one from *+ → New organization* (free plan available).
- Invite members, and group them into **teams** like `@ieee-nsut/android`.
- Give teams access per repository: *Read*, *Triage*, *Write*, *Maintain* or *Admin*. Give people the least access they need.
