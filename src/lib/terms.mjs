// rehype plugin: in Fox academy lessons, wrap the first mention of each glossary
// term in the chapter with <button class="tdef" data-term="…">, so the
// reader can tap it for a plain-English definition (popover in lesson.js).
// The slugs used are written to frontmatter.terms for the page to embed.
import { readFileSync } from 'node:fs';
import { slug as slugify } from 'github-slugger';

const data = JSON.parse(readFileSync(new URL('../data/fox-glossary.json', import.meta.url), 'utf8'));
export const termSlug = (t) => slugify(t);

const exact = new Map(); // alias → slug (case-sensitive aliases)
const loose = new Map(); // lowercased alias → slug (case-insensitive aliases)
for (const g of data) {
  const s = termSlug(g.t);
  for (const a of g.m ?? [g.t]) (g.ci ? loose.set(a.toLowerCase(), s) : exact.set(a, s));
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const aliases = [...new Set([...exact.keys(), ...loose.keys()])].sort((a, b) => b.length - a.length);
const RE = new RegExp(`(?<![A-Za-z0-9_@#./-])(${aliases.map(esc).join('|')})(?![A-Za-z0-9_]|-[A-Za-z0-9])`, 'gi');

const SKIP = new Set(['code', 'pre', 'a', 'button', 'svg', 'script', 'style', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'kbd', 'sup', 'img', 'figure']);
const skipEl = (n) => SKIP.has(n.tagName) || n.properties?.dataFx !== undefined || [].concat(n.properties?.className ?? []).some((c) => c === 'ev' || c === 'tdef');

function lookup(word) {
  return exact.get(word) ?? loose.get(word.toLowerCase());
}

export function rehypeTerms() {
  return (tree, file) => {
    if (!/[\\/]content[\\/]fox[\\/]/.test(file.path ?? file.history?.[0] ?? '')) return;
    const seen = new Set();
    const used = new Set();

    const walkText = (node) => {
      if (!node.children) return;
      const out = []; let rawSkip = 0;
      for (const child of node.children) {
        if (child.type === 'raw') {
          // inline HTML in markdown arrives as raw tag strings: don't link inside <code>, <a>…
          if (/^<(code|a|pre|button|kbd|strong|b)[\s>]/i.test(child.value) && !/<\/(code|a|pre|button|kbd|strong|b)>\s*$/i.test(child.value)) rawSkip++;
          else if (/^<\/(code|a|pre|button|kbd|strong|b)>/i.test(child.value)) rawSkip = Math.max(0, rawSkip - 1);
          out.push(child); continue;
        }
        if (child.type === 'element') { if (!skipEl(child)) walkText(child); out.push(child); continue; }
        if (child.type !== 'text' || rawSkip) { out.push(child); continue; }
        const v = child.value; let last = 0; RE.lastIndex = 0; let m;
        while ((m = RE.exec(v))) {
          const s = lookup(m[1]);
          if (!s || seen.has(s)) continue;
          seen.add(s); used.add(s);
          if (m.index > last) out.push({ type: 'text', value: v.slice(last, m.index) });
          out.push({ type: 'element', tagName: 'button', properties: { type: 'button', className: ['tdef'], dataTerm: s, ariaHaspopup: 'dialog' }, children: [{ type: 'text', value: m[1] }] });
          last = m.index + m[1].length;
        }
        if (last === 0) out.push(child);
        else if (last < v.length) out.push({ type: 'text', value: v.slice(last) });
      }
      node.children = out;
    };

    for (const node of tree.children) {
      if (node.type !== 'element') continue;
      if (node.tagName === 'h2') continue; // first mention per chapter
      if (!skipEl(node)) walkText(node);
    }

    file.data.astro ??= {}; file.data.astro.frontmatter ??= {};
    file.data.astro.frontmatter.terms = [...used];
  };
}
