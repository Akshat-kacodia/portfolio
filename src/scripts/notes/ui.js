// Shared pieces for the notes panel (lessons) and the notes page.
import * as store from './store.js';
import { md } from '../ask/md.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export const FLASH_KEY = 'notes:flash';

export function card(n, { showSource = true, label = null } = {}) {
  const href = store.sourceHref(n);
  const src = label ?? store.sourceLabel(n);
  const quote = n.quote
    ? n.code ? `<pre class="nt-quote nt-quote--code"><code>${esc(n.quote)}</code></pre>` : `<blockquote class="nt-quote">${esc(n.quote).replace(/\n/g, '<br>')}</blockquote>`
    : '';
  return `<article class="nt-card${n.kind === 'ai' ? ' nt-card--ai' : ''}" data-id="${esc(n.id)}">
    ${n.kind === 'ai' ? `<p class="nt-kind">AI answer${n.question ? `: <span>${esc(n.question)}</span>` : ''}</p>` : ''}
    ${quote}
    ${n.text ? `<div class="nt-text">${md(n.text)}</div>` : ''}
    <footer class="nt-meta">
      ${showSource && src ? `<a class="nt-src" href="${esc(href)}" data-flash="${esc(n.id)}" title="Open this part of the guide">${esc(src)}</a>` : showSource && !src ? '<span class="nt-src nt-src--own">My own note</span>' : ''}
      <span class="nt-row"><time datetime="${new Date(n.created).toISOString()}">${fmt(n.created)}</time>
        <span class="nt-actions">
          <button type="button" data-edit>Edit</button><button type="button" data-copy>Copy</button><button type="button" data-del>Delete</button>
        </span></span>
    </footer>
  </article>`;
}

export function noteAsText(n) {
  const src = store.sourceLabel(n);
  return [n.kind === 'ai' && n.question ? `Q: ${n.question}` : '', n.quote, n.text, src ? `(${src})` : ''].filter(Boolean).join('\n\n');
}

let toastEl; let toastTimer;
export function toast(msg, action) {
  if (!toastEl) {
    toastEl = document.createElement('div'); toastEl.className = 'nt-toast'; toastEl.setAttribute('role', 'status');
    document.body.append(toastEl);
  }
  toastEl.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) toastEl.querySelector('button').onclick = () => { action.run(); hide(); };
  toastEl.classList.add('is-on');
  clearTimeout(toastTimer); toastTimer = setTimeout(hide, action ? 6000 : 2600);
  function hide() { toastEl.classList.remove('is-on'); }
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;opacity:0'; document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove(); return ok;
  }
}

// Edit / Copy / Delete / open-source on any list of cards.
export function bindCards(root) {
  root.addEventListener('click', async (e) => {
    const cardEl = e.target.closest('.nt-card'); if (!cardEl) return;
    const id = cardEl.dataset.id;
    const n = store.all().find((x) => x.id === id); if (!n) return;
    if (e.target.closest('[data-flash]')) { try { sessionStorage.setItem(FLASH_KEY, id); } catch {} return; }
    if (e.target.closest('[data-copy]')) {
      const b = e.target.closest('[data-copy]');
      if (await copyText(noteAsText(n))) { b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1300); }
    } else if (e.target.closest('[data-del]')) {
      const gone = store.remove(id);
      if (gone) toast('Note deleted.', { label: 'Undo', run: () => store.restore(gone) });
    } else if (e.target.closest('[data-edit]')) {
      if (cardEl.querySelector('.nt-edit')) return;
      const box = document.createElement('div'); box.className = 'nt-edit';
      box.innerHTML = `<textarea rows="4" aria-label="Edit note" placeholder="Your note">${esc(n.text)}</textarea>
        <div class="nt-btns"><button type="button" class="nt-btn nt-btn--primary" data-save>Save</button><button type="button" class="nt-btn" data-cancel>Cancel</button></div>`;
      const text = cardEl.querySelector('.nt-text');
      if (text) text.replaceWith(box); else cardEl.querySelector('.nt-meta').before(box);
      const ta = box.querySelector('textarea'); grow(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
      ta.addEventListener('input', () => grow(ta));
      const done = (saveIt) => {
        if (saveIt) {
          const v = ta.value.trim();
          if (!v && !n.quote) { toast('A note needs some text, or delete it instead.'); return; }
          store.update(id, { text: v });   // re-renders through notes:change
        } else dispatchEvent(new CustomEvent('notes:change'));   // just re-render
      };
      box.querySelector('[data-save]').onclick = () => done(true);
      box.querySelector('[data-cancel]').onclick = () => done(false);
      ta.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); done(true); }
        if (ev.key === 'Escape') { ev.stopPropagation(); done(false); }
      });
    }
  });
}

export function grow(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 320) + 'px'; }

// The "new note" form. `source` is what the note will be linked to (or null for a free note).
export function composer({ quote = '', code = false, question = '', text = '', kind = 'manual', source = null, allowUnlink = false, onDone }) {
  const f = document.createElement('form');
  f.className = 'nt-compose';
  const srcLabel = source ? store.sourceLabel(source) : '';
  f.innerHTML = `
    <p class="nt-compose__title">${kind === 'quote' ? 'Save this to your notes' : kind === 'ai' ? 'Save this answer to your notes' : 'New note'}</p>
    ${quote ? (code ? `<pre class="nt-quote nt-quote--code"><code>${esc(quote)}</code></pre>` : `<blockquote class="nt-quote">${esc(quote.length > 600 ? quote.slice(0, 600) + '…' : quote).replace(/\n/g, '<br>')}</blockquote>`) : ''}
    <textarea rows="${kind === 'manual' ? 5 : 3}" aria-label="Your note" placeholder="${kind === 'manual' ? 'Write your note… (Markdown works: **bold**, `code`, - lists)' : 'Add your own words (optional): why it matters, an example, a question…'}">${esc(text)}</textarea>
    ${srcLabel ? `<label class="nt-from">${allowUnlink ? '<input type="checkbox" checked data-link> ' : ''}<span>From: ${esc(srcLabel)}</span></label>` : ''}
    <div class="nt-btns"><button type="submit" class="nt-btn nt-btn--primary">Save note</button><button type="button" class="nt-btn" data-cancel>Cancel</button><span class="nt-hint">Ctrl + Enter to save</span></div>`;
  const ta = f.querySelector('textarea');
  ta.addEventListener('input', () => grow(ta));
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); f.requestSubmit(); }
    if (e.key === 'Escape') { e.stopPropagation(); onDone?.(null); }
  });
  f.querySelector('[data-cancel]').onclick = () => onDone?.(null);
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = ta.value.trim();
    if (!t && !quote) { ta.focus(); ta.classList.add('is-error'); setTimeout(() => ta.classList.remove('is-error'), 900); return; }
    const linked = source && (!allowUnlink || f.querySelector('[data-link]')?.checked);
    const note = store.add({ kind, quote, code, question, text: t, ...(linked ? source : {}) });
    if (!note) { toast("Couldn't save: this browser's storage is full or blocked."); return; }
    onDone?.(note);
  });
  setTimeout(() => ta.focus(), 30);
  return f;
}
