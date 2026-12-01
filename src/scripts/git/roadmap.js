// The roadmap: chapter hubs on a central spine with topic boxes wired to
// both sides. HEAD follows your scroll; wires draw in as rows appear.
import { load, setTopic } from './progress.js';

const NS = 'http://www.w3.org/2000/svg';

export function initRoadmap() {
  const D = JSON.parse(document.getElementById('rm-data').textContent);
  const BASE = D.base || '/learn/git';
  const rm = document.querySelector('[data-rm]');
  const rows = [...rm.querySelectorAll('.rm__row')];
  const spine = rm.querySelector('.rm__spine');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 860px)');

  /* ── wires: a curve from the hub to every visible topic box ── */
  const wire = (row) => {
    const svg = row.querySelector('.rm__wires'); svg.innerHTML = '';
    if (mobile.matches) return;
    const box = row.getBoundingClientRect(); const hub = row.querySelector('[data-hub]').getBoundingClientRect();
    svg.setAttribute('width', box.width); svg.setAttribute('height', box.height);
    const hy = hub.top + hub.height / 2 - box.top;
    row.querySelectorAll('.tp').forEach((tp) => {
      if (tp.offsetParent === null) return;
      const r = tp.getBoundingClientRect(); const left = r.right <= hub.left;
      const x1 = (left ? hub.left : hub.right) - box.left; const x2 = (left ? r.right : r.left) - box.left; const y2 = r.top + r.height / 2 - box.top;
      const mx = (x1 + x2) / 2;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${x1},${hy} C${mx},${hy} ${mx},${y2} ${x2},${y2}`);
      p.setAttribute('pathLength', '1'); p.dataset.for = tp.dataset.topic;
      if (tp.classList.contains('tp--opt')) p.classList.add('is-opt');
      if (tp.classList.contains('is-done')) p.classList.add('is-done');
      svg.appendChild(p);
    });
  };
  const wireAll = () => rows.forEach(wire);

  /* ── scroll-linked spine ── */
  let raf = 0;
  const onScroll = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const box = rm.getBoundingClientRect();
      const y = Math.max(0, Math.min(box.height, innerHeight * 0.5 - box.top));
      spine.style.setProperty('--fill', `${y}px`);
      for (const row of rows) {
        if (row.hidden) continue;
        const hub = row.querySelector('[data-hub]'); const r = hub.getBoundingClientRect();
        row.classList.toggle('is-lit', r.top + r.height / 2 - box.top <= y);
      }
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { wireAll(); onScroll(); }, 120); });
  mobile.addEventListener?.('change', wireAll);

  /* ── entrance ── */
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    rows.forEach((r) => io.observe(r));
    rm.querySelectorAll('.rm__lvhead').forEach((h) => io.observe(h));
  } else { rows.forEach((r) => r.classList.add('is-in')); rm.querySelectorAll('.rm__lvhead').forEach((h) => h.classList.add('is-in')); }

  /* ── progress ── */
  const paint = () => {
    const p = load(); let done = 0;
    const nextKey = D.order.find((k) => !p.topics[k] && !D.drawer[k].o);
    for (const tp of rm.querySelectorAll('[data-topic]')) {
      const d = !!p.topics[tp.dataset.topic]; tp.classList.toggle('is-done', d); if (d) done++;
      tp.classList.toggle('is-next', tp.dataset.topic === nextKey);
    }
    rm.querySelectorAll('.rm__wires path').forEach((w) => w.classList.toggle('is-done', !!p.topics[w.dataset.for]));
    for (const row of rows) {
      const tps = [...row.querySelectorAll('[data-topic]')]; const n = tps.filter((c) => c.classList.contains('is-done')).length;
      row.querySelector('[data-bar]').style.setProperty('--p', tps.length ? n / tps.length : 0);
      row.querySelector('[data-count-text]').textContent = `${n}/${tps.length}`;
      row.classList.toggle('is-done', !!p.chapters[row.dataset.ch] || (tps.length > 0 && n === tps.length));
    }
    const pct = Math.round((done / D.total) * 100);
    document.querySelectorAll('[data-ring]').forEach((r) => { r.style.setProperty('--p', done / D.total); r.querySelector('[data-ring-text]').textContent = `${pct}%`; });
    document.querySelectorAll('[data-done-count]').forEach((e) => { e.textContent = done; });
    const resume = document.querySelector('[data-resume]');
    if (resume && (done > 0 || p.last)) {
      resume.classList.add('is-on');
      const link = resume.querySelector('[data-resume-link]');
      if (nextKey) {
        const t = D.drawer[nextKey];
        resume.querySelector('[data-resume-text]').textContent = `Next up: ${t.t}`;
        resume.querySelector('[data-resume-sub]').textContent = `Chapter ${t.n} · ${t.ct} · ${done} of ${D.total} topics learned`;
        link.href = `${BASE}/${t.c}#${nextKey.split('#')[1]}`;
      } else {
        resume.querySelector('[data-resume-text]').textContent = 'You finished every core topic. Nice work.';
        resume.querySelector('[data-resume-sub]').textContent = D.finishText || 'Keep your skills sharp with the practice challenges.';
        link.href = D.finishHref || `${BASE}/playground`;
      }
    }
  };

  /* ── filters + search ── */
  let filter = 'all', hideOpt = false, query = '';
  const empty = rm.querySelector('[data-empty]');
  const apply = () => {
    let shown = 0;
    for (const row of rows) {
      const t = row.dataset.track;
      const okF = filter === 'all' || t === filter || t === 'Git & GitHub';
      let hits = 0, vis = 0;
      for (const tp of row.querySelectorAll('[data-topic]')) {
        const off = hideOpt && tp.hasAttribute('data-opt'); tp.hidden = off; if (!off) vis++;
        const m = !!query && !off && tp.dataset.title.includes(query);
        tp.classList.toggle('is-match', m); tp.classList.toggle('is-dim', !!query && !m); if (m) hits++;
      }
      const titleHit = !!query && row.querySelector('[data-hub] b').textContent.toLowerCase().includes(query);
      const show = okF && (!query || hits > 0 || titleHit);
      row.hidden = !show; if (show) { shown++; row.classList.add('is-in'); }
    }
    rm.querySelectorAll('.rm__level').forEach((lv) => { lv.hidden = ![...lv.querySelectorAll('.rm__row')].some((r) => !r.hidden); });
    empty.classList.toggle('is-on', shown === 0);
    wireAll(); paint(); onScroll();
  };
  const filterBar = document.querySelector('[data-filters]');
  filterBar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-opt')) { hideOpt = !hideOpt; b.setAttribute('aria-pressed', String(hideOpt)); }
    else { filter = b.dataset.f; filterBar.querySelectorAll('[data-f]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }
    apply();
  });
  const search = document.querySelector('[data-search]');
  let st; search.addEventListener('input', () => { clearTimeout(st); st = setTimeout(() => { query = search.value.trim().toLowerCase(); apply(); }, 120); });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const first = rm.querySelector('.tp.is-match'); if (first) { first.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); open(first.dataset.topic); } }
  });
  addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) { e.preventDefault(); search.focus(); } });

  /* ── drawer ── */
  const dr = document.querySelector('[data-drawer]');
  const $ = (s) => dr.querySelector(s);
  let current = null, lastFocus = null;
  const open = (key) => {
    const t = D.drawer[key]; if (!t) return;
    current = key; if (!dr.classList.contains('is-open')) lastFocus = document.activeElement;
    $('[data-dr-crumb]').textContent = `Chapter ${t.n} · ${t.ct}`;
    $('[data-dr-opt]').hidden = !t.o;
    $('[data-dr-title]').textContent = t.t;
    $('[data-dr-sum]').textContent = t.s || 'Open the lesson to read about this topic.';
    const cmds = $('[data-dr-cmds]'); cmds.innerHTML = '';
    (t.x || []).forEach((c) => {
      const row = document.createElement('div'); row.className = 'cmd';
      const code = document.createElement('code'); code.textContent = c;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = 'Copy';
      b.addEventListener('click', () => copy(c, b));
      row.append(code, b); cmds.appendChild(row);
    });
    $('[data-dr-cmds-wrap]').hidden = !(t.x || []).length;
    const snipWrap = dr.querySelector('[data-dr-snip-wrap]');
    if (snipWrap) {
      snipWrap.hidden = !t.sn;
      if (t.sn) {
        snipWrap.querySelector('code').textContent = t.sn;
        const cb = snipWrap.querySelector('.copy'); cb.onclick = () => copy(t.sn, cb);
      }
    }
    $('[data-dr-read]').href = `${BASE}/${t.c}#${key.split('#')[1]}`;
    const play = $('[data-dr-play]');
    play.hidden = !t.p; if (t.p) { play.href = `${D.playBase || BASE + '/playground?c='}${t.p}`; play.lastChild.textContent = ` Practise: ${D.playTitles?.[t.p] || 'open the playground'}`; }
    const done = !!load().topics[key]; const db = $('[data-dr-done]');
    db.setAttribute('aria-pressed', String(done)); db.querySelector('span').textContent = done ? 'Learned' : 'Mark as learned';
    const i = D.order.indexOf(key);
    const prev = D.order[i - 1], next = D.order[i + 1];
    const pb = $('[data-dr-prev]'), nb = $('[data-dr-next]');
    pb.disabled = !prev; pb.querySelector('span').textContent = prev ? D.drawer[prev].t : '';
    nb.disabled = !next; nb.querySelector('span').textContent = next ? D.drawer[next].t : '';
    dr.classList.add('is-open'); dr.setAttribute('aria-hidden', 'false'); document.documentElement.style.overflow = 'hidden';
    $('.drawer__x').focus({ preventScroll: true });
  };
  const close = () => {
    dr.classList.remove('is-open'); dr.setAttribute('aria-hidden', 'true'); document.documentElement.style.overflow = '';
    if (lastFocus) lastFocus.focus({ preventScroll: true }); current = null;
  };
  rm.addEventListener('click', (e) => { const c = e.target.closest('[data-topic]'); if (c) open(c.dataset.topic); });
  dr.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  $('[data-dr-prev]').addEventListener('click', () => { const i = D.order.indexOf(current); if (i > 0) open(D.order[i - 1]); });
  $('[data-dr-next]').addEventListener('click', () => { const i = D.order.indexOf(current); if (i < D.order.length - 1) open(D.order[i + 1]); });
  $('[data-dr-done]').addEventListener('click', () => { const was = !!load().topics[current]; setTopic(current, !was); open(current); });
  addEventListener('keydown', (e) => {
    if (!dr.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight' && e.target.tagName !== 'INPUT') $('[data-dr-next]').click();
    if (e.key === 'ArrowLeft' && e.target.tagName !== 'INPUT') $('[data-dr-prev]').click();
    if (e.key === 'Tab') {
      const f = [...dr.querySelectorAll('a[href]:not([hidden]), button:not(:disabled)')].filter((x) => x.offsetParent);
      if (!f.length) return; const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  paint(); wireAll(); onScroll();
  document.fonts?.ready.then(wireAll);
  addEventListener('git-progress', paint);
  addEventListener('storage', paint);
}

export function copy(text, btn) {
  const done = () => { btn.textContent = 'Copied'; btn.classList.add('is-done'); setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('is-done'); }, 1400); };
  try { navigator.clipboard.writeText(text).then(done, () => fallback()); } catch { fallback(); }
  function fallback() { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch { /* no clipboard */ } t.remove(); }
}
