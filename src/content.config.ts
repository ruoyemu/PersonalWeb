import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const about = defineCollection({
  loader: glob({ pattern: 'about.md', base: './content' }),
  schema: z.object({
    title: z.string().optional()
  })
});

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/articles' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    category: z.string().default('教程'),
    description: z.string(),
    readTime: z.string().default('约 3 分钟'),
    views: z.number().default(0)
  })
});

const timeline = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/timeline' }),
  schema: z.object({
    date: z.string(),
    title: z.string(),
    tag: z.string().default('记录'),
    isHighlight: z.boolean().default(false),
    isFuture: z.boolean().default(false),
    article: z.string().optional(),
    order: z.number().default(0)
  })
});

export const collections = { about, articles, timeline };
