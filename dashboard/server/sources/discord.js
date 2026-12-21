import { getJson } from '../util.js';

/** Discord : nombre de membres et de membres en ligne, grâce au lien d'invitation (sans bot). */
export default {
  id: 'discord',
  every: 15 * 60 * 1000,
  enabled: (cfg) => !!cfg.discord?.invite,

  async run({ cfg }) {
    const code = String(cfg.discord.invite).replace(/^.*\//, '');
    const j = await getJson(`https://discord.com/api/v10/invites/${encodeURIComponent(code)}?with_counts=true`);
    return {
      name: j.guild?.name || 'Discord',
      members: j.approximate_member_count ?? null,
      online: j.approximate_presence_count ?? null,
      url: `https://discord.gg/${code}`,
    };
  },
};
