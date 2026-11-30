---
title: "GitHub Actions"
tagline: "Run tests and deploy automatically on every push."
order: 17
stage: 4
track: GitHub
minutes: 16
topics:
  - "What Actions Do"
  - "Your First Workflow"
  - "Triggers"
  - "Secrets"
  - "Build an Android App"
optional: ["Build an Android App"]
practice: []
quiz:
  - q: "Where must workflow files be saved?"
    options: ["The project root", ".github/workflows/", "docs/", "Anywhere ending in .yml"]
    answer: 1
    why: "GitHub only runs .yml/.yaml files in .github/workflows/."
  - q: "How should a workflow use an API key?"
    options: ["Paste it in the YAML", "Store it as a repository secret and read ${{ secrets.NAME }}", "Commit it in .env", "Put it in the README"]
    answer: 1
    why: "Secrets are encrypted and hidden in logs."
  - q: "What runs a job's steps?"
    options: ["Your laptop", "A runner: a fresh virtual machine GitHub provides", "GitHub Pages", "Copilot"]
    answer: 1
    why: "runs-on chooses ubuntu-latest, windows-latest or macos-latest."
---

**GitHub Actions** runs commands for you on GitHub's computers whenever something happens in your repository, such as a push or a pull request.

## What Actions Do
Common uses:

- **Test every pull request**, so broken code is caught before it's merged (*continuous integration*, CI).
- **Deploy** a website or app when `main` changes.
- **Automate chores**: label issues, publish releases, run a weekly job.

The vocabulary:

- **Workflow**: a YAML file in `.github/workflows/`.
- **Trigger** (`on:`): the event that starts it.
- **Job**: a group of steps that runs on one **runner**, a fresh virtual machine with Linux, Windows or macOS.
- **Step**: one command (`run:`) or a reusable action (`uses:`).

Results appear in the *Actions* tab and as a ✓ or ✗ next to commits and PRs.

Public repositories run free. Private ones get a free monthly allowance of minutes.

## Your First Workflow
Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4        # download your code
      - uses: actions/setup-node@v4      # install Node.js
        with:
          node-version: 20
      - run: npm ci                      # install dependencies
      - run: npm test                    # run the tests
```

Commit and push it, then open the *Actions* tab to watch it run. Click a failed step to read its log.

For Python, swap the setup step for `actions/setup-python@v5`; for Java/Kotlin, `actions/setup-java@v4`. GitHub suggests starter workflows for your language under *Actions → New workflow*.

> [!WARNING]
> YAML uses indentation for structure. Use spaces, never tabs, and keep items lined up exactly.

**Test on all three systems** with a matrix:

```yaml
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, windows-latest, macos-latest]
```

## Triggers
```yaml
on:
  push:
    branches: [main]          # pushes to main
  pull_request:               # PRs opened or updated
  schedule:
    - cron: "0 3 * * 1"       # every Monday 03:00 UTC
  workflow_dispatch:          # a "Run workflow" button in the Actions tab
  release:
    types: [published]        # when you publish a release
```

Limit a workflow to certain files with `paths: ["android/**"]` under `push` or `pull_request`.

## Secrets
Never put keys or passwords in a workflow file. Save them under *Settings → Secrets and variables → Actions → New repository secret*, then use them:

```yaml
      - run: ./deploy.sh
        env:
          API_KEY: ${{ secrets.API_KEY }}
```

Secret values are hidden as `***` in logs. Workflows from forks can't read your secrets.

GitHub also gives every run a `GITHUB_TOKEN` automatically, for actions that comment, label or publish in the same repository.

## Build an Android App
Build and test an Android project on every PR, and keep the APK as a download:

```yaml
name: Android CI
on: [push, pull_request]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17
      - uses: gradle/actions/setup-gradle@v4
      - run: ./gradlew testDebugUnitTest assembleDebug
      - uses: actions/upload-artifact@v4
        with:
          name: app-debug
          path: app/build/outputs/apk/debug/app-debug.apk
```

> [!NOTE]
> If you created the project on Windows, `gradlew` may lose its "executable" flag, and the build fails with *Permission denied*. Fix it once: `git update-index --chmod=+x gradlew`, then commit.
