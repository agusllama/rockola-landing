import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blogCollection = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    slug: z.string().optional(),
    description: z.string(),
    date: z.string(),
    dateModified: z.string().optional(),
    author: z.string().default('Equipo Técnico Rockola'),
    category: z.string().default('Guía para Bares'),
    readTime: z.string().default('4 min de lectura'),
    image: z.string().optional(),
  }),
});

export const collections = {
  blog: blogCollection,
};
