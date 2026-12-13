import { getCollection, type CollectionEntry } from 'astro:content';
import type { Lang } from '../i18n';

export type Post = CollectionEntry<'devlog'> & { slug: string };

/** Les articles d'une langue, du plus récent au plus ancien. */
export async function getPosts(lang: Lang): Promise<Post[]> {
  const all = await getCollection('devlog', (e) => e.id.startsWith(`${lang}/`) && !e.data.draft);
  return all
    .map((e) => ({ ...e, slug: e.id.slice(lang.length + 1) }))
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
