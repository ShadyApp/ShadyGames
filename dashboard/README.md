# Tableau de bord du studio

Une page à ouvrir sur le NAS (ou sur une tablette accrochée au mur) qui réunit :

| Module | Ce qu'il montre | Il faut |
|---|---|---|
| **Ventes** | le total du mois toutes boutiques confondues (en €), et un graphique jour par jour | au moins une boutique branchée |
| **Steam** | abonnés, avis, joueurs en ligne ; avec la clé financière : ventes et listes de souhaits jour par jour | le numéro de chaque jeu, et une clé pour les ventes |
| **itch.io** | vues, téléchargements, achats et revenus de chaque jeu | une clé d'API itch.io |
| **Google Play** | installations, appareils actifs, note, ventes | un compte de service Google |
| **Maison** (Home Assistant) | capteurs, interrupteurs cliquables, scènes, courbe sur 24 h | un jeton Home Assistant |
| **NAS** | processeur, mémoire, disques, température, conteneurs Docker | rien |
| **Sites en ligne** | ton site et ta page itch.io répondent-ils ? temps de réponse, disponibilité sur 24 h | rien |
| **GitHub** | derniers commits, état de la mise en ligne du site | rien (un jeton si le dépôt est privé) |
| **Météo** | temps actuel et 5 jours | rien |
| **À venir** | compte à rebours vers tes sorties, festivals, salons | rien |
| **Discord** | membres et membres en ligne | ton lien d'invitation |

Un module non configuré n'apparaît pas : il est listé en bas de page, avec ce qu'il manque.

## L'essayer tout de suite (chiffres inventés)

Sur ton PC, avec [Node.js](https://nodejs.org) 22 ou plus, dans ce dossier :

```
npm install
npm run demo
```

Puis ouvre http://localhost:8080.

## L'installer sur un NAS UGREEN (UGOS Pro)

L'image Docker est construite par GitHub et publiée sur `ghcr.io/shadyapp/shady-dashboard` à chaque modification du dossier `dashboard/` sur `main`. Le NAS la télécharge : il n'y a aucun fichier à copier.

> Les noms des menus peuvent varier un peu selon la version d'UGOS et la langue choisie.

1. **Installe Docker** : *App Center* → *Docker* → *Installer* (si ce n'est pas déjà fait).
2. **Prépare le dossier** : dans *Fichiers*, ouvre le dossier partagé `docker` (crée-le s'il n'existe pas), puis crée dedans un dossier `dashboard`. Son chemin complet est alors `/volume1/docker/dashboard` (si tes disques sont sur un autre volume, c'est `/volume2/...` : l'appli *Fichiers* l'indique dans les propriétés du dossier).
3. **Crée le projet** : *Docker* → *Projet* → *Créer*.
   - Nom : `dashboard`
   - Chemin de stockage : le dossier `docker/dashboard` créé juste avant
   - Configuration : colle le contenu de [`docker-compose.yml`](docker-compose.yml). Si ton chemin n'est pas `/volume1/docker/dashboard`, corrige la ligne `volumes`.
   - Valide avec *Déployer*.
4. **Ouvre** `http://ADRESSE-DU-NAS:8080` : le tableau de bord s'affiche déjà avec le NAS, la météo, les sites et GitHub.

Au premier démarrage, deux fichiers apparaissent dans `docker/dashboard/data` :

| Fichier | À quoi il sert |
|---|---|
| `config.yml` | tes jeux, tes entités Home Assistant, ta ville… |
| `secrets.env` | les clés secrètes (Steam, itch.io, Home Assistant…) |

Pour les modifier, le plus simple est d'ouvrir le dossier partagé depuis ton PC (Windows : tape `\\ADRESSE-DU-NAS\docker` dans l'explorateur ; Mac : *Finder → Aller → Se connecter au serveur* → `smb://ADRESSE-DU-NAS/docker`) et de les ouvrir avec le Bloc-notes. **Ensuite, redémarre le conteneur** : *Docker* → *Conteneur* → `shady-dashboard` → *Redémarrer*.

Pour voir ce qui se passe (une clé refusée par exemple) : *Docker* → *Conteneur* → `shady-dashboard` → *Journal*. Les erreurs s'affichent aussi en rouge sur la carte concernée.

**Mettre à jour** : dans *Docker* → *Image*, télécharge de nouveau `ghcr.io/shadyapp/shady-dashboard:latest`, puis redémarre le projet. En SSH, c'est `docker compose pull && docker compose up -d` dans `/volume1/docker/dashboard`.

Bon à savoir sur UGREEN :
- **Home Assistant sur le même NAS** : dans `config.yml`, mets `http://ADRESSE-DU-NAS:8123` et pas `localhost` (le tableau de bord tourne dans son propre conteneur).
- **Espace disque** : le dossier `data` est sur le volume principal, donc la jauge « Dossier du tableau de bord » montre déjà l'espace libre de ce volume. Renomme-la dans `config.yml` (rubrique `system.disks`) si tu veux, par exemple `Volume 1`.
- Le port 8080 est déjà pris ? Change `"8080:8080"` en `"8090:8080"` dans la configuration du projet.

## L'installer sur un autre NAS ou un PC

Même principe avec n'importe quel Docker (Synology *Container Manager → Projet*, QNAP *Container Station*, Unraid, TrueNAS SCALE, Linux) : utilise [`docker-compose.yml`](docker-compose.yml) en corrigeant le chemin du dossier `data`, puis `docker compose up -d`. Pour construire l'image toi-même au lieu de la télécharger, remplace la ligne `image:` par `build: .` et lance `docker compose up -d --build` dans ce dossier.

## Brancher chaque module

### Steam

1. Dans `config.yml`, rubrique `steam`, ajoute chaque jeu avec son numéro (le nombre dans l'adresse de sa page : `store.steampowered.com/app/`**`123456`**`/...`). Les abonnés, avis et joueurs en ligne s'affichent déjà.
2. **Ventes et listes de souhaits** : dans Steamworks, *Utilisateurs et autorisations → Gérer les groupes*, crée un groupe **« API financière »** (Financial API Group), puis génère sa clé Web API. Colle-la dans `secrets.env` : `STEAM_FINANCIAL_KEY=...`. Si Steamworks te propose de limiter la clé à certaines adresses IP, mets l'adresse IP publique de ta box.

Bon à savoir :
- Au premier lancement, tout l'historique des ventes est récupéré. Les listes de souhaits arrivent jour par jour (60 jours par heure), donc le chiffre « Souhaits en attente » se complète en quelques heures.
- Steam publie les chiffres de la veille : la journée en cours reste vide.
- Les montants Steam sont les **ventes nettes** (après remboursements et TVA) **avant** la part de Valve.

### itch.io

Sur itch.io : *Paramètres → Clés d'API → Generate new API key*. Colle-la dans `secrets.env` : `ITCH_API_KEY=...`. Tous les jeux du compte apparaissent tout seuls.

itch.io ne donne que des totaux : le tableau de bord en garde un relevé par jour. Les chiffres « par jour » (et la part itch.io du graphique des ventes) apparaissent donc **à partir du deuxième jour**, et seulement pour les jours où le NAS était allumé.

### Google Play

C'est le plus long à préparer (une fois pour toutes) :

1. Sur [console.cloud.google.com](https://console.cloud.google.com), crée un projet, puis *IAM et administration → Comptes de service → Créer un compte de service*. Pas besoin de rôle. Ouvre-le, onglet *Clés → Ajouter une clé → JSON* : un fichier se télécharge.
2. Renomme ce fichier `google-service-account.json` et dépose-le dans le dossier `data/` du tableau de bord.
3. Dans la **Play Console** : *Utilisateurs et autorisations → Inviter des utilisateurs*, colle l'adresse e-mail du compte de service (elle finit par `iam.gserviceaccount.com`) et coche **« Afficher les informations sur l'application et télécharger les rapports groupés »** et **« Afficher les données financières »**.
4. Toujours dans la Play Console : *Télécharger des rapports → Statistiques → Copier l'URI Cloud Storage*. Ça donne `gs://pubsite_prod_rev_0123...` : c'est le `bucket` à mettre dans `config.yml`, rubrique `play`, avec le nom de paquet de chaque jeu.

L'accès peut mettre jusqu'à 24 h à fonctionner après l'invitation. Google publie ses rapports avec 1 à 2 jours de retard.

### Home Assistant

1. Dans Home Assistant : clique sur ton profil (en bas à gauche) → onglet *Sécurité* → *Jetons d'accès longue durée* → *Créer un jeton*. Colle-le dans `secrets.env` : `HA_TOKEN=...`.
2. Dans `config.yml`, rubrique `homeassistant`, mets l'adresse de Home Assistant et la liste des entités à afficher (leur identifiant se trouve dans *Paramètres → Appareils et services → Entités*).
   - Un **capteur** affiche sa valeur. Ajoute `graph: true` pour sa courbe sur 24 h (pratique pour la consommation électrique).
   - Une **lumière**, une **prise** (`switch`) ou un `input_boolean` devient un bouton qui allume / éteint.
   - Une **scène**, un **script** ou un **bouton** devient un bouton « Lancer ».

Seules les entités listées dans `config.yml` peuvent être commandées depuis le tableau de bord.

### Le NAS

Processeur, mémoire et température marchent sans rien faire. Le dossier `data` montre déjà l'espace libre de son volume. Pour surveiller d'autres volumes, monte-les en lecture seule dans la configuration du projet (par exemple `- /volume2:/nas/volume2:ro`), puis ajoute-les dans `config.yml`, rubrique `system.disks`.

Pour la **liste des conteneurs Docker**, décommente la ligne `docker.sock` dans la configuration du projet et mets `docker: true` dans `config.yml`. Attention : même monté en « lecture seule », ce fichier donne au conteneur le contrôle complet de Docker. Le tableau de bord ne fait que lire la liste, mais garde cette option pour un NAS qui n'est pas exposé sur Internet.

### Les autres

- **Météo** : mets ta ville et ses coordonnées dans `config.yml` (clic droit sur Google Maps → les deux nombres).
- **Sites en ligne** : ajoute les adresses à surveiller, y compris celles de ta maison (`http://192.168.1.20:8123`).
- **GitHub** : déjà réglé sur le dépôt du site. S'il est privé, ajoute `GITHUB_TOKEN` dans `secrets.env` (*GitHub → Settings → Developer settings → Fine-grained tokens*, accès en lecture seule à ce dépôt, droits *Contents*, *Metadata* et *Actions* en lecture).
- **Discord** : la fin de ton lien d'invitation permanent (`discord.gg/`**`abcd1234`**).
- **À venir** : une liste de noms et de dates (`2027-02-01`). Les événements passés disparaissent tout seuls.

## Sécurité

- Le tableau de bord montre tes revenus et commande ta maison : **ne l'ouvre pas directement sur Internet.**
- Pour y accéder hors de chez toi, le plus simple est [Tailscale](https://tailscale.com) (gratuit, il existe un paquet pour Synology, QNAP et Unraid), ou le proxy inversé du NAS **avec** un mot de passe : `DASHBOARD_PASSWORD=...` dans `secrets.env`.
- `secrets.env` contient tes clés : ne l'envoie jamais sur GitHub et ne le partage pas.

## Où sont les choses

| Quoi | Où |
|---|---|
| Les clés secrètes | `data/secrets.env` (ou `.env` sur un PC) |
| Les réglages (jeux, entités, ville…) | `data/config.yml` |
| L'historique (relevés itch.io, ventes, disponibilité des sites) | `data/history.json` : garde-le en sauvegarde |
| Le serveur, une source par fichier | `server/sources/` |
| La page | `public/` (`app.js` pour les cartes, `charts.js` pour les graphiques, `style.css` pour les couleurs) |

Les messages du serveur (erreurs de clé, etc.) s'affichent dans les journaux du conteneur (Synology : *Container Manager → Conteneur → Journal*) et en rouge sur la carte concernée.

## Idées pour la suite

- **YouTube / TikTok** : abonnés et vues des trailers (clé YouTube Data API).
- **Visites du site** : avec [GoatCounter](https://www.goatcounter.com) (le site sait déjà s'y brancher via `goatcounter` dans `src/data/site.ts`).
- **Abonnés à la newsletter** : Buttondown a une API.
- **Alertes** : une notification Home Assistant (ou Discord) quand une vente tombe, qu'un site tombe ou qu'un disque dépasse 90 %.
- **Mode affichage mural** : une tablette en mode kiosque sur la page, qui passe en sombre la nuit grâce à Home Assistant.
