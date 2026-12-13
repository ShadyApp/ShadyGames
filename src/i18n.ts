export type Lang = 'fr' | 'en';
export const langs: Lang[] = ['fr', 'en'];

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Lien interne qui tient compte du sous-dossier de déploiement. */
export function url(path = '/'): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${BASE}${p}`.replace(/\/{2,}/g, '/');
}

/** Racine de chaque langue. */
export const home = (lang: Lang) => url(lang === 'fr' ? '/' : '/en/');
export const gamePath = (lang: Lang, slug: string) =>
  url(lang === 'fr' ? `/jeux/${slug}/` : `/en/games/${slug}/`);
export const devlogPath = (lang: Lang, slug?: string) =>
  url(lang === 'fr' ? `/devlog/${slug ? slug + '/' : ''}` : `/en/devlog/${slug ? slug + '/' : ''}`);

export const ui = {
  fr: {
    'meta.description':
      "Shady Games, studio de jeux vidéo indépendant. Aedilis, Esport Manager et La Troupe des Cendres.",
    'nav.games': 'Jeux',
    'nav.studio': 'Studio',
    'nav.devlog': 'Devlog',
    'nav.menu': 'Menu',
    'nav.close': 'Fermer',
    'hero.kicker': 'Studio de jeux vidéo indépendant',
    'hero.line': 'On fabrique des jeux un peu louches, avec beaucoup de cœur.',
    'hero.cta': 'Découvrir les jeux',
    'hero.scroll': 'Défiler',
    'games.kicker': 'Nos jeux',
    'games.title': 'Trois mondes, un seul studio',
    'games.see': 'Voir le jeu',
    'games.drag': 'Faites défiler',
    'studio.kicker': 'Le studio',
    'studio.text':
      "Shady Games, c'est un studio indépendant français. Une ville romaine à bâtir, une équipe esport à mener au sommet, une troupe de mercenaires née des cendres d'un village : chaque jeu a son univers, mais tous partagent la même envie, faire des jeux qu'on a envie de relancer.",
    'studio.stat1': 'jeux, dont un déjà jouable',
    'studio.stat2': 'moteurs : Unreal et Godot',
    'studio.stat3': 'langues sur ce site',
    'intro.kicker': 'Intro du studio',
    'intro.title': 'Le vendeur et les lunettes',
    'intro.text': 'Les deux intros animées qui ouvrent nos jeux.',
    'devlog.kicker': 'Devlog & actualités',
    'devlog.title': 'Les coulisses',
    'devlog.all': 'Tout le devlog',
    'devlog.read': 'Lire',
    'devlog.back': 'Retour au devlog',
    'devlog.intro': 'Nouveautés, coulisses du développement et annonces des jeux Shady Games.',
    'devlog.empty': 'Aucun article pour le moment.',
    'tag.news': 'Actu',
    'tag.devlog': 'Devlog',
    'game.status': 'Statut',
    'game.genre': 'Genre',
    'game.engine': 'Moteur',
    'game.platforms': 'Plateformes',
    'game.features': 'Ce qui vous attend',
    'game.gallery': 'Images',
    'game.next': 'Jeu suivant',
    'game.follow': 'Suivre le développement',
    'game.soon': 'Bientôt disponible',
    'game.back': 'Tous les jeux',
    'game.placeholder': 'Visuels du jeu à venir',
    'footer.tagline': 'Des jeux un peu louches, avec beaucoup de cœur.',
    'footer.made': 'Fait main en France',
    'footer.top': 'Haut de page',
    'lang.switch': 'English',
    'lang.code': 'EN',
    'a11y.skip': 'Aller au contenu',
  },
  en: {
    'meta.description':
      'Shady Games, an independent video game studio. Aedilis, Esport Manager and The Ashen Company.',
    'nav.games': 'Games',
    'nav.studio': 'Studio',
    'nav.devlog': 'Devlog',
    'nav.menu': 'Menu',
    'nav.close': 'Close',
    'hero.kicker': 'Independent game studio',
    'hero.line': 'We make slightly shady games, with a lot of heart.',
    'hero.cta': 'Discover the games',
    'hero.scroll': 'Scroll',
    'games.kicker': 'Our games',
    'games.title': 'Three worlds, one studio',
    'games.see': 'See the game',
    'games.drag': 'Keep scrolling',
    'studio.kicker': 'The studio',
    'studio.text':
      'Shady Games is an independent studio from France. A Roman city to build, an esports team to lead to the top, a band of mercenaries born from the ashes of a village: each game has its own world, but they all share the same goal, making games you want to play one more time.',
    'studio.stat1': 'games, one already playable',
    'studio.stat2': 'engines: Unreal and Godot',
    'studio.stat3': 'languages on this site',
    'intro.kicker': 'Studio intro',
    'intro.title': 'The dealer and the shades',
    'intro.text': 'The two animated intros that open our games.',
    'devlog.kicker': 'Devlog & news',
    'devlog.title': 'Behind the scenes',
    'devlog.all': 'Full devlog',
    'devlog.read': 'Read',
    'devlog.back': 'Back to the devlog',
    'devlog.intro': 'News, development diaries and announcements from Shady Games.',
    'devlog.empty': 'No posts yet.',
    'tag.news': 'News',
    'tag.devlog': 'Devlog',
    'game.status': 'Status',
    'game.genre': 'Genre',
    'game.engine': 'Engine',
    'game.platforms': 'Platforms',
    'game.features': 'What awaits you',
    'game.gallery': 'Screenshots',
    'game.next': 'Next game',
    'game.follow': 'Follow development',
    'game.soon': 'Coming soon',
    'game.back': 'All games',
    'game.placeholder': 'Game visuals coming soon',
    'footer.tagline': 'Slightly shady games, with a lot of heart.',
    'footer.made': 'Handmade in France',
    'footer.top': 'Back to top',
    'lang.switch': 'Français',
    'lang.code': 'FR',
    'a11y.skip': 'Skip to content',
  },
} as const;

export type UiKey = keyof (typeof ui)['fr'];
export const useT = (lang: Lang) => (key: UiKey) => ui[lang][key];

export function formatDate(d: Date, lang: Lang) {
  return d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
