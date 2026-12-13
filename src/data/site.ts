/**
 * Réglages du studio. Un champ laissé vide n'est simplement pas affiché sur le site.
 */
export const site = {
  name: 'Shady Games',
  email: '', // ex. 'contact@shadygames.fr'
  socials: [
    { label: 'Discord', href: '' },
    { label: 'YouTube', href: '' },
    { label: 'TikTok', href: '' },
    { label: 'X', href: '' },
    { label: 'itch.io', href: 'https://shady-games1.itch.io' },
    { label: 'Steam', href: '' },
  ],
};

export const activeSocials = site.socials.filter((s) => s.href);
