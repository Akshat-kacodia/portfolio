// Small, safe Markdown renderer for AI answers and notes (escapes all HTML first).
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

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
    let list = null; let para = []; let table = null; let quote = null;
    const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
    const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((x) => `<li>${inline(x)}</li>`).join('')}</${list.tag}>`); list = null; } };
    const cells = (row) => row.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    const flushTable = () => {
      if (!table) return;
      const rows = table.filter((r) => !/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(r));
      const hasHead = table.length > 1 && rows.length < table.length;
      const [head, ...body] = hasHead ? rows : [null, ...rows];
      out.push(`<div class="ask-table"><table>${head ? `<thead><tr>${cells(head).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      table = null;
    };
    const flushQuote = () => { if (quote) { out.push(`<blockquote>${inline(quote.join(' '))}</blockquote>`); quote = null; } };
    const flushAll = () => { flushPara(); flushList(); flushTable(); flushQuote(); };
    for (const raw of part.split('\n')) {
      const line = raw.trim();
      const ul = line.match(/^[-*•]\s+(.*)/); const ol = line.match(/^\d+[.)]\s+(.*)/); const h = line.match(/^#{1,6}\s+(.*)/);
      const bq = line.match(/^>\s?(.*)/);
      if (!line) { flushAll(); }
      else if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) { flushAll(); out.push('<hr>'); }
      else if (/^\|.*\|$/.test(line)) { flushPara(); flushList(); flushQuote(); (table ||= []).push(line); }
      else if (bq) { flushPara(); flushList(); flushTable(); (quote ||= []).push(bq[1]); }
      else if (ul || ol) {
        flushPara(); flushTable(); flushQuote();
        const tag = ul ? 'ul' : 'ol';
        if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
        list.items.push((ul || ol)[1]);
      } else if (h) { flushAll(); out.push(`<p class="ask-h">${inline(h[1])}</p>`); }
      else if (list && /^\s{2,}/.test(raw)) list.items[list.items.length - 1] += ' ' + line;
      else { flushList(); flushTable(); flushQuote(); para.push(line); }
    }
    flushAll();
  });
  return out.join('');
}

