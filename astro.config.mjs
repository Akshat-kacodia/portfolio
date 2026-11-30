// @ts-check
import { defineConfig } from 'astro/config';
import { remarkDiagrams } from './src/lib/diagram.mjs';
import { rehypeTerms } from './src/lib/terms.mjs';

// Set SITE_URL to your real domain once deployed (used for canonical + Open Graph URLs).
const SITE_URL = process.env.SITE_URL || undefined;

// "> [!TIP] ..." blockquotes become styled callouts (NOTE, TIP, WARNING, TRY, INFO, plus FOX, COURSE, DOCS for the playback academy)
const LABELS = { basics: 'The basics', note: 'Key idea', tip: 'Tip', warning: 'Watch out', try: 'Try it', info: 'Good to know', fox: 'At Fox', course: 'From the course', docs: 'Official docs' };
function remarkCallouts() {
  return (tree) => {
    const visit = (node) => {
      if (node.type === 'blockquote' && node.children?.[0]?.type === 'paragraph') {
        const first = node.children[0].children?.[0];
        const m = first?.type === 'text' && first.value.match(/^\[!(BASICS|NOTE|TIP|WARNING|TRY|INFO|FOX|COURSE|DOCS)\]\s*/);
        if (m) {
          const kind = m[1].toLowerCase();
          first.value = first.value.slice(m[0].length);
          if (!first.value) node.children[0].children.shift();
          if (!node.children[0].children.length) node.children.shift();
          node.data = { hName: 'aside', hProperties: { className: ['callout', `callout--${kind}`], 'data-label': LABELS[kind] } };
        }
      }
      (node.children || []).forEach(visit);
    };
    visit(tree);
  };
}

export default defineConfig({
  site: SITE_URL,
  build: {
    format: 'file',            // /work/campus-sphere.html → served at /work/campus-sphere
    inlineStylesheets: 'always' // one request per page, no render-blocking CSS file
  },
  trailingSlash: 'never',
  devToolbar: { enabled: false },
  markdown: {
    remarkPlugins: [remarkDiagrams, remarkCallouts],
    rehypePlugins: [rehypeTerms],
    shikiConfig: { theme: 'github-dark-default', wrap: false },
  },
});
