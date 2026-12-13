// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL et SITE_BASE sont fournis par le déploiement (voir .github/workflows/deploy.yml).
// Avec un nom de domaine à toi : SITE_BASE='/' ; sans : '/ShadyGames/' sur GitHub Pages.
export default defineConfig({
  site: process.env.SITE_URL || 'https://shadyapp.github.io',
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  i18n: {
    defaultLocale: 'fr',
    locales: ['fr', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  build: { format: 'directory' },
  integrations: [
    sitemap({ filter: (page) => !page.includes('/404') }),
  ],
});
