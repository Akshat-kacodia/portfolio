// Build-time helpers for the Kotlin course: chapters, topics, and the summary
// and code snippet shown for each topic in the roadmap drawer.
import { getCollection, type CollectionEntry } from 'astro:content';
import { slug as slugify } from 'github-slugger';

export type KtChapter = CollectionEntry<'kotlin'>;
export interface KtTopic { key: string; title: string; anchor: string; chapter: string; chapterTitle: string; chapterNum: number; optional: boolean; summary: string; snippet: string; exercise: string | null; stage: number }

export const KT_STAGES: Record<number, { name: string; note: string }> = {
  1: { name: 'Kotlin Basics', note: 'Set up, variables, decisions, loops, null safety and functions.' },
  2: { name: 'Working with Data', note: 'Arrays, collections, lambdas, scope functions and errors.' },
  3: { name: 'Object-Oriented Kotlin', note: 'Classes, inheritance, special classes, extensions and generics.' },
  4: { name: 'Coroutines and Flow', note: 'Asynchronous code: coroutines, then streams of values with Flow.' },
};

export async function ktChapters(): Promise<KtChapter[]> {
  return (await getCollection('kotlin')).sort((a, b) => a.data.order - b.data.order);
}

const plain = (md: string) => md
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '').replace(/`/g, '').replace(/<\/?[a-z][\w-]*(\s[^>]*)?>/g, '').replace(/\s+/g, ' ').trim();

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
  const paras = md.replace(/```[\s\S]*?```/g, '\n\n').split(/\n\s*\n/).map((p) => p.trim())
    .filter((p) => p && !/^(\||>|<|#|-|\d+\.|\{)/.test(p));
  let text = plain(paras[0] || '');
  if (text.endsWith(':') && paras[1]) text = text.slice(0, -1) + '. ' + plain(paras[1]);
  text = text.replace(/:$/, '.');
  return text.length > 300 ? text.slice(0, 297).replace(/\s+\S*$/, '') + '…' : text;
}

// first code block of the section, without imports and the main() wrapper
function snippetOf(md: string) {
  const m = md.match(/```kotlin\n([\s\S]*?)```/);
  if (!m) return '';
  let lines = m[1].replace(/\n$/, '').split('\n').filter((l) => !l.startsWith('import '));
  const start = lines.findIndex((l) => /^fun main\(\)(: Unit)? (= runBlocking )?\{\s*$/.test(l));
  if (start >= 0) {
    let end = lines.length - 1; while (end > start && lines[end].trim() !== '}') end--;
    const body = lines.slice(start + 1, end);
    const before = lines.slice(0, start).filter((l) => l.trim());
    lines = before.length && before.length <= 4 ? [...before, '', ...body.map((l) => l.replace(/^ {4}/, ''))] : body.map((l) => l.replace(/^ {4}/, ''));
  }
  while (lines.length && !lines[0].trim()) lines.shift();
  const cut = lines.slice(0, 8);
  return cut.join('\n') + (lines.length > 8 ? '\n// …' : '');
}

export function ktTopicsOf(ch: KtChapter): KtTopic[] {
  const secs = sections(ch.body || '');
  return ch.data.topics.map((title) => {
    const sec = secs[title] || '';
    return {
      key: `${ch.id}#${slugify(title)}`, title, anchor: slugify(title), chapter: ch.id, chapterTitle: ch.data.title, chapterNum: ch.data.order,
      optional: ch.data.optional.includes(title), summary: summarize(sec), snippet: snippetOf(sec),
      exercise: ch.data.exercises[0] ?? null, stage: ch.data.stage,
    };
  });
}
