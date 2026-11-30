---
title: "Install and Set Up"
tagline: "Get Git running on Windows, macOS or Linux, and set it up once."
order: 2
stage: 1
track: Git
minutes: 10
topics:
  - "Install Git"
  - "Choose a Terminal"
  - "Tell Git Who You Are"
  - "Line Endings"
optional: []
practice: []
quiz:
  - q: "Where does git config --global save settings?"
    options: ["In the current project only", "In a file in your home folder, used by every project", "On GitHub", "In the system registry"]
    answer: 1
    why: "Global settings live in ~/.gitconfig. --local settings live in the project's .git/config and override them."
  - q: "What changes when you follow this course on Windows instead of macOS?"
    options: ["Every Git command", "Only file commands like creating files; Git commands stay the same", "Nothing at all", "You can't use GitHub"]
    answer: 1
    why: "git add, git commit and the rest are identical everywhere. Writing a file is Set-Content in PowerShell and echo in bash or zsh."
  - q: "What does core.autocrlf true do on Windows?"
    options: ["Deletes empty lines", "Converts line endings to CRLF when you check out files and back to LF when you commit", "Turns off line endings", "Makes Git case-sensitive"]
    answer: 1
    why: "The repository stores LF; your Windows editor sees CRLF. Everyone's history stays consistent."
---

You do this once per computer. It takes about five minutes.

## Install Git
Pick your system:

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

Download **Git for Windows** from [git-scm.com/download/win](https://git-scm.com/download/win) and run the installer. The defaults are fine. Two screens worth a look:

- **Default editor:** choose *Visual Studio Code* if you use it. Otherwise the default is Vim, which confuses most beginners.
- **Default branch name:** choose *Override* and type `main`.

Or install from PowerShell with winget:

```powershell
winget install --id Git.Git -e --source winget
```

This also installs **Git Bash** and **Git Credential Manager**, which handles GitHub sign-in for you later.

</div>
<div class="os-pane" data-os="mac">

macOS may already have Git. Open **Terminal** (press `Cmd + Space`, type *Terminal*) and run:

```bash
git --version
```

If Git isn't installed, macOS offers to install the **Command Line Developer Tools**. Click *Install*.

For a newer version, use [Homebrew](https://brew.sh):

```bash
brew install git
```

</div>
<div class="os-pane" data-os="linux">

Use your distribution's package manager:

```bash
sudo apt install git        # Ubuntu, Debian, Mint
sudo dnf install git        # Fedora
sudo pacman -S git          # Arch
```

</div>
</div>

Check it worked. Open a **new** terminal window and run:

```bash
git --version
```

```console
$ git --version
git version 2.47.1
```

Any version from the last few years is fine.

## Choose a Terminal
Git is a command-line tool, so you'll type commands in a **terminal**.

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

You have two good options, and Git works the same in both:

- **PowerShell**, built into Windows (or the terminal inside VS Code).
- **Git Bash**, installed with Git. It understands Linux-style commands.

Pick **Windows** at the top of any lesson and the examples switch to PowerShell. Only the file commands differ:

| Task | PowerShell | Git Bash, macOS, Linux |
|---|---|---|
| Write a file | `Set-Content notes.txt "hi"` | `echo "hi" > notes.txt` |
| Add a line | `Add-Content notes.txt "more"` | `echo "more" >> notes.txt` |
| Create an empty file | `New-Item notes.txt` | `touch notes.txt` |
| Show a file | `cat notes.txt` | `cat notes.txt` |
| List files | `ls` | `ls` |

> [!WARNING]
> In Windows PowerShell 5.1, `echo "hi" > notes.txt` saves the file as UTF-16, which Git treats as binary, so diffs stop working. Use `Set-Content` as shown, or PowerShell 7.

</div>
<div class="os-pane" data-os="mac">

Use the built-in **Terminal** app, or the terminal inside VS Code. Every command in this course works as written.

</div>
<div class="os-pane" data-os="linux">

Use your usual terminal, or the one inside VS Code. Every command in this course works as written.

</div>
</div>

Four commands are enough to get around:

```bash
pwd                 # where am I?
ls                  # what's in this folder?
cd my-project       # go into a folder
cd ..               # go up one level
```

## Tell Git Who You Are
Every commit records a name and email. Set them once:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main
```

Use the **same email as your GitHub account**, so GitHub links your commits to your profile.

> [!TIP]
> Don't want your email to be public? On GitHub, open *Settings → Emails*, tick *Keep my email addresses private*, and use the `…@users.noreply.github.com` address shown there.

Set the editor Git opens for longer messages. VS Code is the friendliest:

```bash
git config --global core.editor "code --wait"
```

Check your settings:

```console
$ git config --global --list
user.name=Your Name
user.email=you@example.com
init.defaultbranch=main
core.editor=code --wait
```

**`--global` vs `--local`.** `--global` applies to every repository on your computer. Run the same command inside a project with `--local` instead to override it for that project only, for example a work email in a work repository.

## Line Endings
Windows ends lines of text with two characters (`CRLF`). macOS and Linux use one (`LF`). If a team mixes them, every line looks "changed" in Git.

Tell Git how to handle it, once per computer:

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

```bash
git config --global core.autocrlf true
```

Files are stored with `LF` in the repository and converted to `CRLF` in your folder. The Git for Windows installer already sets this by default.

You may see this warning. It's harmless and means the setting is working:

```text
warning: in the working copy of 'index.html', LF will be replaced by CRLF the next time Git touches it
```

Also worth turning on, so very deep folders (common in `node_modules`) don't fail:

```bash
git config --global core.longpaths true
```

</div>
<div class="os-pane" data-os="mac linux">

```bash
git config --global core.autocrlf input
```

Git converts any `CRLF` to `LF` when you commit and leaves files alone otherwise.

</div>
</div>

For a team project, add a `.gitattributes` file to the repository so the rule travels with the code:

```text
* text=auto
*.sh text eol=lf
*.bat text eol=crlf
```
