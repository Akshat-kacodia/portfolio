// Study helper for the guide lessons.
// Select text in a lesson → "Copy" or "Ask AI". Or use the "Ask AI" button for the current section.
// Answers come from /api/ask (a Vercel Function, see api/ask.js). When the helper can't answer
// (off-topic, daily limit, not set up, offline) it offers ChatGPT and Claude with the question prefilled.

const ENDPOINT = '/api/ask';
const DAILY = 20;                       // per browser per day; the server has its own cap
const KEY = 'ask-bot:v1';
const COURSE_NAMES = { git: 'Git & GitHub', kotlin: 'Kotlin', fox: 'Android media playback (Media3/ExoPlayer)' };
const SKIP = '.CodeMirror, .executable-fragment-wrapper, .kt-ex, .git-live, input, textarea, [contenteditable], .ask-panel, .ask-pop';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => new Date().toISOString().slice(0, 10);

function usage() {
  try { const u = JSON.parse(localStorage.getItem(KEY) || '{}'); return u.day === today() ? u.n || 0 : 0; } catch { return 0; }
}
function bump() {
  try { localStorage.setItem(KEY, JSON.stringify({ day: today(), n: usage() + 1 })); } catch {}
}

// Small, safe Markdown: code fences, inline code, bold, italics, links, lists, paragraphs.
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}
export function md(src) {
  const out = [];
  const parts = String(src).split(/```/);
  parts.forEach((part, i) => {
    if (i % 2) {
      const nl = part.indexOf('\n');
      const lang = nl > -1 ? part.slice(0, nl).trim() : '';
      const code = nl > -1 ? part.slice(nl + 1) : part;
      out.push(`<pre class="ask-code"${lang ? ` data-lang="${esc(lang)}"` : ''}><code>${esc(code.replace(/\n$/, ''))}</code></pre>`);
      return;
    }
    let list = null; let para = [];
    const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
    const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((x) => `<li>${inline(x)}</li>`).join('')}</${list.tag}>`); list = null; } };
    for (const raw of part.split('\n')) {
      const line = raw.trim();
      const ul = line.match(/^[-*•]\s+(.*)/); const ol = line.match(/^\d+[.)]\s+(.*)/); const h = line.match(/^#{1,6}\s+(.*)/);
      if (!line) { flushPara(); flushList(); }
      else if (ul || ol) {
        flushPara();
        const tag = ul ? 'ul' : 'ol';
        if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
        list.items.push((ul || ol)[1]);
      } else if (h) { flushPara(); flushList(); out.push(`<p class="ask-h">${inline(h[1])}</p>`); }
      else if (list && /^\s{2,}/.test(raw)) list.items[list.items.length - 1] += ' ' + line;
      else { flushList(); para.push(line); }
    }
    flushPara(); flushList();
  });
  return out.join('');
}

export function fallbackPrompt({ course, chapter, selection, question }) {
  let sel = selection ? selection.replace(/\s+/g, ' ').trim() : '';
  if (sel.length > 900) sel = sel.slice(0, 900) + '…';
  return [
    `I'm learning ${COURSE_NAMES[course] || 'a technical topic'} from a guide, chapter "${chapter}".`,
    sel ? `The guide says: "${sel}"` : '',
    `My question: ${question}`,
  ].filter(Boolean).join('\n\n');
}

export function initAsk({ course }) {
  const prose = document.querySelector('[data-prose]');
  if (!prose || document.querySelector('.ask-panel')) return;
  const chapter = (document.querySelector('article h1')?.textContent || document.title).trim();
  const headings = () => [...prose.querySelectorAll('h2')];

  // ---------- context: which section is this about? ----------
  function sectionFor(node) {
    const hs = headings();
    let h = null;
    for (const x of hs) if (x === node || x.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) h = x;
    return h;
  }
  function sectionAtViewport() {
    let h = null;
    for (const x of headings()) if (x.getBoundingClientRect().top < 160) h = x;
    return h;
  }
  function sectionText(h) {
    const r = document.createRange();
    const hs = headings();
    if (h) r.setStartBefore(h); else r.setStart(prose, 0);
    const next = h ? hs[hs.indexOf(h) + 1] : hs[0];
    if (next) r.setEndBefore(next); else r.setEnd(prose, prose.childNodes.length);
    const frag = r.cloneContents();
    frag.querySelectorAll('script, style, svg, button, .ask-pop').forEach((n) => n.remove());
    return frag.textContent.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, 7000);
  }
  const headingText = (h) => (h ? h.textContent.replace(/\s+/g, ' ').trim() : '');

  // ---------- selection popover ----------
  const pop = document.createElement('div');
  pop.className = 'ask-pop';
  pop.setAttribute('role', 'toolbar');
  pop.setAttribute('aria-label', 'Selected text');
  pop.hidden = true;
  pop.innerHTML = `
    <button type="button" data-a="copy"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg><span>Copy</span></button>
    <button type="button" data-a="ask" class="is-ask"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg><span>Ask AI</span></button>`;
  document.body.append(pop);
  let picked = null; // { text, node }

  const coarse = matchMedia('(pointer: coarse)').matches;
  function place() {
    const sel = getSelection();
    if (!picked || !sel.rangeCount) return;
    const rects = sel.getRangeAt(0).getClientRects();
    if (!rects.length) return;
    const first = rects[0]; const last = rects[rects.length - 1];
    const w = pop.offsetWidth; const hgt = pop.offsetHeight;
    // Touch devices show their own menu above the selection, so go below it there.
    const below = coarse || first.top < hgt + 70;
    const anchor = below ? last : first;
    let x = anchor.left + anchor.width / 2 - w / 2;
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    const y = below ? last.bottom + 10 : first.top - hgt - 10;
    pop.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    pop.classList.toggle('is-below', below);
  }
  function hidePop() { pop.hidden = true; picked = null; }
  function check() {
    const sel = getSelection();
    const text = sel && !sel.isCollapsed ? sel.toString().trim() : '';
    if (!text || text.length < 2) return hidePop();
    const range = sel.getRangeAt(0);
    const node = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    if (!prose.contains(node) || node.closest(SKIP)) return hidePop();
    picked = { text: text.slice(0, 2500), node };
    const copyBtn = pop.querySelector('[data-a="copy"] span');
    copyBtn.textContent = 'Copy';
    pop.hidden = false;
    place();
  }
  let t;
  document.addEventListener('selectionchange', () => { clearTimeout(t); t = setTimeout(check, coarse ? 450 : 180); });
  addEventListener('scroll', () => { if (!pop.hidden) place(); }, { passive: true });
  addEventListener('resize', () => { if (!pop.hidden) place(); });
  pop.addEventListener('mousedown', (e) => e.preventDefault()); // keep the selection when clicking

  async function copy(text, label) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      ta.style.cssText = 'position:fixed;opacity:0'; document.body.append(ta); ta.select();
      try { document.execCommand('copy'); } catch {}
      ta.remove();
    }
    if (label) { label.textContent = 'Copied'; setTimeout(() => { label.textContent = label.dataset.text || 'Copy'; }, 1400); }
  }
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !picked) return;
    if (b.dataset.a === 'copy') copy(picked.text, b.querySelector('span'));
    else { const p = picked; hidePop(); getSelection().removeAllRanges(); open({ selection: p.text, heading: sectionFor(p.node) }); }
  });

  // ---------- panel ----------
  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'ask-fab';
  launcher.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg><span>Ask AI</span>`;
  launcher.setAttribute('aria-label', 'Ask AI about this chapter');
  document.body.append(launcher);

  const panel = document.createElement('section');
  panel.className = 'ask-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Ask AI about this chapter');
  panel.hidden = true;
  panel.innerHTML = `
    <header class="ask-panel__head">
      <div><p class="ask-panel__title">Ask about this chapter</p><p class="ask-panel__sub">${esc(chapter)}</p></div>
      <button type="button" class="ask-x" data-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <div class="ask-panel__body" data-log aria-live="polite"></div>
    <form class="ask-panel__form" data-form>
      <div class="ask-quote" data-quote hidden><span data-quote-text></span><button type="button" data-unquote aria-label="Remove the selected text">Remove</button></div>
      <div class="ask-chips" data-chips hidden>
        <button type="button">Explain this simply</button><button type="button">Give me an example</button><button type="button">Why does this matter?</button>
      </div>
      <div class="ask-row">
        <textarea data-input rows="1" maxlength="800" placeholder="Ask a question about this chapter…" aria-label="Your question"></textarea>
        <button type="submit" class="ask-send" data-send aria-label="Send question"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
      </div>
      <p class="ask-note"><span>AI answers can be wrong; check them against the guide.</span> <span data-left></span></p>
    </form>`;
  document.body.append(panel);
  const $ = (s) => panel.querySelector(s);
  const log = $('[data-log]'); const input = $('[data-input]'); const quote = $('[data-quote]'); const chips = $('[data-chips]');
  const history = [];
  let ctx = { selection: '', heading: null };
  let busy = false;

  function updateLeft() {
    const left = Math.max(0, DAILY - usage());
    $('[data-left]').textContent = `${left} question${left === 1 ? '' : 's'} left today.`;
  }
  function setQuote(text) {
    ctx.selection = text || '';
    quote.hidden = !text; chips.hidden = !text;
    $('[data-quote-text]').textContent = text ? (text.length > 220 ? text.slice(0, 220) + '…' : text) : '';
  }
  function empty() {
    if (log.children.length) return;
    log.innerHTML = `<div class="ask-empty"><p><strong>Stuck on something?</strong> Ask about this chapter in your own words, or select any text in the lesson and choose <em>Ask AI</em>.</p><p>The helper reads the section you're on, so questions like "what does this mean?" work.</p></div>`;
  }
  function open({ selection = '', heading = null } = {}) {
    ctx.heading = heading || sectionAtViewport();
    setQuote(selection);
    updateLeft(); empty();
    panel.hidden = false; document.documentElement.classList.add('ask-open');
    requestAnimationFrame(() => panel.classList.add('is-open'));
    setTimeout(() => input.focus(), 60);
  }
  function close() {
    panel.classList.remove('is-open'); document.documentElement.classList.remove('ask-open');
    setTimeout(() => { if (!panel.classList.contains('is-open')) panel.hidden = true; }, 260);
    launcher.focus({ preventScroll: true });
  }
  launcher.addEventListener('click', () => (panel.hidden ? open() : close()));
  $('[data-close]').addEventListener('click', close);
  $('[data-unquote]').addEventListener('click', () => { setQuote(''); input.focus(); });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  chips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) send(b.textContent); });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 140) + 'px'; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('[data-form]').requestSubmit(); } });
  $('[data-form]').addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });

  function bubble(cls, html) {
    log.querySelector('.ask-empty')?.remove();
    const d = document.createElement('div'); d.className = `ask-msg ${cls}`; d.innerHTML = html; log.append(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }
  const REASONS = {
    out_of_scope: ['That one is outside what I can answer here.', 'I only answer questions about this guide and its topic. A general assistant can take it from here:'],
    limit: ["You've reached today's question limit.", 'It resets tomorrow. Until then, you can ask a general assistant (your question is filled in for you):'],
    not_configured: ["The helper isn't switched on for this site yet.", 'You can ask a general assistant instead (your question is filled in for you):'],
    unavailable: ["The helper can't answer right now.", 'Try again in a minute, or ask a general assistant (your question is filled in for you):'],
    offline: ["You seem to be offline.", 'Reconnect and try again. Your question is ready for a general assistant too:'],
    too_long: ['That question is a bit long for me.', 'Shorten it to a sentence or two, or ask a general assistant:'],
  };
  function fallback(reason, question, selection) {
    const [title, text] = REASONS[reason] || REASONS.unavailable;
    const prompt = fallbackPrompt({ course, chapter, selection, question });
    const q = encodeURIComponent(prompt);
    const d = bubble('is-bot is-fallback', `
      <p class="ask-fb__title">${esc(title)}</p><p>${esc(text)}</p>
      <div class="ask-fb__links">
        <a href="https://chatgpt.com/?q=${q}" target="_blank" rel="noopener">Ask ChatGPT</a>
        <a href="https://claude.ai/new?q=${q}" target="_blank" rel="noopener">Ask Claude</a>
        <button type="button" data-copyq>Copy question</button>
      </div>`);
    const b = d.querySelector('[data-copyq]'); b.dataset.text = 'Copy question';
    b.addEventListener('click', () => copy(prompt, b));
  }

  async function send(raw) {
    const question = String(raw || '').trim();
    if (!question || busy) return;
    const selection = ctx.selection;
    bubble('is-user', `${selection ? `<blockquote>${esc(selection.length > 160 ? selection.slice(0, 160) + '…' : selection)}</blockquote>` : ''}<p>${esc(question)}</p>`);
    input.value = ''; input.style.height = 'auto';
    setQuote('');
    if (usage() >= DAILY) { updateLeft(); fallback('limit', question, selection); return; }
    if (question.length > 800) { fallback('too_long', question, selection); return; }
    busy = true; $('[data-send]').disabled = true;
    const wait = bubble('is-bot is-wait', '<span class="ask-dots" aria-label="Thinking"><i></i><i></i><i></i></span>');
    let res = null; let reason = null;
    try {
      const r = await fetch(ENDPOINT, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ course, chapter, section: headingText(ctx.heading), text: sectionText(ctx.heading), selection, question, history: history.slice(-4) }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.answer) res = j.answer;
      else reason = j.error || (r.status === 429 ? 'limit' : r.status === 404 || r.status === 405 ? 'not_configured' : 'unavailable');
    } catch { reason = navigator.onLine === false ? 'offline' : 'unavailable'; }
    wait.remove();
    busy = false; $('[data-send]').disabled = false;
    if (res) {
      bump(); updateLeft();
      bubble('is-bot', md(res));
      history.push({ role: 'user', text: selection ? `About: "${selection.slice(0, 300)}"\n${question}` : question }, { role: 'assistant', text: res });
    } else {
      if (reason === 'out_of_scope') { bump(); updateLeft(); }
      fallback(reason, question, selection);
    }
  }
}
