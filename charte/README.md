# Charte graphique Shady

Ouvre `charte-graphique-shady.pdf` pour les règles, ou `charte.html` dans un navigateur.

| Dossier | Contenu |
|---|---|
| `logos/` | Les 3 logos en SVG et PNG transparent : horizontal, vertical, symbole ; 4 versions de couleur |
| `avatars/` | Photos de profil 1024 × 1024 |
| `steam/`, `itch/` | Visuels de Shady Games |
| `fab/` | Visuels de Shady Props, avec un cadre transparent pour les captures d'assets |
| `play-store/` | Visuels de Shady Apps |
| `reseaux-sociaux/` | 10 formats pour chacune des 3 marques |
| `vendeur/` | Le vendeur en 3D, fond transparent, 2400 px |
| `favicon/` | Icônes pour le site |
| `source/` | Les scripts qui fabriquent tout |

## Refaire un visuel

Les tailles et les placements sont dans `PLATEFORMES`, dans `source/generer.py`.

```
npm install
pip install fonttools brotli playwright pypdf bpy svgpathtools
python3 charte/source/vendeur.py games charte/vendeur/shady-games-vendeur.png 2400 72
python3 charte/source/generer.py            # tout
python3 charte/source/generer.py youtube    # seulement les fichiers dont le nom contient « youtube »
python3 charte/source/pdf.py
```

Polices : Unbounded et Inter, gratuites (licence SIL Open Font).
