// Fox lesson page: copy buttons, ToC scroll-spy, per-topic ticks, chapter
// completion, the quiz, and the interactive widgets inside the lesson.
import { load, setTopic, setChapter, setQuiz, setLast } from './progress.js';
import { mountWidgets } from './widgets.js';

export function copy(text, btn) {
  const done = () => { btn.textContent = 'Copied'; btn.classList.add('is-done'); setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('is-done'); }, 1400); };
  const fallback = () => { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch { /* no clipboard */ } t.remove(); };
  try { navigator.clipboard.writeText(text).then(done, fallback); } catch { fallback(); }
}

export function initFoxLesson() {
  const root = document.querySelector('[data-fox-lesson]'); if (!root) return;
  const slug = root.dataset.foxLesson; const keys = JSON.parse(root.dataset.keys);
  const prose = root.querySelector('[data-prose]');
  setLast(location.pathname);

  mountWidgets(prose);
  initTerms(prose, slug);
  initZoom(prose);

  /* copy buttons on code blocks */
  prose.querySelectorAll('pre:not(.an)').forEach((pre) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = 'Copy';
    b.addEventListener('click', () => {
      let text = pre.querySelector('code')?.innerText ?? pre.innerText;
      if (pre.dataset.language === 'console') text = text.split('\n').filter((l) => /^\$ /.test(l)).map((l) => l.slice(2)).join('\n');
      copy(text.trim(), b);
    });
    pre.appendChild(b);
  });

  /* ticks beside each topic heading */
  prose.querySelectorAll('h2[id]').forEach((h) => {
    const key = `${slug}#${h.id}`; if (!keys.includes(key)) return;
    const t = document.createElement('button'); t.type = 'button'; t.className = 'tick'; t.dataset.tick = key; t.setAttribute('aria-pressed', 'false');
    t.setAttribute('aria-label', `Mark "${h.textContent}" as learned`); t.title = 'Mark as learned';
    h.prepend(t);
  });

  const paint = () => {
    const p = load();
    document.querySelectorAll('[data-tick]').forEach((t) => t.setAttribute('aria-pressed', String(!!p.topics[t.dataset.tick])));
    const n = keys.filter((k) => p.topics[k]).length;
    const m = document.querySelector('[data-meter]'); if (m) m.style.setProperty('--p', keys.length ? n / keys.length : 0);
    const mt = document.querySelector('[data-meter-text]'); if (mt) mt.textContent = `${n} of ${keys.length} learned`;
    const done = !!p.chapters[slug] || (keys.length && n === keys.length);
    const cb = document.querySelector('[data-complete]');
    if (cb) { cb.setAttribute('aria-pressed', String(!!done)); cb.querySelector('span').textContent = done ? 'Chapter complete' : 'Mark chapter complete'; }
    document.querySelectorAll('[data-side]').forEach((a) => a.classList.toggle('is-done', !!p.chapters[a.dataset.side]));
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tick]'); if (!t) return;
    e.preventDefault(); setTopic(t.dataset.tick, t.getAttribute('aria-pressed') !== 'true');
  });
  document.querySelector('[data-complete]')?.addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    if (on) setChapter(slug, true, keys);
    else { setChapter(slug, false); keys.forEach((k) => setTopic(k, false)); }
  });
  addEventListener('fox-progress', paint); addEventListener('storage', paint); paint();

  /* ToC scroll-spy */
  const links = [...document.querySelectorAll('[data-toc]')];
  const heads = links.map((a) => document.getElementById(a.dataset.toc)).filter(Boolean);
  const spy = () => {
    let cur = heads[0];
    for (const h of heads) if (h.getBoundingClientRect().top < 140) cur = h;
    links.forEach((a) => a.classList.toggle('is-active', cur && a.dataset.toc === cur.id));
  };
  addEventListener('scroll', spy, { passive: true }); spy();

  document.querySelector('[data-jump]')?.addEventListener('change', (e) => { location.href = e.target.value; });

  /* sidebar collapse */
  const toggle = document.querySelector('[data-side-toggle]');
  const syncSide = () => {
    const closed = root.classList.contains('is-collapsed');
    toggle.setAttribute('aria-expanded', String(!closed));
    const label = closed ? 'Show chapter list' : 'Hide chapter list';
    toggle.setAttribute('aria-label', label); toggle.title = label;
  };
  toggle?.addEventListener('click', () => {
    root.classList.toggle('is-collapsed');
    try { localStorage.setItem('fox-academy:side', root.classList.contains('is-collapsed') ? 'closed' : 'open'); } catch { /* storage unavailable */ }
    syncSide();
  });
  if (toggle) syncSide();

  /* quiz */
  const qz = document.querySelector('[data-quiz]');
  if (qz) {
    const Q = JSON.parse(qz.dataset.quiz);
    const box = qz.querySelector('[data-qs]'); const score = qz.querySelector('[data-score]');
    const body = qz.querySelector('[data-quiz-body]'); const openBtn = qz.querySelector('[data-quiz-open]');
    const retake = qz.querySelector('[data-quiz-retake]'); const intro = qz.querySelector('[data-quiz-intro]');
    const prev = load().quiz[slug];
    if (prev) { intro.textContent = `Last time you got ${prev.score} of ${prev.total} right.`; openBtn.textContent = 'Take it again'; }
    const build = () => {
      box.innerHTML = ''; retake.hidden = true;
      let answered = 0, right = 0;
      score.textContent = `0 of ${Q.length} answered`;
      Q.forEach((q, qi) => {
        const el = document.createElement('div'); el.className = 'quiz__q';
        const p = document.createElement('p'); p.textContent = `${qi + 1}. ${q.q}`; el.appendChild(p);
        const opts = document.createElement('div'); opts.className = 'quiz__opts'; opts.setAttribute('role', 'group'); opts.setAttribute('aria-label', `Question ${qi + 1}`);
        const order = q.options.map((_, i) => i).sort(() => Math.random() - 0.5);
        const correct = order.indexOf(q.answer);
        order.map((i) => q.options[i]).forEach((o, oi) => {
          const b = document.createElement('button'); b.type = 'button';
          const tag = document.createElement('b'); tag.textContent = 'ABCDE'[oi]; const sp = document.createElement('span'); sp.textContent = o;
          b.append(tag, sp);
          b.addEventListener('click', () => {
            opts.querySelectorAll('button').forEach((x) => { x.disabled = true; });
            const ok = oi === correct; answered++; if (ok) right++;
            b.classList.add(ok ? 'is-right' : 'is-wrong'); opts.children[correct].classList.add('is-right');
            const why = document.createElement('p'); why.className = 'quiz__why';
            const lead = document.createElement('b'); lead.textContent = ok ? 'Correct. ' : 'Not quite. ';
            why.append(lead, document.createTextNode(q.why)); el.appendChild(why);
            if (answered < Q.length) score.textContent = `${right} of ${answered} correct so far`;
            else {
              score.textContent = right === Q.length ? `${right} of ${Q.length}: perfect score` : `${right} of ${Q.length} correct`;
              setQuiz(slug, right, Q.length); retake.hidden = false;
              intro.textContent = `Last time you got ${right} of ${Q.length} right.`;
            }
          });
          opts.appendChild(b);
        });
        el.appendChild(opts); box.appendChild(el);
      });
    };
    const show = (on) => {
      body.hidden = !on; openBtn.hidden = on; openBtn.setAttribute('aria-expanded', String(on));
      if (on) { build(); qz.classList.add('is-open'); box.querySelector('button')?.focus({ preventScroll: true }); }
      else { qz.classList.remove('is-open'); openBtn.focus({ preventScroll: true }); }
    };
    openBtn.addEventListener('click', () => show(true));
    qz.querySelector('[data-quiz-close]').addEventListener('click', () => show(false));
    retake.addEventListener('click', () => { build(); box.querySelector('button')?.focus({ preventScroll: true }); });
  }
}

/* Tap-to-define: <button class="tdef" data-term> in the prose opens a small
   definition card. Click/Enter opens, Esc or a click outside closes. */
function initTerms(prose, slug) {
  let defs = {};
  try { defs = JSON.parse(document.getElementById('fox-terms')?.textContent || '{}'); } catch { return; }
  const btns = prose.querySelectorAll('button.tdef');
  if (!btns.length) return;
  const base = location.pathname.replace(/\/[^/]*$/, '');
  const pop = document.createElement('div');
  pop.className = 'tpop'; pop.setAttribute('role', 'dialog'); pop.hidden = true; pop.id = 'tpop';
  pop.innerHTML = '<button type="button" class="tpop__x" aria-label="Close definition">×</button><p class="tpop__t"></p><p class="tpop__f"></p><p class="tpop__d"></p><div class="tpop__links"><a class="tpop__ch"></a><a class="tpop__gl">Glossary</a></div>';
  document.body.appendChild(pop);
  const $ = (c) => pop.querySelector(c);
  let cur = null;

  btns.forEach((b) => {
    const d = defs[b.dataset.term];
    if (!d) { b.replaceWith(document.createTextNode(b.textContent)); return; }
    b.setAttribute('aria-controls', 'tpop'); b.setAttribute('aria-expanded', 'false');
    b.title = d.f ? `${d.t}: ${d.f}` : d.t;
  });

  const place = () => {
    if (!cur) return;
    const r = cur.getBoundingClientRect(); const w = pop.offsetWidth; const h = pop.offsetHeight;
    const vw = document.documentElement.clientWidth; const pad = 12;
    let x = Math.min(Math.max(pad, r.left + r.width / 2 - w / 2), vw - w - pad);
    let y = r.bottom + 8; pop.dataset.side = 'below';
    if (y + h > innerHeight - pad && r.top - h - 8 > pad) { y = r.top - h - 8; pop.dataset.side = 'above'; }
    pop.style.left = `${x + scrollX}px`; pop.style.top = `${y + scrollY}px`;
  };
  const close = (focus) => {
    if (!cur) return; pop.hidden = true; cur.setAttribute('aria-expanded', 'false');
    if (focus) cur.focus({ preventScroll: true }); cur = null;
  };
  const open = (b) => {
    const d = defs[b.dataset.term]; if (!d) return;
    if (cur === b) { close(true); return; }
    close(false); cur = b;
    $('.tpop__t').textContent = d.t;
    const dup = d.f && d.d.toLowerCase().startsWith(d.f.toLowerCase().split(' = ')[0]);
    $('.tpop__f').textContent = d.f || ''; $('.tpop__f').hidden = !d.f || dup;
    $('.tpop__d').textContent = d.d;
    const ch = $('.tpop__ch');
    if (d.ch === slug) { ch.textContent = 'Explained in this chapter'; ch.removeAttribute('href'); ch.classList.add('is-here'); }
    else { ch.textContent = `Explained in ${d.ct} →`; ch.href = `${base}/${d.ch}`; ch.classList.remove('is-here'); }
    $('.tpop__gl').href = `${base}/glossary#term-${b.dataset.term}`;
    pop.setAttribute('aria-label', `Definition: ${d.t}`);
    pop.hidden = false; b.setAttribute('aria-expanded', 'true'); place();
  };

  prose.addEventListener('click', (e) => { const b = e.target.closest('button.tdef'); if (b) { e.preventDefault(); open(b); } });
  $('.tpop__x').addEventListener('click', () => close(true));
  document.addEventListener('click', (e) => { if (cur && !pop.contains(e.target) && !e.target.closest('button.tdef')) close(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur) close(true); });
  addEventListener('resize', place, { passive: true });
}

/* Course slide figures: tap to view full size. */
function initZoom(prose) {
  const figs = prose.querySelectorAll('.fx-fig img');
  if (!figs.length) return;
  const box = document.createElement('div'); box.className = 'fx-lightbox'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  const big = document.createElement('img'); big.alt = ''; box.appendChild(big); document.body.appendChild(box);
  let from = null;
  const shut = () => { box.hidden = true; document.documentElement.style.overflow = ''; from?.focus({ preventScroll: true }); from = null; };
  figs.forEach((img) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Enlarge: ${img.alt}`);
    img.replaceWith(b); b.appendChild(img);
    b.addEventListener('click', () => {
      from = b; big.src = img.currentSrc || img.src; big.alt = img.alt; box.setAttribute('aria-label', img.alt);
      box.hidden = false; document.documentElement.style.overflow = 'hidden'; box.focus?.();
    });
  });
  box.tabIndex = -1;
  box.addEventListener('click', shut);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) shut(); });
}
