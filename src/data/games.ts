import type { Lang } from '../i18n';

/**
 * Les jeux du studio. Pour en ajouter un : copier un bloc, changer le slug,
 * et déposer ses images dans public/images/<slug>/.
 * Tant qu'un jeu n'a pas d'images, une illustration animée le remplace (art: 'aedilis' | 'esport').
 */
type L10n<T> = Record<Lang, T>;

export interface Shot {
  src: string; // chemin sous public/, sans le "-800"
  alt: L10n<string>;
}

/** Comparaison avant / après : deux images de même cadrage (before + after), ou une seule déjà coupée en deux (src). */
export interface BeforeAfterItem { label: L10n<string>; before?: string; after?: string; src?: string }

export interface Game {
  slug: string;
  title: L10n<string>;
  short: string; // monogramme pour les grands fonds
  accent: string; // couleur principale de sa page
  accent2: string;
  bg: string; // fond de sa page
  art?: 'aedilis' | 'esport';
  cover?: string;
  effect?: 'embers' | 'dust' | 'ticker'; // effet animé en haut de la page du jeu
  free?: boolean; // jeu gratuit (pour Google)
  logo?: string; // logo du jeu (PNG transparent), proposé dans le kit presse
  heroVideo?: string;
  itchEmbed?: string; // numéro du widget itch.io (code « Embed » de la page itch)
  beforeAfter?: BeforeAfterItem[]; // vidéo en boucle en haut de la page du jeu (mp4 léger, sans son)
  tagline: L10n<string>;
  pitch: L10n<string[]>;
  genre: L10n<string>;
  engine: string;
  platforms: L10n<string>;
  status: L10n<string>;
  features: L10n<{ title: string; text: string }[]>;
  shots: Shot[];
  clips?: { src: string; alt: L10n<string> }[];
  links: { label: L10n<string>; href: string }[];
}

export const games: Game[] = [
  {
    slug: 'aedilis',
    title: { fr: 'Aedilis', en: 'Aedilis' },
    short: 'AE',
    accent: '#f2b544',
    accent2: '#d9572b',
    bg: '#120c08',
    art: 'aedilis',
    cover: '/images/aedilis/capsule.webp',
    heroVideo: '/videos/aedilis-boucle.mp4',
    logo: '/images/aedilis/logo.png',
    beforeAfter: [
      { label: { fr: 'Le marché', en: 'The market' }, before: '/images/aedilis/avant-1.webp', after: '/images/aedilis/apres-1.webp' },
      { label: { fr: 'Le Colisée', en: 'The Colosseum' }, before: '/images/aedilis/avant-2.webp', after: '/images/aedilis/apres-2.webp' },
      { label: { fr: 'Le centre de la cité', en: 'The city centre' }, before: '/images/aedilis/avant-3.webp', after: '/images/aedilis/apres-3.webp' },
    ],
    effect: 'dust',
    tagline: {
      fr: 'Bâtissez une cité romaine, du premier marché au Colisée.',
      en: 'Build a Roman city, from the first market to the Colosseum.',
    },
    pitch: {
      fr: [
        "Dans Aedilis, vous êtes l'édile : le magistrat qui fait vivre la cité. Tracez les rues, installez les marchés, faites venir l'eau et les marchandises, et regardez votre ville s'animer.",
        'Un city-builder historique dans la lignée des grands classiques du genre, porté par Unreal Engine 5.',
      ],
      en: [
        'In Aedilis, you are the aedile: the magistrate who keeps the city alive. Lay out the streets, open markets, bring in water and goods, and watch your city come to life.',
        'A historical city-builder in the tradition of the genre’s great classics, powered by Unreal Engine 5.',
      ],
    },
    genre: { fr: 'City-builder, Rome antique', en: 'City-builder, Ancient Rome' },
    engine: 'Unreal Engine 5',
    platforms: { fr: 'PC (Steam)', en: 'PC (Steam)' },
    status: { fr: 'Bientôt en accès anticipé sur Steam', en: 'Coming to Steam Early Access' },
    features: {
      fr: [
        { title: 'Une ville vivante', text: 'Passants, charrettes et marchands remplissent les rues que vous tracez.' },
        { title: 'Monuments', text: 'Forum, temples, Colisée : la grandeur de Rome se construit pierre par pierre.' },
        { title: 'Port et commerce', text: 'Les navires apportent ce que vos terres ne produisent pas.' },
        { title: 'Le feu et la pluie', text: 'Incendies à maîtriser, météo changeante : la cité doit tenir bon.' },
      ],
      en: [
        { title: 'A living city', text: 'Passers-by, carts and merchants fill the streets you lay out.' },
        { title: 'Monuments', text: 'Forum, temples, Colosseum: Rome’s glory is built stone by stone.' },
        { title: 'Harbour and trade', text: 'Ships bring in what your lands cannot produce.' },
        { title: 'Fire and rain', text: 'Fires to contain, changing weather: the city has to hold.' },
      ],
    },
    shots: [
      { src: '/images/aedilis/ville-panorama.webp', alt: { fr: 'La cité le long du fleuve', en: 'The city along the river' } },
      { src: '/images/aedilis/marche.webp', alt: { fr: 'Le marché et ses étals', en: 'The market and its stalls' } },
      { src: '/images/aedilis/colisee-pluie.webp', alt: { fr: 'Le Colisée sous la pluie', en: 'The Colosseum in the rain' } },
      { src: '/images/aedilis/port.webp', alt: { fr: 'Le port au bord du fleuve', en: 'The river harbour' } },
      { src: '/images/aedilis/temple.webp', alt: { fr: 'Un temple entre les ateliers', en: 'A temple among the workshops' } },
      { src: '/images/aedilis/incendie.webp', alt: { fr: 'Une maison en feu', en: 'A house on fire' } },
      { src: '/images/aedilis/remparts-cavalerie.webp', alt: { fr: 'Les remparts et la cavalerie', en: 'The walls and the cavalry' } },
      { src: '/images/aedilis/barbares.webp', alt: { fr: 'Les barbares approchent', en: 'The barbarians are coming' } },
      { src: '/images/aedilis/champs-pluie.webp', alt: { fr: 'Une ferme sous la pluie', en: 'A farm in the rain' } },
      { src: '/images/aedilis/ville-chantier.webp', alt: { fr: 'La cité en plein chantier', en: 'The city under construction' } },
    ],
    links: [
      { label: { fr: 'Ajouter à ma liste de souhaits sur Steam', en: 'Wishlist on Steam' }, href: 'https://store.steampowered.com/app/5671250/Aedilis/' },
    ],
  },
  {
    slug: 'esport-manager',
    title: { fr: 'Esport Manager', en: 'Esport Manager' },
    short: 'EM',
    accent: '#3cc8ff',
    accent2: '#ff4a6b',
    bg: '#060a14',
    art: 'esport',
    cover: '/images/esport/couverture.webp',
    heroVideo: '/videos/esport-boucle.mp4',
    itchEmbed: '5477538',
    effect: 'ticker',
    tagline: {
      fr: 'Recrutez, entraînez, gagnez. Menez votre équipe jusqu’au Mondial.',
      en: 'Scout, train, win. Lead your team all the way to the Worlds.',
    },
    pitch: {
      fr: [
        "Prenez les commandes d'une structure esport. Repérez les talents, bâtissez vos équipes et faites-les grimper des divisions jusqu'aux plus grandes compétitions.",
        'MOBA, FPS, jeux de combat : chaque discipline a ses ligues, ses tournois et ses matchs à suivre comme une vraie retransmission.',
      ],
      en: [
        'Take charge of an esports organisation. Spot talent, build your rosters and climb the divisions up to the biggest competitions.',
        'MOBA, FPS, fighting games: each discipline has its own leagues, tournaments and matches you watch like a real broadcast.',
      ],
    },
    genre: { fr: 'Gestion sportive, esport', en: 'Sports management, esports' },
    engine: 'Godot 4',
    platforms: { fr: 'PC (itch.io)', en: 'PC (itch.io)' },
    status: { fr: 'Gratuit sur itch.io', en: 'Free on itch.io' },
    free: true,
    features: {
      fr: [
        { title: 'Plusieurs disciplines', text: 'MOBA, FPS et jeux de combat, chacun avec ses règles et ses stars.' },
        { title: 'Du local au Mondial', text: 'Ligues, divisions, playoffs, Majors et Mondial, avec leurs arbres de phases finales.' },
        { title: 'Des matchs en direct', text: 'Draft, veto, fil des éliminations, mini-carte animée : comme devant un stream.' },
        { title: 'Recrutement', text: 'Fiches joueurs, radar des attributs et potentiel estimé par vos recruteurs.' },
      ],
      en: [
        { title: 'Several disciplines', text: 'MOBA, FPS and fighting games, each with its own rules and stars.' },
        { title: 'From local to Worlds', text: 'Leagues, divisions, playoffs, Majors and Worlds, with full playoff brackets.' },
        { title: 'Live matches', text: 'Draft, veto, kill feed, animated minimap: just like watching a stream.' },
        { title: 'Scouting', text: 'Player cards, attribute radars and potential estimated by your scouts.' },
      ],
    },
    shots: [
      { src: '/images/esport/match-combat.webp', alt: { fr: 'Un combo sur les toits de Paris', en: 'A combo on the rooftops of Paris' } },
      { src: '/images/esport/match-moba.webp', alt: { fr: 'Un match de MOBA en cours', en: 'A MOBA match in progress' } },
      { src: '/images/esport/match-fps.webp', alt: { fr: 'La carte décisive d’une série FPS', en: 'The deciding map of an FPS series' } },
      { src: '/images/esport/tableau-de-bord.webp', alt: { fr: 'Le tableau de bord de l’orga', en: 'The organisation’s dashboard' } },
      { src: '/images/esport/recrutement.webp', alt: { fr: 'Le marché des joueurs', en: 'The player market' } },
      { src: '/images/esport/fiche-joueur.webp', alt: { fr: 'La fiche d’un joueur', en: 'A player profile' } },
      { src: '/images/esport/mercato.webp', alt: { fr: 'La fenêtre des transferts', en: 'The transfer window' } },
      { src: '/images/esport/entrainement.webp', alt: { fr: 'Tactique et entraînement', en: 'Tactics and training' } },
      { src: '/images/esport/classement.webp', alt: { fr: 'Les classements de mi-saison', en: 'The mid-season standings' } },
      { src: '/images/esport/menu.webp', alt: { fr: 'La création d’une partie', en: 'Starting a new game' } },
    ],
    links: [
      { label: { fr: 'Jouer gratuitement sur itch.io', en: 'Play for free on itch.io' }, href: 'https://shady-games1.itch.io/esport-manager' },
    ],
  },
  {
    slug: 'la-troupe-des-cendres',
    title: { fr: 'La Troupe des Cendres', en: 'The Ashen Company' },
    short: 'TC',
    accent: '#f5975a',
    accent2: '#a97cff',
    bg: '#140f18',
    cover: '/images/troupe/couverture.webp',
    effect: 'embers',
    tagline: {
      fr: 'Son village réduit en cendres, Aubin fonde une troupe de mercenaires.',
      en: 'His village burnt to ashes, Aubin founds a band of mercenaries.',
    },
    pitch: {
      fr: [
        'Royaume d’Avelonne. Depuis deux ans, la guerre contre Sarvèse emporte les hommes, un village après l’autre. À Vauclair, il ne reste que les femmes, les anciens… et Aubin, dix-neuf ans.',
        'Un matin, sa mère l’envoie acheter du bois au village voisin. Quand il revient, Vauclair n’est plus que cendres. En chemin vers la grande ville, il croise Luc, un jeune homme mystérieux… et ensemble, ils vont fonder la Troupe des Cendres.',
      ],
      en: [
        'The kingdom of Avelonne. For two years, the war against Sarvèse has been taking the men away, one village after another. In Vauclair, only the women, the elders… and nineteen-year-old Aubin remain.',
        'One morning, his mother sends him to buy firewood in the next village. When he comes back, Vauclair is nothing but ashes. On the road to the city, he meets Luc, a mysterious young man… Together, they will found the Ashen Company.',
      ],
    },
    genre: { fr: 'RPG d’action, pixel art', en: 'Action RPG, pixel art' },
    engine: 'Godot 4',
    platforms: { fr: 'PC Windows (itch.io)', en: 'Windows PC (itch.io)' },
    status: { fr: 'Démo bientôt sur itch.io', en: 'Demo coming soon to itch.io' },
    features: {
      fr: [
        { title: 'Pixel art et low poly', text: 'Des personnages en pixel art dans un monde 3D low poly, caméra qui pivote par crans.' },
        { title: 'Combats nerveux', text: 'Combo de trois coups, bouclier et roulade face aux pillards, archers et loups.' },
        { title: 'Les rêves des champignons', text: 'Un champignon au coin du feu, et vous voilà face à un dragon, dans un donjon de songe.' },
        { title: 'Villages vivants', text: 'Poules en fuite, chat perdu, petit voleur à poursuivre : des quêtes annexes partout.' },
      ],
      en: [
        { title: 'Pixel art meets low poly', text: 'Pixel-art characters in a low-poly 3D world, with a camera that turns in steps.' },
        { title: 'Punchy combat', text: 'Three-hit combo, shield and dodge roll against raiders, archers and wolves.' },
        { title: 'Mushroom dreams', text: 'Eat a mushroom by the campfire and wake up facing a dragon in a dream dungeon.' },
        { title: 'Lively villages', text: 'Runaway hens, a lost cat, a little thief to chase: side quests everywhere.' },
      ],
    },
    shots: [
      { src: '/images/troupe/vauclair-a-l-aube.webp', alt: { fr: 'Vauclair à l’aube', en: 'Vauclair at dawn' } },
      { src: '/images/troupe/le-dragon-du-songe.webp', alt: { fr: 'Le dragon du Songe', en: 'The Dream Dragon' } },
      { src: '/images/troupe/combat-au-camp-des-pillards.webp', alt: { fr: 'Combat au camp des pillards', en: 'Fighting at the raiders’ camp' } },
      { src: '/images/troupe/la-place-de-pontaren.webp', alt: { fr: 'La place de Pontaren', en: 'Pontaren’s square' } },
      { src: '/images/troupe/vauclair-en-cendres.webp', alt: { fr: 'Vauclair en cendres', en: 'Vauclair in ashes' } },
      { src: '/images/troupe/dialogues-a-choix.webp', alt: { fr: 'Dialogues à choix', en: 'Branching dialogue' } },
      { src: '/images/troupe/au-coin-du-feu.webp', alt: { fr: 'Au coin du feu', en: 'By the campfire' } },
    ],
    clips: [
      { src: '/videos/troupe/dragon.mp4', alt: { fr: 'Le dragon', en: 'The dragon' } },
      { src: '/videos/troupe/combat.mp4', alt: { fr: 'Le combat', en: 'Combat' } },
      { src: '/videos/troupe/pigeons.mp4', alt: { fr: 'Les pigeons', en: 'The pigeons' } },
    ],
    links: [],
  },
];

export const getGame = (slug: string) => games.find((g) => g.slug === slug)!;
export const nextGame = (slug: string) => {
  const i = games.findIndex((g) => g.slug === slug);
  return games[(i + 1) % games.length];
};
