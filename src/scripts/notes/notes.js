// Notes on lesson pages: the "Notes" panel, saving selected text with its source,
// and highlighting the passages you've noted.
import * as store from './store.js';
import { card, bindCards, composer, toast, FLASH_KEY } from './ui.js';
import { dock, panelOpened, panelClosed, onOtherPanel } from '../study-dock.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function initNotes({ course }) {
  const prose = document.querySelector('[data-prose]');
  if (!prose || document.querySelector('.nt-panel')) return null;
  const chapter = (document.querySelector('article h1')?.textContent || document.title).replace(/\s+/g, ' ').trim();
  const num = Number((document.querySelector('.ls__crumbs')?.textContent.match(/Chapter\s+(\d+)/) || [])[1]) || null;
  const path = location.pathname.replace(/\.html$/, '');
  const here = (n) => n.course === course && n.path === path;

  // ---------- where in the chapter ----------
  const headings = () => [...prose.querySelectorAll('h2[id]')];
  function headingFor(node) {
    let h = null;
    for (const x of headings()) if (x === node || x.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) h = x;
    return h;
  }
  function headingAtViewport() {
    let h = null;
    for (const x of headings()) if (x.getBoundingClientRect().top < 160) h = x;
    return h;
  }
  const source = (h) => ({ course, chapter, chapterNum: num, path, section: h ? h.textContent.replace(/\s+/g, ' ').trim() : '', anchor: h ? h.id : '' });

  // ---------- panel ----------
  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'nt-fab study-fab';
  fab.setAttribute('aria-label', 'My notes');
  fab.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M9 12h6M9 16h4"/></svg><span>Notes</span><b class="nt-count" hidden></b>`;
  dock().prepend(fab);

  const panel = document.createElement('section');
  panel.className = 'nt-panel study-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'My notes');
  panel.hidden = true;
  panel.innerHTML = `
    <header class="nt-panel__head">
      <div><p class="nt-panel__title">My notes</p><p class="nt-panel__sub" data-sub></p></div>
      <button type="button" class="nt-x" data-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <div class="nt-tools">
      <div class="nt-seg" role="group" aria-label="Show">
        <button type="button" data-scope="chapter" aria-pressed="true">This chapter</button><button type="button" data-scope="all" aria-pressed="false">All notes</button>
      </div>
      <button type="button" class="nt-btn nt-btn--primary nt-new" data-new><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>New note</button>
    </div>
    <div class="nt-panel__body">
      <div data-compose></div>
      <div class="nt-list" data-list aria-live="polite"></div>
    </div>
    <footer class="nt-panel__foot"><a href="/learn/notes">Open all notes</a><span>Saved in this browser only. Export them from the notes page.</span></footer>`;
  document.body.append(panel);
  const $ = (s) => panel.querySelector(s);
  const list = $('[data-list]'); const composeBox = $('[data-compose]');
  let scope = 'chapter';
  bindCards(list);

  function render() {
    const notes = store.all();
    const mine = notes.filter(here);
    const count = fab.querySelector('.nt-count');
    count.hidden = !mine.length; count.textContent = mine.length;
    $('[data-sub]').textContent = `${mine.length} in this chapter · ${notes.length} in total`;
    const shown = scope === 'chapter' ? mine.sort((a, b) => a.created - b.created) : notes.slice().sort((a, b) => b.created - a.created);
    list.innerHTML = shown.length
      ? shown.map((n) => card(n, scope === 'all' ? {} : { showSource: !!n.section, label: n.section })).join('')
      : `<div class="nt-empty"><p><strong>${scope === 'chapter' ? 'No notes from this chapter yet.' : 'No notes yet.'}</strong></p><p>Select any text in the lesson and choose <em>Add to notes</em>, or write your own with <em>New note</em>. Each note remembers which guide, chapter and section it came from.</p></div>`;
    paintMarks();
  }
  panel.querySelectorAll('[data-scope]').forEach((b) => b.addEventListener('click', () => {
    scope = b.dataset.scope;
    panel.querySelectorAll('[data-scope]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  }));

  function open() {
    render();
    panel.hidden = false; panelOpened('notes');
    requestAnimationFrame(() => panel.classList.add('is-open'));
  }
  function close(quiet) {
    panel.classList.remove('is-open'); panelClosed();
    composeBox.innerHTML = '';
    setTimeout(() => { if (!panel.classList.contains('is-open')) panel.hidden = true; }, 260);
    if (quiet !== true) fab.focus({ preventScroll: true });
  }
  onOtherPanel('notes', () => { if (panel.classList.contains('is-open')) close(true); });
  fab.addEventListener('click', () => (panel.classList.contains('is-open') ? close() : open()));
  $('[data-close]').addEventListener('click', close);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  function showComposer(opts) {
    if (!panel.classList.contains('is-open')) open();
    composeBox.innerHTML = '';
    composeBox.append(composer({
      ...opts,
      onDone: (note) => {
        composeBox.innerHTML = '';
        if (note) {
          toast('Saved to your notes.');
          if (scope === 'all' || here(note) || !note.course) render();
        }
      },
    }));
    composeBox.scrollIntoView({ block: 'nearest' });
  }
  $('[data-new]').addEventListener('click', () => showComposer({ kind: 'manual', source: source(headingAtViewport()), allowUnlink: true }));

  // ---------- highlights: passages you've noted, and the one you came back for ----------
  let index = null;
  function textIndex() {
    // Map a whitespace-collapsed copy of the lesson text back to DOM positions.
    const map = []; let str = ''; let space = true;
    const walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest('script, style, .CodeMirror, .executable-fragment-wrapper, .kt-ex') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.data;
      for (let i = 0; i < t.length; i++) {
        const ws = /\s/.test(t[i]);
        if (ws && space) continue;
        str += ws ? ' ' : t[i]; map.push([n, i]); space = ws;
      }
    }
    return { str: str.toLowerCase(), map };
  }
  function rangeOf(quote) {
    if (!quote) return null;
    index ||= textIndex();
    const q = quote.replace(/\s+/g, ' ').trim().toLowerCase();
    if (q.length < 3) return null;
    let at = index.str.indexOf(q); let len = q.length;
    if (at < 0 && q.length > 80) { at = index.str.indexOf(q.slice(0, 80)); len = 80; }   // edited lesson: match the start
    if (at < 0) return null;
    const [sn, so] = index.map[at]; const [en, eo] = index.map[Math.min(at + len - 1, index.map.length - 1)];
    const r = document.createRange(); r.setStart(sn, so); r.setEnd(en, eo + 1);
    return r;
  }
  const canMark = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';
  function paintMarks() {
    if (!canMark) return;
    index = null;   // lesson text can change (editors mount lazily), so re-read it
    const ranges = store.all().filter((n) => here(n) && n.quote && !n.code).map((n) => rangeOf(n.quote)).filter(Boolean);
    CSS.highlights.set('study-notes', new Highlight(...ranges));
  }
  function flash() {
    let id = null; try { id = sessionStorage.getItem(FLASH_KEY); sessionStorage.removeItem(FLASH_KEY); } catch {}
    const n = id && store.all().find((x) => x.id === id);
    if (!n || !here(n)) return;
    index = null;
    const r = rangeOf(n.quote);
    if (!r) return;
    const el = r.startContainer.parentElement;
    setTimeout(() => {
      el.scrollIntoView({ block: 'center' });
      if (canMark) { CSS.highlights.set('study-flash', new Highlight(r)); setTimeout(() => CSS.highlights.delete('study-flash'), 2600); }
    }, 300);
  }
  addEventListener('load', () => { index = null; paintMarks(); flash(); });
  if (document.readyState === 'complete') flash();

  store.onChange(render);
  render();

  // ---------- API used by the selection toolbar and the AI panel ----------
  return {
    fromSelection({ text, node }) {
      const inCode = !!node.closest?.('pre');
      showComposer({ kind: 'quote', quote: text.trim(), code: inCode, source: source(headingFor(node)) });
    },
    saveAnswer({ question, selection, answer, heading }) {
      const note = store.add({ kind: 'ai', question, quote: selection || '', code: false, text: answer, ...source(heading || headingAtViewport()) });
      if (note) toast('Answer saved to your notes.', { label: 'View', run: open });
      else toast("Couldn't save: this browser's storage is full or blocked.");
      return note;
    },
    open,
  };
}
