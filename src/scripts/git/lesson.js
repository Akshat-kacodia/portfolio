// Lesson page behaviour: live demos, copy buttons, ToC scroll-spy,
// per-topic ticks, chapter completion and the quiz.
import { load, setTopic, setChapter, setQuiz, setLast } from './progress.js';
import { copy } from './roadmap.js';

export function initLesson() {
  const root = document.querySelector('[data-lesson]'); if (!root) return;
  const slug = root.dataset.lesson; const keys = JSON.parse(root.dataset.keys);
  const prose = root.querySelector('[data-prose]');
  setLast(location.pathname);

  // git demos load the simulator only on pages that have one
  if (prose.querySelector('.git-live')) import('./live.js').then((m) => m.mountAllLive(prose));

  /* copy buttons on code blocks */
  prose.querySelectorAll('pre').forEach((pre) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = 'Copy';
    b.addEventListener('click', () => {
      let text = pre.querySelector('code')?.innerText ?? pre.innerText;
      if (pre.dataset.language === 'console') text = text.split('\n').filter((l) => /^(\$|%|PS>) /.test(l)).map((l) => l.replace(/^(\$|%|PS>) /, '')).join('\n');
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
    document.querySelectorAll('[data-side]').forEach((a) => {
      const s = a.dataset.side; a.classList.toggle('is-done', !!p.chapters[s]);
    });
    document.querySelectorAll('[data-challenge]').forEach((a) => a.classList.toggle('is-done', !!p.challenges[a.dataset.challenge]));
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
  addEventListener('git-progress', paint); addEventListener('storage', paint); paint();

  /* ToC scroll-spy */
  const links = [...document.querySelectorAll('[data-toc]')];
  const heads = links.map((a) => document.getElementById(a.dataset.toc)).filter(Boolean);
  const spy = () => {
    let cur = heads[0];
    for (const h of heads) if (h.getBoundingClientRect().top < 140) cur = h;
    links.forEach((a) => a.classList.toggle('is-active', cur && a.dataset.toc === cur.id));
  };
  addEventListener('scroll', spy, { passive: true }); spy();

  /* mobile chapter jump */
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
    try { localStorage.setItem('git-academy:side', root.classList.contains('is-collapsed') ? 'closed' : 'open'); } catch { /* storage unavailable */ }
    syncSide();
  });
  if (toggle) syncSide();

  /* quiz: collapsed until the reader asks for it */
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
        if (q.code) { const pre = document.createElement('pre'); pre.className = 'quiz__code'; const c = document.createElement('code'); c.textContent = q.code.replace(/\n$/, ''); pre.appendChild(c); el.appendChild(pre); }
        const opts = document.createElement('div'); opts.className = 'quiz__opts'; opts.setAttribute('role', 'group'); opts.setAttribute('aria-label', `Question ${qi + 1}`);
        // shuffle the options each time so the right answer isn't always in the same slot
        const order = q.options.map((_, i) => i).sort(() => Math.random() - 0.5);
        const correct = order.indexOf(q.answer);
        order.map((i) => q.options[i]).forEach((o, oi) => {
          const b = document.createElement('button'); b.type = 'button';
          const tag = document.createElement('b'); tag.textContent = 'ABCD'[oi]; const sp = document.createElement('span'); sp.textContent = o;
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
