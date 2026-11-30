---
title: "Get Started with GitHub"
tagline: "An account, a repository, and a computer that's allowed to push."
order: 8
stage: 2
track: GitHub
minutes: 14
topics:
  - "Create Your Account"
  - "Create a Repository"
  - "Sign In from Your Computer"
  - "SSH Keys"
optional: ["SSH Keys"]
practice: []
quiz:
  - q: "Git asks for your GitHub password when you push over HTTPS. What works?"
    options: ["Your GitHub account password", "Signing in through the browser with Git Credential Manager or gh auth login", "Your computer's password", "Any password; it's ignored"]
    answer: 1
    why: "GitHub stopped accepting account passwords for Git in 2021. Use a credential helper, a token or SSH."
  - q: "You're about to push an existing project to a new GitHub repository. What should you leave unticked when creating it?"
    options: ["Private", "Add a README, .gitignore and license", "Repository name", "Description"]
    answer: 1
    why: "Those create a first commit on GitHub that your local history doesn't have, so your first push is rejected."
  - q: "Which file do you paste into GitHub when adding an SSH key?"
    options: ["~/.ssh/id_ed25519", "~/.ssh/id_ed25519.pub", "~/.gitconfig", "known_hosts"]
    answer: 1
    why: "Only share the .pub (public) file. The other one is your private key."
---

GitHub stores a copy of your repository online. This chapter gets you an account and lets Git on your computer talk to it.

## Create Your Account
Sign up at [github.com](https://github.com). Your username appears in every link to your work (`github.com/username`), so pick something professional.

Then, under *Settings*:

1. **Profile**: add your name, a photo and a one-line bio.
2. **Emails**: confirm the email you set in `git config` is listed, or use the private `noreply` address.
3. **Password and authentication**: turn on **two-factor authentication**. GitHub requires it for anyone who contributes code.

**Profile README (optional, but recruiters see it).** Create a public repository named exactly like your username. Its `README.md` appears at the top of your profile. A few lines on what you build and how to reach you is enough.

> [!TIP]
> Students can get free GitHub Pro, Copilot and many developer tools through the [GitHub Student Developer Pack](https://education.github.com/pack).

## Create a Repository
Click **+ → New repository**:

- **Name**: short and lowercase, like `shop` or `campus-app`.
- **Public** (anyone can see it) or **Private** (only people you invite). You can change this later in *Settings*.

Then choose based on your situation:

- **Starting fresh?** Tick *Add a README*, pick a `.gitignore` template for your language, and choose a license. Then [Clone a Repository](/learn/git/remotes#clone-a-repository) it.
- **Already have a project on your computer?** Leave all three **unticked**. GitHub then shows commands to connect and push it, which you'll use in [Push Your Project](/learn/git/remotes#push-your-project).

## Sign In from Your Computer
When you push, GitHub needs to know it's you. Your account password **doesn't work** for this. The easiest option is HTTPS with a browser sign-in:

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

Nothing to do. **Git Credential Manager** came with Git for Windows. The first time you push, a browser window opens; sign in to GitHub and you're done. Windows remembers it.

</div>
<div class="os-pane" data-os="mac">

Install the GitHub CLI and sign in once:

```bash
brew install gh
gh auth login
```

Choose **GitHub.com → HTTPS → Yes (authenticate Git) → Login with a web browser**. `gh` then handles Git sign-in for you.

</div>
<div class="os-pane" data-os="linux">

Install the GitHub CLI ([installation guide](https://github.com/cli/cli#installation)), for example on Ubuntu:

```bash
sudo apt install gh
gh auth login
```

Choose **GitHub.com → HTTPS → Yes (authenticate Git) → Login with a web browser**. `gh` then handles Git sign-in for you.

</div>
</div>

Check it:

```bash
gh auth status        # if you installed gh
```

Or just push something; if it isn't set up, Git asks you to sign in.

## SSH Keys
SSH is the other way to sign in: you create a key pair once and give GitHub the public half. Use it if you prefer it or your workplace requires it. HTTPS (above) is enough to start.

**1. Create a key.** Press Enter to accept the default location. A passphrase is recommended.

```bash
ssh-keygen -t ed25519 -C "you@example.com"
```

**2. Load it into the SSH agent** so you don't type the passphrase every time:

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

In **PowerShell as Administrator**:

```powershell
Get-Service ssh-agent | Set-Service -StartupType Automatic
Start-Service ssh-agent
ssh-add $env:USERPROFILE\.ssh\id_ed25519
```

</div>
<div class="os-pane" data-os="mac">

```bash
eval "$(ssh-agent -s)"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
```

Then add this to `~/.ssh/config` (create the file if it doesn't exist) so macOS reloads it after a restart:

```text
Host github.com
  AddKeysToAgent yes
  UseKeychain yes
  IdentityFile ~/.ssh/id_ed25519
```

</div>
<div class="os-pane" data-os="linux">

```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519
```

</div>
</div>

**3. Copy the public key** and add it on GitHub under *Settings → SSH and GPG keys → New SSH key*:

<div class="os-tabs" data-os-tabs>
<div class="os-pane" data-os="windows">

```powershell
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
```

</div>
<div class="os-pane" data-os="mac">

```bash
pbcopy < ~/.ssh/id_ed25519.pub
```

</div>
<div class="os-pane" data-os="linux">

```bash
cat ~/.ssh/id_ed25519.pub           # select and copy the output
```

</div>
</div>

**4. Test it:**

```console
$ ssh -T git@github.com
Hi your-username! You've successfully authenticated, but GitHub does not provide shell access.
```

Now use the **SSH** address of a repository (`git@github.com:user/repo.git`) instead of the HTTPS one. To switch an existing project:

```bash
git remote set-url origin git@github.com:user/repo.git
```

> [!WARNING]
> Never share or commit the file **without** `.pub`. That's your private key.
