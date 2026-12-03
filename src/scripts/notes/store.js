// Study notes: saved in this browser (localStorage), shared by every guide.
// A note: { id, kind: 'quote' | 'manual' | 'ai', quote, code, question, text,
//           course, chapter, chapterNum, section, anchor, path, created, updated }

const KEY = 'study-notes:v1';
export const COURSES = {
  fox: { name: 'Fox Playback Academy', href: '/learn/fox' },
  kotlin: { name: 'Kotlin Course', href: '/learn/kotlin' },
  git: { name: 'Git & GitHub Academy', href: '/learn/git' },
};
export const COURSE_ORDER = ['fox', 'kotlin', 'git'];

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

export function all() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((n) => n && n.id) : [];
  } catch { return []; }
}
function save(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); }
  catch { return false; }
  dispatchEvent(new CustomEvent('notes:change'));
  return true;
}
export function add(fields) {
  const now = Date.now();
  const note = { id: uid(), kind: 'manual', quote: '', code: false, question: '', text: '', course: '', chapter: '', chapterNum: null, section: '', anchor: '', path: '', ...fields, created: now, updated: now };
  const list = all(); list.push(note);
  return save(list) ? note : null;
}
export function update(id, fields) {
  const list = all(); const n = list.find((x) => x.id === id);
  if (!n) return null;
  Object.assign(n, fields, { updated: Date.now() });
  save(list); return n;
}
export function remove(id) {
  const list = all(); const i = list.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const [gone] = list.splice(i, 1); save(list);
  return { note: gone, index: i };
}
export function restore({ note, index }) {
  const list = all(); list.splice(Math.min(index, list.length), 0, note); save(list);
}
export function onChange(fn) {
  addEventListener('notes:change', fn);
  addEventListener('storage', (e) => { if (e.key === KEY) fn(); });   // other tabs
}

export function sourceLabel(n) {
  if (!n.course || !COURSES[n.course]) return '';
  return [COURSES[n.course].name, n.chapterNum ? `Chapter ${n.chapterNum}` : '', n.chapter, n.section].filter(Boolean).join(' › ');
}
export const sourceHref = (n) => (n.path ? n.path + (n.anchor ? `#${n.anchor}` : '') : '');

// Groups for display and export: course → chapter → notes (reading order inside a chapter).
export function grouped(list) {
  const own = list.filter((n) => !COURSES[n.course]).sort((a, b) => b.created - a.created);
  const courses = COURSE_ORDER.map((c) => {
    const notes = list.filter((n) => n.course === c);
    const chapters = new Map();
    for (const n of notes) {
      const k = n.path || n.chapter;
      if (!chapters.has(k)) chapters.set(k, { chapter: n.chapter, chapterNum: n.chapterNum, path: n.path, notes: [] });
      chapters.get(k).notes.push(n);
    }
    const chs = [...chapters.values()].sort((a, b) => (a.chapterNum ?? 999) - (b.chapterNum ?? 999));
    chs.forEach((ch) => ch.notes.sort((a, b) => a.created - b.created));
    return { course: c, name: COURSES[c].name, chapters: chs, count: notes.length };
  }).filter((g) => g.count);
  return { courses, own };
}

const fmtDate = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function toMarkdown(list, origin = location.origin) {
  const { courses, own } = grouped(list);
  const out = ['# My study notes', '', `_Exported ${fmtDate(Date.now())} · ${list.length} note${list.length === 1 ? '' : 's'}_`, ''];
  const one = (n) => {
    if (n.kind === 'ai' && n.question) out.push(`**Asked AI:** ${n.question}`, '');
    if (n.quote) {
      if (n.code) out.push('```', n.quote, '```', '');
      else out.push(...n.quote.split('\n').map((l) => `> ${l}`), '');
    }
    if (n.text) out.push(n.text, '');
    const href = sourceHref(n);
    const meta = [n.section ? `*${n.section}*` : '', href ? `[open in guide](${origin}${href})` : '', fmtDate(n.created)].filter(Boolean).join(' · ');
    out.push(`<sub>${meta}</sub>`, '', '---', '');
  };
  for (const g of courses) {
    out.push(`## ${g.name}`, '');
    for (const ch of g.chapters) {
      out.push(`### ${ch.chapterNum ? `Chapter ${ch.chapterNum} · ` : ''}${ch.chapter}`, '');
      ch.notes.forEach(one);
    }
  }
  if (own.length) { out.push('## My own notes', ''); own.forEach(one); }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

export function backup(list) {
  return JSON.stringify({ app: 'study-notes', version: 1, exported: new Date().toISOString(), notes: list }, null, 2);
}
// Merge a backup into what's here: same id → keep the newer copy.
export function importBackup(json) {
  const data = JSON.parse(json);
  const incoming = Array.isArray(data) ? data : data?.notes;
  if (!Array.isArray(incoming)) throw new Error('This file is not a notes backup.');
  const list = all(); const byId = new Map(list.map((n) => [n.id, n]));
  let added = 0; let updated = 0;
  for (const n of incoming) {
    if (!n || !n.id || (!n.text && !n.quote)) continue;
    const cur = byId.get(n.id);
    if (!cur) { list.push(n); byId.set(n.id, n); added++; }
    else if ((n.updated || 0) > (cur.updated || 0)) { Object.assign(cur, n); updated++; }
  }
  save(list);
  return { added, updated };
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
