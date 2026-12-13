import rss from '@astrojs/rss';
import { getPosts } from './devlog';
import { devlogPath, home, type Lang } from '../i18n';

export async function devlogFeed(lang: Lang, site: URL) {
  const posts = await getPosts(lang);
  return rss({
    title: lang === 'fr' ? 'Shady Games · Devlog' : 'Shady Games · Devlog',
    description: lang === 'fr' ? 'Les coulisses et actualités du studio Shady Games.' : 'Behind the scenes and news from Shady Games.',
    site: new URL(home(lang), site).href,
    items: posts.map((p) => ({
      title: p.data.title,
      pubDate: p.data.date,
      description: p.data.summary,
      link: new URL(devlogPath(lang, p.slug), site).href,
    })),
    customData: `<language>${lang === 'fr' ? 'fr-fr' : 'en-gb'}</language>`,
  });
}
