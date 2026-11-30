// Build-time diagrams for the Fox Playback Academy.
// A ```dg code fence in Markdown becomes an inline SVG, so diagrams are real
// markup (crisp, searchable, theme-aware) without hand-writing SVG.
//
// Syntax, one statement per line ("#" starts a comment):
//   canvas 760 320                       size of the drawing
//   title "Accessible name"               read by screen readers
//   class seq                             extra classes on the <svg> (seq = larger labels)
//   caption "Text under the figure"
//   zone id x y w h "Label" [cls]         dashed region (e.g. trusted world)
//   box  id x y w h "Title" ["Sub"] [cls] node; \n in strings breaks lines
//   lane id x "Label" [cls]               sequence-diagram lifeline
//   arrow a b ["label"] [cls] [dash] [from=r|l|t|b] [to=r|l|t|b] [fs=px] [ts=px] [mx=x] [my=y] [lx=dx] [ly=dy] [both] [k=id]
//   msg  id a b y ["label"] [cls] [dash]  horizontal message between lanes
//   text id x y "String" [cls]            free text (cls: h, s, c, r, g, a, b, m)
//   line x1 y1 x2 y2 [cls] [dash]
// Colour classes: g (green), b (sky), a (amber), r (red), m (muted), w (white), p (violet)
// Every drawn element carries data-k="id" so the lesson stepper can highlight it.

const COLORS = ['g', 'b', 'a', 'r', 'm', 'w', 'p'];
let uid = 0;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function tokenize(line) {
  const out = []; let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (c === '"') {
      let j = i + 1, s = '';
      while (j < line.length && line[j] !== '"') { if (line[j] === '\\' && line[j + 1] === '"') { s += '"'; j += 2; continue; } s += line[j++]; }
      out.push({ str: s.replace(/\\n/g, '\n') }); i = j + 1; continue;
    }
    let j = i; while (j < line.length && line[j] !== ' ' && line[j] !== '\t') j++;
    out.push(line.slice(i, j)); i = j;
  }
  return out;
}

function split(tokens) {
  const strs = [], words = [], opts = {};
  for (const t of tokens) {
    if (typeof t === 'object') strs.push(t.str);
    else if (t.includes('=')) { const [k, v] = t.split('='); opts[k] = v; }
    else words.push(t);
  }
  return { strs, words, opts };
}

function lines(text, x, y, cls, lh, anchor = 'middle') {
  const parts = String(text).split('\n');
  const y0 = y - ((parts.length - 1) * lh) / 2;
  return `<text class="${cls}" x="${x}" y="${y0}" text-anchor="${anchor}" dominant-baseline="central">${parts.map((p, i) => `<tspan x="${x}" ${i ? `dy="${lh}"` : ''}>${esc(p)}</tspan>`).join('')}</text>`;
}

function colorOf(words) { return words.find((w) => COLORS.includes(w)) || ''; }

export function renderDiagram(src) {
  const id = `dg${++uid}`;
  let W = 760, H = 320, title = '', caption = '', klass = '';
  const boxes = {}, lanes = {}, body = [], over = [];
  const stmts = src.split('\n').map((l) => l.replace(/^\s+|\s+$/g, '')).filter((l) => l && !l.startsWith('#'));

  for (const raw of stmts) {
    const toks = tokenize(raw); const kind = toks.shift();
    const { strs, words, opts } = split(toks);
    const n = (i) => Number(words[i]);
    if (kind === 'canvas') { W = n(0); H = n(1); }
    else if (kind === 'title') title = strs[0] || '';
    else if (kind === 'caption') caption = strs[0] || '';
    else if (kind === 'class') klass = words.join(' ');
    else if (kind === 'zone') {
      const [k] = words; const x = n(1), y = n(2), w = n(3), h = n(4); const c = colorOf(words.slice(5));
      body.push(`<g class="dg-zone ${c}" data-k="${k}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>${strs[0] ? `<text class="dg-zl" x="${x + 12}" y="${y + 16}">${esc(strs[0])}</text>` : ''}</g>`);
    } else if (kind === 'box') {
      const [k] = words; const x = n(1), y = n(2), w = n(3), h = n(4); const rest = words.slice(5); const c = colorOf(rest);
      boxes[k] = { x, y, w, h };
      const [t1, t2] = strs; const cx = x + w / 2, cy = y + h / 2;
      let txt;
      if (t2) {
        const n1 = t1.split('\n').length, n2 = t2.split('\n').length; const total = n1 * 15 + n2 * 13 + 2;
        const top = cy - total / 2;
        txt = lines(t1, cx, top + (n1 * 15) / 2, 'dg-t', 15) + lines(t2, cx, top + n1 * 15 + 2 + (n2 * 13) / 2, 'dg-s', 13);
      } else txt = lines(t1 || '', cx, cy, 'dg-t', 15);
      body.push(`<g class="dg-box ${c}${rest.includes('pill') ? ' pill' : ''}${rest.includes('ghost') ? ' ghost' : ''}" data-k="${k}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rest.includes('pill') ? h / 2 : 10}"/>${txt}</g>`);
    } else if (kind === 'lane') {
      const [k] = words; const x = n(1); const c = colorOf(words.slice(2)); const w = Number(opts.w || 118);
      lanes[k] = x; boxes[k] = { x: x - w / 2, y: 8, w, h: 40 };
      body.push(`<g class="dg-lane ${c}" data-k="${k}"><line x1="${x}" y1="48" x2="${x}" y2="${H - 8}"/><rect x="${x - w / 2}" y="8" width="${w}" height="40" rx="10"/>${lines(strs[0] || k, x, 28, 'dg-t', 14)}</g>`);
    } else if (kind === 'arrow' || kind === 'msg') {
      let a, b, k, y;
      if (kind === 'msg') { [k, a, b] = words; y = n(3); } else { [a, b] = words; k = opts.k || `${a}-${b}`; }
      const c = colorOf(words.slice(kind === 'msg' ? 4 : 2)) || 'm';
      const dash = words.includes('dash'); const both = words.includes('both');
      let d, lx, ly, beside = false; // side: label sits beside a vertical segment, left-aligned
      if (kind === 'msg') {
        const x1 = lanes[a], x2 = lanes[b];
        if (x1 === undefined || x2 === undefined) throw new Error(`dg: unknown lane in "${raw}"`);
        if (a === b) { d = `M${x1},${y} h34 v18 h-30`; lx = x1 + 40; ly = y + 9; }
        else { const s = x2 > x1 ? 1 : -1; d = `M${x1 + s * 4},${y} L${x2 - s * 6},${y}`; lx = (x1 + x2) / 2; ly = y - 12; }
      } else {
        const A = boxes[a], B = boxes[b];
        if (!A || !B) throw new Error(`dg: unknown box in "${raw}"`);
        const side = (bx, s) => ({ r: [bx.x + bx.w, bx.y + bx.h / 2], l: [bx.x, bx.y + bx.h / 2], t: [bx.x + bx.w / 2, bx.y], b: [bx.x + bx.w / 2, bx.y + bx.h] }[s]);
        let fs = opts.from, ts = opts.to;
        if (!fs || !ts) {
          const horiz = A.x + A.w <= B.x || B.x + B.w <= A.x;
          if (horiz) { const right = B.x >= A.x + A.w; fs = fs || (right ? 'r' : 'l'); ts = ts || (right ? 'l' : 'r'); }
          else { const down = B.y >= A.y + A.h; fs = fs || (down ? 'b' : 't'); ts = ts || (down ? 't' : 'b'); }
        }
        let [x1, y1] = side(A, fs); let [x2, y2] = side(B, ts);
        // optional shifts along the side: fs=/ts= move the anchor (px)
        const sh = (side, v, pt) => { if (!v) return pt; return side === 'r' || side === 'l' ? [pt[0], pt[1] + Number(v)] : [pt[0] + Number(v), pt[1]]; };
        [x1, y1] = sh(fs, opts.fs, [x1, y1]); [x2, y2] = sh(ts, opts.ts, [x2, y2]);
        const hFrom = fs === 'r' || fs === 'l'; const hTo = ts === 'r' || ts === 'l';
        if (hFrom && hTo) {
          if (Math.abs(y1 - y2) < 2) { d = `M${x1},${y1} L${x2},${y2}`; lx = (x1 + x2) / 2; ly = y1 - 9; }
          else { const mx = opts.mx ? Number(opts.mx) : (x1 + x2) / 2; d = `M${x1},${y1} H${mx} V${y2} H${x2}`; lx = mx + 7; ly = (y1 + y2) / 2; beside = true; }
        } else if (!hFrom && !hTo) {
          if (Math.abs(x1 - x2) < 2) { d = `M${x1},${y1} L${x2},${y2}`; lx = x1 + 7; ly = (y1 + y2) / 2; beside = true; }
          else { const my = opts.my ? Number(opts.my) : (y1 + y2) / 2; d = `M${x1},${y1} V${my} H${x2} V${y2}`; lx = (x1 + x2) / 2; ly = my - 9; }
        } else if (hFrom) { d = `M${x1},${y1} H${x2} V${y2}`; lx = (x1 + x2) / 2; ly = y1 - 9; }
        else { d = `M${x1},${y1} V${y2} H${x2}`; lx = (x1 + x2) / 2; ly = y2 - 9; }
      }
      if (opts.lx) lx += Number(opts.lx); if (opts.ly) ly += Number(opts.ly);
      const label = strs[0];
      const anchor = kind === 'arrow' && opts.la ? opts.la : ((kind === 'msg' && a === b) || beside ? 'start' : 'middle');
      body.push(`<g class="dg-arrow ${c}${dash ? ' dash' : ''}" data-k="${k}"><path d="${d}" marker-end="url(#${id}-${c})"${both ? ` marker-start="url(#${id}-${c}s)"` : ''}/></g>`);
      if (label) over.push(`<g class="dg-lbl ${c}" data-k="${k}">${lines(label, lx, ly, 'dg-a', 12, anchor)}</g>`);
    } else if (kind === 'text') {
      const [k] = words; const x = n(1), y = n(2); const rest = words.slice(3); const c = colorOf(rest);
      const anchor = rest.includes('c') ? 'middle' : rest.includes('r') ? 'end' : 'start';
      const cls = rest.includes('h') ? 'dg-h' : rest.includes('s') ? 'dg-s' : 'dg-x';
      body.push(`<g class="dg-txt ${c}" data-k="${k}">${lines(strs[0] || '', x, y, cls, rest.includes('h') ? 17 : 14, anchor)}</g>`);
    } else if (kind === 'line') {
      const [x1, y1, x2, y2] = words.slice(0, 4).map(Number); const c = colorOf(words.slice(4)) || 'm';
      body.push(`<line class="dg-line ${c}${words.includes('dash') ? ' dash' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
    } else throw new Error(`dg: unknown statement "${raw}"`);
  }

  const markers = COLORS.map((c) => `<marker id="${id}-${c}" class="dg-mk ${c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker><marker id="${id}-${c}s" class="dg-mk ${c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker>`).join('');
  const svg = `<svg class="dg${klass ? ` ${klass}` : ''}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title || caption || 'Diagram')}" style="--dg-w:${W}px"><defs>${markers}</defs>${body.join('')}${over.join('')}</svg>`;
  return `<figure class="dg-wrap"><div class="dg-scroll">${svg}</div>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
}

export function remarkDiagrams() {
  return (tree) => {
    const visit = (node) => {
      (node.children || []).forEach((child, i) => {
        if (child.type === 'code' && child.lang === 'dg') node.children[i] = { type: 'html', value: renderDiagram(child.value) };
        else visit(child);
      });
    };
    visit(tree);
  };
}
