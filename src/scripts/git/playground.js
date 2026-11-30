// The playground: free play on ready-made repositories, or challenges that
// check the simulator state after every command.
import { Repo } from './engine.js';
import { Terminal, GraphView, FilesView, escHtml } from './ui.js';
import { SCENARIOS, byId } from './challenges.js';
import { load, setChallenge } from './progress.js';
import { getOs, setOs } from './os.js';
import { toOs, toOsText, OS_LABEL, SHELL_LABEL } from './shell.js';

// A repository that already exists on the simulated GitHub, ready to clone
function prepareClone(repo) {
  const cmds = ['git init', 'echo "# Acme Shop" > README.md', 'git add .', 'git commit -m "Initial commit"', 'echo "body{}" > style.css', 'git add .', 'git commit -m "Add styles"', 'echo "cart" > cart.js', 'git add .', 'git commit -m "Add cart"', 'git remote add origin https://github.com/acme/shop.git', 'git push -u origin main'];
  cmds.forEach((c) => repo.run(c));
  const { commits, server, config, n, clock } = repo;
  repo.reset(); Object.assign(repo, { commits, server, config, n, clock });
  server.url = 'https://github.com/acme/shop.git';
}

export function initPlayground() {
  const D = JSON.parse(document.getElementById('pg-data').textContent);
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  let repo, term, graph, files, mode = 'challenges', current = null, scenario = 'basic', solved = false, count = 0;

  const osLine = () => `[d]${OS_LABEL[getOs()]} · ${SHELL_LABEL[getOs()]}. Git commands are the same on every system; file commands follow your shell. Type [/][c]help[/][d] for the list.[/]`;
  const welcome = () => mode === 'challenges' && current
    ? `[g]Challenge:[/] ${current.title}\n[d]${toOsText(current.goal, getOs())}[/]\n${osLine()}`
    : `[g]Git playground[/] [d]· ${toOsText(SCENARIOS[scenario]?.intro || "", getOs())}[/]\n${osLine()}`;

  let last = null;
  const build = (setupCmds = [], opts = {}) => {
    last = [setupCmds, opts];
    repo = new Repo();
    if (opts.clone) prepareClone(repo);
    for (const c of setupCmds) { if (c === '@teammate') repo.teammatePush('team.txt', 'Teammate adds notes'); else repo.run(c); }
    if (current?.after && mode === 'challenges') current.after(repo);
    repo.os = getOs();   // setups are written in bash; the learner types in their own system's shell
    $('[data-term]').innerHTML = ''; $('[data-graph]').innerHTML = ''; $('[data-files]').innerHTML = '';
    term = new Terminal($('[data-term]'), repo, { welcome: welcome(), onRun: after });
    term.el.style.flex = '1';
    graph = new GraphView($('[data-graph]'), repo);
    files = new FilesView($('[data-files]'), repo, { onOpen: (f) => { term.exec(`cat ${f}`); } });
    solved = false; count = 0; paintRemote(); paintStatus();
    setTimeout(() => term.input.focus({ preventScroll: true }), 50);
  };

  function after(cmd) {
    graph.render(); files.render(); paintRemote(); count++;
    if (mode === 'challenges' && current && !solved) {
      let ok = false; try { ok = !!current.check(repo); } catch { ok = false; }
      if (ok) win();
    }
    paintStatus();
  }

  const paintRemote = () => {
    const box = $('[data-remote]'); const S = repo.server;
    const on = !!S && Object.keys(S.heads).length > 0;
    box.classList.toggle('is-on', on); if (!on) return;
    $('[data-remote-list]').innerHTML = Object.entries(S.heads).map(([b, id]) => `<li>${escHtml(b)} → <span>${repo.short(id)}</span> ${escHtml(repo.commits[id]?.msg?.split('\n')[0] || '')}</li>`).join('');
  };
  const paintStatus = () => {
    const st = $('[data-status]');
    st.classList.toggle('is-done', solved);
    st.querySelector('span').textContent = mode === 'free' ? 'Free play' : solved ? 'Solved' : current ? 'Not solved yet' : 'No challenge picked';
    $('[data-step]').textContent = mode === 'challenges' && current ? `${count} command${count === 1 ? '' : 's'}` : '';
  };
  const paintList = () => {
    const p = load(); let n = 0;
    document.querySelectorAll('[data-ch]').forEach((b) => { const d = !!p.challenges[b.dataset.ch]; b.classList.toggle('is-done', d); if (d) n++; b.setAttribute('aria-current', String(current?.id === b.dataset.ch)); });
    $('[data-solved-count]').textContent = `${n}/${D.order.length} solved`;
  };

  const nextId = () => { const p = load(); const i = D.order.indexOf(current?.id); return D.order.slice(i + 1).find((id) => !p.challenges[id]) || D.order[i + 1] || null; };

  const pick = (id, push = true) => {
    const c = byId[id]; if (!c) return;
    mode = 'challenges'; current = c; tab('challenges', false);
    $('[data-goal-title]').textContent = c.title;
    $('[data-goal-text]').textContent = c.goal;
    paintText();
    $('[data-hint-box]').open = false; $('[data-sol-box]').open = false; $('[data-hint-box]').hidden = false; $('[data-sol-box]').hidden = false;
    $('[data-next]').hidden = true; $('[data-restart]').hidden = false;
    const ll = $('[data-lesson-link]'); ll.hidden = !c.chapter; ll.href = `/learn/git/${c.chapter}`;
    build(c.setup, { clone: c.clone });
    paintList();
    if (push) history.replaceState(null, '', `?c=${id}`);
    document.querySelector(`[data-ch="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  };

  const free = (s, push = true) => {
    mode = 'free'; current = null; scenario = s; tab('free', false);
    document.querySelectorAll('[data-s]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === s)));
    $('[data-scen-intro]').textContent = toOsText(SCENARIOS[s].intro, getOs());
    $('[data-teammate]').hidden = !SCENARIOS[s].team && !SCENARIOS[s].clone;
    build(SCENARIOS[s].setup, { clone: SCENARIOS[s].clone });
    paintList();
    if (push) history.replaceState(null, '', `?s=${s}`);
  };

  const tab = (t, act = true) => {
    document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    $('[data-goal-panel]').hidden = t !== 'challenges'; $('[data-list-panel]').hidden = t !== 'challenges'; $('[data-free-panel]').hidden = t !== 'free';
    if (act) { if (t === 'free') free(scenario); else pick(current?.id || nextId() || D.order[0]); }
  };

  function win() {
    solved = true; setChallenge(current.id); paintList();
    term.print(`\n[g]✓ Challenge solved: ${escHtml(current.title)}[/] [d]in ${count} command${count === 1 ? '' : 's'}[/]`);
    const nid = nextId(); $('[data-next]').hidden = !nid;
    const p = load(); const total = Object.keys(p.challenges).length;
    $('[data-toast-title]').textContent = `Solved: ${current.title}`;
    $('[data-toast-sub]').textContent = `${total} of ${D.order.length} challenges done`;
    $('[data-toast-next]').hidden = !nid;
    const t = $('[data-toast]'); t.classList.add('is-on'); clearTimeout(win.tid); win.tid = setTimeout(() => t.classList.remove('is-on'), 6000);
    burst();
  }
  function burst() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = $('[data-status]').getBoundingClientRect(); const cx = box.left + 10, cy = box.top + box.height / 2;
    const colors = ['#00f15e', '#ffffff', '#fbbf24', '#38bdf8'];
    for (let i = 0; i < 28; i++) {
      const s = document.createElement('i'); s.className = 'burst'; s.style.background = colors[i % 4]; s.style.left = `${cx}px`; s.style.top = `${cy}px`;
      document.body.appendChild(s);
      const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 110;
      s.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 40}px) rotate(${Math.random() * 540}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => s.remove();
    }
  }

  function paintText() {
    const os = getOs();
    document.querySelectorAll('[data-os-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.osSet === os)));
    if (!current) return;
    $('[data-goal-text]').textContent = toOsText(current.goal, os);
    $('[data-hint]').textContent = toOsText(current.hint, os);
    $('[data-sol]').innerHTML = current.solution.map((x) => `<li><code>${escHtml(toOs(x, os))}</code></li>`).join('');
  }

  /* events */
  document.querySelectorAll('[data-os-set]').forEach((b) => b.addEventListener('click', () => setOs(b.dataset.osSet)));
  addEventListener('git-os', () => {
    paintText();
    if (mode === 'free' && SCENARIOS[scenario] && !params.get('setup')) $('[data-scen-intro]').textContent = toOsText(SCENARIOS[scenario].intro, getOs());
    if (last) build(...last);
  });
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab)));
  document.querySelectorAll('[data-ch]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.ch)));
  document.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => free(b.dataset.s)));
  document.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => { term.exec(b.dataset.quick); term.input.focus({ preventScroll: true }); }));
  $('[data-restart]').addEventListener('click', () => current && pick(current.id, false));
  $('[data-reset]').addEventListener('click', () => (mode === 'free' ? free(scenario, false) : current ? pick(current.id, false) : null));
  $('[data-next]').addEventListener('click', () => { const n = nextId(); if (n) pick(n); });
  $('[data-toast-next]').addEventListener('click', () => { $('[data-toast]').classList.remove('is-on'); const n = nextId(); if (n) pick(n); });
  $('[data-teammate]').addEventListener('click', () => {
    if (!repo.server || !Object.keys(repo.server.heads).length) { term.print('[y]There is nothing on GitHub yet. Push or clone first.[/]'); return; }
    repo.teammatePush('team.txt', 'Teammate adds notes');
    term.print('[c]# Sam (a teammate) just pushed a commit to origin/main. Try git fetch, git pull, or git push to see what happens.[/]');
    paintRemote(); graph.render();
  });

  /* initial state from the URL: ?c=challenge, ?s=scenario, or ?setup=cmd ;; cmd (from lesson demos) */
  paintText();
  if (params.get('setup') != null) {
    mode = 'free'; current = null; tab('free', false);
    document.querySelectorAll('[data-s]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $('[data-scen-intro]').textContent = 'Continued from a lesson demo. Keep experimenting.';
    const cmds = params.get('setup').split(';;').map((x) => x.trim()).filter(Boolean);
    $('[data-teammate]').hidden = !cmds.some((c) => c.includes('remote add'));
    build(cmds); paintList();
  } else if (params.get('s') && SCENARIOS[params.get('s')]) free(params.get('s'), false);
  else pick(params.get('c') && byId[params.get('c')] ? params.get('c') : (D.order.find((id) => !load().challenges[id]) || D.order[0]), false);
}
