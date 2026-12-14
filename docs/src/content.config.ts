import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// One file per page and language: src/content/guide/<lang>/<group>/<slug>.mdx.
const guide = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/guide' }),
  schema: z.object({
    /** Page title, sentence case. `{app}` is replaced by the product name. */
    title: z.string(),
    /** One sentence, shown under the title and used as meta description. `{app}` allowed. */
    summary: z.string(),
    /** Lucide icon name without the `lucide:` prefix. */
    icon: z.string(),
  }),
});

export const collections = { guide };
