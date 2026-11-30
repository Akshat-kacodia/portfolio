// Hero demo: a terminal types a short story (commit, branch, merge) on a loop
// while the graph redraws. Pauses when off screen.
import { Repo } from './engine.js';
import { Terminal, GraphView } from './ui.js';

const SCRIPT = [
  'git init',
  'echo "# Shop" > README.md',
  'git add README.md',
  'git commit -m "Initial commit"',
  'git switch -c feature/cart',
  'echo "cart" > cart.js',
  'git add cart.js',
  'git commit -m "Add cart"',
  'git switch main',
  'echo "home" > home.html',
  'git add . && git commit -m "Add home page"',
  'git merge feature/cart -m "Merge feature/cart"',
  'git log --oneline --graph',
];

export function initDemo(termEl, graphEl) {
  if (!termEl || !graphEl) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let repo, term, graph, visible = true, run = 0;
  const fresh = () => {
    repo = new Repo(); termEl.innerHTML = ''; graphEl.innerHTML = '';
    term = new Terminal(termEl, repo, { readonly: true, title: 'bash — ~/shop' });
    graph = new GraphView(graphEl, repo, { compact: true });
  };
  const exec = async (cmd) => {
    // "a && b" runs as two commands but types as one line
    if (cmd.includes(' && ')) { const [a, b] = cmd.split(' && '); await term.type(a, 22); graph.render(); await term.type(b, 22); }
    else await term.type(cmd, 22);
    graph.render();
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const loop = async () => {
    const me = ++run;
    for (;;) {
      fresh();
      if (reduce) { SCRIPT.forEach((c) => c.split(' && ').forEach((x) => term.exec(x))); graph.render(); return; }
      for (const cmd of SCRIPT) {
        while (!visible) await wait(300);
        if (me !== run) return;
        await exec(cmd); await wait(520);
      }
      await wait(4200);
    }
  };
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(termEl);
  loop();
}
