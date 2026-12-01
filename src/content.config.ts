import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const git = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/git', generateId: ({ entry }) => entry.replace(/^\d+-/, '').replace(/\.md$/, '') }),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    order: z.number(),
    stage: z.number().int().min(1).max(4),
    track: z.enum(['Git', 'GitHub', 'Git & GitHub']),
    minutes: z.number(),
    topics: z.array(z.string()),
    optional: z.array(z.string()).default([]),
    practice: z.array(z.string()).default([]),
    quiz: z.array(z.object({ q: z.string(), options: z.array(z.string()), answer: z.number(), why: z.string() })).default([]),
  }),
});

// Fox Playback Academy: Media3/ExoPlayer and streaming, focused on Fox's player work
const fox = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/fox', generateId: ({ entry }) => entry.replace(/^\d+-/, '').replace(/\.md$/, '') }),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    order: z.number(),
    stage: z.number().int().min(1).max(5),
    track: z.enum(['Course', 'Beyond the course', 'Course + beyond', 'Fox']),
    minutes: z.number(),
    topics: z.array(z.string()),
    optional: z.array(z.string()).default([]),
    quiz: z.array(z.object({ q: z.string(), options: z.array(z.string()), answer: z.number(), why: z.string() })).default([]),
    // k: guide (Google/Android docs), spec, fox (Fox/Tubi primary), vendor, tool, video
    sources: z.array(z.object({ t: z.string(), u: z.string().url(), k: z.enum(['guide', 'spec', 'fox', 'vendor', 'tool', 'video']).default('guide') })).default([]),
  }),
});

// Kotlin course: basics to coroutines and Flow, with runnable examples
const kotlin = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/kotlin', generateId: ({ entry }) => entry.replace(/^\d+-/, '').replace(/\.md$/, '') }),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    order: z.number(),
    stage: z.number().int().min(1).max(4),
    minutes: z.number(),
    topics: z.array(z.string()),
    optional: z.array(z.string()).default([]),
    exercises: z.array(z.string()).default([]),
    quiz: z.array(z.object({ q: z.string(), code: z.string().optional(), options: z.array(z.string()), answer: z.number(), why: z.string() })).default([]),
  }),
});

export const collections = { git, fox, kotlin };
