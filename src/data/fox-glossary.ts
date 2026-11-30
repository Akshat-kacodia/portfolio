// Fox Playback Academy glossary. Data lives in fox-glossary.json so the
// markdown term plugin (src/lib/terms.mjs) can read it at build time.
// t: term · full: expansion · d: plain-English definition · ch: chapter slug
// m: strings matched in lesson text (tap-to-define) · ci: case-insensitive match
import data from './fox-glossary.json';

export interface GlossaryTerm { t: string; full?: string; d: string; ch: string; m?: string[]; ci?: boolean }

export const glossary: GlossaryTerm[] = (data as GlossaryTerm[])
  .slice()
  .sort((a, b) => a.t.localeCompare(b.t, 'en', { sensitivity: 'base' }));
