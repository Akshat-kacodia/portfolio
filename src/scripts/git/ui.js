// UI pieces shared by the playground, the lesson demos and the roadmap hero:
// a terminal, an animated commit graph and a file-state panel.

const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => HTML_ESC[c]);
const CLS = { g: 'ok', r: 'bad', y: 'warn', c: 'info', b: 'bold', d: 'dim' };
export function fmt(text) {
  return escHtml(text)
    .replace(/\[([grycbd])\]/g, (_, k) => `<span class="t-${CLS[k]}">`)
    .replace(/\[\/\]/g, '</span>')
    .replace(/‹/g, '[').replace(/›/g, ']');
}

const LANE_COLORS = ['#00f15e', '#38bdf8', '#c084fc', '#fbbf24', '#f472b6', '#2dd4bf', '#fb7185', '#a3e635'];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ───────────────────────── Graph ─────────────────────────
export class GraphView {
  constructor(el, repo, opts = {}) {
    this.el = el; this.repo = repo; this.compact = !!opts.compact;
    this.ROW = this.compact ? 30 : 36; this.LANE = this.compact ? 20 : 24; this.PAD = this.compact ? 16 : 22;
    el.classList.add('gv'); if (this.compact) el.classList.add('gv--compact');
    el.innerHTML = '<div class="gv__canvas"><svg class="gv__edges" aria-hidden="true"></svg><div class="gv__rows"></div></div><p class="gv__empty"></p>';
    this.canvas = el.querySelector('.gv__canvas'); this.svg = el.querySelector('svg'); this.rowsEl = el.querySelector('.gv__rows'); this.empty = el.querySelector('.gv__empty');
    this.rowEls = new Map(); this.edgeKeys = new Set(); this.labelPos = new Map(); this.laneOrder = [];
    this.render();
  }

  visible() {
    const r = this.repo; const reach = new Set();
    const tips = [r.headId(), ...Object.values(r.heads), ...Object.values(r.tracking), ...Object.values(r.tags).map((t) => t.id), r.merging?.theirs, r.picking?.id, ...(r.rebasing ? [r.rebasing.orig] : []), ...r.stash.map((s) => s.base)];
    tips.filter(Boolean).forEach((t) => r.ancestors(t).forEach((c) => reach.add(c)));
    const orphan = new Set();
    r.reflog.slice(0, 40).forEach((e) => { if (e.id && !reach.has(e.id)) r.ancestors(e.id).forEach((c) => { if (!reach.has(c)) orphan.add(c); }); });
    if (r.rebasing) r.ancestors(r.rebasing.orig).forEach((c) => { if (!reach.has(c)) orphan.add(c); });
    return { reach, orphan };
  }

  laneIndex(name) {
    if (!this.laneOrder.includes(name)) {
      if (name === 'main' || name === 'master') this.laneOrder.unshift(name); else this.laneOrder.push(name);
    }
    return this.laneOrder.indexOf(name);
  }

  render() {
    const r = this.repo;
    if (!r.initialized) { this.empty.textContent = 'No repository yet. Run git init to create one.'; this.empty.hidden = false; this.canvas.style.height = '0px'; this.rowsEl.innerHTML = ''; this.svg.innerHTML = ''; this.rowEls.clear(); this.edgeKeys.clear(); this.laneOrder = []; return; }
    const { reach, orphan } = this.visible();
    const ids = [...reach, ...orphan].sort((a, b) => r.commits[b].n - r.commits[a].n);
    if (!ids.length) { this.empty.textContent = 'No commits yet. Stage a file and commit it to see your first dot.'; this.empty.hidden = false; this.canvas.style.height = '0px'; this.rowsEl.innerHTML = ''; this.svg.innerHTML = ''; this.rowEls.clear(); return; }
    this.empty.hidden = true;
    // lanes: keep order stable, drop lanes with no visible commits
    const used = new Set(ids.map((c) => r.commits[c].lane));
    this.laneOrder = this.laneOrder.filter((l) => used.has(l));
    [...ids].reverse().forEach((c) => this.laneIndex(r.commits[c].lane));
    const L = this.laneOrder.length;
    const pos = {}; ids.forEach((c, i) => { const li = this.laneOrder.indexOf(r.commits[c].lane); pos[c] = { x: this.PAD + li * this.LANE, y: this.ROW / 2 + i * this.ROW + 6, lane: li }; });
    const textX = this.PAD + Math.max(L - 1, 0) * this.LANE + 18;
    const H = ids.length * this.ROW + 12;
    this.canvas.style.height = H + 'px';
    this.canvas.style.setProperty('--text-x', textX + 'px');

    // refs per commit
    const refs = {}; const add = (id, key, label, kind) => { if (!id) return; (refs[id] = refs[id] || []).push({ key, label, kind }); };
    const cur = r.branch();
    if (r.HEAD.type === 'detached') add(r.HEAD.id, 'HEAD', 'HEAD', 'head');
    Object.entries(r.heads).forEach(([b, id]) => add(id, 'b:' + b, b, b === cur ? 'current' : 'branch'));
    Object.entries(r.tracking).forEach(([b, id]) => add(id, 'r:' + b, b, 'remote'));
    Object.entries(r.tags).forEach(([t, v]) => add(v.id, 't:' + t, t, 'tag'));
    if (r.merging) add(r.merging.theirs, 'MERGE_HEAD', 'MERGE_HEAD', 'remote');

    // FLIP: remember label positions
    const before = new Map();
    this.rowsEl.querySelectorAll('[data-ref]').forEach((n) => before.set(n.dataset.ref, n.getBoundingClientRect()));
    const fresh = new Set();
    const keep = new Set(ids);
    for (const [id, el] of this.rowEls) if (!keep.has(id)) { el.remove(); this.rowEls.delete(id); }
    ids.forEach((c) => {
      const k = r.commits[c]; const p = pos[c]; const color = LANE_COLORS[p.lane % LANE_COLORS.length];
      let row = this.rowEls.get(c);
      if (!row) { row = document.createElement('div'); row.className = 'gv__row'; this.rowsEl.appendChild(row); this.rowEls.set(c, row); fresh.add(c); }
      const isHead = c === r.headId();
      row.classList.toggle('is-head', isHead); row.classList.toggle('is-orphan', orphan.has(c)); row.classList.toggle('is-merge', k.parents.length > 1);
      row.style.transform = `translateY(${p.y - this.ROW / 2}px)`;
      row.style.setProperty('--c', color); row.style.setProperty('--x', p.x + 'px');
      const pills = (refs[c] || []).map((f) => `<span class="gv__ref gv__ref--${f.kind}" data-ref="${escHtml(f.key)}">${f.kind === 'tag' ? '◆ ' : ''}${escHtml(f.label)}${f.kind === 'current' ? '<i aria-hidden="true"></i>' : ''}</span>`).join('');
      row.innerHTML = `<span class="gv__dot" title="${escHtml(k.msg.split('\n')[0])}"></span><span class="gv__text">${pills}<code class="gv__hash">${r.short(c)}</code><span class="gv__msg">${escHtml(k.msg.split('\n')[0])}</span>${orphan.has(c) ? '<span class="gv__orphan">unreachable · find it with git reflog</span>' : ''}</span>`;
      if (fresh.has(c) && !reduce()) row.classList.add('is-new');
    });

    // edges
    const R = this.ROW; let svg = '';
    const now = new Set();
    ids.forEach((c) => {
      r.commits[c].parents.forEach((pId, i) => {
        if (!pos[pId]) return;
        const a = pos[pId], b = pos[c]; const key = pId + '>' + c; now.add(key);
        const col = LANE_COLORS[(i === 0 ? b.lane : a.lane) % LANE_COLORS.length];
        let d;
        if (a.x === b.x) d = `M${a.x} ${a.y} L${b.x} ${b.y}`;
        else if (i === 0) d = `M${a.x} ${a.y} C${a.x} ${a.y - R * .7} ${b.x} ${a.y - R * .3} ${b.x} ${a.y - R} L${b.x} ${b.y}`;
        else d = `M${a.x} ${a.y} L${a.x} ${b.y + R} C${a.x} ${b.y + R * .3} ${b.x} ${b.y + R * .7} ${b.x} ${b.y}`;
        const isNew = !this.edgeKeys.has(key) && !reduce();
        svg += `<path d="${d}" stroke="${col}" class="${isNew ? 'is-new' : ''}${orphan.has(c) ? ' is-orphan' : ''}" pathLength="1"/>`;
      });
    });
    this.svg.setAttribute('width', textX); this.svg.setAttribute('height', H);
    this.svg.innerHTML = svg; this.edgeKeys = now;

    // FLIP labels
    if (!reduce()) this.rowsEl.querySelectorAll('[data-ref]').forEach((n) => {
      const b = before.get(n.dataset.ref); if (!b) { n.classList.add('is-pop'); return; }
      const a = n.getBoundingClientRect(); const dx = b.left - a.left, dy = b.top - a.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    requestAnimationFrame(() => this.rowsEl.querySelectorAll('.is-new').forEach((n) => setTimeout(() => n.classList.remove('is-new'), 700)));
  }
}

// ───────────────────────── Files ─────────────────────────
export class FilesView {
  constructor(el, repo, opts = {}) {
    this.el = el; this.repo = repo; this.onOpen = opts.onOpen;
    el.classList.add('fv');
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-file]'); if (b && this.onOpen) this.onOpen(b.dataset.file, b.dataset.area); });
    this.render();
  }
  render() {
    const r = this.repo;
    if (!r.initialized) { this.el.innerHTML = '<p class="fv__empty">Files appear here once you create them.</p>' + this.workOnly(); return; }
    const s = r.status(); const H = r.headTree();
    const conflict = new Set(r.hasUnmerged());
    const st = Object.fromEntries(s.staged.map(([p, k]) => [p, k]));
    const un = Object.fromEntries(s.unstaged.map(([p, k]) => [p, k]));
    const ut = new Set(s.untracked);
    const chip = (p, area, cls, mark, title) => `<button type="button" class="fv__f ${cls}" data-file="${escHtml(p)}" data-area="${area}" title="${escHtml(title)}"><b>${mark}</b>${escHtml(p)}</button>`;
    const work = Object.keys(r.work).sort().map((p) => conflict.has(p) ? chip(p, 'work', 'is-conflict', '!', 'Conflict: edit the file, then git add it') : ut.has(p) ? chip(p, 'work', 'is-untracked', 'U', 'Untracked: Git is not tracking this file yet') : un[p] ? chip(p, 'work', 'is-modified', 'M', 'Modified since you staged or committed it') : r.ignored(p) && r.index[p] == null ? chip(p, 'work', 'is-ignored', 'I', 'Ignored by .gitignore') : chip(p, 'work', '', '·', 'Unchanged')).join('');
    const idx = Object.keys({ ...r.index, ...st }).sort().map((p) => st[p] ? chip(p, 'index', 'is-staged', st[p] === 'new file' ? 'A' : st[p] === 'deleted' ? 'D' : 'M', `Staged (${st[p]}): will be in the next commit`) : r.index[p] != null ? chip(p, 'index', '', '·', 'Same as the last commit') : '').join('');
    const head = Object.keys(H).sort().map((p) => chip(p, 'head', '', '·', 'Saved in the last commit')).join('');
    const state = r.merging ? '<span class="fv__state">Merging</span>' : r.rebasing ? '<span class="fv__state">Rebasing</span>' : r.picking ? '<span class="fv__state">Cherry-picking</span>' : '';
    this.el.innerHTML = `
      <div class="fv__col"><h4>Working directory ${state}</h4><div class="fv__list">${work || '<span class="fv__none">empty</span>'}</div></div>
      <div class="fv__arrow" aria-hidden="true">git add →</div>
      <div class="fv__col"><h4>Staging area</h4><div class="fv__list">${idx || '<span class="fv__none">nothing staged</span>'}</div></div>
      <div class="fv__arrow" aria-hidden="true">git commit →</div>
      <div class="fv__col"><h4>Last commit${r.stash.length ? ` <span class="fv__stash">stash: ${r.stash.length}</span>` : ''}</h4><div class="fv__list">${head || '<span class="fv__none">no commits yet</span>'}</div></div>`;
  }
  workOnly() {
    const r = this.repo; const f = Object.keys(r.work).sort();
    return f.length ? `<div class="fv__col"><h4>Folder</h4><div class="fv__list">${f.map((p) => `<button type="button" class="fv__f is-untracked" data-file="${escHtml(p)}" data-area="work"><b>?</b>${escHtml(p)}</button>`).join('')}</div></div>` : '';
  }
}

// ───────────────────────── Terminal ─────────────────────────
const SUBS = ['add', 'branch', 'blame', 'checkout', 'cherry-pick', 'clone', 'commit', 'config', 'diff', 'fetch', 'init', 'log', 'merge', 'mv', 'pull', 'push', 'rebase', 'reflog', 'remote', 'reset', 'restore', 'revert', 'rm', 'show', 'stash', 'status', 'switch', 'tag'];

export class Terminal {
  constructor(el, repo, opts = {}) {
    this.el = el; this.repo = repo; this.onRun = opts.onRun || (() => {}); this.readonly = !!opts.readonly;
    this.history = []; this.hi = 0;
    el.classList.add('term');
    el.innerHTML = `<div class="term__bar" aria-hidden="true"><i></i><i></i><i></i><span>${escHtml(opts.title || ({ windows: 'Windows PowerShell', mac: 'zsh — ' + repo.dir }[repo.os] || 'bash — ~/' + repo.dir))}</span></div>
      <div class="term__out" role="log" aria-live="polite"></div>
      <form class="term__in"${this.readonly ? ' hidden' : ''}><label class="term__prompt"></label><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Type a command" placeholder="${escHtml(opts.placeholder || 'type a command, e.g. git status')}"/></form>`;
    this.out = el.querySelector('.term__out'); this.form = el.querySelector('form'); this.input = el.querySelector('input'); this.promptEl = el.querySelector('.term__prompt');
    this.updatePrompt();
    this.form.addEventListener('submit', (e) => { e.preventDefault(); const v = this.input.value; this.input.value = ''; this.exec(v); });
    this.input.addEventListener('keydown', (e) => this.keys(e));
    el.addEventListener('click', (e) => { if (!e.target.closest('a,button') && !getSelection().toString()) this.input.focus({ preventScroll: true }); });
    if (opts.welcome) this.print(opts.welcome);
  }
  prompt() {
    const r = this.repo; let b = '';
    if (r.initialized) { b = r.branch() || r.short(r.headId()) || 'main'; if (r.merging) b += '|MERGING'; if (r.rebasing) b += '|REBASE'; if (r.picking) b += '|CHERRY-PICKING'; }
    const br = b ? ` <span class="t-warn">(${escHtml(b)})</span>` : '';
    if (r.os === 'windows') return `<span class="t-info">PS C:\\Users\\you\\${escHtml(r.dir)}</span>${br}&gt;`;
    if (r.os === 'mac') return `<span class="t-ok">you@MacBook-Air</span> <span class="t-info">${escHtml(r.dir)}</span>${br} %`;
    return `<span class="t-ok">you@ubuntu</span>:<span class="t-info">~/${escHtml(r.dir)}</span>${br}$`;
  }
  setRepo(repo) { this.repo = repo; this.updatePrompt(); }
  updatePrompt() { this.promptEl.innerHTML = this.prompt(); }
  print(text, cls = '') { const d = document.createElement('div'); d.className = 'term__line ' + cls; d.innerHTML = fmt(text); this.out.appendChild(d); this.scroll(); }
  scroll() { this.out.scrollTop = this.out.scrollHeight; }
  echo(cmd) { const d = document.createElement('div'); d.className = 'term__cmd'; d.innerHTML = `${this.prompt()} <span class="term__typed">${escHtml(cmd)}</span>`; this.out.appendChild(d); this.scroll(); return d; }
  exec(cmd, silentEcho = false) {
    cmd = cmd.trim();
    if (!silentEcho) this.echo(cmd);
    if (!cmd) return '';
    this.history.push(cmd); this.hi = this.history.length;
    const res = this.repo.run(cmd);
    if (res === '[[clear]]') { this.out.innerHTML = ''; }
    else if (res) this.print(res);
    this.updatePrompt(); this.onRun(cmd, res);
    return res;
  }
  async type(cmd, speed = 26) {
    const line = this.echo(''); const span = line.querySelector('.term__typed');
    if (reduce()) span.textContent = cmd;
    else for (let i = 0; i < cmd.length; i++) { span.textContent = cmd.slice(0, i + 1); await new Promise((r) => setTimeout(r, speed + Math.random() * 30)); }
    await new Promise((r) => setTimeout(r, reduce() ? 0 : 180));
    return this.exec(cmd, true);
  }
  clear() { this.out.innerHTML = ''; }
  keys(e) {
    if (e.key === 'ArrowUp') { e.preventDefault(); if (this.hi > 0) this.input.value = this.history[--this.hi] || ''; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); this.hi = Math.min(this.history.length, this.hi + 1); this.input.value = this.history[this.hi] || ''; }
    else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); this.clear(); }
    else if (e.key === 'Tab') { e.preventDefault(); this.complete(); }
  }
  complete() {
    const v = this.input.value; const parts = v.split(' '); const last = parts[parts.length - 1];
    let pool = [];
    if (parts.length === 1) pool = this.repo.os === 'windows' ? ['git', 'Set-Content', 'Add-Content', 'New-Item', 'Get-Content', 'Remove-Item', 'Rename-Item', 'ls', 'cat', 'cls', 'help'] : ['git', 'ls', 'cat', 'echo', 'touch', 'rm', 'mv', 'clear', 'help'];
    else if (parts[0] === 'git' && parts.length === 2) pool = SUBS;
    else pool = [...Object.keys(this.repo.heads), ...Object.keys(this.repo.tracking), ...Object.keys(this.repo.tags), ...Object.keys(this.repo.work), 'HEAD', 'origin', '--staged', '--oneline', '--graph', '--all', '--hard', '--soft'];
    const hits = [...new Set(pool)].filter((p) => p.toLowerCase().startsWith(last.toLowerCase()));
    if (hits.length === 1) { parts[parts.length - 1] = hits[0]; this.input.value = parts.join(' ') + ' '; }
    else if (hits.length > 1) { this.echo(v); this.print(hits.join('   '), 'term__hint'); let pre = hits[0]; for (const h of hits) while (!h.startsWith(pre)) pre = pre.slice(0, -1); parts[parts.length - 1] = pre; this.input.value = parts.join(' '); }
  }
}
