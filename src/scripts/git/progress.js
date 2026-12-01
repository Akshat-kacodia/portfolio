// Course progress, kept in this browser only (localStorage). Every read and
// write is guarded so the site still works in private windows.
// each course keeps its own progress
const KEY = typeof location !== 'undefined' && location.pathname.startsWith('/learn/kotlin') ? 'kotlin-academy:v1' : 'git-academy:v1';
const empty = () => ({ topics: {}, chapters: {}, challenges: {}, quiz: {}, last: null });

export function load() {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return empty(); }
}
function save(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable: progress lasts for this page only */ }
  dispatchEvent(new CustomEvent('git-progress', { detail: p }));
}
export function setTopic(key, done) { const p = load(); if (done) p.topics[key] = Date.now(); else delete p.topics[key]; save(p); return p; }
export function setChapter(slug, done, topicKeys = []) {
  const p = load();
  if (done) { p.chapters[slug] = Date.now(); topicKeys.forEach((k) => { p.topics[k] = p.topics[k] || Date.now(); }); }
  else delete p.chapters[slug];
  save(p); return p;
}
export function setChallenge(id) { const p = load(); p.challenges[id] = p.challenges[id] || Date.now(); save(p); return p; }
export function setQuiz(slug, score, total) { const p = load(); p.quiz[slug] = { score, total, at: Date.now() }; save(p); return p; }
export function setLast(href) { const p = load(); p.last = href; save(p); }
export function reset() { save(empty()); }
