# Site Shady Games

Le site du studio : une page d'accueil, une page par jeu et un devlog, en français et en anglais.

Fait avec [Astro](https://astro.build) (site statique très rapide), [GSAP](https://gsap.com) pour les animations et [Lenis](https://lenis.darkroom.engineering) pour le défilement fluide.

## Voir le site sur ton PC

Installe [Node.js](https://nodejs.org) (version 22 ou plus), puis dans ce dossier :

```
npm install
npm run dev
```

Le site s'ouvre sur http://localhost:4321. Chaque modification s'affiche tout de suite.

## Où changer quoi

| Je veux… | Fichier |
|---|---|
| Modifier un jeu (textes, statut, liens Steam ou itch.io) | `src/data/games.ts` |
| Ajouter des images à un jeu | `public/images/<jeu>/`, puis les lister dans `shots` dans `src/data/games.ts` |
| Écrire un article de devlog | un fichier `.md` dans `src/content/devlog/fr/` et le même nom dans `src/content/devlog/en/` |
| Ajouter l'e-mail ou les réseaux sociaux | `src/data/site.ts` |
| Changer les textes de l'interface | `src/i18n.ts` |
| Changer les couleurs ou les polices | le haut de `src/styles/global.css` |

### Les images d'un jeu

Pour chaque image, mets deux tailles en `.webp` : `nom.webp` (1600 px de large) et `nom-800.webp` (800 px). Dès qu'un jeu a des images, son illustration provisoire disparaît.

### Les intros du studio

Dépose `vendeur.mp4` et `lunettes.mp4` dans `public/videos/intros/` : une section « Intro du studio » apparaît alors toute seule sur la page d'accueil.

### Un article de devlog

```md
---
title: "Titre de l'article"
date: 2026-12-20
summary: "Une phrase qui donne envie de lire."
tag: devlog          # ou news
game: aedilis        # facultatif : aedilis, esport-manager ou la-troupe-des-cendres
cover: /images/troupe/au-coin-du-feu.webp   # facultatif
---

Le texte de l'article, en Markdown.
```

## Tableau de bord du studio (sur le NAS)

Le dossier `dashboard/` contient une page à faire tourner sur le NAS : ventes Steam, itch.io et Google Play réunies, Home Assistant, état du NAS et du site, météo… Tout est expliqué dans [`dashboard/README.md`](dashboard/README.md). Il n'est pas mis en ligne avec le site.

## Mise en ligne

Chaque modification envoyée sur la branche `main` met le site à jour automatiquement (GitHub Pages, voir `.github/workflows/deploy.yml`).

Pour utiliser ton propre nom de domaine, crée le fichier `public/CNAME` qui contient juste le domaine (par exemple `shadygames.fr`), puis suis les étapes de GitHub : *Settings → Pages → Custom domain*.
