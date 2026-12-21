import fs from 'node:fs';

/**
 * Droits des fichiers dans le dossier data.
 * - Par défaut, les fichiers créés (config.yml, secrets.env, history.json) sont modifiables
 *   par tout le monde sur le NAS : tu peux les éditer depuis l'appli Fichiers ou en réseau.
 * - Avec PUID et PGID (ton numéro d'utilisateur et de groupe sur le NAS), le serveur
 *   abandonne les droits root et tourne sous ton compte : les fichiers sont alors à toi.
 */
process.umask(0o000);

const puid = parseInt(process.env.PUID || '', 10);
const pgid = parseInt(process.env.PGID || process.env.PUID || '', 10);

if (Number.isInteger(puid) && process.getuid?.() === 0) {
  const dir = process.env.DATA_DIR || '/data';
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.chownSync(dir, puid, pgid);
  } catch { /* dossier déjà à toi */ }
  const groups = [pgid];
  try {
    // Socket Docker monté : on garde son groupe pour pouvoir lister les conteneurs.
    const st = fs.statSync('/var/run/docker.sock');
    if (st.gid !== 0) groups.push(st.gid);
    else console.log('[droits] docker.sock est réservé à root : la liste des conteneurs restera vide avec PUID.');
  } catch { /* pas de socket Docker */ }
  process.setgroups(groups);
  process.setgid(pgid);
  process.setuid(puid);
  console.log(`[droits] Le serveur tourne sous l'utilisateur ${puid}:${pgid}.`);
}
