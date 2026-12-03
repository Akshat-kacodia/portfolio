// Study helper for the guides: answers questions about a chapter.
// Runs as a Vercel Function at /api/ask. The API key stays on the server.
//
// Set at least one of these in Vercel → Project → Settings → Environment Variables:
//   GEMINI_API_KEY     (free tier from Google AI Studio)        optional: GEMINI_MODEL
//   NVIDIA_API_KEY     (free trial key from build.nvidia.com)   optional: NVIDIA_MODELS (comma-separated, tried in order)
//   ANTHROPIC_API_KEY  (paid)                                    optional: ANTHROPIC_MODEL
// With several keys, providers are tried in order (ASK_PROVIDER first, then gemini, nvidia, anthropic)
// and the next one is used when one is rate-limited or down.
// Optional: ASK_DAILY_LIMIT (questions per visitor per day, default 25)

const COURSES = {
  git: 'Git and GitHub (version control, branching, merging, remotes, GitHub workflows), on Windows, macOS and Linux',
  kotlin: 'the Kotlin programming language (basics, collections, lambdas, OOP, generics, coroutines and Flow)',
  fox: 'Android media playback with Media3/ExoPlayer and video streaming (codecs, HLS/DASH, ABR, live, ads, DRM, captions, MediaSession, Android TV, QoE, errors, performance)',
};
const OUT = 'OUT_OF_SCOPE';
const MAX = { question: 800, selection: 2500, text: 7000, title: 200, turns: 4, turnText: 1500 };

const clip = (s, n) => String(s ?? '').slice(0, n);

export function buildPrompt({ course, chapter, section, text, selection }) {
  const system = [
    `You are the study helper inside an interactive guide about ${COURSES[course]}.`,
    `The learner is reading the chapter "${chapter}"${section ? `, section "${section}"` : ''}.`,
    'Explain like a patient senior engineer talking to a beginner: plain words first, then the technical term, then a short concrete example if it helps.',
    'Use the chapter text below as your main source and stay consistent with it. If the guide is silent on something, you may use general knowledge of the topic, and say so.',
    'When the learner\'s message quotes a passage they selected, answer about THAT passage. Earlier messages are background only; don\'t drift back to their topic.',
    'Keep answers short: aim for 80–180 words unless the learner asks for more. Use Markdown: short paragraphs, **bold** for key terms, bullet lists, fenced code blocks for code, and a table only when comparing three or more items.',
    `If the question is not about this guide's subject, needs live or very recent information (prices, news, release dates after your knowledge), is about the learner's own private code or company systems, or asks for long work such as a whole app, reply with exactly ${OUT} and nothing else.`,
    'Never invent API names. If you are unsure, say what you are unsure about.',
    '',
    '--- Chapter text (may be partial) ---',
    clip(text, MAX.text),
  ].join('\n');
  return system;
}

export function validate(body) {
  if (!body || typeof body !== 'object') return 'bad_request';
  if (!COURSES[body.course]) return 'bad_request';
  if (typeof body.question !== 'string' || !body.question.trim()) return 'bad_request';
  if (body.question.length > MAX.question) return 'too_long';
  return null;
}

function turns(history = []) {
  return (Array.isArray(history) ? history : [])
    .filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.text === 'string')
    .slice(-MAX.turns)
    .map((t) => ({ role: t.role, text: clip(t.text, MAX.turnText) }));
}

async function askGemini({ system, history, question }, env, fetchImpl) {
  const model = env.GEMINI_MODEL || 'gemini-3.8-flash';
  const contents = [...history, { role: 'user', text: question }].map((t) => ({ role: t.role === 'assistant' ? 'model' : 'user', parts: [{ text: t.text }] }));
  const r = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: 2048 } }),
  });
  if (r.status === 429) return { error: 'limit' };
  if (!r.ok) return { error: 'unavailable', detail: `gemini ${r.status}` };
  const j = await r.json();
  if (j.promptFeedback?.blockReason) return { error: 'out_of_scope' };
  const text = (j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
  return { text };
}

async function askAnthropic({ system, history, question }, env, fetchImpl) {
  const model = env.ANTHROPIC_MODEL || 'claude-haiku-5-5';
  const messages = [...history, { role: 'user', text: question }].map((t) => ({ role: t.role, content: t.text }));
  const r = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 1024, system, messages }),
  });
  if (r.status === 429 || r.status === 529) return { error: 'limit' };
  if (!r.ok) return { error: 'unavailable', detail: `anthropic ${r.status}` };
  const j = await r.json();
  const text = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  return { text };
}

// NVIDIA's API catalog speaks the OpenAI Chat Completions format. Models come and go there, and
// rate limits are per model, so we keep a short list and move to the next one on 404/410/429/5xx.
export const NVIDIA_DEFAULT = ['nvidia/nemotron-3-super-120b-a12b', 'deepseek-ai/deepseek-v4.1-flash', 'google/gemma-4-31b-it'];
const stripThinking = (t) => String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

async function askNvidia({ system, history, question }, env, fetchImpl) {
  const models = (env.NVIDIA_MODELS || '').split(',').map((m) => m.trim()).filter(Boolean);
  const list = models.length ? models : NVIDIA_DEFAULT;
  const messages = [{ role: 'system', content: system }, ...history.map((t) => ({ role: t.role, content: t.text })), { role: 'user', content: question }];
  let sawLimit = false;
  for (const model of list) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25_000);
    let r;
    try {
      r = await fetchImpl('https://integrate.api.nvidia.com/v1/chat/completions', {
        method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${env.NVIDIA_API_KEY}` },
        body: JSON.stringify({ model, messages, max_tokens: 2048, stream: false }),
      });
    } catch { clearTimeout(timer); continue; }      // timeout or network: try the next model
    clearTimeout(timer);
    if (r.status === 429) { sawLimit = true; continue; }
    if (r.status === 401 || r.status === 403) return { error: 'unavailable', detail: `nvidia ${r.status}` };
    if (!r.ok) continue;                             // 404/410 (model gone), 5xx: next model
    const j = await r.json();
    const text = stripThinking(j.choices?.[0]?.message?.content);
    if (text) return { text, model };
  }
  return { error: sawLimit ? 'limit' : 'unavailable' };
}

// Best-effort per-visitor limit. It lives in the function's memory, so it resets when
// Vercel starts a fresh instance; the provider's own quota is the hard limit.
const seen = new Map();
export function overLimit(ip, env, now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  const cap = Number(env.ASK_DAILY_LIMIT) || 25;
  const rec = seen.get(ip);
  if (!rec || rec.day !== day) { seen.set(ip, { day, n: 1 }); return false; }
  rec.n += 1;
  return rec.n > cap;
}

export async function answer(body, env, fetchImpl = fetch) {
  const bad = validate(body);
  if (bad) return { status: 400, json: { error: bad } };
  const all = { gemini: [env.GEMINI_API_KEY, askGemini], nvidia: [env.NVIDIA_API_KEY, askNvidia], anthropic: [env.ANTHROPIC_API_KEY, askAnthropic] };
  const order = [env.ASK_PROVIDER, 'gemini', 'nvidia', 'anthropic'].filter((k, i, a) => k && all[k] && a.indexOf(k) === i);
  const providers = order.filter((k) => all[k][0]).map((k) => all[k][1]);
  if (!providers.length) return { status: 503, json: { error: 'not_configured' } };
  const ctx = {
    course: body.course,
    chapter: clip(body.chapter, MAX.title),
    section: clip(body.section, MAX.title),
    text: body.text,
    selection: body.selection,
  };
  try {
    const sel = clip(body.selection, MAX.selection).trim();
    const q = body.question.trim();
    const question = sel ? `I selected this passage from the guide:\n\"\"\"\n${sel}\n\"\"\"\n\n${q}` : q;
    const req = { system: buildPrompt(ctx), history: turns(body.history), question };
    let out = null;
    for (const provider of providers) {
      out = await provider(req, env, fetchImpl).catch(() => ({ error: 'unavailable' }));
      if (!out.error || out.error === 'out_of_scope') break;   // answered (or refused): don't ask another provider
    }
    if (out.error) return { status: out.error === 'limit' ? 429 : out.error === 'out_of_scope' ? 200 : 502, json: { error: out.error } };
    if (!out.text || /^\W*OUT_OF_SCOPE/.test(out.text)) return { status: 200, json: { error: 'out_of_scope' } };
    return { status: 200, json: { answer: out.text } };
  } catch (e) {
    return { status: 502, json: { error: 'unavailable' } };
  }
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('allow', 'POST'); return res.status(405).json({ error: 'method' }); }
  // Only answer pages served from this same site.
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'forbidden' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (overLimit(ip, process.env)) return res.status(429).json({ error: 'limit' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const { status, json } = await answer(body, process.env);
  return res.status(status).json(json);
}
