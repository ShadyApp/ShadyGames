"""Génère tous les logos et toutes les bannières. Usage : python3 generer.py [filtre]
Prérequis : npm install (police), pip install fonttools brotli playwright ; vendeurs déjà rendus dans ../vendeur."""
import os, sys, re
from playwright.sync_api import sync_playwright
from marque import *

C = os.path.dirname(ICI)
FILTRE = sys.argv[1] if len(sys.argv) > 1 else ''
VIOLET = '#7a3cff'
CONTOUR = re.compile(r'<svg ')


def bloc(contenu, w, h, css):
    return CONTOUR.sub(f'<svg style="position:absolute;{css}" ', svg(contenu, w, h), 1)


def fond(m, w, h, vx, sol=None):
    q = MARQUES[m]
    L = max(w, h)
    s = (f'<div style="position:absolute;inset:0;background:'
         f'radial-gradient({.42 * L:.0f}px {.42 * L:.0f}px at {vx}px {h * .42:.0f}px,{q["c1"]}66,transparent),'
         f'radial-gradient({.5 * L:.0f}px {.4 * L:.0f}px at 0 {h}px,{q["c2"] if m == "games" else VIOLET}40,transparent),{NUIT}"></div>')
    if sol:  # trottoir éclairé, comme dans l'intro
        s += (f'<div style="position:absolute;left:0;right:0;top:{sol}px;bottom:0;background:linear-gradient(#0c0a14,#07060b)"></div>'
              f'<div style="position:absolute;left:{vx - .4 * h:.0f}px;width:{.8 * h:.0f}px;top:{sol - .03 * h:.0f}px;height:{.16 * h:.0f}px;border-radius:50%;'
              f'background:radial-gradient(closest-side,{q["c1"]}99,{q["c1"]}22 70%,transparent)"></div>')
    return s


GRAIN = ('<svg style="position:absolute;inset:0;width:100%;height:100%;opacity:.05;mix-blend-mode:screen"><filter id="gr">'
         '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2"/></filter><rect width="100%" height="100%" filter="url(#gr)"/></svg>')


def motif(m, w, h, pas, op):
    """Semis des trois symboles et des lunettes."""
    noms, s, j = ['games', 'props', 'apps'], '', 0
    for y in range(0, int(h) + pas, pas):
        for i, x in enumerate(range(-(j % 2) * pas // 2, int(w) + pas, pas)):
            n = m or noms[(i + j) % 3]
            if (i + 2 * j) % 4 == 3:
                g = lunettes(CLAIR if not m else MARQUES[n]['c1']); g = f'<g transform="translate(0 64)">{g}</g>'
            else:
                g = symbole(n, MARQUES[n]['c1'])
            s += f'<g transform="translate({x} {y}) scale({pas * .4 / 200:.4f}) rotate(-12 100 100)">{g}</g>'
        j += 1
    return f'<svg style="position:absolute;inset:0;opacity:{op}" width="{w}" height="{h}">{s}</svg>'


def vendeur(m, haut, cx, y):
    return (f'<img src="file://{C}/vendeur/shady-{m}-vendeur.png" style="position:absolute;width:{haut}px;height:{haut}px;'
            f'left:{cx - haut / 2}px;top:{y}px">')


def logo_a(m, sens, larg, cx, cy, var='couleur-fond-sombre'):
    c, w, h = logo(m, sens, *variantes(m)[var])
    k = larg / w
    return bloc(c, w, h, f'width:{larg}px;height:{h * k:.1f}px;left:{cx - larg / 2}px;top:{cy - h * k / 2:.1f}px')


def sym_a(m, larg, cx, cy, couleur=None):
    """Symbole centré optiquement sur (cx, cy) ; larg = côté du repère 200."""
    x0, y0, x1, y1 = OBJET[m][4]
    k = larg / 200
    return (f'<svg style="position:absolute;left:{cx - (x0 + x1) / 2 * k:.1f}px;top:{cy - (y0 + y1) / 2 * k:.1f}px" '
            f'width="{larg}" height="{larg}" viewBox="0 0 200 200">{symbole(m, couleur or MARQUES[m]["c1"])}</svg>')


def banniere(m, w, h, vh, vx, vy, lw, lx, ly, sens='horizontal', sol=False, mot=0):
    """Toutes les mesures sont en fractions : vh/vy/ly de la hauteur, vx/lx/lw de la largeur."""
    return (fond(m, w, h, vx * w, round((vy + vh * .885) * h) if sol else None)
            + (motif(m, w, h, mot, .05) if mot else '')
            + vendeur(m, vh * h, vx * w, vy * h) + logo_a(m, sens, lw * w, lx * w, ly * h) + GRAIN)


def rogne(m, w, h, f=0.0):
    """Motif seul, sans texte ni personnage."""
    return fond(m, w, h, w * .5) + motif(None if m == 'games' else m, w, h, 240, .10) + GRAIN


PLATEFORMES = {
    'reseaux': [  # nom, largeur, hauteur, réglages
        ('x-banniere-1500x500', 1500, 500, dict(vh=1.7, vx=.8, vy=-.1, lw=.4, lx=.42, ly=.46)),
        ('bluesky-banniere-3000x1000', 3000, 1000, dict(vh=1.7, vx=.8, vy=-.1, lw=.4, lx=.42, ly=.46)),
        ('youtube-banniere-2560x1440', 2560, 1440, dict(vh=.92, vx=.645, vy=.285, lw=.235, lx=.392, ly=.5, mot=190)),
        ('discord-banniere-1920x1080', 1920, 1080, dict(vh=1.02, vx=.73, vy=-.01, lw=.38, lx=.255, ly=.5, sol=True)),
        ('twitch-banniere-1200x480', 1200, 480, dict(vh=1.7, vx=.8, vy=-.1, lw=.4, lx=.31, ly=.5)),
        ('facebook-couverture-1640x624', 1640, 624, dict(vh=1.6, vx=.7, vy=-.08, lw=.33, lx=.32, ly=.46)),
        ('linkedin-banniere-2256x382', 2256, 382, dict(vh=2.3, vx=.83, vy=-.15, lw=.27, lx=.5, ly=.5)),
        ('partage-1200x630', 1200, 630, dict(vh=1.04, vx=.75, vy=-.02, lw=.4, lx=.25, ly=.5, sol=True)),
        ('instagram-post-1080x1350', 1080, 1350, dict(vh=.78, vx=.5, vy=.25, lw=.62, lx=.5, ly=.17, sol=True)),
        ('story-1080x1920', 1080, 1920, dict(vh=.62, vx=.5, vy=.29, lw=.66, lx=.5, ly=.21, sol=True)),
    ],
    'steam': [
        ('page-createur-entete-1500x261', 1500, 261, dict(vh=2.2, vx=.84, vy=-.14, lw=.3, lx=.5, ly=.5)),
        ('evenement-entete-1920x622', 1920, 622, dict(vh=1.55, vx=.76, vy=-.08, lw=.38, lx=.34, ly=.5)),
        ('evenement-couverture-800x450', 800, 450, dict(vh=1.04, vx=.76, vy=-.02, lw=.4, lx=.245, ly=.5, sol=True)),
    ],
    'itch': [
        ('banniere-page-1920x480', 1920, 480, dict(vh=1.75, vx=.8, vy=-.1, lw=.36, lx=.36, ly=.5)),
        ('couverture-1260x1000', 1260, 1000, dict(vh=.88, vx=.5, vy=.2, lw=.5, lx=.5, ly=.135, sol=True)),
    ],
    'fab': [
        ('profil-banniere-1920x480', 1920, 480, dict(vh=1.75, vx=.8, vy=-.1, lw=.36, lx=.36, ly=.5)),
    ],
    'play-store': [
        ('page-developpeur-entete-4096x2304', 4096, 2304, dict(vh=1.02, vx=.71, vy=-.01, lw=.34, lx=.285, ly=.5, sol=True)),
        ('image-de-presentation-1024x500', 1024, 500, dict(vh=1.5, vx=.78, vy=-.07, lw=.4, lx=.29, ly=.5)),
    ],
}
BONNE = {'steam': 'games', 'itch': 'games', 'fab': 'props', 'play-store': 'apps'}

page = None


def ecrire(chemin, w, h, html, alpha=False, qualite=93):
    if FILTRE not in chemin: return
    os.makedirs(os.path.dirname(f'{C}/{chemin}'), exist_ok=True)
    page.set_viewport_size({'width': int(w), 'height': int(h)})
    open(f'{C}/.rendu.html', 'w').write(f'<!doctype html><body style="margin:0;overflow:hidden;position:relative;height:100vh;'
                                        f'background:{"transparent" if alpha else NUIT}">{html}')
    page.goto(f'file://{C}/.rendu.html')
    jpg = chemin.endswith('.jpg')
    page.screenshot(path=f'{C}/{chemin}', omit_background=alpha, type='jpeg' if jpg else 'png', **({'quality': qualite} if jpg else {}))


def carre(m, t, k, fondc=None):
    c1 = MARQUES[m]['c1']
    f = f'<div style="position:absolute;inset:0;background:{fondc or f"radial-gradient(circle at 50% 45%,{c1}38,transparent 68%),{NUIT}"}"></div>'
    return f + sym_a(m, t * k, t / 2, t / 2, NUIT if fondc else None)


def gabarit_fab(w=1920, h=1080):
    """Cadre transparent à poser sur une capture d'asset."""
    q = MARQUES['props']
    return (f'<div style="position:absolute;left:0;right:0;bottom:0;height:300px;background:linear-gradient(transparent,{NUIT}ee)"></div>'
            f'<div style="position:absolute;inset:0;border:12px solid {q["c1"]};box-sizing:border-box"></div>'
            + logo_a('props', 'horizontal', 330, 60 + 165, h - 60 - 62))


def tout():
    for m in MARQUES:
        k = {'games': .74, 'props': .66, 'apps': .62}[m]
        for nom, (a, b, c) in variantes(m).items():
            for sens in ('horizontal', 'vertical'):
                s, w, h = logo(m, sens, a, b, c)
                base = f'logos/shady-{m}/shady-{m}-{sens}-{nom}'
                if FILTRE in base:
                    os.makedirs(f'{C}/logos/shady-{m}', exist_ok=True)
                    open(f'{C}/{base}.svg', 'w').write(svg(s, w, h))
                L = 2400 if sens == 'horizontal' else 1600
                ecrire(base + '.png', L, round(L * h / w), bloc(s, w, h, 'inset:0;width:100%;height:100%'), alpha=True)
            x0, y0, x1, y1 = OBJET[m][4]
            base = f'logos/shady-{m}/shady-{m}-symbole-{nom}'
            sy = symbole(m, a, NUIT if nom == 'couleur-fond-clair' else None)
            if FILTRE in base:
                open(f'{C}/{base}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {x1 - x0} {y1 - y0}">{sy}</svg>')
            ecrire(base + '.png', 1024, 1024, f'<svg width="1024" height="1024" viewBox="-6 -6 212 212"><g transform="translate({100 - (x0 + x1) / 2} {100 - (y0 + y1) / 2})">{sy}</g></svg>', alpha=True)
        ecrire(f'avatars/shady-{m}-avatar-nuit-1024.png', 1024, 1024, carre(m, 1024, k))
        ecrire(f'avatars/shady-{m}-avatar-couleur-1024.png', 1024, 1024, carre(m, 1024, k, MARQUES[m]['c1']))
        ecrire(f'avatars/shady-{m}-avatar-vendeur-1024.png', 1024, 1024, fond(m, 1024, 1024, 512) + vendeur(m, 1800, 512, -20) + GRAIN)
        for nom, w, h, r in PLATEFORMES['reseaux']:
            ecrire(f'reseaux-sociaux/shady-{m}/{nom}.jpg', w, h, banniere(m, w, h, **r))
    for pf, liste in PLATEFORMES.items():
        if pf == 'reseaux': continue
        for nom, w, h, r in liste:
            ecrire(f'{pf}/{nom}.jpg', w, h, banniere(BONNE[pf], w, h, **r))
    ecrire('steam/logo-184x184.png', 184, 184, carre('games', 184, .76))
    ecrire('itch/fond-de-page-1920x1080.jpg', 1920, 1080, rogne('games', 1920, 1080))
    ecrire('fab/avatar-512x512.png', 512, 512, carre('props', 512, .66))
    ecrire('fab/miniature-asset-cadre-1920x1080.png', 1920, 1080, gabarit_fab(), alpha=True)
    ecrire('play-store/icone-developpeur-512x512.png', 512, 512, carre('apps', 512, .62))
    for t in (32, 180, 512):
        ecrire(f'favicon/favicon-{t}.png', t, t, carre('games', t, .9))


with sync_playwright() as p:
    exe = '/opt/pw-browsers/chromium'
    nav = p.chromium.launch(**({'executable_path': exe} if os.path.exists(exe) else {}))
    page = nav.new_page()
    tout()
    nav.close()
if os.path.exists(f'{C}/.rendu.html'): os.remove(f'{C}/.rendu.html')
