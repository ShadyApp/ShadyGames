/**
 * Réglages du studio. Un champ laissé vide n'est simplement pas affiché sur le site.
 */
export const site = {
  name: 'Shady Games',
  founder: 'Nicolas',
  basedIn: { fr: 'France', en: 'France' },
  founded: '2026',
  email: '', // ex. 'contact@shadygames.fr' : affiché dans le pied de page et le kit presse

  /** Lien d'invitation Discord (ex. 'https://discord.gg/xxxx') : affiche la section « Rejoindre la communauté ». */
  discord: '',
  /**
   * Inscription par e-mail. Avec Buttondown (gratuit) : ton nom d'utilisateur Buttondown,
   * ex. 'shadygames'. Le formulaire apparaît dans la section communauté.
   */
  buttondown: '',
  /** Statistiques de visite GoatCounter (gratuit) : ton code, ex. 'shadygames' pour shadygames.goatcounter.com */
  goatcounter: 'shadygames',

  socials: [
    { label: 'Discord', href: '' },
    { label: 'YouTube', href: '' },
    { label: 'TikTok', href: '' },
    { label: 'X', href: 'https://x.com/ShadyGamesfr' },
    { label: 'itch.io', href: 'https://shady-games1.itch.io' },
    { label: 'Steam', href: 'https://store.steampowered.com/app/5671250/Aedilis/' },
  ],
};

export const activeSocials = site.socials
  .map((s) => (s.label === 'Discord' && !s.href && site.discord ? { ...s, href: site.discord } : s))
  .filter((s) => s.href);
export const hasCommunity = !!(site.discord || site.buttondown);
