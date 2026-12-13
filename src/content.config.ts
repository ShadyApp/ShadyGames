import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Devlog : un fichier Markdown par article, dans src/content/devlog/fr/ ou en/.
 * Le même nom de fichier dans les deux dossiers relie la traduction.
 */
const devlog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/devlog' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    tag: z.enum(['news', 'devlog']).default('devlog'),
    game: z.string().optional(),
    cover: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { devlog };
