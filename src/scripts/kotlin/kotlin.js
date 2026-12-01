// Runnable Kotlin on the page, powered by JetBrains' Kotlin Playground.
// Code is compiled and run on JetBrains' server (api.kotlinlang.org); the
// library loads only when a code block scrolls near the screen.
import { load, setChallenge } from '../git/progress.js';

const SRC = 'https://unpkg.com/kotlin-playground@1.34.0/dist/playground.min.js';
let libPromise;

export function loadPlayground() {
  if (window.KotlinPlayground) return Promise.resolve(window.KotlinPlayground);
  libPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC; s.async = true;
    s.onload = () => (window.KotlinPlayground ? resolve(window.KotlinPlayground) : reject(new Error('Kotlin Playground did not load')));
    s.onerror = () => { libPromise = null; reject(new Error('Kotlin Playground did not load')); };
    document.head.appendChild(s);
  });
  return libPromise;
}

const ATTRS = { theme: 'darcula', 'match-brackets': 'true', 'auto-indent': 'true', indent: '4', 'data-crosslink': 'disabled' };

function target(code, extra = {}) {
  const el = document.createElement('div');
  el.className = 'kt-target';
  el.textContent = code;
  for (const [k, v] of Object.entries({ ...ATTRS, ...extra })) el.setAttribute(k, v);
  return el;
}

function whenNear(el, fn) {
  if (!('IntersectionObserver' in window)) return fn();
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: '500px 0px' });
  io.observe(el);
}

const escHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inlineCode = (s) => escHtml(s).replace(/`([^`]+)`/g, '<code>$1</code>');

function button(label, cls = 'btn btn--sm') {
  const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; return b;
}

/* ── runnable examples in lessons ── */
export function mountCode(wrap) {
  if (wrap.dataset.mounted) return; wrap.dataset.mounted = '1';
  const pre = wrap.querySelector('pre'); if (!pre) return;
  const code = (pre.querySelector('code') || pre).textContent.replace(/\n$/, '');
  const output = wrap.dataset.output ?? '';

  const bar = document.createElement('div'); bar.className = 'kt-code__bar';
  bar.innerHTML = '<span class="kt-code__lang"><i></i>Kotlin</span><span class="kt-code__hint">Edit the code, then press ▶ to run it</span>';
  const reset = button('Reset', 'kt-code__btn'); reset.title = 'Put the original code back';
  bar.appendChild(reset);
  const host = document.createElement('div'); host.className = 'kt-code__host';
  const out = document.createElement('details'); out.className = 'kt-code__out';
  out.innerHTML = '<summary>Predict the output, then check it</summary><pre></pre>';
  out.querySelector('pre').textContent = output || '(no output)';
  wrap.prepend(bar); pre.after(host); wrap.appendChild(out);

  whenNear(wrap, () => {
    loadPlayground().then((KP) => {
      const t = target(code);
      host.appendChild(t);
      return KP(t, { getInstance: (inst) => { wrap._kp = inst; } });
    }).then(() => {
      pre.hidden = true; wrap.classList.add('is-live');
    }).catch(() => {
      wrap.classList.add('is-offline');
      bar.querySelector('.kt-code__hint').textContent = 'Live editor unavailable right now: the expected output is below';
      out.open = true; reset.hidden = true;
    });
  });
  reset.addEventListener('click', () => wrap._kp?.codemirror?.setValue(code));
}

/* ── exercises: tests run on JetBrains' server; passing marks them solved ── */
export function mountExercise(box) {
  if (box.dataset.mounted) return; box.dataset.mounted = '1';
  const id = box.dataset.ex; const code = box.dataset.code; const solution = box.dataset.solution; const hint = box.dataset.hint;

  const status = document.createElement('p'); status.className = 'kt-ex__status'; status.setAttribute('aria-live', 'polite');
  const host = document.createElement('div'); host.className = 'kt-ex__host';
  host.innerHTML = '<p class="kt-ex__loading">Loading the editor…</p>';
  const actions = document.createElement('div'); actions.className = 'kt-ex__actions';
  const hintBtn = button('Show a hint'); const solBtn = button('Show the solution'); const resetBtn = button('Start over');
  actions.append(hintBtn, solBtn, resetBtn);
  const hintBox = document.createElement('p'); hintBox.className = 'kt-ex__hint'; hintBox.hidden = true; hintBox.innerHTML = '<b>Hint:</b> ' + inlineCode(hint);
  const solBox = document.createElement('div'); solBox.className = 'kt-ex__solution'; solBox.hidden = true;
  const solPre = document.createElement('pre'); const solCode = document.createElement('code'); solCode.textContent = solution; solPre.appendChild(solCode);
  const useBtn = button('Put this in the editor'); solBox.append(solPre, useBtn);
  const how = document.createElement('p'); how.className = 'kt-ex__how';
  how.innerHTML = 'Write your code in the editor and press <b>▶</b>. Hidden tests check it, and the exercise is marked solved when they all pass.';
  box.append(status, how, host, actions, hintBox, solBox);
  if (!hint) hintBtn.hidden = true;

  const paint = (state) => {
    const solved = !!load().challenges[id];
    box.classList.toggle('is-solved', solved);
    status.textContent = state === 'failed' ? 'Not yet: some tests failed. Read the output in the editor, fix, and run again.' : solved ? 'Solved' : 'Not solved yet';
    status.dataset.state = state === 'failed' ? 'failed' : solved ? 'solved' : 'todo';
  };
  paint();

  const visibleCode = () => code.slice(code.indexOf('//sampleStart') + 14, code.indexOf('//sampleEnd')).replace(/\n$/, '');
  whenNear(box, () => {
    loadPlayground().then((KP) => {
      host.innerHTML = '';
      const t = target(code, { 'data-target-platform': 'junit', 'folded-button': 'false' });
      host.appendChild(t);
      return KP(t, {
        getInstance: (inst) => { box._kp = inst; },
        onTestPassed: () => { setChallenge(id); paint(); celebrate(box); },
        onTestFailed: () => paint('failed'),
      });
    }).catch(() => {
      host.innerHTML = '';
      const p = document.createElement('p'); p.className = 'kt-ex__loading';
      p.textContent = 'The live editor couldn\'t load (it needs a connection to kotlinlang.org). Try the task in IntelliJ IDEA, then compare with the solution.';
      const pre = document.createElement('pre'); const c = document.createElement('code'); c.textContent = visibleCode(); pre.appendChild(c);
      host.append(p, pre);
    });
  });

  hintBtn.addEventListener('click', () => { hintBox.hidden = !hintBox.hidden; hintBtn.textContent = hintBox.hidden ? 'Show a hint' : 'Hide the hint'; });
  solBtn.addEventListener('click', () => { solBox.hidden = !solBox.hidden; solBtn.textContent = solBox.hidden ? 'Show the solution' : 'Hide the solution'; });
  resetBtn.addEventListener('click', () => { box._kp?.codemirror?.setValue(visibleCode()); paint(); });
  useBtn.addEventListener('click', () => { box._kp?.codemirror?.setValue(solution.split('\n').filter((l) => !l.startsWith('import ')).join('\n').trim()); });
  addEventListener('git-progress', () => paint());
}

function celebrate(el) {
  el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect(); const cx = r.left + 40, cy = r.top + 30;
  const colors = ['#00f15e', '#ffffff', '#a97bff', '#fbbf24'];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('i'); s.className = 'burst'; s.style.background = colors[i % 4]; s.style.left = `${cx}px`; s.style.top = `${cy}px`;
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 110;
    s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 40}px) rotate(${Math.random() * 540}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => s.remove();
  }
}

/* ── a free editor ── */
export function mountScratchpad(el, code) {
  whenNear(el, () => {
    loadPlayground().then((KP) => {
      el.innerHTML = '';
      const t = target(code, { lines: 'true' });
      el.appendChild(t);
      return KP(t);
    }).catch(() => {
      const p = document.createElement('p'); p.className = 'kt-ex__loading';
      p.textContent = 'The live editor couldn\'t load. It needs a connection to kotlinlang.org.';
      el.appendChild(p);
    });
  });
}

export function initKotlin(root = document) {
  root.querySelectorAll('.kt-code').forEach(mountCode);
  root.querySelectorAll('.kt-ex').forEach(mountExercise);
}
