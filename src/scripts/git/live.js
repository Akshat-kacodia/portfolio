// Step-through demos embedded in lessons: <div class="git-live" data-steps="cmd ;; cmd" data-setup="cmd ;; cmd">
import { Repo } from './engine.js';
import { Terminal, GraphView, FilesView, escHtml } from './ui.js';
import { getOs } from './os.js';
import { toOs } from './shell.js';

const split = (s) => (s || '').split(';;').map((x) => x.trim()).filter(Boolean);

export function mountLive(el) {
  const steps = split(el.dataset.steps), setupCmds = split(el.dataset.setup);
  el.innerHTML = `
    <div class="live__head">
      <span class="live__badge"><i></i>Live demo</span>
      <span class="live__step" aria-live="polite"></span>
      <div class="live__btns">
        <button type="button" class="btn btn--sm btn--primary" data-next>Run next step</button>
        <button type="button" class="btn btn--sm" data-all>Run all</button>
        <button type="button" class="btn btn--sm live__icon" data-reset title="Start over" aria-label="Start over"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4v6h6"/><path d="M5.5 15a7.5 7.5 0 1 0 1.8-7.8L4 10"/></svg></button>
      </div>
    </div>
    <div class="live__body"><div class="live__term"></div><div class="live__side"><p class="live__label">Commit graph</p><div class="live__graph"></div></div></div>
    <div class="live__files"></div>
    <div class="live__foot"><span class="live__next"></span><a class="live__open" href="/learn/git/playground">Open in playground →</a></div>`;
  const $ = (s) => el.querySelector(s);
  let repo, term, graph, files, i = 0, busy = false;

  const build = () => {
    repo = new Repo();
    for (const c of setupCmds) { if (c === '@teammate') repo.teammatePush('team.txt', 'Teammate adds notes'); else repo.run(c); }
    repo.os = getOs();   // setup is written in bash; the reader's own commands use their system's shell
    $('.live__term').innerHTML = ''; $('.live__graph').innerHTML = ''; $('.live__files').innerHTML = '';
    term = new Terminal($('.live__term'), repo, { readonly: true, onRun: () => refresh() });
    graph = new GraphView($('.live__graph'), repo, { compact: true });
    files = new FilesView($('.live__files'), repo, { onOpen: (f) => term.exec(`cat ${f}`) });
    if (setupCmds.length) term.print(`[d]# setup: ${setupCmds.filter((c) => c !== '@teammate').length} commands already ran${setupCmds.includes('@teammate') ? ', and a teammate pushed to GitHub' : ''}[/]`);
    i = 0; update();
    const qs = new URLSearchParams({ setup: [...setupCmds].join(' ;; ') });
    $('.live__open').href = `/learn/git/playground?${qs}`;
  };
  const refresh = () => { graph.render(); files.render(); };
  const update = () => {
    const done = i >= steps.length;
    $('.live__step').textContent = done ? `Done · ${steps.length} steps` : `Step ${i + 1} of ${steps.length}`;
    $('.live__next').innerHTML = done ? 'Your turn: type your own commands below.' : `Next: <code>${escHtml(steps[i] === '@teammate' ? 'a teammate pushes' : toOs(steps[i], repo.os))}</code>`;
    $('[data-next]').disabled = done; $('[data-all]').disabled = done;
    if (done) { term.form.hidden = false; term.readonly = false; requestAnimationFrame(() => term.scroll()); }
  };
  const next = async () => {
    if (busy || i >= steps.length) return; busy = true;
    const cmd = steps[i];
    if (cmd === '@teammate') { repo.teammatePush('team.txt', 'Teammate adds notes'); term.print('[c]# Meanwhile, a teammate pushed a commit to GitHub[/]'); }
    else await term.type(toOs(cmd, repo.os), 18);
    i++; refresh(); update(); busy = false;
  };
  $('[data-next]').addEventListener('click', next);
  $('[data-all]').addEventListener('click', async () => { while (i < steps.length) { await next(); await new Promise((r) => setTimeout(r, 250)); } });
  $('[data-reset]').addEventListener('click', () => { if (!busy) build(); });
  addEventListener('git-os', () => { const again = () => (busy ? setTimeout(again, 200) : build()); again(); });
  build();
}

export function mountAllLive(root = document) {
  const els = [...root.querySelectorAll('.git-live:not([data-mounted])')];
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); e.target.dataset.mounted = ''; mountLive(e.target); } }), { rootMargin: '300px' }) : null;
  els.forEach((el) => { if (io) io.observe(el); else { el.dataset.mounted = ''; mountLive(el); } });
}
