// Windows / macOS / Linux switcher. Detects the visitor's system, remembers
// a manual choice, keeps tab blocks in sync, and rewrites shell commands in
// code blocks (bash → PowerShell on Windows). Git commands never change.
import { OS_LABEL, SHELL_LABEL, PROMPT, toOs } from './shell.js';

const KEY = 'git-academy:os';

function detect() {
  const p = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '').toLowerCase();
  if (p.includes('win')) return 'windows';
  if (p.includes('mac') || p.includes('iphone') || p.includes('ipad')) return 'mac';
  return 'linux';
}
export function getOs() { try { return localStorage.getItem(KEY) || detect(); } catch { return detect(); } }
export function setOs(os) {
  try { localStorage.setItem(KEY, os); } catch { /* storage unavailable */ }
  apply(os);
  dispatchEvent(new CustomEvent('git-os', { detail: os }));
}

const escHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// translate one bash line, keeping an aligned trailing comment
function lineFor(text, os) {
  const full = toOs(text, os); if (full !== text) return full;
  const m = text.match(/^(.*?\S)(\s{2,}#.*)$/);
  if (m) { const t = toOs(m[1], os); if (t !== m[1]) return t + m[2]; }
  return text;
}

function rewriteCode(os) {
  document.querySelectorAll('.prose pre[data-language]').forEach((pre) => {
    const lang = pre.dataset.language;
    if (!['bash', 'sh', 'shell', 'console'].includes(lang)) return;
    if (pre.textContent.startsWith('#!')) return;   // a script file, not something you type
    pre.dataset.shell = SHELL_LABEL[os];
    pre.querySelectorAll('.line').forEach((line) => {
      if (line.dataset.orig == null) { line.dataset.orig = line.innerHTML; line.dataset.text = line.textContent; }
      const text = line.dataset.text;
      if (lang === 'console') {
        if (!text.startsWith('$ ')) return;
        const cmd = text.slice(2);
        line.innerHTML = `<span class="os-prompt">${PROMPT[os]}</span> <span class="os-cmd">${escHtml(lineFor(cmd, os))}</span>`;
        return;
      }
      const t = lineFor(text, os);
      if (t === text) line.innerHTML = line.dataset.orig;
      else line.innerHTML = `<span class="os-cmd os-cmd--changed">${escHtml(t)}</span>`;
    });
  });
}

function apply(os) {
  document.querySelectorAll('[data-os-tabs]').forEach((block) => {
    const panes = [...block.querySelectorAll(':scope > .os-pane')];
    const active = panes.find((p) => p.dataset.os.split(' ').includes(os)) || panes[0];
    panes.forEach((p, i) => { p.hidden = p !== active; block.querySelectorAll('.os-tab')[i]?.setAttribute('aria-selected', String(p === active)); });
  });
  document.querySelectorAll('[data-os-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.osSet === os)));
  document.querySelectorAll('[data-os-name]').forEach((e) => { e.textContent = OS_LABEL[os]; });
  rewriteCode(os);
}

export function initOs() {
  document.querySelectorAll('[data-os-tabs]').forEach((block) => {
    const panes = [...block.querySelectorAll(':scope > .os-pane')];
    const bar = document.createElement('div'); bar.className = 'os-bar'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Operating system');
    panes.forEach((p) => {
      const names = p.dataset.os.split(' ');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'os-tab'; b.setAttribute('role', 'tab');
      b.textContent = names.map((n) => OS_LABEL[n] || n).join(' / ');
      b.addEventListener('click', () => { const cur = getOs(); setOs(names.includes(cur) ? cur : names[0]); });
      bar.appendChild(b);
    });
    block.prepend(bar);
  });
  document.querySelectorAll('[data-os-set]').forEach((b) => b.addEventListener('click', () => setOs(b.dataset.osSet)));
  apply(getOs());
}
