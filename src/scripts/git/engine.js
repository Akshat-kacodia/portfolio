// ─────────────────────────────────────────────────────────────
//  A small, honest Git simulator that runs in the browser.
//  It keeps real Git concepts (snapshots, index, refs, HEAD,
//  merge bases, reflog, remotes) so what learners see matches
//  what real Git does. Output text is modelled on Git 2.43.
// ─────────────────────────────────────────────────────────────

const clone = (o) => JSON.parse(JSON.stringify(o));
const keys = (o) => Object.keys(o).sort();
const nl = (s) => (s == null ? '' : s.endsWith('\n') ? s : s + '\n');
const esc = (s) => String(s).replace(/\[/g, '‹').replace(/\]/g, '›'); // keep user text from being read as colour tags

export function tokenize(line) {
  const out = []; let cur = ''; let q = null; let has = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === q) q = null; else cur += ch; continue; }
    if (ch === '"' || ch === "'") { q = ch; has = true; continue; }
    if (/\s/.test(ch)) { if (cur || has) out.push(cur); cur = ''; has = false; continue; }
    if (ch === '>' ) { if (cur || has) out.push(cur); cur = ''; has = false; if (line[i + 1] === '>') { out.push('>>'); i++; } else out.push('>'); continue; }
    cur += ch;
  }
  if (cur || has) out.push(cur);
  return out;
}

// line-level diff (LCS) for small files
export function lineDiff(a, b) {
  const A = a ? a.replace(/\n$/, '').split('\n') : [];
  const B = b ? b.replace(/\n$/, '').split('\n') : [];
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { ops.push([' ', A[i]]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push(['-', A[i++]]);
    else ops.push(['+', B[j++]]);
  }
  while (i < n) ops.push(['-', A[i++]]);
  while (j < m) ops.push(['+', B[j++]]);
  return ops;
}

export class Repo {
  constructor(opts = {}) {
    this.dir = opts.dir || 'project';
    this.os = opts.os || 'linux';   // 'windows' | 'mac' | 'linux': changes the shell, not Git
    this.reset();
  }

  reset() {
    this.initialized = false;
    this.commits = {};          // id -> commit
    this.heads = {};            // branch -> id
    this.tags = {};             // name -> { id, annotated, msg }
    this.tracking = {};         // 'origin/main' -> id  (remote-tracking refs)
    this.upstream = {};         // local branch -> 'origin/main'
    this.remotes = {};          // name -> { url }
    this.server = null;         // simulated GitHub: { heads, tags }
    this.HEAD = { type: 'branch', name: 'main' };
    this.index = {}; this.work = {};
    this.stash = []; this.reflog = [];
    this.merging = null; this.rebasing = null; this.picking = null;
    this.config = { 'user.name': 'You', 'user.email': 'you@example.com' };
    this.n = 0; this.clock = Date.UTC(2026, 2, 2, 9, 0) / 1000;
    this.prevBranch = null;
    this.events = [];
  }

  // ───────── helpers ─────────
  home() { return this.os === 'windows' ? 'C:/Users/you' : this.os === 'mac' ? '/Users/you' : '/home/you'; }
  newId() { let id; do { id = Math.floor(Math.random() * 0xfffffff).toString(16).padStart(7, '0') + Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0'); } while (this.commits[id] || id.length < 11); return id.slice(0, 11); }
  short(id) { return id ? id.slice(0, 7) : ''; }
  full(id) { let h = id; let x = 0; for (const ch of id) x = (x * 31 + ch.charCodeAt(0)) >>> 0; while (h.length < 40) { x = (x * 1103515245 + 12345) >>> 0; h += (x >>> 8).toString(16).padStart(6, '0'); } return h.slice(0, 40); }
  headId() { return this.HEAD.type === 'branch' ? this.heads[this.HEAD.name] : this.HEAD.id; }
  branch() { return this.HEAD.type === 'branch' ? this.HEAD.name : null; }
  tree(id) { return id && this.commits[id] ? this.commits[id].tree : {}; }
  headTree() { return this.tree(this.headId()); }
  tick() { this.clock += 60 * 17; return this.clock; }

  makeCommit(tree, parents, msg, lane) {
    const id = this.newId();
    this.commits[id] = { id, tree: clone(tree), parents: parents.filter(Boolean), msg, author: this.config['user.name'], email: this.config['user.email'], time: this.tick(), lane: lane || this.branch() || 'HEAD', n: ++this.n };
    return id;
  }

  setHead(id, why) {
    if (this.HEAD.type === 'branch') this.heads[this.HEAD.name] = id; else this.HEAD.id = id;
    this.log(id, why);
  }
  log(id, why) { if (id) this.reflog.unshift({ id, msg: why }); }

  ancestors(id) {
    const seen = new Set(); const st = id ? [id] : [];
    while (st.length) { const c = st.pop(); if (!c || seen.has(c)) continue; seen.add(c); (this.commits[c]?.parents || []).forEach((p) => st.push(p)); }
    return seen;
  }
  isAncestor(a, b) { return this.ancestors(b).has(a); }
  mergeBase(a, b) {
    const A = this.ancestors(a); let best = null;
    for (const c of this.ancestors(b)) if (A.has(c) && (!best || this.commits[c].n > this.commits[best].n)) best = c;
    return best;
  }
  // commits reachable from b but not from a, oldest first
  range(a, b) {
    const A = this.ancestors(a);
    return [...this.ancestors(b)].filter((c) => !A.has(c)).sort((x, y) => this.commits[x].n - this.commits[y].n);
  }

  resolve(rev) {
    if (!rev) return null;
    let m = rev.match(/^(.*?)((?:[~^]\d*)+)$/);
    if (m && m[1] !== '' && !/^HEAD@\{/.test(rev)) {
      let id = this.resolve(m[1]); if (!id) return null;
      for (const step of m[2].match(/[~^]\d*/g)) {
        const k = step.length > 1 ? +step.slice(1) : 1;
        if (step[0] === '~') { for (let i = 0; i < k; i++) { id = this.commits[id]?.parents[0]; if (!id) return null; } }
        else { id = this.commits[id]?.parents[k - 1]; if (!id) return null; }
      }
      return id;
    }
    if (rev === 'HEAD' || rev === '@') return this.headId() || null;
    m = rev.match(/^(?:HEAD)?@\{(\d+)\}$/);
    if (m) return this.reflog[+m[1]]?.id || null;
    if (this.heads[rev]) return this.heads[rev];
    if (this.tags[rev]) return this.tags[rev].id;
    if (this.tracking[rev]) return this.tracking[rev];
    if (rev.startsWith('remotes/') && this.tracking[rev.slice(8)]) return this.tracking[rev.slice(8)];
    if (/^[0-9a-f]{4,11}$/.test(rev)) { const hit = Object.keys(this.commits).filter((c) => c.startsWith(rev)); if (hit.length === 1) return hit[0]; }
    return null;
  }

  // ───────── status ─────────
  status() {
    const H = this.headTree(), I = this.index, W = this.work;
    const staged = [], unstaged = [], untracked = [];
    for (const p of new Set([...keys(H), ...keys(I)])) {
      if (H[p] === I[p]) continue;
      staged.push([p, H[p] == null ? 'new file' : I[p] == null ? 'deleted' : 'modified']);
    }
    for (const p of keys(I)) { if (W[p] == null) unstaged.push([p, 'deleted']); else if (W[p] !== I[p]) unstaged.push([p, 'modified']); }
    for (const p of keys(W)) if (I[p] == null && !this.ignored(p)) untracked.push(p);
    return { staged: staged.sort(), unstaged: unstaged.sort(), untracked: untracked.sort() };
  }
  ignored(p) {
    const gi = this.work['.gitignore']; if (!gi) return false;
    return gi.split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#')).some((pat) => {
      const neg = pat.startsWith('!'); if (neg) return false;
      const re = new RegExp('^' + pat.replace(/\/$/, '/.*').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\\\.\*/g, '.*').replace(/\*/g, '[^/]*') + '$');
      return re.test(p) || (pat.endsWith('/') && p.startsWith(pat)) || re.test(p.split('/').pop());
    });
  }
  dirty() { const s = this.status(); return s.staged.length + s.unstaged.length > 0; }

  // move working tree + index to another tree, carrying safe local changes
  checkoutTree(target, force = false) {
    const H = this.headTree(); const s = this.status();
    const changed = new Set([...s.staged.map((x) => x[0]), ...s.unstaged.map((x) => x[0])]);
    const blocked = [...changed].filter((p) => (H[p] ?? null) !== (target[p] ?? null));
    if (blocked.length && !force) return blocked;
    const work = {}, index = {};
    for (const p of keys(target)) { work[p] = target[p]; index[p] = target[p]; }
    if (!force) for (const p of changed) { if (this.work[p] != null) work[p] = this.work[p]; else delete work[p]; if (this.index[p] != null) index[p] = this.index[p]; else delete index[p]; }
    for (const p of s.untracked) work[p] = this.work[p];
    for (const p of keys(this.work)) if (this.ignored(p) && this.index[p] == null) work[p] = this.work[p];
    this.work = work; this.index = index;
    return null;
  }

  merge3(base, ours, theirs, lo, lt) {
    const tree = {}; const conflicts = [];
    for (const p of new Set([...keys(base), ...keys(ours), ...keys(theirs)])) {
      const b = base[p], o = ours[p], t = theirs[p];
      if (o === t) { if (o != null) tree[p] = o; continue; }
      if (b === o) { if (t != null) tree[p] = t; continue; }
      if (b === t) { if (o != null) tree[p] = o; continue; }
      conflicts.push(p);
      const L = (s) => (s ? s.replace(/\n$/, '').split('\n') : []);
      const bl = L(b), ol = L(o), tl = L(t);
      if (b != null && o != null && t != null && bl.length === ol.length && ol.length === tl.length) {
        const out = []; let run = null;
        const flush = () => { if (run) { out.push(`<<<<<<< ${lo}`, ...run.o, '=======', ...run.t, `>>>>>>> ${lt}`); run = null; } };
        for (let i = 0; i < bl.length; i++) {
          if (ol[i] === tl[i] || bl[i] === tl[i]) { flush(); out.push(ol[i]); }
          else if (bl[i] === ol[i]) { flush(); out.push(tl[i]); }
          else { run = run || { o: [], t: [] }; run.o.push(ol[i]); run.t.push(tl[i]); }
        }
        flush(); tree[p] = out.join('\n') + '\n';
      } else {
        tree[p] = `<<<<<<< ${lo}\n${nl(o)}=======\n${nl(t)}>>>>>>> ${lt}\n`.replace(/\n\n=======/, '\n=======');
      }
    }
    return { tree, conflicts };
  }
  hasMarkers(tree = this.work) { return keys(tree).filter((p) => /^<<<<<<< /m.test(tree[p] || '')); }

  // ───────── command entry ─────────
  run(line) {
    line = line.trim(); if (!line) return '';
    if (line.includes('&&')) return line.split('&&').map((l) => this.run(l)).filter(Boolean).join('\n');
    if (this.os === 'windows') {
      const pipe = line.match(/^(.+?)\|\s*(Out-File|Set-Content|Add-Content)\s+(?:-FilePath\s+|-Path\s+)?(\S+)(.*)$/i);
      if (pipe) { const append = /^add-content$/i.test(pipe[2]) || /-Append/i.test(pipe[4]); const v = tokenize(pipe[1]).filter((x) => !/^(echo|write-output)$/i.test(x)).join(' '); this.work[pipe[3]] = (append ? (this.work[pipe[3]] || '') : '') + v.replace(/`n/g, '\n') + '\n'; return ''; }
    }
    const argv = tokenize(line);
    const redir = argv.findIndex((a) => a === '>' || a === '>>');
    try {
      if (argv[0] === 'git') {
        if (!this.initialized && !['init', 'clone', 'config', 'help', '--version', 'version'].includes(argv[1]) && argv[1]) return '[r]fatal: not a git repository (or any of the parent directories): .git[/]';
        return this.git(argv.slice(1));
      }
      return this.os === 'windows' ? this.ps(argv, redir) : this.shell(argv, redir);
    } catch (e) { return `[r]${esc(e.message)}[/]`; }
  }

  shell(argv, redir) {
    const [cmd, ...a] = argv;
    switch (cmd) {
      case 'echo': case 'printf': {
        if (redir > 0) { const text = argv.slice(1, redir).join(' ').replace(/\\n/g, '\n'); const file = argv[redir + 1]; if (!file) return '[r]bash: syntax error near unexpected token `newline\'[/]';
          const body = cmd === 'echo' ? text + '\n' : text; this.work[file] = argv[redir] === '>>' ? (this.work[file] || '') + body : body; return ''; }
        return a.join(' ');
      }
      case 'touch': a.forEach((f) => { if (this.work[f] == null) this.work[f] = ''; }); return '';
      case 'cat': return a.map((f) => this.work[f] == null ? `[r]cat: ${esc(f)}: No such file or directory[/]` : esc(this.work[f].replace(/\n$/, ''))).join('\n');
      case 'ls': { const all = a.includes('-a') || a.includes('-la'); const files = keys(this.work).filter((f) => all || !f.startsWith('.')); return [...(all && this.initialized ? ['.git'] : []), ...files].map((f) => f === '.git' ? '[d].git/[/]' : esc(f)).join('  '); }
      case 'rm': a.filter((f) => !f.startsWith('-')).forEach((f) => delete this.work[f]); return '';
      case 'mkdir': return '';
      case 'pwd': return `${this.home()}/${this.dir}`;
      case 'clear': return '[[clear]]';
      case 'help': return help(this.os);
      case 'cd': return a[0] && a[0] !== this.dir && a[0] !== '.' && a[0] !== '..' ? (this.os === 'mac' ? `[r]cd: no such file or directory: ${esc(a[0])}[/]` : `[r]bash: cd: ${esc(a[0])}: No such file or directory[/]`) : '';
      case 'mv': if (this.work[a[0]] == null) return `[r]mv: cannot stat '${esc(a[0])}': No such file or directory[/]`; this.work[a[1]] = this.work[a[0]]; delete this.work[a[0]]; return '';
      default: {
        const err = this.os === 'mac' ? `zsh: command not found: ${esc(cmd)}` : `bash: ${esc(cmd)}: command not found`;
        const ps = /^(Set|Add|Get|New|Remove|Move|Rename|Out)-/i.test(cmd) || /^(ni|gc|cls|dir|type|del)$/i.test(cmd);
        return `[r]${err}[/] [d]· ${ps ? 'that is a PowerShell command; switch the system to Windows, or' : ''} type help to see what works here[/]`;
      }
    }
  }

  // PowerShell (Windows). Common aliases such as ls, cat, rm, mv, cd and echo work as in PowerShell.
  ps(argv, redir) {
    const [raw, ...rest] = argv; const cmd = raw.toLowerCase();
    const a = rest.map((x) => x.replace(/,$/, '')).filter((x) => x !== '');
    const vals = (list, skip = []) => { const out = []; for (let i = 0; i < list.length; i++) { const x = list[i]; if (/^-(path|value|literalpath|name|filepath)$/i.test(x)) continue; if (skip.some((r) => r.test(x))) { if (!/^-(force|nonewline|recurse|append)$/i.test(x)) i++; continue; } out.push(x); } return out; };
    const notFound = (n) => `[r]${esc(n)} : The term '${esc(n)}' is not recognized as the name of a cmdlet, function, script file, or operable program.[/]`;
    const missing = (f, verb) => `[r]${verb} : Cannot find path 'C:\\Users\\you\\${this.dir}\\${esc(f)}' because it does not exist.[/]`;
    const table = (names) => {
      if (!names.length) return '';
      const rows = names.map((f) => f === '.git' ? `d--h-          29/11/2026    10:00                .git` : `-a---          29/11/2026    10:00   ${String((this.work[f] || '').length).padStart(12)} ${esc(f)}`);
      return `\n    Directory: C:\\Users\\you\\${this.dir}\n\nMode                 LastWriteTime         Length Name\n----                 -------------         ------ ----\n${rows.join('\n')}\n`;
    };
    const write = (file, text, append) => { this.work[file] = (append ? (this.work[file] || '') : '') + text.replace(/`n/g, '\n') + '\n'; };
    switch (cmd) {
      case 'echo': case 'write-output': {
        if (redir > 0) { const file = argv[redir + 1]; if (!file) return `[r]Missing file specification after redirection operator.[/]`; write(file, argv.slice(1, redir).join(' '), argv[redir] === '>>'); return ''; }
        return a.join(' ').replace(/`n/g, '\n');
      }
      case 'set-content': case 'add-content': {
        const v = vals(a, [/^-encoding$/i, /^-nonewline$/i]); const [file, ...text] = v;
        if (!file) return '[r]Set-Content : Cannot bind argument to parameter \'Path\' because it is null.[/]';
        write(file, text.join(' '), cmd === 'add-content'); return '';
      }
      case 'new-item': case 'ni': {
        const dir = a.some((x) => /^directory$/i.test(x)); const files = vals(a, [/^-itemtype$/i, /^-force$/i, /^-value$/i]).filter((x) => !/^(file|directory)$/i.test(x));
        const vi = a.findIndex((x) => /^-value$/i.test(x)); const value = vi >= 0 ? a[vi + 1] : '';
        if (!files.length) return '[r]New-Item : Missing an argument for parameter \'Path\'.[/]';
        if (dir) return '';
        for (const f of files) { if (this.work[f] != null && !a.some((x) => /^-force$/i.test(x))) return `[r]New-Item : The file 'C:\\Users\\you\\${this.dir}\\${esc(f)}' already exists.[/]`; this.work[f] = value ? value + '\n' : ''; }
        return table(files);
      }
      case 'get-content': case 'gc': case 'cat': case 'type': {
        const f = vals(a)[0]; if (this.work[f] == null) return missing(f, 'Get-Content'); return esc(this.work[f].replace(/\n$/, ''));
      }
      case 'get-childitem': case 'gci': case 'dir': case 'ls': {
        const force = a.some((x) => /^-force$/i.test(x));
        return table([...(force && this.initialized ? ['.git'] : []), ...keys(this.work).sort()]);
      }
      case 'remove-item': case 'ri': case 'del': case 'erase': case 'rm': case 'rmdir': case 'rd': {
        for (const f of vals(a, [/^-recurse$/i, /^-force$/i])) { if (this.work[f] == null) return missing(f, 'Remove-Item'); delete this.work[f]; } return '';
      }
      case 'move-item': case 'mi': case 'move': case 'mv': case 'rename-item': case 'ren': case 'rni': {
        const [from, to] = vals(a, [/^-newname$/i, /^-destination$/i]).length >= 2 ? vals(a, []) .filter((x) => !/^-(newname|destination)$/i.test(x)) : a;
        if (this.work[from] == null) return missing(from, cmd.startsWith('ren') ? 'Rename-Item' : 'Move-Item'); this.work[to] = this.work[from]; delete this.work[from]; return '';
      }
      case 'mkdir': case 'md': return '';
      case 'pwd': case 'get-location': case 'gl': return `\nPath\n----\nC:\\Users\\you\\${this.dir}\n`;
      case 'cd': case 'set-location': case 'sl': case 'chdir': return a[0] && a[0] !== this.dir && a[0] !== '.' && a[0] !== '..' ? `[r]Set-Location : Cannot find path 'C:\\Users\\you\\${this.dir}\\${esc(a[0])}' because it does not exist.[/]` : '';
      case 'clear': case 'cls': case 'clear-host': return '[[clear]]';
      case 'help': return help('windows');
      case 'touch': return `${notFound(raw)} [d]· in PowerShell use New-Item ${esc(a.join(', ') || 'file.txt')}[/]`;
      case 'printf': return `${notFound(raw)} [d]· in PowerShell use Set-Content file "line 1\`nline 2"[/]`;
      default: return `${notFound(raw)} [d]· type help to see what works here[/]`;
    }
  }

  git(a) {
    const sub = a[0]; const args = a.slice(1);
    const has = (...f) => f.some((x) => args.includes(x));
    const val = (...f) => { for (const x of f) { const i = args.indexOf(x); if (i >= 0) return args[i + 1]; const eq = args.find((y) => y.startsWith(x + '=')); if (eq) return eq.slice(x.length + 1); } return undefined; };
    const pos = () => { const out = []; for (let i = 0; i < args.length; i++) { const x = args[i]; if (['-m', '-b', '-c', '-C', '-B', '-u', '--message'].includes(x) && sub !== 'push') { i++; continue; } if (x.startsWith('-')) continue; out.push(x); } return out; };
    const fn = this['cmd_' + sub.replace(/-/g, '_')];
    if (!fn) {
      if (sub === '--version' || sub === 'version') return 'git version 2.43.0 (simulator)';
      if (sub === 'help' || !sub) return HELP;
      return `[r]git: '${esc(sub)}' is not a git command. See 'git --help'.[/]`;
    }
    return fn.call(this, args, { has, val, pos });
  }

  // ───────── git commands ─────────
  cmd_init() {
    if (this.initialized) return `Reinitialized existing Git repository in ${this.home()}/${this.dir}/.git/`;
    this.initialized = true; return `Initialized empty Git repository in ${this.home()}/${this.dir}/.git/`;
  }

  cmd_config(args, { pos }) {
    const p = pos(); if (!p.length) return 'usage: git config [<options>]';
    if (args.includes('--list') || args.includes('-l')) return Object.entries(this.config).map(([k, v]) => `${k}=${esc(v)}`).join('\n');
    if (p.length === 1) return this.config[p[0]] != null ? esc(this.config[p[0]]) : '';
    this.config[p[0]] = p.slice(1).join(' '); return '';
  }

  cmd_status(args, { has }) {
    const s = this.status(); const b = this.branch();
    if (has('-s', '--short')) {
      const rows = {};
      s.staged.forEach(([p, k]) => { rows[p] = [k === 'new file' ? 'A' : k === 'deleted' ? 'D' : 'M', ' ']; });
      s.unstaged.forEach(([p, k]) => { rows[p] = [rows[p]?.[0] || ' ', k === 'deleted' ? 'D' : 'M']; });
      const conf = this.merging?.conflicts || this.rebasing?.conflicts || this.picking?.conflicts || [];
      const lines = Object.keys(rows).sort().map((p) => conf.includes(p) && this.index[p] === this.headTree()[p] ? `[r]UU[/] ${esc(p)}` : `[g]${rows[p][0]}[/][r]${rows[p][1]}[/] ${esc(p)}`);
      return [...lines, ...s.untracked.map((p) => `[r]??[/] ${esc(p)}`)].join('\n');
    }
    const out = [];
    out.push(b ? `On branch ${b}` : `[r]HEAD detached at ${this.short(this.headId())}[/]`);
    if (b && this.upstream[b] && this.headId()) {
      const up = this.tracking[this.upstream[b]];
      const ahead = this.range(up, this.headId()).length, behind = up ? this.range(this.headId(), up).length : 0;
      if (!ahead && !behind) out.push(`Your branch is up to date with '${this.upstream[b]}'.`);
      else if (ahead && !behind) out.push(`Your branch is ahead of '${this.upstream[b]}' by ${ahead} commit${ahead > 1 ? 's' : ''}.\n  (use "git push" to publish your local commits)`);
      else if (!ahead && behind) out.push(`Your branch is behind '${this.upstream[b]}' by ${behind} commit${behind > 1 ? 's' : ''}, and can be fast-forwarded.\n  (use "git pull" to update your local branch)`);
      else out.push(`Your branch and '${this.upstream[b]}' have diverged,\nand have ${ahead} and ${behind} different commits each, respectively.\n  (use "git pull" if you want to integrate the remote branch with yours)`);
    }
    if (this.merging) out.push(this.merging.conflicts.length && this.hasUnmerged() ? 'You have unmerged paths.\n  (fix conflicts and run "git commit")\n  (use "git merge --abort" to abort the merge)' : 'All conflicts fixed but you are still merging.\n  (use "git commit" to conclude merge)');
    if (this.rebasing) out.push(`interactive rebase in progress; onto ${this.short(this.rebasing.onto)}\n  (fix conflicts and then run "git rebase --continue")\n  (use "git rebase --abort" to check out the original branch)`);
    if (!this.headId()) out.push('\nNo commits yet');
    const conf = this.hasUnmerged();
    if (conf.length) out.push('\nUnmerged paths:\n  (use "git add <file>..." to mark resolution)\n' + conf.map((p) => `\t[r]both modified:   ${esc(p)}[/]`).join('\n'));
    const staged = s.staged.filter(([p]) => !conf.includes(p));
    if (staged.length) out.push('\nChanges to be committed:\n  (use "git restore --staged <file>..." to unstage)\n' + staged.map(([p, k]) => `\t[g]${(k + ':').padEnd(12)}${esc(p)}[/]`).join('\n'));
    const un = s.unstaged.filter(([p]) => !conf.includes(p));
    if (un.length) out.push('\nChanges not staged for commit:\n  (use "git add <file>..." to update what will be committed)\n  (use "git restore <file>..." to discard changes in working directory)\n' + un.map(([p, k]) => `\t[r]${(k + ':').padEnd(12)}${esc(p)}[/]`).join('\n'));
    if (s.untracked.length) out.push('\nUntracked files:\n  (use "git add <file>..." to include in what will be committed)\n' + s.untracked.map((p) => `\t[r]${esc(p)}[/]`).join('\n'));
    if (!staged.length && !un.length && !s.untracked.length && !conf.length) out.push(this.headId() ? 'nothing to commit, working tree clean' : '\nnothing to commit (create/copy files and use "git add" to track)');
    else if (!staged.length && !conf.length) out.push(s.untracked.length && !un.length ? '\nnothing added to commit but untracked files present (use "git add" to track)' : '\nno changes added to commit (use "git add" and/or "git commit -a")');
    return out.join('\n');
  }
  hasUnmerged() { const st = this.merging || this.rebasing || this.picking; if (!st) return []; return (st.conflicts || []).filter((p) => !st.resolved?.includes(p)); }

  cmd_add(args, { has, pos }) {
    let paths = pos(); const all = has('-A', '--all') || paths.includes('.') || paths.includes('*');
    if (!paths.length && !all && !has('-u')) return 'Nothing specified, nothing added.\nhint: Maybe you wanted to say \'git add .\'?';
    if (all || has('-u')) paths = [...new Set([...keys(this.work), ...keys(this.index)])].filter((p) => (has('-u') ? this.index[p] != null : true) && !(this.ignored(p) && this.index[p] == null));
    const bad = paths.find((p) => this.work[p] == null && this.index[p] == null && !p.includes('*'));
    if (bad) return `[r]fatal: pathspec '${esc(bad)}' did not match any files[/]`;
    const ign = paths.filter((p) => this.ignored(p) && this.index[p] == null && !all);
    if (ign.length) return `The following paths are ignored by one of your .gitignore files:\n${ign.join('\n')}\nhint: Use -f if you really want to add them.`;
    for (const p of paths) {
      if (this.work[p] == null) delete this.index[p]; else this.index[p] = this.work[p];
      const st = this.merging || this.rebasing || this.picking;
      if (st && st.conflicts?.includes(p)) { st.resolved = st.resolved || []; if (!st.resolved.includes(p)) st.resolved.push(p); }
    }
    return '';
  }

  cmd_rm(args, { has, pos }) {
    const out = [];
    for (const p of pos()) {
      if (this.index[p] == null) return `[r]fatal: pathspec '${esc(p)}' did not match any files[/]`;
      delete this.index[p]; if (!has('--cached')) delete this.work[p]; out.push(`rm '${esc(p)}'`);
    }
    return out.join('\n');
  }
  cmd_mv(args, { pos }) {
    const [a, b] = pos(); if (this.index[a] == null) return `[r]fatal: not under version control, source=${esc(a)}, destination=${esc(b)}[/]`;
    this.work[b] = this.work[a] ?? this.index[a]; this.index[b] = this.index[a]; delete this.work[a]; delete this.index[a]; return '';
  }

  cmd_commit(args, { has, val }) {
    let msg = val('-m', '--message');
    const ms = []; args.forEach((x, i) => { if (x === '-m' && args[i + 1] != null) ms.push(args[i + 1]); }); if (ms.length > 1) msg = ms.join('\n\n');
    const amend = has('--amend');
    if (has('-a', '-am', '--all') || args.some((x) => /^-a[m]?$/.test(x))) {
      for (const p of keys(this.index)) { if (this.work[p] == null) delete this.index[p]; else this.index[p] = this.work[p]; }
      if (args.includes('-am')) msg = args[args.indexOf('-am') + 1];
    }
    const conf = this.hasUnmerged();
    if (conf.length) return `[r]error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add/rm <file>'\nhint: as appropriate to mark resolution and make a commit.\nfatal: Exiting because of an unresolved conflict.[/]`;
    const markers = this.hasMarkers(this.index);
    if (markers.length) return `[r]error: ${markers[0]} still contains conflict markers (<<<<<<<).\n(The simulator stops you here; real Git would commit the markers.)[/]`;
    if (this.rebasing) return '[y]You are in the middle of a rebase. Run "git rebase --continue" to make this commit.[/]';
    if (this.picking) { const r = this.finishPick(); return r; }
    const head = this.headId();
    if (amend) {
      if (!head) return '[r]fatal: You have nothing to amend.[/]';
      const old = this.commits[head];
      if (!msg) msg = old.msg;
      const id = this.makeCommit(this.index, old.parents, msg, old.lane);
      this.setHead(id, `commit (amend): ${msg.split('\n')[0]}`);
      const st = this.diffStat(this.tree(old.parents[0]), this.index);
      return `[${this.branch() || 'detached HEAD'} ${this.short(id)}] ${esc(msg.split('\n')[0])}\n Date: ${new Date(old.time * 1000).toUTCString()}\n${st}`;
    }
    const s = this.status();
    if (!s.staged.length && !this.merging && !has('--allow-empty')) {
      if (s.unstaged.length) return `On branch ${this.branch() || 'HEAD'}\nChanges not staged for commit:\n${s.unstaged.map(([p, k]) => `\t[r]${k}:   ${esc(p)}[/]`).join('\n')}\n\nno changes added to commit (use "git add" and/or "git commit -a")`;
      if (s.untracked.length) return `On branch ${this.branch() || 'HEAD'}\nUntracked files:\n${s.untracked.map((p) => `\t[r]${esc(p)}[/]`).join('\n')}\n\nnothing added to commit but untracked files present (use "git add" to track)`;
      return `On branch ${this.branch() || 'HEAD'}\nnothing to commit, working tree clean`;
    }
    if (!msg) {
      if (this.merging) msg = this.merging.msg;
      else return '[y]Aborting commit due to empty commit message.[/] [d]Tip: use git commit -m "your message"[/]';
    }
    const parents = this.merging ? [head, this.merging.theirs] : [head];
    const id = this.makeCommit(this.index, parents, msg);
    const root = !head;
    this.setHead(id, `commit${root ? ' (initial)' : this.merging ? ' (merge)' : ''}: ${msg.split('\n')[0]}`);
    const wasMerge = !!this.merging; this.merging = null;
    if (wasMerge) return `[${this.branch() || 'detached HEAD'} ${this.short(id)}] ${esc(msg.split('\n')[0])}`;
    return `[${this.branch() || 'detached HEAD'}${root ? ' (root-commit)' : ''} ${this.short(id)}] ${esc(msg.split('\n')[0])}\n${this.diffStat(this.tree(head), this.index)}`;
  }

  diffStat(a, b, full = true) {
    const files = []; let ins = 0, del = 0; const modes = [];
    for (const p of new Set([...keys(a), ...keys(b)])) {
      if (a[p] === b[p]) continue;
      const d = lineDiff(a[p], b[p]); const i = d.filter((x) => x[0] === '+').length, r = d.filter((x) => x[0] === '-').length;
      ins += i; del += r; files.push([p, i, r]);
      if (a[p] == null) modes.push(` create mode 100644 ${p}`); else if (b[p] == null) modes.push(` delete mode 100644 ${p}`);
    }
    const sum = ` ${files.length} file${files.length === 1 ? '' : 's'} changed` + (ins ? `, ${ins} insertion${ins === 1 ? '' : 's'}(+)` : '') + (del ? `, ${del} deletion${del === 1 ? '' : 's'}(-)` : '') + (!ins && !del ? ', 0 insertions(+), 0 deletions(-)' : '');
    return full ? [sum, ...modes].join('\n') : files.map(([p, i, r]) => ` ${esc(p).padEnd(14)} | ${String(i + r).padStart(2)} [g]${'+'.repeat(Math.min(i, 20))}[/][r]${'-'.repeat(Math.min(r, 20))}[/]`).concat([sum]).join('\n');
  }

  refsAt(id) {
    const out = [];
    const b = this.branch();
    if (this.HEAD.type === 'detached' && this.HEAD.id === id) out.push('[c]HEAD[/]');
    for (const [k, v] of Object.entries(this.heads)) if (v === id) out.push(k === b ? `[c]HEAD -> [/][g]${k}[/]` : `[g]${k}[/]`);
    for (const [k, v] of Object.entries(this.tracking)) if (v === id) out.push(`[r]${k}[/]`);
    for (const [k, v] of Object.entries(this.tags)) if (v.id === id) out.push(`[y]tag: ${k}[/]`);
    return out.length ? ` [y]([/]${out.join('[y], [/]')}[y])[/]` : '';
  }

  cmd_log(args, { has, val, pos }) {
    const oneline = has('--oneline'), graph = has('--graph'), all = has('--all');
    let n = +(val('-n') || (args.find((x) => /^-\d+$/.test(x)) || '').slice(1)) || Infinity;
    const p = pos();
    if (!this.headId() && !all) return `[r]fatal: your current branch '${this.branch()}' does not have any commits yet[/]`;
    let starts = all ? [this.headId(), ...Object.values(this.heads), ...Object.values(this.tracking), ...Object.values(this.tags).map((t) => t.id)] : [this.headId()];
    let exclude = new Set();
    if (p[0] && p[0].includes('..')) { const [x, y] = p[0].split(/\.{2,3}/); exclude = this.ancestors(this.resolve(x || 'HEAD')); starts = [this.resolve(y || 'HEAD')]; }
    else if (p[0]) { const r = this.resolve(p[0]); if (!r) return `[r]fatal: ambiguous argument '${esc(p[0])}': unknown revision or path not in the working tree.[/]`; starts = [r]; }
    const set = new Set(); starts.filter(Boolean).forEach((s) => this.ancestors(s).forEach((c) => set.add(c)));
    const list = [...set].filter((c) => !exclude.has(c)).sort((x, y) => this.commits[y].n - this.commits[x].n).slice(0, n);
    if (!list.length) return '';
    if (oneline || graph) {
      if (graph) return this.asciiGraph(list).join('\n');
      return list.map((c) => `[y]${this.short(c)}[/]${this.refsAt(c)} ${esc(this.commits[c].msg.split('\n')[0])}`).join('\n');
    }
    return list.map((c) => {
      const k = this.commits[c];
      return `[y]commit ${this.full(c)}[/]${this.refsAt(c)}\n${k.parents.length > 1 ? `Merge: ${k.parents.map((x) => this.short(x)).join(' ')}\n` : ''}Author: ${esc(k.author)} <${esc(k.email)}>\nDate:   ${new Date(k.time * 1000).toUTCString().replace(' GMT', ' 2026 +0000').replace(/ 2026 (\d\d:)/, ' $1')}\n\n${k.msg.split('\n').map((l) => '    ' + esc(l)).join('\n')}`;
    }).join('\n\n');
  }

  asciiGraph(list) {
    // lane-based ASCII graph in the style of git log --graph
    const lanes = []; const out = [];
    const draw = (marks) => { const max = Math.max(-1, ...Object.keys(marks).map(Number)); let t = ''; for (let i = 0; i <= max; i++) t += marks[i] || ' '; return t.replace(/\s+$/, ''); };
    for (const c of list) {
      let col = lanes.indexOf(c); if (col < 0) { col = lanes.indexOf(null); if (col < 0) col = lanes.length; lanes[col] = c; }
      const k = this.commits[c]; const m = {};
      lanes.forEach((l, i) => { if (l) m[2 * i] = '|'; }); m[2 * col] = '*';
      out.push(`${draw(m).replace('*', '[r]*[/]')} [y]${this.short(c)}[/]${this.refsAt(c)} ${esc(k.msg.split('\n')[0])}`);
      const ps = k.parents.filter((p) => list.includes(p));
      lanes[col] = ps[0] || null;
      if (ps[1]) {
        let j = lanes.indexOf(ps[1]);
        if (j < 0) { j = lanes.length; lanes[j] = ps[1]; const mm = {}; lanes.forEach((l, i) => { if (l && i !== j) mm[2 * i] = '|'; }); mm[2 * col + 1] = '\\'; out.push(draw(mm)); }
      }
      for (let i = 0; i < lanes.length; i++) for (let q = i + 1; q < lanes.length; q++) if (lanes[i] && lanes[i] === lanes[q]) {
        const mm = {}; lanes.forEach((l, x) => { if (l && x !== q) mm[2 * x] = '|'; }); mm[2 * q - 1] = '/'; out.push(draw(mm)); lanes[q] = null;
      }
      while (lanes.length && lanes[lanes.length - 1] == null) lanes.pop();
    }
    return out;
  }

  cmd_show(args, { pos }) {
    const id = this.resolve(pos()[0] || 'HEAD'); if (!id) return `[r]fatal: bad revision '${esc(pos()[0])}'[/]`;
    const k = this.commits[id];
    return `[y]commit ${this.full(id)}[/]${this.refsAt(id)}\nAuthor: ${esc(k.author)} <${esc(k.email)}>\n\n    ${esc(k.msg)}\n\n${this.diffText(this.tree(k.parents[0]), k.tree)}`;
  }

  diffText(a, b) {
    const out = [];
    for (const p of new Set([...keys(a), ...keys(b)])) {
      if (a[p] === b[p]) continue;
      out.push(`[b]diff --git a/${p} b/${p}[/]`);
      if (a[p] == null) out.push('[b]new file mode 100644[/]'); if (b[p] == null) out.push('[b]deleted file mode 100644[/]');
      out.push(`[b]--- ${a[p] == null ? '/dev/null' : 'a/' + p}\n+++ ${b[p] == null ? '/dev/null' : 'b/' + p}[/]`);
      const d = lineDiff(a[p], b[p]);
      out.push(`[c]@@ -1,${d.filter((x) => x[0] !== '+').length} +1,${d.filter((x) => x[0] !== '-').length} @@[/]`);
      d.forEach(([o, l]) => out.push(o === '+' ? `[g]+${esc(l)}[/]` : o === '-' ? `[r]-${esc(l)}[/]` : ` ${esc(l)}`));
    }
    return out.join('\n');
  }

  cmd_diff(args, { has, pos }) {
    const p = pos();
    if (has('--staged', '--cached')) return this.diffText(this.headTree(), this.index);
    if (p.length >= 2 || (p[0] && p[0].includes('..'))) {
      let [x, y] = p[0].includes('..') ? p[0].split(/\.{2,3}/) : p;
      if (p[0]?.includes('...')) x = this.mergeBase(this.resolve(x), this.resolve(y));
      const A = this.resolve(x) || x, B = this.resolve(y);
      if (!this.commits[A] || !B) return `[r]fatal: bad revision[/]`;
      return has('--stat') ? this.diffStat(this.tree(A), this.tree(B), false) : this.diffText(this.tree(A), this.tree(B));
    }
    if (p[0] && this.resolve(p[0])) return has('--stat') ? this.diffStat(this.tree(this.resolve(p[0])), this.work, false) : this.diffText(this.tree(this.resolve(p[0])), this.work);
    const w = {}; for (const k of keys(this.index)) if (this.work[k] != null) w[k] = this.work[k]; else w[k] = undefined;
    const W = {}; for (const k of keys(this.index)) if (this.work[k] != null) W[k] = this.work[k];
    return has('--stat') ? this.diffStat(this.index, W, false) : this.diffText(this.index, W);
  }

  cmd_branch(args, { has, val, pos }) {
    const p = pos();
    if (has('-d', '-D', '--delete')) {
      const name = p[0]; if (!this.heads[name]) return `[r]error: branch '${esc(name)}' not found[/]`;
      if (name === this.branch()) return `[r]error: cannot delete branch '${esc(name)}' used by worktree at '${this.home()}/${this.dir}'[/]`;
      if (!has('-D') && !this.isAncestor(this.heads[name], this.headId()) && !(this.upstream[name] && this.isAncestor(this.heads[name], this.tracking[this.upstream[name]])))
        return `[r]error: the branch '${esc(name)}' is not fully merged.[/]\nIf you are sure you want to delete it, run 'git branch -D ${esc(name)}'`;
      const id = this.heads[name]; delete this.heads[name]; delete this.upstream[name];
      return `Deleted branch ${esc(name)} (was ${this.short(id)}).`;
    }
    if (has('-m', '-M')) {
      const mi = args.indexOf(args.find((x) => x === '-m' || x === '-M'));
      const rest = args.slice(mi + 1).filter((x) => !x.startsWith('-'));
      const [from, to] = rest.length >= 2 ? rest : [this.branch(), rest[0]];
      if (!to) return '[r]fatal: branch name required[/]';
      if (!this.heads[from] && from !== this.branch()) return `[r]error: refname refs/heads/${esc(from)} not found[/]`;
      if (this.heads[to]) return `[r]fatal: a branch named '${esc(to)}' already exists[/]`;
      this.heads[to] = this.heads[from]; delete this.heads[from];
      if (this.upstream[from]) { this.upstream[to] = this.upstream[from]; delete this.upstream[from]; }
      if (this.branch() === from) this.HEAD.name = to;
      Object.values(this.commits).forEach((c) => { if (c.lane === from) c.lane = to; });
      return '';
    }
    if (has('-u', '--set-upstream-to')) { const up = val('-u', '--set-upstream-to'); this.upstream[this.branch()] = up; return `branch '${this.branch()}' set up to track '${esc(up)}'.`; }
    if (p.length && !has('-a', '-r', '-v', '-vv', '--merged', '--no-merged')) {
      const name = p[0];
      if (!this.headId()) return `[r]fatal: not a valid object name: '${this.branch()}'[/]`;
      if (this.heads[name]) return `[r]fatal: a branch named '${esc(name)}' already exists[/]`;
      if (!/^[\w./-]+$/.test(name) || name.endsWith('/') || name.includes('..')) return `[r]fatal: '${esc(name)}' is not a valid branch name[/]`;
      const at = p[1] ? this.resolve(p[1]) : this.headId(); if (!at) return `[r]fatal: not a valid object name: '${esc(p[1])}'[/]`;
      this.heads[name] = at; return '';
    }
    const cur = this.branch();
    let names = keys(this.heads);
    if (has('--merged')) names = names.filter((n) => this.isAncestor(this.heads[n], this.headId()));
    if (has('--no-merged')) names = names.filter((n) => !this.isAncestor(this.heads[n], this.headId()));
    const w = Math.max(...names.map((n) => n.length), 4);
    const rows = [];
    if (this.HEAD.type === 'detached') rows.push(`* [g](HEAD detached at ${this.short(this.HEAD.id)})[/]`);
    if (!has('-r')) names.forEach((n) => {
      const extra = has('-v', '-vv') ? ` ${this.short(this.heads[n])}${has('-vv') && this.upstream[n] ? ` [c][${this.upstream[n]}][/]` : ''} ${esc(this.commits[this.heads[n]].msg.split('\n')[0])}` : '';
      rows.push(n === cur ? `* [g]${esc(n.padEnd(has('-v', '-vv') ? w : 0))}[/]${extra}` : `  ${esc(n.padEnd(has('-v', '-vv') ? w : 0))}${extra}`);
    });
    if (has('-a', '-r')) keys(this.tracking).forEach((t) => rows.push(`  [r]remotes/${t}[/]`));
    return rows.join('\n');
  }

  doSwitch(target, opts = {}) {
    const { create, detach, startPoint, force } = opts;
    if (create) {
      if (this.heads[target]) return `[r]fatal: a branch named '${esc(target)}' already exists[/]`;
      const at = startPoint ? this.resolve(startPoint) : this.headId();
      if (!at && this.headId()) return `[r]fatal: invalid reference: ${esc(startPoint)}[/]`;
      if (!this.headId() && !startPoint) { const old = this.branch(); this.prevBranch = old; this.HEAD = { type: 'branch', name: target }; return `Switched to a new branch '${esc(target)}'`; }
      const blocked = this.checkoutTree(this.tree(at), force); if (blocked) return this.blockedMsg(blocked);
      this.prevBranch = this.branch() || this.headId(); this.heads[target] = at; const from = this.branch() || this.short(this.headId());
      this.HEAD = { type: 'branch', name: target }; this.log(at, `checkout: moving from ${from} to ${target}`);
      return `Switched to a new branch '${esc(target)}'`;
    }
    if (target === '-') target = this.prevBranch; if (!target) return '[r]fatal: no previous branch[/]';
    if (this.heads[target] && !detach) {
      if (target === this.branch()) return `Already on '${esc(target)}'`;
      const blocked = this.checkoutTree(this.tree(this.heads[target]), force); if (blocked) return this.blockedMsg(blocked);
      const from = this.branch() || this.headId(); this.prevBranch = this.branch() || this.headId();
      this.HEAD = { type: 'branch', name: target }; this.log(this.heads[target], `checkout: moving from ${from} to ${target}`);
      const up = this.upstream[target]; let extra = '';
      if (up && this.tracking[up]) { const a = this.range(this.tracking[up], this.heads[target]).length, b = this.range(this.heads[target], this.tracking[up]).length; extra = !a && !b ? `\nYour branch is up to date with '${up}'.` : a && !b ? `\nYour branch is ahead of '${up}' by ${a} commit${a > 1 ? 's' : ''}.` : !a && b ? `\nYour branch is behind '${up}' by ${b} commit${b > 1 ? 's' : ''}, and can be fast-forwarded.` : ''; }
      return `Switched to branch '${esc(target)}'${extra}`;
    }
    // remote branch with same name → create tracking branch
    if (!detach && this.tracking[`origin/${target}`]) {
      const at = this.tracking[`origin/${target}`]; const blocked = this.checkoutTree(this.tree(at), force); if (blocked) return this.blockedMsg(blocked);
      this.prevBranch = this.branch(); this.heads[target] = at; this.upstream[target] = `origin/${target}`; this.HEAD = { type: 'branch', name: target };
      this.log(at, `checkout: moving to ${target}`);
      return `branch '${esc(target)}' set up to track 'origin/${esc(target)}'.\nSwitched to a new branch '${esc(target)}'`;
    }
    const id = this.resolve(target);
    if (!id) return opts.isCheckout ? `[r]error: pathspec '${esc(target)}' did not match any file(s) known to git[/]` : `[r]fatal: invalid reference: ${esc(target)}[/]`;
    if (!detach && !opts.isCheckout) return `[r]fatal: a branch is expected, got commit '${esc(target)}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.[/]`;
    const blocked = this.checkoutTree(this.tree(id), force); if (blocked) return this.blockedMsg(blocked);
    const from = this.branch() || this.headId(); this.prevBranch = this.branch() || this.headId();
    this.HEAD = { type: 'detached', id }; this.log(id, `checkout: moving from ${from} to ${target}`);
    return `${opts.isCheckout ? `Note: switching to '${esc(target)}'.\n\n[y]You are in 'detached HEAD' state.[/] You can look around, make experimental\nchanges and commit them, and you can discard any commits you make in this\nstate without impacting any branches by switching back to a branch.\n\nIf you want to create a new branch to retain commits you create, you may\ndo so (now or later) by using -c with the switch command. Example:\n\n  git switch -c <new-branch-name>\n\n` : ''}HEAD is now at ${this.short(id)} ${esc(this.commits[id].msg.split('\n')[0])}`;
  }
  blockedMsg(files) { return `[r]error: Your local changes to the following files would be overwritten by checkout:\n${files.map((f) => '\t' + esc(f)).join('\n')}\nPlease commit your changes or stash them before you switch branches.\nAborting[/]`; }

  cmd_switch(args, { has, val, pos }) {
    const c = val('-c', '-C', '--create');
    if (c) return this.doSwitch(c, { create: true, startPoint: pos()[0] });
    const p = pos(); if (!p.length && !args.includes('-')) return '[r]fatal: missing branch or commit argument[/]';
    return this.doSwitch(args.includes('-') ? '-' : p[0], { detach: has('--detach', '-d'), force: has('-f', '--force', '--discard-changes') });
  }

  cmd_checkout(args, { has, val, pos }) {
    const b = val('-b', '-B');
    if (b) return this.doSwitch(b, { create: true, startPoint: pos()[0] });
    const dd = args.indexOf('--');
    if (dd >= 0 || (pos().length && pos().every((x) => this.work[x] != null || this.index[x] != null) && !this.resolve(pos()[0]) && !this.heads[pos()[0]])) {
      const files = dd >= 0 ? args.slice(dd + 1) : pos();
      if (has('--theirs', '--ours')) {
        const st = this.merging; if (!st) return '[r]error: --ours/--theirs only make sense during a merge[/]';
        for (const f of files) this.work[f] = (has('--theirs') ? this.tree(st.theirs) : this.headTree())[f];
        return `Updated ${files.length} path${files.length > 1 ? 's' : ''} from the index`;
      }
      return this.cmd_restore(files, { has: () => false, val: () => undefined, pos: () => files });
    }
    if (args.includes('-')) return this.doSwitch('-', {});
    return this.doSwitch(pos()[0], { isCheckout: true, force: has('-f', '--force') });
  }

  cmd_restore(args, { has, val, pos }) {
    const files = pos(); if (!files.length) return '[r]fatal: you must specify path(s) to restore[/]';
    const src = val('--source', '-s');
    const srcTree = src ? this.tree(this.resolve(src)) : null;
    for (const f of files.includes('.') ? keys({ ...this.index, ...this.work }) : files) {
      if (has('--staged', '-S')) { const h = (srcTree || this.headTree())[f]; if (h == null) delete this.index[f]; else this.index[f] = h; if (!has('--worktree', '-W')) continue; }
      const from = srcTree || this.index;
      if (from[f] == null && this.index[f] == null && this.headTree()[f] == null) { if (files.includes('.')) continue; return `[r]error: pathspec '${esc(f)}' did not match any file(s) known to git[/]`; }
      if (from[f] == null) delete this.work[f]; else this.work[f] = from[f];
    }
    return '';
  }

  // ───────── merge, rebase, cherry-pick, revert ─────────
  cmd_merge(args, { has, val, pos }) {
    if (has('--abort')) {
      if (!this.merging) return '[r]fatal: There is no merge to abort (MERGE_HEAD missing).[/]';
      this.work = clone(this.headTree()); Object.assign(this.work, this.merging.untracked || {}); this.index = clone(this.headTree()); this.merging = null; return '';
    }
    if (has('--continue')) return this.cmd_commit([], { has: () => false, val: () => undefined, pos: () => [] });
    if (this.merging) return '[r]error: Merging is not possible because you have unmerged files.\nfatal: Exiting because of an unresolved conflict.[/]';
    const name = pos()[0]; const theirs = this.resolve(name);
    if (!theirs) return `[r]merge: ${esc(name || '')} - not something we can merge[/]`;
    const ours = this.headId();
    if (this.dirty()) {
      const s = this.status(); const touched = [...s.staged, ...s.unstaged].map((x) => x[0]).filter((p) => this.tree(theirs)[p] !== this.headTree()[p]);
      if (touched.length) return `[r]error: Your local changes to the following files would be overwritten by merge:\n${touched.map((t) => '\t' + esc(t)).join('\n')}\nPlease commit your changes or stash them before you merge.\nAborting[/]`;
    }
    if (this.isAncestor(theirs, ours)) return 'Already up to date.';
    const base = this.mergeBase(ours, theirs);
    if (has('--squash')) {
      const { tree, conflicts } = this.merge3(this.tree(base), this.headTree(), this.tree(theirs), 'HEAD', name);
      this.index = clone(tree); this.work = { ...this.work, ...tree };
      if (conflicts.length) return conflicts.map((c) => `Auto-merging ${esc(c)}\n[r]CONFLICT (content): Merge conflict in ${esc(c)}[/]`).join('\n') + '\nSquash commit -- not updating HEAD\nAutomatic merge failed; fix conflicts and then commit the result.';
      return `Updating ${this.short(ours)}..${this.short(theirs)}\nFast-forward\nSquash commit -- not updating HEAD\n${this.diffStat(this.headTree(), tree)}`;
    }
    if (base === ours && !has('--no-ff')) {
      const blocked = this.checkoutTree(this.tree(theirs)); if (blocked) return this.blockedMsg(blocked);
      const st = this.diffStat(this.headTree(), this.tree(theirs), false);
      this.setHead(theirs, `merge ${name}: Fast-forward`);
      return `Updating ${this.short(ours)}..${this.short(theirs)}\nFast-forward\n${st}`;
    }
    if (has('--ff-only')) return 'hint: Diverging branches can\'t be fast-forwarded, you need to either:\nhint:\nhint: \tgit merge --no-ff\nhint:\nhint: or:\nhint:\nhint: \tgit rebase\n[r]fatal: Not possible to fast-forward, aborting.[/]';
    const msg = val('-m') || `Merge branch '${name}'${this.branch() && this.branch() !== 'main' ? ` into ${this.branch()}` : ''}`;
    const { tree, conflicts } = this.merge3(this.tree(base), this.headTree(), this.tree(theirs), 'HEAD', name);
    const untracked = {}; this.status().untracked.forEach((p) => { untracked[p] = this.work[p]; });
    if (conflicts.length) {
      this.merging = { theirs, msg, conflicts, resolved: [], untracked };
      const clean = {}; for (const p of keys(tree)) clean[p] = conflicts.includes(p) ? this.headTree()[p] : tree[p];
      this.index = clean; for (const p of keys(tree)) this.work[p] = tree[p];
      for (const p of keys(this.work)) if (tree[p] == null && !untracked[p] && !this.ignored(p)) delete this.work[p];
      return conflicts.map((c) => `Auto-merging ${esc(c)}\n[r]CONFLICT (content): Merge conflict in ${esc(c)}[/]`).join('\n') + '\nAutomatic merge failed; fix conflicts and then commit the result.';
    }
    const id = this.makeCommit(tree, [ours, theirs], msg);
    this.index = clone(tree); this.work = { ...clone(tree), ...untracked };
    this.setHead(id, `merge ${name}: Merge made by the 'ort' strategy.`);
    return `Merge made by the 'ort' strategy.\n${this.diffStat(this.tree(ours), tree, false)}`;
  }

  applyCommit(cid, mode) {
    // returns { tree, conflicts }
    const c = this.commits[cid];
    const base = mode === 'revert' ? c.tree : this.tree(c.parents[0]);
    const theirs = mode === 'revert' ? this.tree(c.parents[0]) : c.tree;
    return this.merge3(base, this.headTree(), theirs, 'HEAD', `${this.short(cid)} (${c.msg.split('\n')[0]})`);
  }

  cmd_cherry_pick(args, { has, pos }) {
    if (has('--abort')) { if (!this.picking) return '[r]error: no cherry-pick or revert in progress[/]'; this.work = clone(this.headTree()); this.index = clone(this.headTree()); this.picking = null; return ''; }
    if (has('--continue')) { if (!this.picking) return '[r]error: no cherry-pick or revert in progress[/]'; return this.finishPick(); }
    const id = this.resolve(pos()[0]); if (!id) return `[r]fatal: bad revision '${esc(pos()[0] || '')}'[/]`;
    return this.pick(id, 'pick');
  }
  cmd_revert(args, { has, pos }) {
    if (has('--abort')) return this.cmd_cherry_pick(['--abort'], { has: (x) => x === '--abort', pos: () => [] });
    if (has('--continue')) return this.cmd_cherry_pick(['--continue'], { has: (x) => x === '--continue', pos: () => [] });
    const id = this.resolve(pos()[0]); if (!id) return `[r]fatal: bad revision '${esc(pos()[0] || '')}'[/]`;
    return this.pick(id, 'revert');
  }
  pick(id, mode) {
    if (this.dirty()) return `[r]error: your local changes would be overwritten by ${mode === 'revert' ? 'revert' : 'cherry-pick'}.\nhint: commit your changes or stash them to proceed.\nfatal: ${mode} failed[/]`;
    const c = this.commits[id];
    const msg = mode === 'revert' ? `Revert "${c.msg.split('\n')[0]}"\n\nThis reverts commit ${this.full(id)}.` : c.msg;
    const { tree, conflicts } = this.applyCommit(id, mode);
    if (conflicts.length) {
      this.picking = { id, mode, msg, conflicts, resolved: [] };
      this.index = clone(this.headTree()); for (const p of keys(tree)) this.work[p] = tree[p];
      return conflicts.map((p) => `Auto-merging ${esc(p)}\n[r]CONFLICT (content): Merge conflict in ${esc(p)}[/]`).join('\n') + `\n[r]error: could not ${mode === 'revert' ? 'revert' : 'apply'} ${this.short(id)}... ${esc(c.msg.split('\n')[0])}[/]\nhint: After resolving the conflicts, mark them with\nhint: "git add/rm <pathspec>", then run\nhint: "git ${mode === 'revert' ? 'revert' : 'cherry-pick'} --continue".`;
    }
    const nid = this.makeCommit(tree, [this.headId()], msg);
    this.index = clone(tree); this.work = { ...this.work, ...clone(tree) }; for (const p of keys(this.headTree())) if (tree[p] == null) delete this.work[p];
    this.setHead(nid, `${mode === 'revert' ? 'revert' : 'cherry-pick'}: ${msg.split('\n')[0]}`);
    return `[${this.branch() || 'detached HEAD'} ${this.short(nid)}] ${esc(msg.split('\n')[0])}\n${this.diffStat(this.tree(this.commits[nid].parents[0]), tree)}`;
  }
  finishPick() {
    if (this.hasUnmerged().length) return '[r]error: you need to resolve your current index first[/]';
    const { msg, mode } = this.picking; this.picking = null;
    const nid = this.makeCommit(this.index, [this.headId()], msg);
    this.setHead(nid, `${mode}: ${msg.split('\n')[0]}`);
    return `[${this.branch() || 'detached HEAD'} ${this.short(nid)}] ${esc(msg.split('\n')[0])}`;
  }

  cmd_rebase(args, { has, pos }) {
    if (has('--abort')) {
      if (!this.rebasing) return '[r]fatal: No rebase in progress?[/]';
      const r = this.rebasing; this.rebasing = null;
      this.HEAD = { type: 'branch', name: r.branch }; this.heads[r.branch] = r.orig; this.work = clone(this.tree(r.orig)); this.index = clone(this.tree(r.orig)); return '';
    }
    if (has('--continue')) {
      if (!this.rebasing) return '[r]fatal: No rebase in progress?[/]';
      if (this.hasUnmerged().length) return `[r]error: you must edit all merge conflicts and then\nmark them as resolved using git add[/]`;
      if (this.hasMarkers(this.index).length) return '[r]error: conflict markers are still in a file. Edit it, then git add it.[/]';
      const r = this.rebasing; const c = this.commits[r.todo[0]];
      const nid = this.makeCommit(this.index, [this.headId()], c.msg, r.branch); this.HEAD.id = nid; r.todo.shift();
      this.log(nid, `rebase (continue): ${c.msg.split('\n')[0]}`);
      return `[detached HEAD ${this.short(nid)}] ${esc(c.msg.split('\n')[0])}\n` + this.continueRebase();
    }
    if (has('-i', '--interactive')) return '[y]Interactive rebase opens an editor in real Git. In this simulator, practise squashing with:\n  git reset --soft HEAD~3 && git commit -m "One clean commit"[/]';
    const upstream = pos()[0]; const onto = this.resolve(upstream);
    if (!onto) return `[r]fatal: invalid upstream '${esc(upstream || '')}'[/]`;
    const b = this.branch(); if (!b) return '[r]fatal: You are not on a branch. (The simulator only rebases branches.)[/]';
    if (this.dirty()) return '[r]error: cannot rebase: You have unstaged changes.\nerror: Please commit or stash them.[/]';
    const head = this.headId();
    if (this.isAncestor(head, onto) && head !== onto) { this.checkoutTree(this.tree(onto)); this.setHead(onto, `rebase: fast-forward`); return `Successfully rebased and updated refs/heads/${b}.`; }
    const todo = this.range(onto, head).filter((c) => this.commits[c].parents.length < 2);
    if (!todo.length || this.isAncestor(onto, head) && this.range(onto, head).length === this.range(this.mergeBase(onto, head), head).length && this.mergeBase(onto, head) === onto) return `Current branch ${b} is up to date.`;
    this.rebasing = { branch: b, orig: head, onto, todo, conflicts: [], resolved: [] };
    this.HEAD = { type: 'detached', id: onto }; this.work = { ...clone(this.tree(onto)), ...this.untrackedMap() }; this.index = clone(this.tree(onto));
    this.log(onto, `rebase (start): checkout ${upstream}`);
    return this.continueRebase();
  }
  untrackedMap() { const m = {}; this.status().untracked.forEach((p) => { m[p] = this.work[p]; }); return m; }
  continueRebase() {
    const r = this.rebasing; const out = [];
    while (r.todo.length) {
      const cid = r.todo[0]; const c = this.commits[cid];
      const { tree, conflicts } = this.merge3(this.tree(c.parents[0]), this.headTree(), c.tree, 'HEAD', `${this.short(cid)} (${c.msg.split('\n')[0]})`);
      if (conflicts.length) {
        r.conflicts = conflicts; r.resolved = [];
        for (const p of keys(tree)) this.work[p] = tree[p];
        return out.concat(conflicts.map((p) => `Auto-merging ${esc(p)}\n[r]CONFLICT (content): Merge conflict in ${esc(p)}[/]`), [`[r]error: could not apply ${this.short(cid)}... ${esc(c.msg.split('\n')[0])}[/]`, 'hint: Resolve all conflicts manually, mark them as resolved with\nhint: "git add/rm <conflicted_files>", then run "git rebase --continue".\nhint: To abort and get back to the state before "git rebase", run "git rebase --abort".']).join('\n');
      }
      const nid = this.makeCommit(tree, [this.headId()], c.msg, r.branch);
      this.HEAD.id = nid; this.index = clone(tree); this.work = { ...this.untrackedMap(), ...clone(tree) };
      this.log(nid, `rebase (pick): ${c.msg.split('\n')[0]}`); r.todo.shift();
    }
    this.heads[r.branch] = this.HEAD.id; this.HEAD = { type: 'branch', name: r.branch }; this.rebasing = null;
    this.log(this.heads[r.branch], `rebase (finish): returning to refs/heads/${r.branch}`);
    return out.concat([`Successfully rebased and updated refs/heads/${r.branch}.`]).join('\n');
  }

  cmd_reset(args, { has, pos }) {
    const p = pos();
    const target = p[0] && this.resolve(p[0]);
    if (p.length && !target && !has('--soft', '--hard', '--mixed')) { // reset <file> = unstage
      for (const f of p) { const h = this.headTree()[f]; if (h == null) delete this.index[f]; else this.index[f] = h; }
      return `Unstaged changes after reset:\n${p.filter((f) => this.work[f] !== this.index[f]).map((f) => `M\t${esc(f)}`).join('\n')}`.replace(/:\n$/, ':');
    }
    const id = target || this.headId(); if (!id) return `[r]fatal: ambiguous argument '${esc(p[0])}': unknown revision or path not in the working tree.[/]`;
    const mode = has('--soft') ? 'soft' : has('--hard') ? 'hard' : 'mixed';
    this.merging = null; this.picking = null;
    this.setHead(id, `reset: moving to ${p[0] || 'HEAD'}`);
    if (mode !== 'soft') this.index = clone(this.tree(id));
    if (mode === 'hard') { const u = this.untrackedMap(); this.work = { ...clone(this.tree(id)), ...u }; return `HEAD is now at ${this.short(id)} ${esc(this.commits[id].msg.split('\n')[0])}`; }
    if (mode === 'mixed') { const s = this.status(); const lines = s.unstaged.map(([f, k]) => `${k === 'deleted' ? 'D' : 'M'}\t${esc(f)}`); return lines.length ? `Unstaged changes after reset:\n${lines.join('\n')}` : ''; }
    return '';
  }

  cmd_stash(args, { has, val, pos }) {
    const sub = args[0] && !args[0].startsWith('-') ? args[0] : 'push';
    if (sub === 'list') return this.stash.map((s, i) => `stash@{${i}}: ${esc(s.msg)}`).join('\n');
    if (sub === 'push' || sub === 'save') {
      const u = has('-u', '--include-untracked'); const s = this.status();
      if (!s.staged.length && !s.unstaged.length && !(u && s.untracked.length)) return 'No local changes to save';
      const msg = val('-m', '--message') ? `On ${this.branch() || '(no branch)'}: ${val('-m', '--message')}` : `WIP on ${this.branch() || '(no branch)'}: ${this.short(this.headId())} ${this.commits[this.headId()]?.msg.split('\n')[0] || ''}`;
      const untracked = {}; if (u) s.untracked.forEach((p) => { untracked[p] = this.work[p]; delete this.work[p]; });
      this.stash.unshift({ work: clone(this.work), index: clone(this.index), untracked, base: this.headId(), msg });
      const keep = {}; s.untracked.forEach((p) => { if (!u) keep[p] = this.work[p]; });
      this.work = { ...clone(this.headTree()), ...keep }; this.index = clone(this.headTree());
      return `Saved working directory and index state ${esc(msg)}`;
    }
    const ref = pos().find((x) => /^stash@\{\d+\}$/.test(x)); const i = ref ? +ref.match(/\d+/)[0] : 0;
    if (sub === 'drop' || sub === 'clear') {
      if (sub === 'clear') { this.stash = []; return ''; }
      if (!this.stash[i]) return '[r]error: No stash entries found.[/]';
      this.stash.splice(i, 1); return `Dropped refs/stash@{${i}} (${this.full(this.newId())})`;
    }
    if (sub === 'show') { const s = this.stash[i]; if (!s) return '[r]error: No stash entries found.[/]'; return has('-p') ? this.diffText(this.tree(s.base), s.work) : this.diffStat(this.tree(s.base), s.work, false); }
    if (sub === 'pop' || sub === 'apply') {
      const s = this.stash[i]; if (!s) return '[r]error: No stash entries found.[/]';
      const { tree, conflicts } = this.merge3(this.tree(s.base), this.work, s.work, 'Updated upstream', 'Stashed changes');
      for (const p of keys(s.work)) if (tree[p] != null) this.work[p] = tree[p];
      Object.assign(this.work, s.untracked);
      if (conflicts.length) return conflicts.map((p) => `Auto-merging ${esc(p)}\n[r]CONFLICT (content): Merge conflict in ${esc(p)}[/]`).join('\n') + '\nThe stash entry is kept in case you need it again.';
      if (sub === 'pop') this.stash.splice(i, 1);
      return this.cmd_status([], { has: () => false, val: () => undefined, pos: () => [] }) + (sub === 'pop' ? `\nDropped refs/stash@{${i}} (${this.full(this.newId())})` : '');
    }
    return `[r]error: unknown subcommand: ${esc(sub)}[/]`;
  }

  cmd_tag(args, { has, val, pos }) {
    const p = pos();
    if (has('-d', '--delete')) { const t = p[0]; if (!this.tags[t]) return `[r]error: tag '${esc(t)}' not found.[/]`; const id = this.tags[t].id; delete this.tags[t]; return `Deleted tag '${esc(t)}' (was ${this.short(id)})`; }
    if (!p.length || has('-l', '--list')) return keys(this.tags).join('\n');
    const name = has('-a') ? val('-a') : p[0];
    if (this.tags[name]) return `[r]fatal: tag '${esc(name)}' already exists[/]`;
    const at = this.resolve((has('-a') ? p.filter((x) => x !== name)[0] : p[1]) || 'HEAD'); if (!at) return '[r]fatal: Failed to resolve \'HEAD\' as a valid ref.[/]';
    this.tags[name] = { id: at, annotated: has('-a') || has('-m'), msg: val('-m') || '' }; return '';
  }

  cmd_reflog(args, { val }) {
    const n = +(val('-n') || (args.find((x) => /^-\d+$/.test(x)) || '').slice(1)) || Infinity;
    return this.reflog.slice(0, n).map((r, i) => `[y]${this.short(r.id)}[/] HEAD@{${i}}: ${esc(r.msg)}`).join('\n');
  }

  cmd_blame(args, { pos }) {
    const f = pos()[0]; const lines = (this.headTree()[f] || '').replace(/\n$/, '').split('\n'); if (!this.headTree()[f]) return `[r]fatal: no such path '${esc(f)}' in HEAD[/]`;
    const hist = [...this.ancestors(this.headId())].sort((a, b) => this.commits[a].n - this.commits[b].n);
    return lines.map((l, i) => { const c = hist.find((h) => (this.commits[h].tree[f] || '').split('\n')[i] === l) || this.headId(); const k = this.commits[c]; return `[y]${this.short(c)}[/] (${esc(k.author)} ${i + 1}) ${esc(l)}`; }).join('\n');
  }

  // ───────── remotes ─────────
  ensureServer(url) { if (!this.server) this.server = { url, heads: {}, tags: {} }; return this.server; }
  cmd_remote(args, { has, pos }) {
    const p = pos();
    if (p[0] === 'add') { if (this.remotes[p[1]]) return `[r]error: remote ${esc(p[1])} already exists.[/]`; this.remotes[p[1]] = { url: p[2] }; this.ensureServer(p[2]); return ''; }
    if (p[0] === 'remove' || p[0] === 'rm') { delete this.remotes[p[1]]; for (const k of keys(this.tracking)) if (k.startsWith(p[1] + '/')) delete this.tracking[k]; return ''; }
    if (p[0] === 'rename') { this.remotes[p[2]] = this.remotes[p[1]]; delete this.remotes[p[1]]; for (const k of keys(this.tracking)) if (k.startsWith(p[1] + '/')) { this.tracking[p[2] + k.slice(p[1].length)] = this.tracking[k]; delete this.tracking[k]; } return ''; }
    if (p[0] === 'set-url') { if (!this.remotes[p[1]]) return `[r]error: No such remote '${esc(p[1])}'[/]`; this.remotes[p[1]].url = p[2]; return ''; }
    return keys(this.remotes).map((r) => has('-v') ? `${r}\t${this.remotes[r].url} (fetch)\n${r}\t${this.remotes[r].url} (push)` : r).join('\n');
  }

  cmd_push(args, { has, pos }) {
    const p = pos(); const remote = p[0] || 'origin';
    if (!this.remotes[remote]) return `[r]fatal: '${esc(remote)}' does not appear to be a git repository\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.[/]`;
    const S = this.server; const url = this.remotes[remote].url; const out = [`To ${url}`];
    if (has('--delete', '-d')) { const b = p[1]; if (!S.heads[b]) return `[r]error: unable to delete '${esc(b)}': remote ref does not exist[/]`; delete S.heads[b]; delete this.tracking[`${remote}/${b}`]; return `${out[0]}\n - [deleted]         ${esc(b)}`; }
    if (has('--tags')) { const t = keys(this.tags).filter((k) => !S.tags[k]); t.forEach((k) => { S.tags[k] = this.tags[k]; }); return t.length ? out.concat(t.map((k) => ` * [new tag]         ${k} -> ${k}`)).join('\n') : 'Everything up-to-date'; }
    if (p[1] && this.tags[p[1]]) { S.tags[p[1]] = this.tags[p[1]]; return `${out[0]}\n * [new tag]         ${p[1]} -> ${p[1]}`; }
    const b = p[1] || this.branch();
    if (!b) return '[r]fatal: You are not currently on a branch.[/]';
    if (!p[1] && !this.upstream[b] && !has('-u', '--set-upstream')) return `[r]fatal: The current branch ${esc(b)} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream origin ${esc(b)}[/]`;
    const local = this.heads[b]; if (!local) return `[r]error: src refspec ${esc(b)} does not match any\nerror: failed to push some refs to '${url}'[/]`;
    const rem = S.heads[b];
    const force = has('--force', '-f', '--force-with-lease');
    if (has('--force-with-lease') && rem && this.tracking[`${remote}/${b}`] !== rem) return `${out[0]}\n [r]! [rejected]        ${b} -> ${b} (stale info)\nerror: failed to push some refs to '${url}'[/]`;
    if (rem && !this.isAncestor(rem, local) && !force) {
      const fetchFirst = !this.commits[rem] || !this.tracking[`${remote}/${b}`] || this.tracking[`${remote}/${b}`] !== rem;
      return `${out[0]}\n[r] ! [rejected]        ${b} -> ${b} (${fetchFirst ? 'fetch first' : 'non-fast-forward'})\nerror: failed to push some refs to '${url}'[/]\n[y]hint: Updates were rejected because ${fetchFirst ? 'the remote contains work that you do not\nhint: have locally. This is usually caused by another repository pushing to\nhint: the same ref. If you want to integrate the remote changes, use\nhint: \'git pull\' before pushing again.' : 'the tip of your current branch is behind\nhint: its remote counterpart. If you want to integrate the remote changes,\nhint: use \'git pull\' before pushing again.'}[/]`;
    }
    if (rem === local) return 'Everything up-to-date';
    S.heads[b] = local; this.tracking[`${remote}/${b}`] = local;
    let line = !rem ? ` * [new branch]      ${b} -> ${b}` : force && !this.isAncestor(rem, local) ? ` + ${this.short(rem)}...${this.short(local)} ${b} -> ${b} (forced update)` : `   ${this.short(rem)}..${this.short(local)}  ${b} -> ${b}`;
    if (has('-u', '--set-upstream')) { this.upstream[b] = `${remote}/${b}`; out.unshift(`branch '${b}' set up to track '${remote}/${b}'.`); }
    return out.concat([line]).join('\n');
  }

  cmd_fetch(args, { has, pos }) {
    const remote = pos()[0] || 'origin';
    if (!this.remotes[remote]) return `[r]fatal: '${esc(remote)}' does not appear to be a git repository[/]`;
    const S = this.server; const out = [];
    for (const b of keys(S.heads)) {
      const old = this.tracking[`${remote}/${b}`];
      if (old === S.heads[b]) continue;
      out.push(!old ? ` * [new branch]      ${b.padEnd(10)} -> ${remote}/${b}` : this.isAncestor(old, S.heads[b]) ? `   ${this.short(old)}..${this.short(S.heads[b])}  ${b.padEnd(10)} -> ${remote}/${b}` : ` + ${this.short(old)}...${this.short(S.heads[b])} ${b.padEnd(10)} -> ${remote}/${b}  (forced update)`);
      this.tracking[`${remote}/${b}`] = S.heads[b];
    }
    if (has('--prune', '-p')) for (const k of keys(this.tracking)) if (k.startsWith(remote + '/') && !S.heads[k.slice(remote.length + 1)]) { out.push(` - [deleted]         (none)     -> ${k}`); delete this.tracking[k]; }
    return out.length ? `From ${this.remotes[remote].url.replace(/^https:\/\//, '')}\n${out.join('\n')}` : '';
  }

  cmd_pull(args, { has, pos }) {
    const b = this.branch(); const up = this.upstream[b] || (pos()[1] ? `origin/${pos()[1]}` : null);
    if (!up) return `[r]There is no tracking information for the current branch.\nPlease specify which branch you want to merge with.[/]\n    git branch --set-upstream-to=origin/<branch> ${esc(b)}`;
    const f = this.cmd_fetch([], { has: () => false, pos: () => [] });
    const theirs = this.tracking[up];
    if (!theirs) return f;
    if (has('--rebase', '-r')) { const r = this.cmd_rebase([up], { has: () => false, pos: () => [up] }); return [f, r].filter(Boolean).join('\n'); }
    if (has('--ff-only') && !this.isAncestor(this.headId(), theirs)) return [f, '[r]fatal: Not possible to fast-forward, aborting.[/]'].join('\n');
    const m = this.cmd_merge([up, '-m', `Merge branch '${b}' of ${this.remotes.origin.url.replace(/^https:\/\//, '')}`], { has: () => false, val: (x) => x === '-m' ? `Merge branch '${b}' of ${this.remotes.origin.url.replace(/^https:\/\//, '')}` : undefined, pos: () => [up] });
    return [f, m].filter(Boolean).join('\n');
  }

  cmd_clone(args, { pos }) {
    const url = pos()[0]; if (!url) return '[r]fatal: You must specify a repository to clone.[/]';
    if (!this.server || this.initialized) return `[r]fatal: repository '${esc(url)}' not found[/] [d](this scenario has no remote to clone; pick the "Clone" scenario)[/]`;
    this.initialized = true; this.remotes.origin = { url }; this.server.url = url;
    for (const b of keys(this.server.heads)) this.tracking[`origin/${b}`] = this.server.heads[b];
    const main = this.server.heads.main; this.heads.main = main; this.upstream.main = 'origin/main'; this.HEAD = { type: 'branch', name: 'main' };
    this.work = clone(this.tree(main)); this.index = clone(this.tree(main)); this.log(main, `clone: from ${url}`);
    return `Cloning into '${this.dir}'...\nremote: Enumerating objects: ${Object.keys(this.commits).length * 3}, done.\nReceiving objects: 100% (${Object.keys(this.commits).length * 3}/${Object.keys(this.commits).length * 3}), done.`;
  }

  // a teammate pushes to the simulated GitHub
  teammatePush(file = 'teammate.txt', msg = 'Teammate adds notes', branch = 'main') {
    const S = this.server; if (!S || !S.heads[branch]) return false;
    const base = S.heads[branch]; const tree = { ...this.tree(base), [file]: (this.tree(base)[file] || '') + 'Added by Sam\n' };
    const saved = { ...this.config }; this.config['user.name'] = 'Sam (teammate)'; this.config['user.email'] = 'sam@example.com';
    const id = this.makeCommit(tree, [base], msg, branch); this.config = saved; S.heads[branch] = id; return id;
  }

  // ───────── snapshot for UIs ─────────
  snapshot() {
    return clone({ initialized: this.initialized, heads: this.heads, tags: this.tags, tracking: this.tracking, HEAD: this.HEAD, index: this.index, work: this.work, stash: this.stash.length, merging: !!this.merging, rebasing: !!this.rebasing });
  }
}

export const HELP = `[g]Commands that work here[/]
  [c]git[/] init · status · add · commit · log · show · diff · restore · rm · mv
      branch · switch · checkout · merge · rebase · cherry-pick · revert
      reset · stash · tag · reflog · blame · remote · push · fetch · pull · clone · config
  [c]shell[/] ls · cat · echo "text" > file · echo "more" >> file · touch · rm · mv · clear
  [d]Tips: ↑/↓ for history, Tab to complete, Ctrl+L to clear.[/]`;

export const HELP_PS = `[g]Commands that work here (PowerShell)[/]
  [c]git[/] exactly the same as on macOS and Linux:
      init · status · add · commit · log · show · diff · restore · branch · switch
      merge · rebase · cherry-pick · revert · reset · stash · tag · reflog · remote · push · pull · clone
  [c]files[/] Set-Content notes.txt "text"    write a file
        Add-Content notes.txt "more"     add a line
        New-Item notes.txt               create an empty file
        Get-Content notes.txt  (or cat)  show a file
        ls · Remove-Item file · Rename-Item old new · cls
  [d]Tips: ↑/↓ for history, Tab to complete, Ctrl+L to clear.[/]`;

export const help = (os) => (os === 'windows' ? HELP_PS : HELP);

// Run a list of setup commands silently (used by scenarios and challenges)
export function setup(repo, cmds) { for (const c of cmds) repo.run(c); return repo; }
