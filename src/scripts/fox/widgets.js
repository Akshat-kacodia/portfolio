// Interactive pieces inside Fox lessons. Each widget mounts on an element
// with data-fx="name". Everything renders readable content without JS where
// possible (diagrams and step lists are server-rendered); JS adds controls.

const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
};
const btn = (label, onclick, cls = 'btn btn--sm') => h('button', { type: 'button', class: cls, onclick }, label);
const fmt = (n, d = 1) => Number(n).toFixed(d).replace(/\.0+$/, '');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const visible = (el, fn) => {
  if (!('IntersectionObserver' in window)) return fn(true);
  new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting)), { threshold: 0.1 }).observe(el);
};
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };

/* ───────────── 1. Diagram stepper ───────────── */
function steps(root) {
  const items = [...root.querySelectorAll('li[data-on]')];
  const svg = root.querySelector('svg.dg');
  if (!items.length) return;
  const mode = root.dataset.mode || 'focus';
  const keysOf = (li) => (li.dataset.on || '').split(/\s+/).filter(Boolean);
  const all = new Set(items.flatMap(keysOf));
  let i = 0, timer = null;
  const label = h('span', { class: 'fx-steps__count', 'aria-live': 'polite' });
  const play = btn('Play', () => { if (timer) stop(); else start(); });
  const prev = btn('Back', () => go(i - 1)); const next = btn('Next', () => go(i + 1), 'btn btn--sm btn--primary');
  const all_ = btn('Show all steps', () => { root.classList.toggle('is-all'); all_.textContent = root.classList.contains('is-all') ? 'One step at a time' : 'Show all steps'; }, 'fx-link');
  const bar = h('div', { class: 'fx-steps__bar' }, label, h('span', { class: 'fx-steps__btns' }, prev, play, next), all_);
  root.prepend(bar); root.classList.add('is-js');
  const go = (n) => {
    i = clamp(n, 0, items.length - 1);
    items.forEach((li, j) => { li.classList.toggle('is-cur', j === i); li.classList.toggle('is-past', j < i); });
    const on = new Set(keysOf(items[i]));
    const seen = new Set(items.slice(0, i + 1).flatMap(keysOf));
    if (svg) {
      svg.classList.add('is-focus'); svg.classList.toggle('is-build', mode === 'build');
      svg.querySelectorAll('[data-k]').forEach((el) => {
        const k = el.dataset.k;
        el.classList.toggle('is-on', on.has(k));
        el.classList.toggle('is-hide', mode === 'build' && all.has(k) && !seen.has(k));
        el.classList.toggle('is-step', all.has(k));
      });
    }
    label.textContent = `Step ${i + 1} of ${items.length}`;
    prev.disabled = i === 0; next.disabled = i === items.length - 1;
  };
  const start = () => { if (i === items.length - 1) go(0); play.textContent = 'Pause'; timer = setInterval(() => { if (i >= items.length - 1) stop(); else go(i + 1); }, 2600); };
  const stop = () => { clearInterval(timer); timer = null; play.textContent = 'Play'; };
  items.forEach((li, j) => li.addEventListener('click', () => { if (root.classList.contains('is-all')) { stop(); go(j); } }));
  go(0);
}

/* ───────────── 2. ExoPlayer state machine ───────────── */
function states(root) {
  const ST = ['STATE_IDLE', 'STATE_BUFFERING', 'STATE_READY', 'STATE_ENDED'];
  const CAR = {
    STATE_IDLE: 'Engine off. Nothing is loaded, no decoders are held. (After stop() or an error, the player comes back here.)',
    STATE_BUFFERING: 'Engine running, waiting for fuel: the player wants to play but does not have enough media buffered yet.',
    STATE_READY: 'Ready to drive. Enough is buffered to play immediately. Whether the car moves depends on playWhenReady (the accelerator).',
    STATE_ENDED: 'Arrived. Playback reached the end of the playlist. Seek or set new media to drive again.',
    RELEASED: 'Car scrapped. release() freed the decoders, threads and memory. This instance can never be used again: build a new ExoPlayer.',
  };
  let p;
  const reset = () => { p = { state: 'STATE_IDLE', pwr: false, item: false, released: false, err: false, pos: 0 }; };
  reset();
  const pills = Object.fromEntries([...ST, 'RELEASED'].map((k) => [k, h('span', { class: 'sm-pill' }, k.replace('STATE_', ''))]));
  const flags = h('div', { class: 'sm-flags' });
  const car = h('p', { class: 'sm-car' });
  const log = h('ol', { class: 'sm-log', 'aria-live': 'polite' });
  const emit = (m, cls = '') => { log.prepend(h('li', { class: cls }, m)); while (log.children.length > 14) log.lastChild.remove(); };
  let pending = null;
  const isPlaying = () => p.state === 'STATE_READY' && p.pwr && !p.released;
  const set = (state) => {
    const was = isPlaying();
    if (state !== p.state) { p.state = state; emit(`onPlaybackStateChanged(${state})`); }
    const now = isPlaying(); if (was !== now) emit(`onIsPlayingChanged(${now})`, now ? 'is-g' : '');
    paint();
  };
  const later = (fn, ms = 900) => { clearTimeout(pending); pending = setTimeout(fn, ms); };
  const A = {
    'setMediaItem()': () => { p.item = true; emit('onMediaItemTransition(...) · onTimelineChanged(...)'); emit('Still IDLE: setting media does not load anything until prepare()', 'is-m'); paint(); },
    'prepare()': () => {
      if (p.state !== 'STATE_IDLE') { emit('prepare() ignored: already prepared', 'is-m'); return; }
      if (p.err) { p.err = false; emit('Retrying after the error…', 'is-m'); }
      if (!p.item) { set('STATE_ENDED'); emit('Empty playlist: prepare() goes straight to ENDED', 'is-m'); return; }
      set('STATE_BUFFERING'); emit('Manifest fetched, decoders configured, first segments loading…', 'is-m');
      later(() => { set('STATE_READY'); emit('onRenderedFirstFrame()', 'is-g'); });
    },
    'play()': () => { if (!p.pwr) { p.pwr = true; emit('onPlayWhenReadyChanged(true, USER_REQUEST)'); } set(p.state); if (p.state === 'STATE_BUFFERING') emit('Will start as soon as READY', 'is-m'); },
    'pause()': () => { if (p.pwr) { p.pwr = false; emit('onPlayWhenReadyChanged(false, USER_REQUEST)'); } set(p.state); emit('Still READY: paused is a READY state with playWhenReady = false', 'is-m'); },
    'Network stall': () => { if (p.state !== 'STATE_READY') return emit('Only a READY player can run out of buffer', 'is-m'); set('STATE_BUFFERING'); emit('Buffer ran dry: this is a rebuffer (QoE metrics count it)', 'is-a'); later(() => set('STATE_READY'), 1600); },
    'seekTo(…)': () => { if (!['STATE_READY', 'STATE_ENDED', 'STATE_BUFFERING'].includes(p.state)) return emit('Prepare first', 'is-m'); emit('onPositionDiscontinuity(DISCONTINUITY_REASON_SEEK)'); set('STATE_BUFFERING'); later(() => set('STATE_READY')); },
    'Reach the end': () => { if (p.state !== 'STATE_READY') return emit('Play to the end from READY', 'is-m'); set('STATE_ENDED'); },
    'Throw an error': () => { if (p.state === 'STATE_IDLE') return emit('Nothing is loading yet', 'is-m'); clearTimeout(pending); p.err = true; emit('onPlayerError(ERROR_CODE_IO_NETWORK_CONNECTION_FAILED · 2001)', 'is-r'); set('STATE_IDLE'); emit('Errors always land in IDLE. Call prepare() to retry.', 'is-m'); },
    'stop()': () => { clearTimeout(pending); set('STATE_IDLE'); emit('Buffers and codecs released. The playlist is kept, so prepare() can resume.', 'is-m'); },
    'release()': () => { clearTimeout(pending); const was = isPlaying(); p.released = true; if (was) emit('onIsPlayingChanged(false)'); emit('Released: listeners are gone, decoders freed.', 'is-r'); paint(); },
  };
  const bt = Object.entries(A).map(([k, fn]) => btn(k, () => { if (!p.released) fn(); }, 'sm-btn'));
  const again = btn('Build a new ExoPlayer', () => { clearTimeout(pending); reset(); log.innerHTML = ''; emit('ExoPlayer.Builder(context).build()  →  STATE_IDLE', 'is-g'); paint(); }, 'btn btn--sm');
  const paint = () => {
    const cur = p.released ? 'RELEASED' : p.state;
    Object.entries(pills).forEach(([k, el]) => el.classList.toggle('is-on', k === cur));
    flags.innerHTML = '';
    [['playbackState', p.released ? '—' : p.state.replace('STATE_', '')], ['playWhenReady', String(p.pwr)], ['isPlaying', String(isPlaying())], ['has media', String(p.item)]]
      .forEach(([k, v]) => flags.append(h('span', {}, h('small', {}, k), h('b', { class: v === 'true' ? 'is-g' : '' }, v))));
    car.textContent = CAR[cur];
    bt.forEach((b) => { b.disabled = p.released; });
    again.hidden = !p.released;
  };
  root.append(
    h('div', { class: 'sm-top' }, h('div', { class: 'sm-pills' }, ST.map((k, i) => [pills[k], i < 3 ? h('i', { 'aria-hidden': 'true' }, '→') : null]), h('i', { 'aria-hidden': 'true', class: 'sm-sep' }, '·'), pills.RELEASED), flags),
    car,
    h('div', { class: 'sm-btns' }, bt, again),
    h('div', { class: 'sm-logwrap' }, h('p', { class: 'fx-label' }, 'Player.Listener callbacks (newest first)'), log),
  );
  emit('ExoPlayer.Builder(context).build()  →  STATE_IDLE', 'is-g');
  paint();
}

/* ───────────── 3. Video sink chooser ───────────── */
function sink(root) {
  const Q = [
    ['l1', 'The stream is DRM-protected and needs Widevine L1 (HD/4K premium content)'],
    ['hdr', 'The stream is HDR (HDR10, HLG, Dolby Vision)'],
    ['alpha', 'The video must fade in or out (alpha / transparency)'],
    ['rot', 'The video itself must rotate'],
    ['scale', 'The video must scale or zoom (e.g. pinch-to-zoom, shrinking mini-player)'],
    ['off', 'The video must move on screen (offset / slide animations)'],
    ['a14', 'Every device you target runs Android 14 or newer'],
    ['a7', 'Every device you target runs Android 7 or newer'],
  ];
  const st = {};
  const out = h('div', { class: 'sk-out', 'aria-live': 'polite' });
  const list = h('div', { class: 'sk-qs' }, Q.map(([k, t]) => h('label', {}, h('input', { type: 'checkbox', onchange: (e) => { st[k] = e.target.checked; paint(); } }), h('span', {}, t))));
  const paint = () => {
    const needSV = [], needTV = [], notes = [];
    if (st.l1) needSV.push('Secure (L1) video can only go to a SurfaceView: the decoded frames stay in protected memory and are never copied into your app\'s GPU texture. A TextureView would crash or show black.');
    if (st.hdr) needSV.push('HDR output needs SurfaceView. TextureView composes into an 8-bit app buffer, so HDR is lost.');
    if (st.rot) needTV.push('Rotation is only possible with TextureView (it is a normal View you can transform).');
    if (st.alpha) { if (st.a14) notes.push('Alpha works on SurfaceView from Android 14 via SurfaceView.setAlpha(), not Compose\'s Modifier.alpha.'); else needTV.push('Alpha below Android 14 needs TextureView.'); }
    if (st.scale) notes.push(st.a7 ? 'Scaling works on both (SurfaceView supports it properly from Android 7).' : 'Scaling a SurfaceView glitches before Android 7; on older devices prefer TextureView or avoid scaling.');
    if (st.off) notes.push('Offset/slide animations work on both.');
    if (st.scale && !st.a7) needTV.push('Scaling on pre-Android 7 devices.');
    let verdict, cls;
    if (needSV.length && needTV.length) { verdict = 'Conflict: no single sink can do this'; cls = 'r'; notes.unshift('Drop the TextureView-only effect for protected/HDR content (for example, rotate the layout instead of the video, or skip the fade).'); }
    else if (needTV.length) { verdict = 'Use TextureView'; cls = 'a'; notes.unshift('TextureView costs an extra GPU copy per frame, runs through your app\'s UI thread render pipeline and uses more battery. Use it only for what needs it.'); }
    else { verdict = 'Use SurfaceView'; cls = 'g'; notes.unshift('Default choice. Frames go straight from the decoder to SurfaceFlinger as their own layer: less CPU and battery, no UI-thread work, HDR and secure playback supported.'); }
    out.innerHTML = '';
    out.append(h('p', { class: `sk-v is-${cls}` }, verdict),
      h('p', { class: 'sk-compose' }, cls === 'a' ? 'Compose: AndroidEmbeddedExternalSurface · Media3: PlayerSurface(surfaceType = SURFACE_TYPE_TEXTURE_VIEW)' : 'Compose: AndroidExternalSurface · Media3: PlayerSurface / ContentFrame (SURFACE_TYPE_SURFACE_VIEW, the default)'),
      h('ul', {}, [...needSV, ...needTV, ...notes].map((t) => h('li', {}, t))));
  };
  root.append(h('p', { class: 'fx-label' }, 'Tick what your screen needs'), list, out); paint();
}

/* ───────────── 4. ABR simulator ───────────── */
function abr(root) {
  const LAD = [
    { n: '360p', b: 0.8 }, { n: '540p', b: 1.8 }, { n: '720p', b: 3.0 }, { n: '1080p', b: 5.0 }, { n: '1080p60', b: 7.5 }, { n: '2160p (4K)', b: 15 },
  ];
  const SEG = 2, MAXBUF = 50, START = 1, REBUF = 2, FRACTION = 0.7, UP = 10, DOWN = 25, DT = 0.25, SPEED = 4;
  let bw = 6, est = 0, q = 0, buf = 0, t = 0, dl = 0, loading = true, started = false, stalled = false, rebuf = 0, startup = null, hist = [], tid = null, forced = -1, samples = [];
  const W = 640, H = 200, maxB = 18;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'abr-chart', role: 'img', 'aria-label': 'Bandwidth and selected bitrate over time' });
  for (const v of [0, 5, 10, 15]) { const y = H - (v / maxB) * (H - 20) - 10; svg.append(s('line', { x1: 34, x2: W, y1: y, y2: y, class: 'abr-grid' })); const tx = s('text', { x: 4, y: y + 4, class: 'abr-ax' }); tx.textContent = `${v} Mb`; svg.append(tx); }
  const pBw = s('polyline', { class: 'abr-bw' }), pQ = s('polyline', { class: 'abr-q' }), pE = s('polyline', { class: 'abr-est' });
  svg.append(pBw, pE, pQ);
  const stat = (k) => { const b = h('b', {}, '—'); return [h('span', {}, h('small', {}, k), b), b]; };
  const [sR, vR] = stat('Rendition'), [sE, vE] = stat('Bandwidth estimate'), [sB, vB] = stat('Buffer'), [sS, vS] = stat('Startup'), [sX, vX] = stat('Rebuffers'), [sT, vT] = stat('State');
  const bufbar = h('div', { class: 'abr-buf' }, h('i'));
  const slider = h('input', { type: 'range', min: '0.3', max: '25', step: '0.1', value: String(bw), 'aria-label': 'Network bandwidth in megabits per second', oninput: (e) => { bw = Number(e.target.value); bwl.textContent = `${fmt(bw)} Mbps`; } });
  const bwl = h('b', {}, `${fmt(bw)} Mbps`);
  const ladder = h('div', { class: 'abr-lad' }, LAD.map((r, i) => h('button', { type: 'button', 'data-i': i, onclick: () => { forced = forced === i ? -1 : i; paintLad(); } }, h('b', {}, r.n), h('small', {}, `${r.b} Mbps`))));
  const paintLad = () => [...ladder.children].forEach((b, i) => { b.classList.toggle('is-on', i === q); b.classList.toggle('is-forced', i === forced); });
  const preset = (name, fn) => btn(name, fn, 'fx-chip');
  let script = null;
  const run = (steps) => { script = steps.map(([at, v]) => [t + at, v]); };
  const presets = h('div', { class: 'fx-chips' },
    preset('Home Wi-Fi (25 Mbps)', () => { bw = 25; sync(); }),
    preset('4G (6 Mbps)', () => { bw = 6; sync(); }),
    preset('Stadium crowd (1.2 Mbps)', () => { bw = 1.2; sync(); }),
    preset('Sudden drop: 12 → 1.5 Mbps', () => { bw = 12; sync(); run([[20, 1.5], [45, 12]]); }),
    preset('Restart from zero', () => restart()));
  const sync = () => { slider.value = String(bw); bwl.textContent = `${fmt(bw)} Mbps`; };
  const restart = () => { est = 0; q = 0; buf = 0; t = 0; dl = 0; loading = true; started = false; stalled = false; rebuf = 0; startup = null; hist = []; samples = []; script = null; };
  const pick = () => {
    if (forced >= 0) return forced;
    const e = est || 1.0;
    let ideal = 0; LAD.forEach((r, i) => { if (r.b <= e * FRACTION) ideal = i; });
    if (ideal > q && buf < UP) return q;           // don't switch up until 10 s are buffered
    if (ideal < q && buf >= DOWN) return q;        // with 25 s+ buffered, ride out the dip
    return ideal;
  };
  const tick = () => {
    if (script) { for (const [at, v] of script) if (Math.abs(t - at) < DT / 2) { bw = v; sync(); } }
    t += DT;
    if (loading) {
      dl += bw * DT; const need = LAD[q].b * SEG;
      if (dl >= need) {
        const took = need / bw; samples.push(need / took); if (samples.length > 4) samples.shift();
        est = samples.reduce((a, b) => a + b, 0) / samples.length;
        buf += SEG; dl = 0; q = pick(); if (buf >= MAXBUF) loading = false;
      }
    } else if (buf < MAXBUF - SEG) loading = true;
    if (!started) { if (buf >= START) { started = true; startup = t; } }
    else if (stalled) { if (buf >= REBUF) stalled = false; }
    else { buf = Math.max(0, buf - DT); if (buf <= 0) { stalled = true; rebuf++; } }
    hist.push([t, bw, LAD[q].b, est]); if (hist.length > 240) hist.shift();
    paint();
  };
  const paint = () => {
    const t0 = hist.length ? hist[0][0] : 0, span = Math.max(60, (hist.at(-1)?.[0] ?? 0) - t0);
    const X = (tt) => 34 + ((tt - t0) / span) * (W - 40), Y = (v) => H - (Math.min(v, maxB) / maxB) * (H - 20) - 10;
    pBw.setAttribute('points', hist.map((p) => `${X(p[0])},${Y(p[1])}`).join(' '));
    pE.setAttribute('points', hist.filter((p) => p[3]).map((p) => `${X(p[0])},${Y(p[3] * FRACTION)}`).join(' '));
    pQ.setAttribute('points', hist.map((p) => `${X(p[0])},${Y(p[2])}`).join(' '));
    vR.textContent = `${LAD[q].n} · ${LAD[q].b} Mbps`; vE.textContent = est ? `${fmt(est)} Mbps` : 'measuring…';
    vB.textContent = `${fmt(buf)} s`; vS.textContent = startup ? `${fmt(startup, 2)} s` : '…'; vX.textContent = String(rebuf);
    vT.textContent = !started ? 'BUFFERING (startup)' : stalled ? 'BUFFERING (rebuffer!)' : 'READY · playing';
    vT.className = stalled ? 'is-r' : started ? 'is-g' : '';
    bufbar.firstChild.style.width = `${(buf / MAXBUF) * 100}%`;
    paintLad();
  };
  const toggle = btn('Pause simulation', () => { if (tid) { clearInterval(tid); tid = null; toggle.textContent = 'Resume simulation'; } else { tid = setInterval(tick, (DT * 1000) / SPEED); toggle.textContent = 'Pause simulation'; } });
  root.append(
    h('div', { class: 'abr-top' }, h('label', { class: 'abr-slider' }, h('span', {}, 'Network bandwidth ', bwl), slider), toggle),
    presets, svg,
    h('p', { class: 'abr-key' }, h('span', { class: 'k-bw' }, 'Network'), h('span', { class: 'k-est' }, 'Estimate × 0.7 (what ABR budgets for)'), h('span', { class: 'k-q' }, 'Selected bitrate')),
    h('div', { class: 'abr-stats' }, sR, sE, sB, sS, sX, sT),
    h('div', { class: 'abr-bufrow' }, h('small', {}, 'Buffer (fills to 50 s, playback starts at 1 s, resumes after a stall at 2 s: Media3 defaults)'), bufbar),
    h('p', { class: 'fx-label' }, 'Ladder: tap a rung to force a track override (tap again for Auto)'), ladder,
  );
  paint();
  visible(root, (on) => { if (on && !tid && toggle.textContent === 'Pause simulation') tid = setInterval(tick, (DT * 1000) / SPEED); else if (!on && tid) { clearInterval(tid); tid = null; } });
}

/* ───────────── 5. Heap / buffer memory calculator ───────────── */
function memory(root) {
  const DEV = [
    ['Fire TV Stick (2nd gen)', 96, 256], ['Fire TV Stick (3rd gen)', 128, 256], ['Fire TV 4K (1st gen)', 192, 384],
    ['Pixel 2', 192, 512], ['Pixel 7 Pro', 256, 512], ['Dynalink TV Box 4K', 256, 384], ['TCL Q7 Google TV', 192, 512],
  ];
  let d = 0, mbps = 20, sec = 50, other = 15, large = false;
  const sel = h('select', { 'aria-label': 'Device', onchange: (e) => { d = Number(e.target.value); paint(); } }, DEV.map(([n], i) => h('option', { value: i }, n)));
  const rng = (label, min, max, step, val, set, unit) => {
    const out = h('b', {}, `${val} ${unit}`);
    const inp = h('input', { type: 'range', min, max, step, value: val, 'aria-label': label, oninput: (e) => { set(Number(e.target.value)); out.textContent = `${e.target.value} ${unit}`; paint(); } });
    return h('label', { class: 'mem-r' }, h('span', {}, label, ' ', out), inp);
  };
  const lh = h('input', { type: 'checkbox', onchange: (e) => { large = e.target.checked; paint(); } });
  const bars = h('div', { class: 'mem-bars' }); const verdict = h('div', { class: 'mem-v', 'aria-live': 'polite' });
  const paint = () => {
    const [, growth, heap] = DEV[d]; const limit = large ? heap : growth;
    const mbs = mbps / 8; const buffer = mbs * sec; const total = buffer + other; const scale = Math.max(limit, total) * 1.1;
    bars.innerHTML = '';
    const row = (name, v, cls) => h('div', { class: 'mem-row' }, h('small', {}, name), h('div', { class: 'mem-track' }, h('i', { class: cls, style: `width:${(v / scale) * 100}%` })), h('b', {}, `${fmt(v, 0)} MB`));
    bars.append(row('Media buffer', buffer, 'is-b'), row('Media buffer + rest of app', total, total > limit ? 'is-r' : total > limit * 0.6 ? 'is-a' : 'is-g'), row(large ? 'Max heap (android:largeHeap)' : 'Max heap (dalvik.vm.heapgrowthlimit)', limit, 'is-m'));
    const safe = Math.max(0, Math.floor(((limit * 0.6) - other) / mbs));
    verdict.innerHTML = '';
    verdict.append(
      h('p', { class: total > limit ? 'is-r' : total > limit * 0.6 ? 'is-a' : 'is-g' }, total > limit ? 'OutOfMemoryError territory' : total > limit * 0.6 ? 'Risky: GC pressure, dropped frames, OOM under load' : 'Comfortable'),
      h('p', {}, `${fmt(mbs, 2)} MB/s × ${sec} s + ${other} MB = ${fmt(total, 0)} MB against a ${limit} MB limit. Keeping the buffer under ~60% of the heap leaves room for the rest of the app: about ${safe} s of buffer at this bitrate.`),
      h('pre', { class: 'mem-code' }, `DefaultLoadControl.Builder()\n  .setBufferDurationsMs(\n    /* minBufferMs = */ ${Math.min(safe, 50) * 1000},\n    /* maxBufferMs = */ ${Math.min(safe, 50) * 1000},\n    /* bufferForPlaybackMs = */ 2_500,\n    /* bufferForPlaybackAfterRebufferMs = */ 5_000)\n  .build()`),
    );
  };
  root.append(
    h('div', { class: 'mem-in' }, h('label', { class: 'mem-r' }, h('span', {}, 'Device'), sel),
      rng('Video bitrate', 1, 40, 1, mbps, (v) => { mbps = v; }, 'Mbps'), rng('Buffer length', 5, 60, 5, sec, (v) => { sec = v; }, 's'), rng('Rest of the app', 5, 120, 5, other, (v) => { other = v; }, 'MB'),
      h('label', { class: 'mem-check' }, lh, h('span', {}, 'android:largeHeap="true" (uses dalvik.vm.heapsize)'))),
    bars, verdict);
  paint();
}

/* ───────────── 6. Annotated manifest / code ───────────── */
function annot(root) {
  const pre = root.querySelector('pre.an'); if (!pre) return;
  const note = h('div', { class: 'an-note', 'aria-live': 'polite' }, h('p', {}, root.dataset.hint || 'Tap or hover a highlighted line to see what it means.'));
  const spans = [...pre.querySelectorAll('[data-n]')];
  const show = (sp) => { spans.forEach((x) => x.classList.toggle('is-on', x === sp)); note.innerHTML = ''; note.append(h('code', {}, sp.textContent.trim().slice(0, 80)), h('p', { html: sp.dataset.n })); };
  spans.forEach((sp) => {
    sp.tabIndex = 0; sp.setAttribute('role', 'button');
    sp.addEventListener('mouseenter', () => show(sp)); sp.addEventListener('focus', () => show(sp)); sp.addEventListener('click', () => show(sp));
  });
  root.classList.add('is-js'); root.append(note);
}

/* ───────────── 7. Ad timeline (CSAI vs SSAI) ───────────── */
function ads(root) {
  const DUR = 600; // content seconds
  const BREAKS = [{ at: 0, ads: [15, 15], name: 'Pre-roll' }, { at: 300, ads: [30], name: 'Mid-roll' }, { at: DUR, ads: [15], name: 'Post-roll' }];
  let mode = 'csai', pos = 0, playing = false, inAd = null, played = new Set(), tid = null, last = 0;
  const log = h('ol', { class: 'sm-log ad-log', 'aria-live': 'polite' });
  const emit = (m, cls = '') => { log.prepend(h('li', { class: cls }, m)); while (log.children.length > 16) log.lastChild.remove(); };
  const bar = h('div', { class: 'ad-bar', role: 'slider', 'aria-label': 'Content position', tabindex: '0' }, h('i', { class: 'ad-played' }), h('i', { class: 'ad-head' }));
  const marks = BREAKS.map((b) => { const m = h('span', { class: 'ad-mark', style: `left:${(b.at / DUR) * 100}%` }); bar.append(m); return m; });
  const screen = h('div', { class: 'ad-screen' }); const time = h('span', { class: 'ad-time' });
  const modeBtns = h('div', { class: 'fx-seg', role: 'group', 'aria-label': 'Ad insertion model' },
    h('button', { type: 'button', 'aria-pressed': 'true', onclick: (e) => setMode('csai', e) }, 'CSAI (IMA, VMAP/VAST)'),
    h('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => setMode('ssai', e) }, 'SSAI (stitched, e.g. MediaTailor)'));
  const pb = btn('Play', () => { playing = !playing; pb.textContent = playing ? 'Pause' : 'Play'; if (playing && pos === 0 && !played.size && !inAd) startBreak(0); });
  const q = ['start · impression', 'firstQuartile', 'midpoint', 'thirdQuartile', 'complete'];
  const setMode = (m, e) => { mode = m; [...modeBtns.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); reset(); emit(m === 'csai' ? 'CSAI: the SDK fetched the VMAP ad tag → 3 ad breaks known up front. Ads play from their own URLs; content pauses.' : 'SSAI: the server stitched ads into one stream. The player sees one timeline; ad positions arrive as markers (EXT-X-DATERANGE / SCTE-35 / ID3, or the SSAI SDK).', 'is-m'); };
  const reset = () => { pos = 0; playing = false; inAd = null; played = new Set(); pb.textContent = 'Play'; log.innerHTML = ''; paint(); };
  const startBreak = (bi) => {
    const b = BREAKS[bi]; inAd = { bi, ai: 0, t: 0, fired: 0 };
    emit(`${b.name} (ad group ${bi}) · ${mode === 'csai' ? 'AdEvent LOADED → content paused, ad URL loaded' : 'entering stitched ad period: player.isPlayingAd() = true'}`, 'is-a');
  };
  const step = (dt) => {
    if (inAd) {
      const b = BREAKS[inAd.bi]; const len = b.ads[inAd.ai]; inAd.t += dt;
      const frac = inAd.t / len;
      while (inAd.fired < q.length && frac >= [0, 0.25, 0.5, 0.75, 1][inAd.fired]) {
        emit(`${mode === 'csai' ? 'AdEvent' : 'Beacon'} ${q[inAd.fired]}  (ad ${inAd.ai + 1} of ${b.ads.length})`, inAd.fired === 4 ? 'is-g' : ''); inAd.fired++;
      }
      if (inAd.t >= len) {
        if (inAd.ai + 1 < b.ads.length) { inAd = { bi: inAd.bi, ai: inAd.ai + 1, t: 0, fired: 0 }; }
        else { played.add(inAd.bi); emit(`${b.name} done → hasPlayedAdGroup(${inAd.bi}) = true; marker turns grey`, 'is-m'); const endBreak = inAd.bi === 2; inAd = null; if (endBreak) { playing = false; pb.textContent = 'Play'; emit('ALL_ADS_COMPLETED · playback ENDED', 'is-g'); } }
      }
    } else if (playing) {
      const next = pos + dt;
      const due = BREAKS.findIndex((b, i) => !played.has(i) && b.at > pos && b.at <= next);
      pos = Math.min(DUR, next);
      if (due >= 0) { pos = BREAKS[due].at; startBreak(due); }
      else if (pos >= DUR && !played.has(2)) startBreak(2);
    }
    paint();
  };
  const seek = (target) => {
    if (inAd) return emit('Seeking is blocked while an ad plays', 'is-r');
    const skipped = BREAKS.findIndex((b, i) => i === 1 && !played.has(i) && b.at > pos && b.at < target);
    emit(`seekTo(${Math.round(target)} s)`);
    if (skipped >= 0) { emit(mode === 'csai' ? 'Seek jumped over an unplayed mid-roll → snapback: the ad plays first, then content resumes at your seek target' : 'SSAI: the app enforces snapback itself (the ad is just part of the stream), using the ad markers', 'is-a'); pos = BREAKS[1].at; startBreak(1); inAd.resumeAt = target; }
    else pos = target;
    paint();
  };
  bar.addEventListener('click', (e) => { const r = bar.getBoundingClientRect(); seek(clamp((e.clientX - r.left) / r.width, 0, 0.999) * DUR); });
  bar.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') seek(Math.min(DUR - 1, pos + 30)); if (e.key === 'ArrowLeft') seek(Math.max(0, pos - 30)); });
  const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
  const paint = () => {
    bar.querySelector('.ad-played').style.width = `${(pos / DUR) * 100}%`; bar.querySelector('.ad-head').style.left = `${(pos / DUR) * 100}%`;
    marks.forEach((m, i) => m.classList.toggle('is-played', played.has(i)));
    screen.className = `ad-screen${inAd ? ' is-ad' : ''}`;
    if (inAd) { const b = BREAKS[inAd.bi]; screen.innerHTML = ''; screen.append(h('b', {}, `Ad ${inAd.ai + 1} of ${b.ads.length}`), h('span', {}, `${Math.ceil(b.ads[inAd.ai] - inAd.t)} s left · ${b.name}`), h('small', {}, mode === 'csai' ? 'IMA SDK renders its own ad UI (skip button, "Learn more")' : 'Your UI shows the ad state from the SSAI markers')); }
    else { screen.innerHTML = ''; screen.append(h('b', {}, 'Content'), h('span', {}, playing ? 'playing' : 'paused')); }
    time.textContent = `${mmss(pos)} / ${mmss(DUR)}`;
  };
  // the resume-after-snapback target
  const origStep = step;
  const tickFn = (now) => { const dt = Math.min(0.1, (now - last) / 1000) * 20; last = now; const wasAd = inAd; origStep(dt); if (wasAd && !inAd && wasAd.resumeAt) { pos = wasAd.resumeAt; emit(`Resuming content at ${mmss(pos)}`, 'is-m'); } tid = requestAnimationFrame(tickFn); };
  root.append(h('div', { class: 'ad-top' }, modeBtns, h('span', { class: 'fx-steps__btns' }, pb, btn('Reset', reset))), screen, h('div', { class: 'ad-barrow' }, bar, time),
    h('p', { class: 'fx-hint' }, 'Yellow markers = ad groups (DefaultTimeBar.setAdGroupTimesMs). Click the bar past 5:00 before the mid-roll plays to see snapback. Time runs at 20×.'),
    h('div', { class: 'sm-logwrap' }, h('p', { class: 'fx-label' }, 'Events (newest first)'), log));
  emit('CSAI: the SDK fetched the VMAP ad tag → 3 ad breaks known up front. Ads play from their own URLs; content pauses.', 'is-m');
  paint();
  visible(root, (on) => { if (on && !tid) { last = performance.now(); tid = requestAnimationFrame(tickFn); } else if (!on && tid) { cancelAnimationFrame(tid); tid = null; } });
}

/* ───────────── 8. Live window ───────────── */
function live(root) {
  let win = 120, target = 6, now = 1000, pos = now - target, playing = true, catchup = true, speed = 1, err = false, tid = null, last = 0;
  const box = h('div', { class: 'lv-box' }, h('i', { class: 'lv-win' }), h('i', { class: 'lv-target' }), h('i', { class: 'lv-now' }), h('i', { class: 'lv-head' }), h('span', { class: 'lv-edge' }, 'live edge'));
  const stats = h('div', { class: 'abr-stats lv-stats' });
  const msg = h('p', { class: 'lv-msg', 'aria-live': 'polite' });
  const pb = btn('Pause', () => { playing = !playing; pb.textContent = playing ? 'Pause' : 'Play'; });
  const back = btn('⟲ 30 s', () => { if (!err) pos = Math.max(now - win, pos - 30); });
  const golive = btn('Go live', () => { if (!err) { pos = now - target; msg.textContent = 'seekToDefaultPosition(): jumped to the window\'s default position, close to the live edge.'; } }, 'btn btn--sm btn--primary');
  const recover = btn('Recover: seekToDefaultPosition() + prepare()', () => { err = false; pos = now - target; playing = true; pb.textContent = 'Pause'; recover.hidden = true; msg.textContent = 'Recovered at the live edge.'; }, 'btn btn--sm');
  recover.hidden = true;
  const sel = h('select', { 'aria-label': 'Window length', onchange: (e) => { win = Number(e.target.value); } }, h('option', { value: 120 }, '2-minute sliding window'), h('option', { value: 600 }, '10-minute window'), h('option', { value: 30 }, '30-second window (tight)'));
  const cu = h('input', { type: 'checkbox', checked: true, onchange: (e) => { catchup = e.target.checked; } });
  const tsel = h('select', { 'aria-label': 'Target live offset', onchange: (e) => { target = Number(e.target.value); } }, h('option', { value: 6 }, 'Target offset 6 s (3 × 2 s segments)'), h('option', { value: 3 }, 'Target offset 3 s (low-latency)'), h('option', { value: 20 }, 'Target offset 20 s (safe)'));
  const frame = (t) => {
    const dt = Math.min(0.2, (t - last) / 1000); last = t; now += dt;
    if (!err) {
      const off = now - pos;
      speed = 1;
      if (playing && catchup) { if (off > target + 0.5 && off < target + 20) speed = 1.02; else if (off < target - 0.5) speed = 0.98; }
      if (playing) pos += dt * speed;
      if (pos > now - 1) pos = now - 1;
      if (pos < now - win) { err = true; playing = false; pb.textContent = 'Play'; recover.hidden = false; msg.textContent = 'onPlayerError: ERROR_CODE_BEHIND_LIVE_WINDOW (1002). The media at your position was removed from the window.'; }
    }
    paint(); tid = requestAnimationFrame(frame);
  };
  const paint = () => {
    const span = win * 1.3, start = now - win * 1.18;
    const X = (v) => ((v - start) / span) * 100;
    box.querySelector('.lv-win').style.cssText = `left:${X(now - win)}%;width:${(win / span) * 100}%`;
    box.querySelector('.lv-target').style.left = `${X(now - target)}%`;
    box.querySelector('.lv-now').style.left = `${X(now)}%`; box.querySelector('.lv-edge').style.left = `${X(now)}%`;
    const hd = box.querySelector('.lv-head'); hd.style.left = `${clamp(X(pos), 0, 100)}%`; hd.classList.toggle('is-err', err);
    const off = now - pos;
    stats.innerHTML = '';
    [['isCurrentMediaItemLive', 'true'], ['currentLiveOffset', `${fmt(off * 1000, 0)} ms`], ['duration (window)', `${win} s`], ['currentPosition', `${fmt(Math.max(0, pos - (now - win)), 1)} s`], ['playbackParameters.speed', `${speed}×`], ['state', err ? 'IDLE (error)' : playing ? 'READY · playing' : 'READY · paused']]
      .forEach(([k, v]) => stats.append(h('span', {}, h('small', {}, k), h('b', { class: k === 'state' && err ? 'is-r' : speed !== 1 && k.startsWith('playback') ? 'is-a' : '' }, v))));
  };
  root.append(h('div', { class: 'lv-ctl' }, sel, tsel, h('label', { class: 'mem-check' }, cu, h('span', {}, 'Live speed control (0.98×–1.02×)'))), box,
    h('div', { class: 'fx-steps__btns lv-btns' }, pb, back, golive, recover), msg, stats,
    h('p', { class: 'fx-hint' }, 'Pause for longer than the window and the player falls behind it. Notice currentPosition is measured from the window start, so it "jumps back" as the window slides.'));
  visible(root, (on) => { if (on && !tid) { last = performance.now(); tid = requestAnimationFrame(frame); } else if (!on && tid) { cancelAnimationFrame(tid); tid = null; } });
}

/* ───────────── 9. Retry with backoff + jitter ───────────── */
function retry(root) {
  let n = 3, base = 1500, exp = 2, cap = 7500, jit = 50;
  const table = h('table', { class: 'rt-table' }); const herd = h('div', { class: 'rt-herd' }); const herdOff = h('div', { class: 'rt-herd' });
  const field = (label, val, set, min, max, step) => h('label', { class: 'rt-f' }, h('small', {}, label), h('input', { type: 'number', value: val, min, max, step, oninput: (e) => { const v = Number(e.target.value); if (!Number.isNaN(v)) { set(v); paint(); } } }));
  const delay = (a) => Math.min(cap, base * Math.pow(exp, a - 1));
  const hist = (el, j) => {
    el.innerHTML = '';
    const B = 40, maxT = Array.from({ length: n }, (_, i) => delay(i + 1)).reduce((acc, d) => acc + d * (1 + j / 100), 0) || 1;
    const bins = new Array(B).fill(0);
    for (let c = 0; c < 4000; c++) { let tt = 0; for (let a = 1; a <= n; a++) { const d = delay(a); tt += d * (1 + (j / 100) * (Math.random() * 2 - 1)); bins[Math.min(B - 1, Math.floor((tt / maxT) * B))]++; } }
    const mx = Math.max(...bins);
    bins.forEach((v) => el.append(h('i', { style: `height:${(v / mx) * 100}%` })));
  };
  const paint = () => {
    table.innerHTML = '';
    table.append(h('thead', {}, h('tr', {}, h('th', {}, 'Retry'), h('th', {}, 'Computed delay'), h('th', {}, `With ±${jit}% jitter`), h('th', {}, 'Cumulative (max)'))));
    const tb = h('tbody'); let cum = 0;
    for (let a = 1; a <= n; a++) { const d = delay(a); cum += d * (1 + jit / 100); tb.append(h('tr', {}, h('td', {}, String(a)), h('td', {}, `${fmt(d, 0)} ms${d === cap ? ' (capped)' : ''}`), h('td', {}, `${fmt(d * (1 - jit / 100), 0)}–${fmt(d * (1 + jit / 100), 0)} ms`), h('td', {}, `${fmt(cum / 1000, 1)} s`))); }
    table.append(tb);
    hist(herd, jit); hist(herdOff, 0);
  };
  root.append(h('div', { class: 'rt-in' }, field('Max retries', n, (v) => { n = clamp(Math.round(v), 1, 8); }, 1, 8, 1), field('Base (ms)', base, (v) => { base = v; }, 100, 10000, 100), field('Exponent', exp, (v) => { exp = v; }, 1, 4, 0.5), field('Cap (ms)', cap, (v) => { cap = v; }, 500, 60000, 500), field('Jitter (%)', jit, (v) => { jit = clamp(v, 0, 100); }, 0, 100, 5)),
    table,
    h('div', { class: 'rt-cmp' },
      h('div', {}, h('p', { class: 'fx-label' }, 'When 4,000 devices fail at once: retries WITH jitter'), herd),
      h('div', {}, h('p', { class: 'fx-label' }, 'The same failure WITHOUT jitter (synchronised spikes)'), herdOff)),
    h('p', { class: 'fx-hint' }, 'Defaults are the values Tubi published for its server-driven client error config: 3 retries, 1,500 ms base, exponent 2, 7,500 ms cap, 50% jitter.'));
  paint();
}

/* ───────────── 10. Raw vs compressed bitrate ───────────── */
function bitrate(root) {
  let w = 1920, hh = 1080, fps = 60, bpp = 3;
  const out = h('div', { class: 'br-out', 'aria-live': 'polite' });
  const presets = h('div', { class: 'fx-chips' }, [['720p30', 1280, 720, 30], ['1080p60', 1920, 1080, 60], ['4K60', 3840, 2160, 60]].map(([n, a, b, f]) => btn(n, () => { w = a; hh = b; fps = f; paint(); }, 'fx-chip')));
  const fmtSel = h('select', { 'aria-label': 'Pixel format', onchange: (e) => { bpp = Number(e.target.value); paint(); } }, h('option', { value: 3 }, 'RGB, 8-bit (3 bytes/pixel, as in the course)'), h('option', { value: 1.5 }, 'YUV 4:2:0, 8-bit (1.5 bytes/pixel, what decoders output)'), h('option', { value: 1.875 }, 'YUV 4:2:0, 10-bit HDR (~1.9 bytes/pixel)'));
  const paint = () => {
    const raw = w * hh * bpp * fps / 1e6; // MB/s
    const h264 = { '720p30': 3, '1080p60': 8, '4K60': 30 }[`${hh === 720 ? '720p30' : hh === 1080 ? '1080p60' : '4K60'}`] || 8;
    const rows = [['H.264 / AVC', h264], ['HEVC / H.265 (~40% smaller)', h264 * 0.6], ['AV1 (~50% smaller)', h264 * 0.5]];
    out.innerHTML = '';
    out.append(h('p', { class: 'br-raw' }, h('b', {}, `${fmt(raw, 0)} MB/s`), ` raw = ${w} × ${hh} px × ${bpp} B × ${fps} fps · ${fmt(raw * 3.6, 0)} GB per hour`),
      h('div', { class: 'mem-bars' }, rows.map(([n, mbps]) => h('div', { class: 'mem-row' }, h('small', {}, n), h('div', { class: 'mem-track' }, h('i', { class: 'is-g', style: `width:${Math.max(1.5, (mbps / 8 / raw) * 100 * 40)}%` })), h('b', {}, `${fmt(mbps / 8, 2)} MB/s · ${fmt(raw / (mbps / 8), 0)}:1`)))),
      h('p', { class: 'fx-hint' }, 'Compressed bars are drawn 40× larger than scale so you can see them. Typical streaming bitrates for good quality; real ladders vary by content and encoder.'));
  };
  root.append(presets, h('label', { class: 'mem-r' }, h('span', {}, 'Pixel format'), fmtSel), out); paint();
}

/* ───────────── 11. GOP / frame references ───────────── */
function gop(root) {
  // display order, type, references (display indexes)
  const F = [['I', []], ['B', [0, 3]], ['B', [0, 3]], ['P', [0]], ['B', [3, 6]], ['B', [3, 6]], ['P', [3]], ['B', [6, 9]], ['B', [6, 9]], ['I', []]];
  const decode = [0, 3, 1, 2, 6, 4, 5, 9, 7, 8];
  const row = h('div', { class: 'gop-row' }); const drow = h('div', { class: 'gop-row is-dec' }); const info = h('p', { class: 'gop-info', 'aria-live': 'polite' }, 'Tap a frame to see which frames it needs before it can be decoded.');
  const cell = (i) => h('button', { type: 'button', class: `gop-f is-${F[i][0]}`, 'data-i': i, onclick: () => pick(i) }, h('b', {}, F[i][0]), h('small', {}, String(i + 1)));
  F.forEach((_, i) => row.append(cell(i))); decode.forEach((i) => drow.append(cell(i)));
  const desc = { I: 'I-frame (intra): a complete picture compressed on its own, like a JPEG (spatial redundancy only). Seeking and ABR switches start here; it is the biggest frame.', P: 'P-frame (predicted): stores only what changed since an earlier frame (temporal redundancy). Needs that frame first.', B: 'B-frame (bi-directional): predicted from a frame before AND a frame after it, so the later frame must be decoded first. Smallest frames, but they reorder decoding.' };
  const pick = (i) => {
    const refs = new Set(); const walk = (k) => F[k][1].forEach((r) => { if (!refs.has(r)) { refs.add(r); walk(r); } }); walk(i);
    root.querySelectorAll('.gop-f').forEach((b) => { const k = Number(b.dataset.i); b.classList.toggle('is-sel', k === i); b.classList.toggle('is-ref', refs.has(k)); });
    info.textContent = `Frame ${i + 1}: ${desc[F[i][0]]} ${refs.size ? `Needs frames ${[...refs].sort((a, b) => a - b).map((x) => x + 1).join(', ')} decoded first.` : 'Needs nothing else.'}`;
  };
  root.append(h('p', { class: 'fx-label' }, 'Display order (what you see)'), row, h('p', { class: 'fx-label' }, 'Decode order (what MediaCodec receives)'), drow, info);
}

/* ───────────── 12. Filterable table ───────────── */
function filter(root) {
  const table = root.querySelector('table'); if (!table) return;
  const rows = [...table.querySelectorAll('tbody tr')];
  const count = h('small', { class: 'ft-count' });
  const inp = h('input', { type: 'search', placeholder: root.dataset.placeholder || 'Filter…', 'aria-label': 'Filter table', oninput: () => {
    const q = inp.value.trim().toLowerCase(); let n = 0;
    rows.forEach((r) => { const on = !q || r.textContent.toLowerCase().includes(q); r.hidden = !on; if (on) n++; });
    count.textContent = q ? `${n} of ${rows.length}` : `${rows.length} rows`;
  } });
  count.textContent = `${rows.length} rows`;
  root.prepend(h('label', { class: 'rm-search ft-search' }, inp, count));
}

/* ───────────── 13. Persistent checklist ───────────── */
function checklist(root) {
  const id = root.dataset.id || 'list'; const key = `fox-academy:check:${id}`;
  let st = {}; try { st = JSON.parse(localStorage.getItem(key) || '{}'); } catch { /* ignore */ }
  const items = [...root.querySelectorAll('li')];
  const meter = h('p', { class: 'ck-meter' });
  const paint = () => { const n = items.filter((_, i) => st[i]).length; meter.textContent = `${n} of ${items.length} done`; };
  items.forEach((li, i) => {
    const cb = h('input', { type: 'checkbox', checked: !!st[i], onchange: (e) => { st[i] = e.target.checked; try { localStorage.setItem(key, JSON.stringify(st)); } catch { /* ignore */ } li.classList.toggle('is-done', e.target.checked); paint(); } });
    li.classList.toggle('is-done', !!st[i]);
    const text = h('span'); text.append(...li.childNodes); li.append(cb, text);
  });
  root.classList.add('is-js'); root.prepend(meter); paint();
}

const ALL = { steps, states, sink, abr, memory, annot, ads, live, retry, bitrate, gop, filter, checklist };
export function mountWidgets(scope = document) {
  scope.querySelectorAll('[data-fx]').forEach((el) => {
    const fn = ALL[el.dataset.fx]; if (!fn || el.dataset.fxOn) return;
    el.dataset.fxOn = '1';
    try { fn(el); } catch (e) { console.error('[fox widget]', el.dataset.fx, e); }
  });
  if (reduce()) document.documentElement.classList.add('fx-reduce');
}
