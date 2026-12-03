// Bottom-right dock that holds the "Notes" and "Ask AI" buttons on lesson pages,
// and keeps only one side panel open at a time.
export function dock() {
  let d = document.querySelector('.study-dock');
  if (!d) { d = document.createElement('div'); d.className = 'study-dock'; document.body.append(d); }
  return d;
}
export function panelOpened(name) {
  document.documentElement.classList.add('study-panel-open');
  dispatchEvent(new CustomEvent('study:panel', { detail: name }));
}
export function panelClosed() {
  if (!document.querySelector('.study-panel.is-open')) document.documentElement.classList.remove('study-panel-open');
}
export function onOtherPanel(name, close) {
  addEventListener('study:panel', (e) => { if (e.detail !== name) close(); });
}
