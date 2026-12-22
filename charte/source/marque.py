"""Tracés de la marque Shady : symboles, textes vectorisés et logos assemblés (SVG)."""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
NUIT, CLAIR, ROSE, CYAN, JAUNE = '#07060b', '#f3f1f7', '#ff4a6b', '#3cc8ff', '#ffc21a'
MARQUES = {
    'games': dict(mot='GAMES', c1=ROSE, c2=CYAN),
    'props': dict(mot='PROPS', c1=JAUNE, c2=ROSE),
    'apps': dict(mot='APPS', c1=CYAN, c2=JAUNE),
}

# Lunettes, repère 200 x 72 : barre droite, verres du site, pont net.
LUNETTES = ('M4 14 H88 Q100 5 112 14 H196 V24 H192.3 L187 50 Q184 64 168 64 H132 Q117 64 114 50 L109.7 24 '
            'Q100 18 90.3 24 L86 50 Q83 64 68 64 H32 Q16 64 13 50 L7.7 24 H4 Z')
# Reflets, tracés en sens inverse pour rester des trous dans la forme.
REFLETS = ('M30 24 L26 46 Q28 52 34 54 L46 24 Z M52 24 L38 56 H44 L58 24 Z '
           'M132 24 L128 46 Q130 52 136 54 L148 24 Z M154 24 L140 56 H146 L160 24 Z')
MANETTE = ('M52 34 H148 C176 34 186 54 190 86 L198 138 C201 166 176 176 160 158 L140 134 H60 L40 158 '
           'C24 176 -1 166 2 138 L10 86 C14 54 24 34 52 34 Z')
CAISSE = 'M100 3 L185 49.5 L100 96 L15 49.5 Z M11 58 L95.5 104 V197 L11 151 Z M189 58 L104.5 104 V197 L189 151 Z'
TEL = 'M58 1 H142 Q164 1 164 23 V177 Q164 199 142 199 H58 Q36 199 36 177 V23 Q36 1 58 1 Z'
TEL_TROUS = 'M86 15 H114 A4.5 4.5 0 0 1 114 24 H86 A4.5 4.5 0 0 1 86 15 Z M80 146 H120 A5 5 0 0 1 120 156 H80 A5 5 0 0 1 80 146 Z'
OBJET = {  # contour, trous, échelle des lunettes, y des lunettes, boîte utile (x0,y0,x1,y1)
    'games': (MANETTE, '', .86, 50, (1, 34, 199, 168)),
    'props': (CAISSE, '', .88, 84, (11, 3, 189, 197)),
    'apps': (TEL, TEL_TROUS, .6, 56, (36, 1, 164, 199)),
}
_uid = 0


def symbole(m, couleur, verres=None):
    """Objet avec les lunettes réellement évidées (masque) : le fond se voit au travers."""
    global _uid
    _uid += 1
    o, t, k, y, _ = OBJET[m]
    tr = f'translate({100 - 100 * k:.2f} {y}) scale({k})'
    return (f'<mask id="m{_uid}" maskUnits="userSpaceOnUse" x="-5" y="-5" width="210" height="210">'
            f'<rect x="-5" y="-5" width="210" height="210" fill="#fff"/><path d="{t}" fill="#000"/>'
            f'<g transform="{tr}"><path d="{LUNETTES}" fill="#000"/><path d="{REFLETS}" fill="#fff"/></g></mask>'
            f'<path d="{o}" fill="{couleur}" mask="url(#m{_uid})"/>'
            + (f'<g transform="{tr}">{lunettes(verres)}</g>' if verres else ''))


def lunettes(couleur):
    return f'<path fill-rule="evenodd" fill="{couleur}" d="{LUNETTES} {REFLETS}"/>'


_polices = {}


def texte(mot, graisse, taille, largeur=None, interlettre=0.0):
    """Texte Unbounded vectorisé, calé sur son bord gauche. Renvoie (path, largeur, hauteur des capitales)."""
    f = _polices.setdefault(graisse, TTFont(
        f'{RACINE}/node_modules/@fontsource/unbounded/files/unbounded-latin-{graisse}-normal.woff2'))
    gs, cmap, e = f.getGlyphSet(), f.getBestCmap(), taille / f['head'].unitsPerEm
    noms = [cmap[ord(c)] for c in mot]
    bornes = []
    for n in noms:
        b = BoundsPen(gs); gs[n].draw(b); bornes.append(b.bounds)
    encre = sum(b[2] - b[0] for b in bornes) * e
    if largeur is not None:  # justifié : même blanc entre chaque lettre
        esp = (largeur - encre) / (len(mot) - 1)
    pen, x = SVGPathPen(gs, lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')), 0
    for i, n in enumerate(noms):
        b = bornes[i]
        ox = x - b[0] * e
        if mot[i] == 'E':  # le E d'Unbounded a un fût cassé : on le redresse
            l, H, a = b[2] - b[0], b[3], .19 * b[3]
            pts = [(0, 0), (l, 0), (l, a), (a * 1.12, a), (a * 1.12, (H - a) / 2), (l * .94, (H - a) / 2),
                   (l * .94, (H + a) / 2), (a * 1.12, (H + a) / 2), (a * 1.12, H - a), (l, H - a), (l, H), (0, H)]
            tp = TransformPen(pen, (e, 0, 0, -e, x, 0))
            tp.moveTo(pts[0]); [tp.lineTo(q) for q in pts[1:]]; tp.closePath()
        else:
            gs[n].draw(TransformPen(pen, (e, 0, 0, -e, ox, 0)))
        if largeur is not None:
            x += (b[2] - b[0]) * e + esp
        else:
            x = ox + gs[n].width * e + interlettre * taille
    fin = largeur if largeur is not None else ox + bornes[-1][2] * e
    return pen.getCommands(), fin, f['OS/2'].sCapHeight * e


def svg(contenu, w, h, marge=0, fond=None):
    r = f'<rect x="{-marge}" y="{-marge}" width="{w + 2 * marge:.1f}" height="{h + 2 * marge:.1f}" fill="{fond}"/>' if fond else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-marge} {-marge} {w + 2 * marge:.1f} {h + 2 * marge:.1f}">{r}{contenu}</svg>')


def bloc_mots(m, ca, cb, taille=100):
    d1, w, h1 = texte('SHADY', 900, taille, interlettre=.022)
    d2, _, h2 = texte(MARQUES[m]['mot'], 500, taille * .56, largeur=w)
    ecart = taille * .24
    h = h1 + ecart + h2
    return (f'<path fill="{ca}" d="{d1}" transform="translate(0 {h1:.2f})"/>'
            f'<path fill="{cb}" d="{d2}" transform="translate(0 {h:.2f})"/>'), w, h


def logo(m, sens, csym, ca, cb):
    mots, w, h = bloc_mots(m, ca, cb)
    x0, y0, x1, y1 = OBJET[m][4]
    if sens == 'horizontal':
        H = h * (1.12 if m == 'games' else 1.36)
        k = H / (y1 - y0); lw = (x1 - x0) * k; g = 34
        T = max(H, h)
        c = (f'<g transform="translate({-x0 * k:.2f} {(T - H) / 2 - y0 * k:.2f}) scale({k:.4f})">{symbole(m, csym, NUIT if ca == NUIT else None)}</g>'
             f'<g transform="translate({lw + g:.2f} {(T - h) / 2:.2f})">{mots}</g>')
        return c, lw + g + w, T
    H = 190 if m == 'games' else 230
    k = H / (y1 - y0); lw = (x1 - x0) * k; g = 40
    W = max(w, lw)
    c = (f'<g transform="translate({(W - lw) / 2 - x0 * k:.2f} {-y0 * k:.2f}) scale({k:.4f})">{symbole(m, csym, NUIT if ca == NUIT else None)}</g>'
         f'<g transform="translate({(W - w) / 2:.2f} {H + g})">{mots}</g>')
    return c, W, H + g + h


def variantes(m):
    q = MARQUES[m]
    return {'couleur-fond-sombre': (q['c1'], CLAIR, q['c2']), 'couleur-fond-clair': (q['c1'], NUIT, NUIT),
            'blanc': ('#ffffff',) * 3, 'noir': ('#000000',) * 3}
