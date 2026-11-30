// Build-time helpers for the Git & GitHub course: chapters, topics and the
// short summaries/commands shown in the roadmap drawer. Everything is derived
// from the Markdown in src/content/git, so the roadmap can never drift from the lessons.
import { getCollection, type CollectionEntry } from 'astro:content';
import { slug as slugify } from 'github-slugger';

export type Chapter = CollectionEntry<'git'>;
export interface Topic { key: string; title: string; anchor: string; chapter: string; chapterTitle: string; chapterNum: number; optional: boolean; practice: string | null; summary: string; commands: string[]; stage: number; track: string }

export const STAGES: Record<number, { name: string; note: string }> = {
  1: { name: 'Git on Your Computer', note: 'Install Git, save versions of your work, look back and fix mistakes.' },
  2: { name: 'Branches and GitHub', note: 'Work on features separately, then put your code online.' },
  3: { name: 'Working with Others', note: 'Pull requests, open source and team habits.' },
  4: { name: 'Going Further', note: 'Rewrite and recover history, automate, and power tools.' },
};

export async function chapters(): Promise<Chapter[]> {
  return (await getCollection('git')).sort((a, b) => a.data.order - b.data.order);
}

const plain = (md: string) => md
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

function sections(body: string) {
  const out: Record<string, string> = {}; let cur: string | null = null; let buf: string[] = [];
  let fence: string | null = null;
  for (const line of body.split('\n')) {
    const f = line.match(/^(`{3,})/);
    if (f) fence = fence ? (line.startsWith(fence) ? null : fence) : f[1];
    const m = !fence && !f && line.match(/^##\s+(.+?)\s*$/);
    if (m) { if (cur) out[cur] = buf.join('\n'); cur = m[1]; buf = []; } else if (cur) buf.push(line);
  }
  if (cur) out[cur] = buf.join('\n');
  return out;
}

function summarize(md: string) {
  const paras = md.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !/^(```|\||>|<|#|-|\d+\.|\{)/.test(p));
  const first = plain(paras[0] || '');
  const second = plain(paras[1] || '');
  const text = first.length < 140 && second ? `${first} ${second}` : first;
  const t2 = text.replace(/:$/, '.');
  return t2.length > 320 ? t2.slice(0, 317).replace(/\s+\S*$/, '') + '…' : t2;
}

function commandsOf(md: string) {
  const grab = (lang: RegExp, prompt: boolean) => {
    const out: string[] = [];
    for (const [, , code] of md.matchAll(new RegExp('```(' + lang.source + ')\\n([\\s\\S]*?)```', 'g'))) for (const raw of code.split('\n')) {
      let l = raw.trim(); if (prompt) { if (!l.startsWith('$ ')) continue; l = l.slice(2); }
      l = l.replace(/\s+#.*$/, '').trim();
      if (/^(git|gh|ssh-keygen)\b/.test(l) && !out.includes(l) && l.length < 80) out.push(l);
    }
    return out;
  };
  let cmds = grab(/bash|sh|powershell/, false);
  if (!cmds.length) cmds = grab(/console/, true).filter((c) => !/^git (status|log|add|commit)\b/.test(c) || md.includes('`' + c.split(' ').slice(0, 2).join(' ')));
  return cmds.slice(0, 5);
}

export function topicsOf(ch: Chapter): Topic[] {
  const secs = sections(ch.body || '');
  return ch.data.topics.map((title) => ({
    key: `${ch.id}#${slugify(title)}`, title, anchor: slugify(title), chapter: ch.id, chapterTitle: ch.data.title, chapterNum: ch.data.order,
    optional: ch.data.optional.includes(title), practice: (secs[title] || '').match(/data-challenge="([\w-]+)"/)?.[1] ?? null, summary: summarize(secs[title] || ''), commands: commandsOf(secs[title] || ''), stage: ch.data.stage, track: ch.data.track,
  }));
}

export async function allTopics() { return (await chapters()).flatMap(topicsOf); }
