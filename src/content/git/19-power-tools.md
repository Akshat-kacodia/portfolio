---
title: "Power Tools"
tagline: "Shortcuts and features for bigger projects. Learn them when you need them."
order: 19
stage: 4
track: Git
minutes: 14
topics:
  - "Aliases"
  - "Hooks"
  - "Worktrees"
  - "Submodules"
  - "Large Files"
optional: ["Hooks", "Worktrees", "Submodules", "Large Files"]
practice: []
quiz:
  - q: "After git config --global alias.lg \"log --oneline --graph --all\", what do you type?"
    options: ["git alias lg", "git lg", "lg", "git log lg"]
    answer: 1
    why: "Aliases become new Git subcommands."
  - q: "Where do local hook scripts live?"
    options: [".github/hooks", ".git/hooks", "~/.githooks only", "The README"]
    answer: 1
    why: ".git isn't committed, so teams share hooks with a tool or core.hooksPath."
  - q: "You cloned a project with submodules and the folders are empty. What do you run?"
    options: ["git pull", "git submodule update --init --recursive", "git clone again", "git fetch --all"]
    answer: 1
    why: "Or clone with --recurse-submodules next time."
---

None of these are needed day to day. Each solves a specific problem; come back when you have it.

## Aliases
Shorten commands you type often:

```bash
git config --global alias.st status
git config --global alias.sw switch
git config --global alias.lg "log --oneline --graph --all"
git config --global alias.undo "reset --soft HEAD~1"
```

Now `git lg` draws the history graph and `git undo` takes back the last commit.

## Hooks
**Hooks** are scripts Git runs automatically at certain moments. The most useful is `pre-commit`, which runs before each commit and can block it, for example if tests or the linter fail.

Create `.git/hooks/pre-commit`:

```bash
#!/bin/sh
npm test || exit 1
```

Make it executable:

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

Nothing to do. Git for Windows runs hooks through its own shell. Keep the `#!/bin/sh` first line and save the file with `LF` line endings (VS Code shows `CRLF`/`LF` in the status bar; click to switch).

</div>
<div class="os-pane" data-os="mac linux">

```bash
chmod +x .git/hooks/pre-commit
```

</div>
</div>

`.git/hooks` isn't committed, so to share hooks with a team, keep them in a committed folder and point Git at it:

```bash
git config core.hooksPath .githooks
```

Or use a tool that installs them for everyone: **Husky** (JavaScript) or **pre-commit** (Python). Skip hooks once with `git commit --no-verify`.

## Worktrees
Need to work on two branches at once, say an urgent fix while a long build runs? Instead of stashing, check out the second branch in **another folder**:

```bash
git worktree add ../shop-hotfix main
cd ../shop-hotfix          # a full working copy of main
git worktree list
git worktree remove ../shop-hotfix
```

Both folders share the same repository, so commits made in one are visible in the other.

## Submodules
A **submodule** puts another Git repository inside yours, pinned to an exact commit. Used for shared libraries or themes.

```bash
git submodule add https://github.com/owner/ui-kit.git libs/ui-kit
git commit -m "Add ui-kit submodule"
```

Cloning a project that has submodules:

```bash
git clone --recurse-submodules https://github.com/you/app.git
# already cloned? then:
git submodule update --init --recursive
```

Submodules don't update themselves. To move to the library's newest version: `git submodule update --remote`, then commit. Many teams prefer a package manager (npm, Gradle) when one fits.

## Large Files
Git keeps every version of every file, so large binaries (videos, design files, datasets, model weights) make a repository slow to clone. GitHub blocks files over 100 MB.

**Git LFS** stores those files separately and keeps small pointers in the repository:

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

Included with Git for Windows.

</div>
<div class="os-pane" data-os="mac">

```bash
brew install git-lfs
```

</div>
<div class="os-pane" data-os="linux">

```bash
sudo apt install git-lfs
```

</div>
</div>

```bash
git lfs install                 # once per computer
git lfs track "*.psd" "*.mp4"   # writes the rules to .gitattributes
git add .gitattributes
git add design.psd
git commit -m "Add design file with LFS"
```

GitHub's free plan includes limited LFS storage. Often the better fix is not committing generated or huge files at all ([Ignore Files](/learn/git/first-repo#ignore-files)).
