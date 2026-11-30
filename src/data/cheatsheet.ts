// Git & GitHub cheat sheet data, shared by the web page, the print/PDF
// version and the Markdown download. A row is either one command that works
// everywhere (`cmd`) or a command per system (`os`). `null` = not needed there.

export type OsCmd = { windows: string | null; mac: string | null; linux: string | null };
export interface Row { cmd?: string; os?: OsCmd; what: string }
export interface Section { id: string; title: string; lesson: string; note?: string; rows: Row[] }
export interface Recipe { title: string; steps: [string, string][] }

const both = (windows: string | null, unix: string | null): OsCmd => ({ windows, mac: unix, linux: unix });

export const recipes: Recipe[] = [
  {
    title: 'Put a new project on GitHub',
    steps: [
      ['git init', 'Start tracking the folder'],
      ['git add .', 'Stage every file (check .gitignore first)'],
      ['git commit -m "First commit"', 'Save the first snapshot'],
      ['git remote add origin https://github.com/you/project.git', 'Connect an empty GitHub repository'],
      ['git push -u origin main', 'Upload, and remember where to push'],
    ],
  },
  {
    title: 'Your everyday loop',
    steps: [
      ['git switch main', 'Go to main'],
      ['git pull', 'Get the latest changes'],
      ['git switch -c feature/search', 'One branch per feature or fix'],
      ['git add .', 'Stage your work'],
      ['git commit -m "Add search"', 'Commit small steps as you go'],
      ['git push -u origin feature/search', 'Push the branch'],
      ['gh pr create --fill', 'Open a pull request (or use the GitHub button)'],
    ],
  },
  {
    title: 'Oops, undo that',
    steps: [
      ['git restore file.txt', 'Throw away edits to a file'],
      ['git restore --staged file.txt', 'Unstage a file, keep the edits'],
      ['git commit --amend', 'Fix the last commit (before pushing)'],
      ['git reset --soft HEAD~1', 'Take back the last commit, keep the work'],
      ['git revert <hash>', 'Undo a commit that is already pushed'],
    ],
  },
];

export const sections: Section[] = [
  { id: 'install', title: 'Install and set up', lesson: 'setup', note: 'Once per computer.', rows: [
    { os: { windows: 'winget install --id Git.Git -e --source winget', mac: 'brew install git', linux: 'sudo apt install git' }, what: 'Install Git (macOS also offers it the first time you run git; Fedora: sudo dnf install git)' },
    { cmd: 'git --version', what: 'Check Git is installed' },
    { cmd: 'git config --global user.name "Your Name"', what: 'Name recorded on every commit' },
    { cmd: 'git config --global user.email "you@example.com"', what: 'Email on your commits; use your GitHub email' },
    { cmd: 'git config --global init.defaultBranch main', what: 'New repositories start on main' },
    { cmd: 'git config --global core.editor "code --wait"', what: 'Use VS Code for commit messages instead of Vim' },
    { os: both('git config --global core.autocrlf true', 'git config --global core.autocrlf input'), what: 'Handle line endings so files don\'t look changed for no reason' },
    { os: both('git config --global core.longpaths true', null), what: 'Allow very deep folder paths (Windows only)' },
    { os: both('git config --global core.excludesFile "$env:USERPROFILE\\.gitignore_global"', 'git config --global core.excludesFile ~/.gitignore_global'), what: 'One ignore file for system junk (Thumbs.db, .DS_Store) in every repo' },
    { cmd: 'git config --list --show-origin', what: 'Every setting and the file it came from' },
  ] },
  { id: 'terminal', title: 'Terminal basics', lesson: 'setup', note: 'Windows commands are for PowerShell. Git Bash uses the macOS/Linux ones.', rows: [
    { cmd: 'pwd', what: 'Which folder am I in?' },
    { cmd: 'cd my-project', what: 'Go into a folder (cd .. goes up one)' },
    { os: both('ls -Force', 'ls -a'), what: 'List files, including hidden ones like .git' },
    { os: both('New-Item notes.txt', 'touch notes.txt'), what: 'Create an empty file' },
    { os: both('Set-Content notes.txt "hello"', 'echo "hello" > notes.txt'), what: 'Write text to a file (replaces it)' },
    { os: both('Add-Content notes.txt "more"', 'echo "more" >> notes.txt'), what: 'Add a line to the end of a file' },
    { cmd: 'cat notes.txt', what: 'Show a file' },
    { os: both('Remove-Item build -Recurse -Force', 'rm -rf build'), what: 'Delete a folder and everything in it' },
    { os: both('cls', 'clear'), what: 'Clear the screen' },
    { cmd: 'code .', what: 'Open the current folder in VS Code' },
  ] },
  { id: 'auth', title: 'Sign in to GitHub', lesson: 'github-start', rows: [
    { os: { windows: 'winget install --id GitHub.cli', mac: 'brew install gh', linux: 'sudo apt install gh' }, what: 'Install the GitHub CLI' },
    { cmd: 'gh auth login', what: 'Sign in once; Git can then push over HTTPS (Windows: Git Credential Manager also does this on first push)' },
    { cmd: 'ssh-keygen -t ed25519 -C "you@example.com"', what: 'Create an SSH key (optional alternative to HTTPS)' },
    { os: { windows: 'Start-Service ssh-agent; ssh-add $env:USERPROFILE\\.ssh\\id_ed25519', mac: 'ssh-add --apple-use-keychain ~/.ssh/id_ed25519', linux: 'eval "$(ssh-agent -s)" && ssh-add ~/.ssh/id_ed25519' }, what: 'Load the key into the SSH agent (Windows: run PowerShell as admin once)' },
    { os: { windows: 'Get-Content $env:USERPROFILE\\.ssh\\id_ed25519.pub | Set-Clipboard', mac: 'pbcopy < ~/.ssh/id_ed25519.pub', linux: 'cat ~/.ssh/id_ed25519.pub' }, what: 'Copy the public key, then paste it in GitHub → Settings → SSH keys' },
    { cmd: 'ssh -T git@github.com', what: 'Test the SSH connection' },
  ] },
  { id: 'start', title: 'Start a repository', lesson: 'first-repo', rows: [
    { cmd: 'git init', what: 'Turn the current folder into a repository' },
    { cmd: 'git clone https://github.com/owner/repo.git', what: 'Download a repository with its full history' },
    { cmd: 'git clone --depth 1 https://github.com/owner/repo.git', what: 'Latest snapshot only, much faster for big projects' },
  ] },
  { id: 'everyday', title: 'Everyday work', lesson: 'first-repo', rows: [
    { cmd: 'git status', what: 'What changed, what is staged, which branch you are on' },
    { cmd: 'git add file.txt', what: 'Stage a file for the next commit' },
    { cmd: 'git add .', what: 'Stage everything in the current folder' },
    { cmd: 'git add -p', what: 'Stage only some changes in a file, hunk by hunk' },
    { cmd: 'git commit -m "Add login page"', what: 'Save the staged snapshot with a message' },
    { cmd: 'git commit -am "Fix typo"', what: 'Stage all tracked files and commit in one step' },
    { cmd: 'git rm --cached .env', what: 'Stop tracking a file but keep it on disk' },
    { cmd: 'git mv old.txt new.txt', what: 'Rename a file (use this to change letter case on Windows/macOS)' },
  ] },
  { id: 'history', title: 'History and changes', lesson: 'history', rows: [
    { cmd: 'git log --oneline --graph --all', what: 'Compact history of every branch, as a graph (q to quit)' },
    { cmd: 'git log -- file.txt', what: 'Commits that changed one file' },
    { cmd: 'git diff', what: 'Changes not staged yet' },
    { cmd: 'git diff --staged', what: 'What the next commit will contain' },
    { cmd: 'git diff main feature', what: 'Differences between two branches' },
    { cmd: 'git show HEAD~1', what: 'One commit: message, author and changes' },
    { cmd: 'git blame file.txt', what: 'Who last changed each line' },
  ] },
  { id: 'branches', title: 'Branches', lesson: 'branching', rows: [
    { cmd: 'git branch', what: 'List branches; * marks the current one' },
    { cmd: 'git switch -c feature/login', what: 'Create a branch and switch to it' },
    { cmd: 'git switch main', what: 'Switch to an existing branch' },
    { cmd: 'git merge feature/login', what: 'Bring a branch into the current one' },
    { cmd: 'git merge --abort', what: 'Give up on a merge that has conflicts' },
    { cmd: 'git branch -m new-name', what: 'Rename the current branch' },
    { cmd: 'git branch -d feature/login', what: 'Delete a merged branch (-D forces it)' },
    { cmd: 'git stash', what: 'Put unfinished changes aside (git stash pop brings them back)' },
  ] },
  { id: 'remote', title: 'GitHub: push, pull, clone', lesson: 'remotes', rows: [
    { cmd: 'git remote add origin https://github.com/you/repo.git', what: 'Connect your repository to GitHub' },
    { cmd: 'git remote -v', what: 'List remotes and their addresses' },
    { cmd: 'git push -u origin main', what: 'First push of a branch' },
    { cmd: 'git push', what: 'Send new commits' },
    { cmd: 'git pull', what: 'Download and merge new commits' },
    { cmd: 'git pull --rebase', what: 'Download, then put your commits on top (fixes a rejected push)' },
    { cmd: 'git fetch', what: 'Download without changing your files' },
    { cmd: 'git remote add upstream https://github.com/owner/repo.git', what: 'In a fork: track the original project' },
  ] },
  { id: 'undo', title: 'Undo', lesson: 'undo', rows: [
    { cmd: 'git restore file.txt', what: 'Throw away unstaged edits to a file (can\'t be undone)' },
    { cmd: 'git restore --staged file.txt', what: 'Unstage a file, keep the edits' },
    { cmd: 'git commit --amend', what: 'Fix the last commit\'s message or add a forgotten file' },
    { cmd: 'git reset --soft HEAD~1', what: 'Take back the last commit, keep changes staged' },
    { cmd: 'git reset --hard HEAD~1', what: 'Take back the last commit and delete its changes' },
    { cmd: 'git revert <hash>', what: 'New commit that undoes an old one (safe after pushing)' },
    { cmd: 'git reflog', what: 'Everywhere HEAD has been: find "lost" commits' },
  ] },
  { id: 'rewrite', title: 'Rewrite history', lesson: 'rewriting', note: 'Only on commits you haven\'t shared.', rows: [
    { cmd: 'git rebase main', what: 'Replay your branch on top of the latest main' },
    { cmd: 'git rebase -i HEAD~3', what: 'Squash, reword, reorder or drop the last 3 commits' },
    { cmd: 'git rebase --continue', what: 'Carry on after fixing a conflict (--abort to stop)' },
    { cmd: 'git cherry-pick <hash>', what: 'Copy one commit onto the current branch' },
    { cmd: 'git push --force-with-lease', what: 'Overwrite your own branch on GitHub safely' },
  ] },
  { id: 'tags', title: 'Tags and releases', lesson: 'tags-releases', rows: [
    { cmd: 'git tag -a v1.0.0 -m "First release"', what: 'Mark the current commit as a version' },
    { cmd: 'git push origin v1.0.0', what: 'Publish a tag (git push --tags for all)' },
    { cmd: 'gh release create v1.0.0 --generate-notes', what: 'GitHub release with notes from merged PRs' },
  ] },
  { id: 'gh', title: 'GitHub CLI', lesson: 'github-tools', rows: [
    { cmd: 'gh repo create shop --public --source=. --push', what: 'Create a GitHub repository from this folder and push' },
    { cmd: 'gh pr create --fill', what: 'Open a pull request from the current branch' },
    { cmd: 'gh pr checkout 42', what: 'Try someone\'s pull request locally' },
    { cmd: 'gh pr merge --squash --delete-branch', what: 'Merge the PR and delete its branch' },
    { cmd: 'gh issue list --label bug', what: 'Open issues with a label' },
  ] },
  { id: 'power', title: 'Power tools', lesson: 'power-tools', rows: [
    { cmd: 'git config --global alias.lg "log --oneline --graph --all"', what: 'Make a shortcut: git lg' },
    { os: both('git update-index --chmod=+x gradlew', 'chmod +x gradlew'), what: 'Make a script executable (on Windows, Git records the flag for others)' },
    { cmd: 'git bisect start', what: 'Binary-search history for the commit that broke something' },
    { cmd: 'git worktree add ../hotfix main', what: 'Check out a second branch in another folder' },
    { cmd: 'git submodule update --init --recursive', what: 'Fetch the submodules a project depends on' },
    { os: { windows: 'git lfs install', mac: 'brew install git-lfs && git lfs install', linux: 'sudo apt install git-lfs && git lfs install' }, what: 'Set up Git LFS for large files (included with Git for Windows)' },
  ] },
];

export const OS_NAMES = { windows: 'Windows', mac: 'macOS', linux: 'Linux' } as const;
