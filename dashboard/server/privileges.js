import fs from 'node:fs';
import path from 'node:path';

/**
 * Dans l'image Docker (DROP_PRIVILEGES=1), le serveur démarre en root juste le temps de
 * donner le dossier data à l'utilisateur « node », puis il abandonne les droits root.
 * Ça évite les erreurs « permission refusée » quand le NAS crée le dossier data en root.
 */
const NODE_UID = 1000;
const NODE_GID = 1000;

function chownTree(p) {
  try { fs.chownSync(p, NODE_UID, NODE_GID); } catch { return; }
  let entries = [];
  try { entries = fs.readdirSync(p, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const full = path.join(p, e.name);
    if (e.isDirectory()) chownTree(full);
    else try { fs.chownSync(full, NODE_UID, NODE_GID); } catch { /* fichier en lecture seule */ }
  }
}

if (process.env.DROP_PRIVILEGES === '1' && process.getuid?.() === 0) {
  const dir = process.env.DATA_DIR || '/data';
  fs.mkdirSync(dir, { recursive: true });
  chownTree(dir);
  const groups = [NODE_GID];
  let stayRoot = false;
  try {
    // Socket Docker monté : on garde son groupe pour pouvoir lister les conteneurs.
    const st = fs.statSync('/var/run/docker.sock');
    if (st.gid === 0) stayRoot = true; // réservé à root (fréquent sur Synology)
    else groups.push(st.gid);
  } catch { /* pas de socket Docker */ }
  if (stayRoot) {
    console.log('[droits] docker.sock appartient à root : le serveur reste en root pour pouvoir le lire.');
  } else {
    process.setgroups(groups);
    process.setgid(NODE_GID);
    process.setuid(NODE_UID);
  }
}
