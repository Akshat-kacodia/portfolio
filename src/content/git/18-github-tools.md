---
title: "More GitHub Tools"
tagline: "The CLI, free hosting, cloud editors, AI help and security."
order: 18
stage: 4
track: GitHub
minutes: 14
topics:
  - "GitHub CLI"
  - "GitHub Pages"
  - "Security Basics"
  - "Codespaces"
  - "Copilot"
optional: ["Codespaces", "Copilot"]
practice: []
quiz:
  - q: "You named a repository username.github.io and enabled Pages. Where is the site?"
    options: ["github.com/username", "https://username.github.io", "pages.github.com/username", "Nowhere until you buy a domain"]
    answer: 1
    why: "Other repositories publish at username.github.io/repo-name."
  - q: "What does Dependabot do?"
    options: ["Writes your features", "Warns about vulnerable dependencies and opens PRs to update them", "Runs your app", "Reviews your code style"]
    answer: 1
    why: "Turn it on under Settings → Code security."
  - q: "Which command opens a pull request from the terminal?"
    options: ["git pr", "gh pr create", "git push --pr", "gh open"]
    answer: 1
    why: "gh pr list, gh pr checkout and gh pr merge cover the rest."
---

Useful extras once the basics feel comfortable.

## GitHub CLI
`gh` brings GitHub to your terminal. Install it:

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

```powershell
winget install --id GitHub.cli
```

</div>
<div class="os-pane" data-os="mac">

```bash
brew install gh
```

</div>
<div class="os-pane" data-os="linux">

```bash
sudo apt install gh       # or see github.com/cli/cli#installation
```

</div>
</div>

Then sign in once with `gh auth login`. The commands you'll actually use:

```bash
gh repo create shop --public --source=. --push   # put this folder on GitHub
gh repo clone owner/project
gh pr create --fill                              # open a PR
gh pr list
gh pr checkout 42                                # try someone's PR locally
gh pr merge --squash --delete-branch
gh issue create --title "Cart total wrong" --label bug
gh browse                                        # open the repo in your browser
```

## GitHub Pages
**GitHub Pages** hosts static websites (HTML, CSS, JavaScript) from a repository, free, with HTTPS.

1. Put an `index.html` in a repository.
2. *Settings → Pages → Deploy from a branch →* `main`, folder `/ (root)`, *Save*.
3. After about a minute it's live at `https://username.github.io/repo-name`.

A repository named exactly `username.github.io` publishes at `https://username.github.io`.

Sites that need a build step (React, Vite, Astro) use *Source: GitHub Actions* and the starter workflow GitHub suggests. For a project site, set your framework's base path to `/repo-name/` so links work.

## Security Basics
Turn these on for every repository under *Settings → Code security* (free for public repositories):

- **Dependabot alerts and updates**: warns when a library you use has a known vulnerability and opens a PR to update it.
- **Secret scanning with push protection**: blocks a push that contains an API key or token.
- **Code scanning (CodeQL)**: finds common security bugs in your own code on every PR.

And for your account: **two-factor authentication**, and fine-grained personal access tokens with an expiry date instead of tokens that last forever.

## Codespaces
A **Codespace** is a complete development environment in the cloud: VS Code in your browser, with the repository and its tools ready. Useful on a weak laptop, a shared computer, or to try a project without installing anything.

Open one from the green **Code** button → *Codespaces → Create codespace on main*. Personal accounts get free hours each month; stop codespaces you're not using.

For quick edits, press **`.`** on any repository page to open the lighter *github.dev* editor.

## Copilot
**GitHub Copilot** is an AI assistant in VS Code, JetBrains IDEs (including Android Studio) and on github.com. It suggests code as you type, answers questions in a chat panel, and can summarise or review pull requests.

There's a free tier, and verified students get Copilot Pro through the Student Developer Pack. Treat its suggestions like a teammate's PR: read them, test them, and only commit code you understand.
