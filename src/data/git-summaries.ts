// One- or two-sentence summaries shown in the roadmap's topic drawer.
// Keyed by "chapter-slug#heading-anchor". Topics without an entry fall back
// to the first paragraph of the lesson section.
export const summaries: Record<string, string> = {
  'what-is-git#why-version-control': 'Version control keeps one project folder and a full history of it, so you can see what changed, go back to any version and work with others without overwriting each other.',
  'what-is-git#git-vs-github': 'Git is the program on your computer that records history. GitHub is a website that stores copies of Git projects online so you can share them and collaborate.',
  'what-is-git#commits-are-snapshots': 'A commit is a saved snapshot of your whole project with a message, author and date. Commits only happen when you run git commit, and they stay on your computer until you push.',

  'setup#install-git': 'Install Git for Windows, use the Command Line Tools or Homebrew on macOS, or your package manager on Linux. Then check it with git --version.',
  'setup#choose-a-terminal': 'On Windows use Git Bash so every command works as written. On macOS and Linux the built-in terminal is all you need.',
  'setup#tell-git-who-you-are': 'Set your name and email once with git config --global, using the same email as your GitHub account, and set main as the default branch name.',
  'setup#line-endings': 'Windows and macOS/Linux end lines differently. Set core.autocrlf to true on Windows and input on macOS and Linux so files don\'t look changed for no reason.',

  'first-repo#create-a-repository': 'git init turns a folder into a repository by creating a hidden .git folder that stores all history. Run it in the project\'s top folder.',
  'first-repo#the-three-areas': 'Changes move from your working directory, to the staging area with git add, to the repository with git commit. Staging lets you choose exactly what goes into each commit.',
  'first-repo#git-status': 'git status shows what\'s changed, what\'s staged and what\'s new. It never changes anything, so run it whenever you\'re unsure.',
  'first-repo#stage-changes': 'git add puts changes in the staging area for the next commit. git restore --staged takes them back out without losing your edits.',
  'first-repo#make-a-commit': 'git commit -m "message" saves everything staged as a new snapshot. Write short messages that start with a verb, like "Add login page".',
  'first-repo#ignore-files': 'List files Git should never track, like .env, node_modules and build output, in a .gitignore file. Add it before your first commit.',
  'first-repo#rename-and-delete-files': 'git mv renames and git rm deletes, staging the change in one step. Use git mv to change only the letter case of a file name on Windows and macOS.',

  'history#git-log': 'git log lists commits, newest first. git log --oneline gives a compact view; press q to leave the pager.',
  'history#git-diff': 'git diff shows changed lines that aren\'t staged yet; git diff --staged shows what the next commit will contain.',
  'history#git-show': 'git show displays one commit: message, author, date and the exact changes. Point it at a hash, HEAD or HEAD~1.',
  'history#what-head-means': 'HEAD is the commit you\'re on right now, usually the newest commit of your branch. HEAD~1 is the one before it.',

  'undo#which-undo-do-i-need': 'restore for uncommitted edits, amend for the last commit, reset to take commits back before pushing, revert once they\'re pushed.',
  'undo#throw-away-changes': 'git restore file discards your unsaved edits to that file for good. git restore --staged file unstages it and keeps the edits.',
  'undo#fix-the-last-commit': 'git commit --amend replaces the last commit, to fix its message or add a forgotten file. Only do it before pushing.',
  'undo#undo-the-last-commit': 'git reset --soft HEAD~1 removes the last commit but keeps its changes staged, so you can commit them again properly.',
  'undo#undo-a-pushed-commit': 'git revert adds a new commit that undoes an old one without rewriting history, so it\'s safe on shared branches.',

  'branching#what-a-branch-is': 'A branch is a separate line of commits. Build each feature or fix on its own branch so main always works.',
  'branching#create-and-switch': 'git switch -c name creates a branch and moves to it; git switch name moves between branches and updates your files to match.',
  'branching#merge-a-branch': 'Switch to the branch that should receive the work, then git merge the other branch. Git fast-forwards or creates a merge commit.',
  'branching#list-rename-delete': 'git branch lists branches, -m renames, -d deletes a merged branch and -D force-deletes one that isn\'t merged.',
  'branching#save-unfinished-work': 'git stash puts half-finished changes aside so you can switch branches. git stash pop brings them back.',

  'conflicts#why-conflicts-happen': 'A conflict happens only when two branches changed the same lines differently. Git can\'t pick the right version, so it asks you.',
  'conflicts#read-a-conflict': 'Git marks both versions inside the file: yours between <<<<<<< and =======, the incoming one between ======= and >>>>>>>.',
  'conflicts#resolve-and-finish': 'Edit the file to what it should say, delete the markers, then git add the file and git commit. git merge --abort starts over.',

  'github-start#create-your-account': 'Sign up on GitHub with a professional username, add a photo and bio, and turn on two-factor authentication.',
  'github-start#create-a-repository': 'Click + → New repository. If you\'ll push an existing project, leave README, .gitignore and license unticked.',
  'github-start#sign-in-from-your-computer': 'Your GitHub password doesn\'t work for pushing. On Windows, Git Credential Manager signs you in through the browser; on macOS and Linux, run gh auth login.',
  'github-start#ssh-keys': 'An alternative sign-in: create a key with ssh-keygen, add the .pub file to GitHub, and use the git@github.com address.',

  'remotes#remotes-and-origin': 'A remote is a copy of your repository on GitHub, usually called origin. origin/main is where main was on GitHub the last time you synced.',
  'remotes#push-your-project': 'Connect with git remote add origin <url>, then git push -u origin main the first time. After that, just git push.',
  'remotes#clone-a-repository': 'git clone <url> downloads a repository with its full history and connects origin for you. Clone once, then pull for updates.',
  'remotes#pull-and-fetch': 'git pull downloads new commits and merges them into your branch. git fetch only downloads, so you can look first.',
  'remotes#when-push-is-rejected': 'If someone pushed first, run git pull --rebase to put your commits on top of theirs, then git push. Don\'t force push.',

  'pull-requests#the-github-flow': 'Update main, branch, commit, push the branch, open a pull request, get it reviewed, merge, then delete the branch.',
  'pull-requests#open-a-pull-request': 'After pushing a branch, click Compare & pull request. Describe what changed, why, and how to test it; "Fixes #12" links an issue.',
  'pull-requests#review-a-pull-request': 'Comment on lines in Files changed, suggest edits, and finish with Approve or Request changes. Be specific and kind.',
  'pull-requests#update-a-pull-request': 'Commit and push to the same branch; the pull request updates itself. Merge the latest main in if it falls behind.',
  'pull-requests#merge-and-clean-up': 'Choose merge commit, squash or rebase, delete the branch on GitHub, then pull main and delete it locally.',

  'open-source#fork-vs-clone': 'A clone copies a repository to your computer; a fork copies it to your GitHub account so you can push to it and open pull requests.',
  'open-source#issues': 'Issues track bugs, ideas and questions. A good bug report says what you did, what you expected, what happened and your system.',
  'open-source#your-first-contribution': 'Find a good first issue, read CONTRIBUTING.md, fork, branch, commit, push to your fork and open a pull request to the original.',
  'open-source#keep-your-fork-updated': 'Add the original as an upstream remote, then fetch and merge upstream/main before starting new work, or click Sync fork.',

  'team#commit-messages-that-help': 'A short subject starting with a verb, a blank line, then why the change was made. One commit should do one thing.',
  'team#protect-main': 'Branch protection makes changes to main go through a reviewed pull request with passing checks, and blocks force pushes.',
  'team#issue-and-pr-templates': 'Files in .github/ pre-fill new issues and pull requests, so people include the details you need.',
  'team#plan-with-projects': 'GitHub Projects turns issues and pull requests into a board or table, with automations that move finished work to Done.',
  'team#organizations': 'An organization is a shared account for a team or club. Repositories belong to it, and teams get only the access they need.',

  'writing-on-github#markdown-basics': 'Markdown formats READMEs, issues and comments: # headings, **bold**, - lists, - [ ] checklists, links, images and code blocks.',
  'writing-on-github#a-readme-that-works': 'Say what the project is in one line, show a screenshot, and give setup steps that work when copied.',
  'writing-on-github#choose-a-license': 'Without a license, others can\'t legally reuse your code. MIT is the usual choice for personal projects.',
  'writing-on-github#wikis-and-discussions': 'A wiki holds longer documentation; Discussions is a forum that keeps questions out of the issue list.',

  'rewriting#git-reset-in-depth': '--soft keeps the undone changes staged, --mixed keeps them unstaged, --hard deletes them. Only reset commits you haven\'t pushed.',
  'rewriting#rebase-a-branch': 'git rebase main replays your branch on top of the latest main for a straight history. Don\'t rebase commits others already have.',
  'rewriting#interactive-rebase': 'git rebase -i HEAD~3 lets you squash, reword, reorder or drop recent commits before sharing them.',
  'rewriting#cherry-pick': 'git cherry-pick <hash> copies one commit from another branch onto the current one.',
  'rewriting#force-push-safely': 'After rewriting commits you already pushed, use git push --force-with-lease, which refuses if someone else pushed meanwhile.',

  'recovery#detached-head': 'You\'re on a specific commit instead of a branch. Look around freely; run git switch -c name to keep any commits you make.',
  'recovery#the-reflog': 'git reflog lists everywhere HEAD has been, so you can find and restore commits lost after a reset or rebase.',
  'recovery#find-a-bug-with-bisect': 'git bisect binary-searches history between a good and a bad commit to find the one that introduced a bug.',

  'tags-releases#tag-a-version': 'git tag -a v1.0.0 -m "message" marks a version permanently. Push tags separately with git push origin v1.0.0.',
  'tags-releases#github-releases': 'A release turns a tag into a download page with notes and attached files, like an APK.',

  'actions#what-actions-do': 'GitHub Actions runs commands on GitHub\'s machines when something happens, like testing every pull request or deploying on push.',
  'actions#your-first-workflow': 'Add a YAML file in .github/workflows/ with a trigger, a runner and steps such as checkout, install and test.',
  'actions#triggers': 'on: decides when a workflow runs: pushes, pull requests, a schedule, a manual button or a release.',
  'actions#secrets': 'Store keys under Settings → Secrets and read them as ${{ secrets.NAME }}. Never paste them into the workflow file.',
  'actions#build-an-android-app': 'Set up Java, run Gradle to test and build, and upload the APK as an artifact. Mark gradlew executable if you work on Windows.',

  'github-tools#github-cli': 'gh brings GitHub to your terminal: create repositories, open and check out pull requests, and manage issues.',
  'github-tools#github-pages': 'Free hosting for static websites straight from a repository, at username.github.io.',
  'github-tools#security-basics': 'Turn on Dependabot, secret scanning and code scanning, and use two-factor authentication.',
  'github-tools#codespaces': 'A ready-to-code VS Code environment in the cloud, opened from the Code button. Press . on a repo for the lighter github.dev.',
  'github-tools#copilot': 'An AI assistant that suggests code and answers questions in your editor. Review its suggestions like any other code.',

  'power-tools#aliases': 'Short names for long commands, like git lg for a history graph.',
  'power-tools#hooks': 'Scripts Git runs automatically, such as running tests before each commit.',
  'power-tools#worktrees': 'Check out a second branch in another folder so you can work on both at once.',
  'power-tools#submodules': 'Include another repository inside yours, pinned to a specific commit.',
  'power-tools#large-files': 'Git LFS stores big binary files outside the normal history so the repository stays fast.',
};

// Hand-picked commands for topics where the automatic pick isn't the best.
export const commands: Record<string, string[]> = {
  'first-repo#make-a-commit': ['git commit -m "Add README"', 'git commit -am "Fix price rounding"'],
  'history#what-head-means': ['git show HEAD', 'git show HEAD~1', 'git log --oneline'],
  'undo#which-undo-do-i-need': ['git restore file.txt', 'git restore --staged file.txt', 'git commit --amend', 'git reset --soft HEAD~1', 'git revert <hash>'],
  'conflicts#read-a-conflict': ['git merge feature/hours', 'git status'],
  'remotes#push-your-project': ['git remote add origin https://github.com/you/shop.git', 'git push -u origin main', 'git push'],
  'rewriting#rebase-a-branch': ['git switch feature/cart', 'git rebase main', 'git rebase --continue', 'git rebase --abort'],
};
