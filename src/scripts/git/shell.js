// Shell differences between systems. Git commands are identical everywhere;
// only the file commands around them change. Lessons and challenges are
// written in bash, and toOs() rewrites them for PowerShell on Windows.

export const OS_LIST = ['windows', 'mac', 'linux'];
export const OS_LABEL = { windows: 'Windows', mac: 'macOS', linux: 'Linux' };
export const SHELL_LABEL = { windows: 'PowerShell', mac: 'Terminal (zsh)', linux: 'Terminal (bash)' };
export const PROMPT = { windows: 'PS>', mac: '%', linux: '$' };

const psString = (s) => '"' + s.replace(/\\n/g, '`n').replace(/"/g, '`"') + '"';

// one bash line → the equivalent PowerShell line (unchanged if nothing differs)
export function toPowerShell(line) {
  const t = line.trim();
  let m = t.match(/^(echo|printf)\s+(["'])([\s\S]*?)\2\s*(>>?)\s*(\S+)$/);
  if (m) {
    let text = m[3];
    if (m[1] === 'printf') text = text.replace(/\\n$/, '');
    return `${m[4] === '>>' ? 'Add-Content' : 'Set-Content'} ${m[5]} ${psString(text)}`;
  }
  m = t.match(/^echo\s+(\S+)\s*(>>?)\s*(\S+)$/);
  if (m) return `${m[2] === '>>' ? 'Add-Content' : 'Set-Content'} ${m[3]} "${m[1]}"`;
  m = t.match(/^touch\s+(.+)$/);
  if (m) return `New-Item ${m[1].trim().split(/\s+/).join(', ')}`;
  m = t.match(/^rm\s+-r?f?r?\s+(.+)$/);
  if (m) return `Remove-Item ${m[1]} -Recurse -Force`;
  if (/^ls\s+-l?a$/.test(t)) return 'ls -Force';
  m = t.match(/^mkdir\s+-p\s+(.+)$/);
  if (m) return `mkdir ${m[1]}`;
  return line;
}

export function toOs(line, os) { return os === 'windows' ? toPowerShell(line) : line; }

// rewrite commands quoted inside a sentence (hints, intros)
export function toOsText(text, os) {
  if (os !== 'windows') return text;
  return text
    .replace(/((?:echo|printf)\s+(["'])[\s\S]*?\2\s*>>?\s*\S+?)(?=[),.]?(\s|$))/g, (s) => toPowerShell(s))
    .replace(/\bwith echo\b/g, 'with Set-Content')
    .replace(/\btouch\b/g, 'New-Item');
}
