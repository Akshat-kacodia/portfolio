---
title: "Your First Repository"
tagline: "The everyday loop: change files, stage them, commit."
order: 3
stage: 1
track: Git
minutes: 18
topics:
  - "Create a Repository"
  - "The Three Areas"
  - "git status"
  - "Stage Changes"
  - "Make a Commit"
  - "Ignore Files"
  - "Rename and Delete Files"
optional: []
practice: [init, first-commit, stage-one, ignore]
quiz:
  - q: "You edited app.js and ran git commit -m \"Fix\" without git add. What happens?"
    options: ["The change is committed", "Nothing is committed: the change isn't staged", "Git stages it automatically", "app.js is deleted"]
    answer: 1
    why: "Commits contain only what's staged. Git replies 'no changes added to commit'."
  - q: "Which file tells Git never to track .env?"
    options: [".gitconfig", ".gitignore", ".gitattributes", "README.md"]
    answer: 1
    why: "Add .env to .gitignore before your first commit."
  - q: "git commit opened a strange screen and you can't type a message. What is it and how do you leave?"
    options: ["A crash; close the terminal", "The Vim editor: press Esc, type :wq and press Enter", "A pager: press q", "GitHub login: enter your password"]
    answer: 1
    why: "Vim is Git's default editor. Use -m \"message\", or set VS Code as your editor."
---

You'll create a project, save two versions of it, and learn the loop you'll repeat every day.

## Create a Repository
A **repository** (repo) is a project folder whose history Git tracks. Make a folder, go into it and turn it into a repository:

```console
$ mkdir shop
$ cd shop
$ git init
Initialized empty Git repository in shop/.git/
```

`git init` creates a hidden `.git` folder. That folder **is** the repository: every commit and branch lives inside it. Your own files sit next to it as normal.

> [!WARNING]
> Never edit or delete the `.git` folder by hand. Deleting it deletes all history.

Run `git init` in the project's **top folder**, never in your home folder or Desktop. If you do it by mistake, delete that `.git` folder before you commit anything.

<p class="practice"><a href="/learn/git/playground?c=init" data-challenge="init"><span>Practice</span>Create a repository</a></p>

## The Three Areas
Git moves your changes through three places:

1. **Working directory**: your project folder. You edit files here.
2. **Staging area**: a list of changes you've picked for the next commit.
3. **Repository**: the commits saved in `.git`.

```text
 edit files  ──git add──▶  staging area  ──git commit──▶  repository
```

Why the middle step? It lets you choose. If you fixed a bug and also started a new feature, you can commit just the fix first, then the feature. Each commit stays small and easy to understand.

Watch a file move through all three areas. Click **Run next step**:

<div class="git-live" data-steps="echo &quot;# Shop&quot; &gt; README.md ;; git status ;; git add README.md ;; git status ;; git commit -m &quot;Add README&quot; ;; git status" data-setup="git init"></div>

## git status
`git status` shows which files changed and which are staged. It never changes anything, so run it whenever you're unsure.

```console
$ echo "# Shop" > README.md
$ echo "body {}" > style.css
$ git add README.md
$ git status
On branch main

No commits yet

Changes to be committed:
  (use "git rm --cached <file>..." to unstage)
	new file:   README.md

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	style.css
```

Read it top to bottom:

- **Changes to be committed** (green): staged. They'll go into the next commit.
- **Changes not staged for commit** (red): edited but not staged.
- **Untracked files** (red): new files Git has never saved.

For a compact view, add `-s`. The two columns are *staged* and *not staged*:

```console
$ echo "a { }" >> style.css
$ git status -s
AM style.css
?? notes.txt
```

`A` = added, `M` = modified, `??` = untracked. `AM` means a new file was staged and then edited again.

## Stage Changes
`git add` puts changes into the staging area:

```bash
git add README.md          # one file
git add src/               # a whole folder
git add .                  # everything in the current folder
```

Staging records the file **as it is right now**. If you edit it again after `git add`, run `git add` again to stage the new edit.

To unstage something without losing your edit:

```bash
git restore --staged README.md
```

> [!WARNING]
> `git add .` stages everything, including files you may not want such as passwords in `.env`, logs or build output. Run `git status` first and set up [Ignore Files](#ignore-files).

<p class="practice"><a href="/learn/git/playground?c=stage-one" data-challenge="stage-one"><span>Practice</span>Stage only one file</a></p>

## Make a Commit
A commit saves everything that's staged as a new snapshot:

```console
$ git add README.md
$ git commit -m "Add README"
[main (root-commit) a06b605] Add README
 1 file changed, 1 insertion(+)
 create mode 100644 README.md
```

`root-commit` means it's the first commit. The seven characters before the message are its short hash.

**Write a useful message.** Describe what the commit does, in a short sentence starting with a verb: `Add login page`, `Fix crash on empty cart`. Avoid `update`, `changes` or `final`.

**Shortcut for files Git already tracks:** `-a` stages every modified tracked file and commits in one go. New files still need `git add` first.

```bash
git commit -am "Fix price rounding"
```

> [!WARNING]
> If you run `git commit` without `-m`, Git opens an editor for the message. If it's **Vim** (a screen you can't seem to type in): press `i`, type your message, press `Esc`, then type `:wq` and press Enter. To avoid this, use `-m` or set VS Code as your editor ([Tell Git Who You Are](/learn/git/setup#tell-git-who-you-are)).

<p class="practice"><a href="/learn/git/playground?c=first-commit" data-challenge="first-commit"><span>Practice</span>Make your first commit</a></p>

## Ignore Files
Some files should never be committed: passwords and keys, installed dependencies, build output, logs and system clutter. List them in a file called `.gitignore` in your project's top folder:

```text
# secrets
.env

# dependencies and build output
node_modules/
build/
dist/

# logs
*.log

# system files
.DS_Store
Thumbs.db
desktop.ini
```

`*` matches anything, a trailing `/` means a folder, and `#` starts a comment. Commit `.gitignore` like any other file.

```console
$ git status -s
?? .env
?? app.py
?? debug.log
$ printf '.env\n*.log\n' > .gitignore
$ git status -s
?? .gitignore
?? app.py
```

After adding `.gitignore`, `.env` and `debug.log` disappear from the list.

**Already committed it?** `.gitignore` only affects untracked files. Stop tracking the file (it stays on your disk), then commit:

```bash
git rm --cached .env
git commit -m "Stop tracking .env"
```

> [!WARNING]
> If a password or API key was ever committed and pushed, consider it leaked. Change the key first, then remove the file.

For ready-made lists per language, see [github.com/github/gitignore](https://github.com/github/gitignore).

<p class="practice"><a href="/learn/git/playground?c=ignore" data-challenge="ignore"><span>Practice</span>Keep a secret out of Git</a></p>

## Rename and Delete Files
Use Git's own commands so the change is staged in one step:

```bash
git mv old-name.txt new-name.txt    # rename or move
git rm notes.txt                    # delete and stage the deletion
git commit -m "Rename and clean up files"
```

Deleting or renaming in your file manager also works. `git status` then shows a deleted file and a new one, and `git add .` stages both.

> [!NOTE]
> **Windows and macOS** ignore letter case in file names, so renaming `readme.md` to `README.md` in your file manager may not register as a change. Use `git mv readme.md README.md` instead.
