import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

export const collections = {
  pages: defineCollection({
    loader: glob({ pattern: '**/*.yml', base: './src/content/pages', generateId: ({ entry }) => entry }),
    schema: z.object({
      route: z.string().startsWith('/'),
      title: z.string().min(1),
      description: z.string().min(1),
      bodyClass: z.string(),
      sections: z.array(z.object({
        label: z.string().min(1),
        html: z.string().min(1),
      })).min(1),
    }),
  }),
};
