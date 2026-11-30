// Build-time helpers for the Fox Playback Academy: chapters, topics and the
// short summaries shown in the roadmap drawer. Everything comes from the
// Markdown in src/content/fox, so the roadmap can't drift from the lessons.
import { getCollection, type CollectionEntry } from 'astro:content';
import { slug as slugify } from 'github-slugger';

export type FoxChapter = CollectionEntry<'fox'>;
export interface FoxTopic { key: string; title: string; anchor: string; chapter: string; chapterTitle: string; chapterNum: number; optional: boolean; summary: string; apis: string[]; stage: number; track: string }

export const BASE = '/learn/fox';
export const STAGES: Record<number, { name: string; note: string }> = {
  1: { name: 'How Streaming Video Works', note: 'Fox\'s video path, codecs and containers, HLS and DASH.' },
  2: { name: 'Media3 ExoPlayer, Inside Out', note: 'Architecture, player states, video surfaces, tracks and buffers.' },
  3: { name: 'Fox\'s Hard Problems', note: 'Live and DVR, ads (CSAI, SSAI, SGAI), DRM, captions.' },
  4: { name: 'The Platform Around the Player', note: 'MediaSession, PiP, audio focus, Cast, Android TV and Fire TV.' },
  5: { name: 'Shipping at Super Bowl Scale', note: 'QoE analytics, errors and retries, performance, the player SDK.' },
};

export async function foxChapters(): Promise<FoxChapter[]> {
  return (await getCollection('fox')).sort((a, b) => a.data.order - b.data.order);
}

const plain = (md: string) => md
  .replace(/<span class="ev[^"]*">[^<]*<\/span>/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();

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

// Inline-code API names mentioned in a topic, for the roadmap drawer
function apisOf(md: string) {
  const out: string[] = [];
  const prose = md.replace(/```[\s\S]*?```/g, '');
  for (const [, c] of prose.matchAll(/`([^`\n]{3,48})`/g)) {
    if (/^[A-Za-z_][\w.]*(\(\))?$/.test(c) && /[A-Z.]/.test(c) && !out.includes(c)) out.push(c);
  }
  return out.slice(0, 6);
}

export function foxTopicsOf(ch: FoxChapter): FoxTopic[] {
  const secs = sections(ch.body || '');
  return ch.data.topics.map((title) => {
    if (!(title in secs)) throw new Error(`Fox chapter "${ch.id}": topic "${title}" has no matching "## ${title}" heading`);
    return {
      key: `${ch.id}#${slugify(title)}`, title, anchor: slugify(title), chapter: ch.id, chapterTitle: ch.data.title, chapterNum: ch.data.order,
      optional: ch.data.optional.includes(title), summary: summarize(secs[title] || ''), apis: apisOf(secs[title] || ''), stage: ch.data.stage, track: ch.data.track,
    };
  });
}
