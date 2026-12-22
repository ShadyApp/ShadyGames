"""Le vendeur de l'intro, en trois versions. Usage : python3 vendeur.py games sortie.png [taille] [samples]"""
import sys, math, os
import bpy
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

M, OUT = sys.argv[1], sys.argv[2]
RES = int(sys.argv[3]) if len(sys.argv) > 3 else 600
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 48
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection


def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in v] + [1]


def mat(nom, c, rough=.45, metal=0, emit=0, coat=0, sheen=0):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    i = b.inputs
    i['Base Color'].default_value = lin(c); i['Roughness'].default_value = rough; i['Metallic'].default_value = metal
    i['Coat Weight'].default_value = coat; i['Sheen Weight'].default_value = sheen
    if emit:
        i['Emission Color'].default_value = lin(c); i['Emission Strength'].default_value = emit
    return m


ROSE, CYAN, JAUNE = '#ff4a6b', '#3cc8ff', '#ffc21a'
DOUBLURE = {'games': '#8c0f2c', 'props': '#4d1650', 'apps': '#0a3f7a'}[M]
ACC = {'games': ROSE, 'props': JAUNE, 'apps': CYAN}[M]
RIM = {'games': '#7a3cff', 'props': '#ff4a6b', 'apps': '#7a3cff'}[M]
manteau = mat('manteau', '#b98a4e', .8, sheen=.3)
doublure = mat('doublure', DOUBLURE, .32, coat=.3)
peau = mat('peau', '#6a4fd8', .4)
noir = mat('noir', '#0b0a12', .55)
verre = mat('verre', '#020204', .06, coat=1)
gant = mat('gant', '#f3f1f7', .55)
accent = mat('accent', ACC, .4)
neon = mat('neon', ACC, .4, emit=1.7)
blanc = mat('blanc', '#f3f1f7', .4)
C = {k: mat(k, v, .35) for k, v in dict(rose=ROSE, cyan=CYAN, jaune=JAUNE, vert='#4bd37b', violet='#a97cff', gris='#2a2738', bois='#a5682f', bois2='#6e4320', acier='#c9cede', roche='#8d90a6').items()}
C['acier'] = mat('acier2', '#c9cede', .25, .9)


def lier(o, m=None, lisse=True, biseau=0):
    col.objects.link(o)
    if m: o.data.materials.append(m)
    if biseau:
        b = o.modifiers.new('b', 'BEVEL'); b.width = biseau; b.segments = 4; b.limit_method = 'ANGLE'
    if lisse and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
        if biseau: 
            w = o.modifiers.new('w', 'WEIGHTED_NORMAL')
    return o


def maille(nom, v, f, m, **k):
    me = bpy.data.meshes.new(nom); me.from_pydata(v, [], f); me.validate(); me.update()
    return lier(bpy.data.objects.new(nom, me), m, **k)


def revol(nom, prof, m, n=96, **k):
    """Solide de révolution, profil [(r, z)] de bas en haut."""
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in prof for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)]
    f += [tuple(reversed(range(n))), tuple(range((len(prof) - 1) * n, len(prof) * n))]
    return maille(nom, v, f, m, **k)


def boule(c, s, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=c, rotation=rot, scale=s)
    o = bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o


def cube(c, s, m, biseau=.03, rot=(0, 0, 0)):
    x, y, z = [a / 2 for a in s]
    v = [(a, b, d) for a in (-x, x) for b in (-y, y) for d in (-z, z)]
    o = maille('cube', v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, biseau=biseau)
    o.location = c; o.rotation_euler = rot
    return o


def forme(svgd, m, ep=.05, biseau=.02, trous=True):
    """Extrusion d'un tracé SVG (face vers -Y), centrée, 1 unité SVG = .01."""
    import tempfile
    p = tempfile.mktemp('.svg')
    open(p, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><path fill-rule="evenodd" d="{svgd}"/></svg>')
    from svgpathtools import parse_path
    cu = bpy.data.curves.new('forme', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = ep / 2; cu.bevel_depth = biseau; cu.bevel_resolution = 4
    for s in parse_path(svgd).continuous_subpaths():
        pts = []
        for g in s:
            n = 1 if g.__class__.__name__ == 'Line' else 14
            if abs(g.length()) < .01: continue
            pts += [g.point(i / n) for i in range(n)]
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
        for q, z in zip(sp.points, pts): q.co = ((z.real - 100) * .01, (100 - z.imag) * .01, 0, 1)
    o = bpy.data.objects.new('forme', cu); col.objects.link(o); cu.materials.append(m)
    o.rotation_euler = (math.pi / 2, 0, 0)
    return o


def groupe(objs, loc, s=1, rot=(0, 0, 0)):
    e = bpy.data.objects.new('g', None); col.objects.link(e)
    for o in objs: o.parent = e
    e.location = loc; e.scale = (s,) * 3; e.rotation_euler = rot
    return e


# ---------- corps ----------
Z0, Z1, R0, R1 = .28, 3.0, 1.3, .92
def R(z): return R0 + (R1 - R0) * (z - Z0) / (Z1 - Z0)
OUV = math.radians(62)  # demi-ouverture du manteau
def arc(a0, a1, dr, m, ep, n=40, z0=Z0, z1=Z1, **k):
    v, f = [], []
    for j in range(13):
        z = z0 + (z1 - z0) * j / 12
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            r = R(z) + dr
            v.append((r * math.sin(a), -r * math.cos(a), z))
    for j in range(12):
        for i in range(n):
            q = j * (n + 1) + i; f.append((q, q + 1, q + n + 2, q + n + 1))
    o = maille('arc', v, f, m, **k)
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = ep; s.offset = 0
    b = o.modifiers.new('b', 'BEVEL'); b.width = .025; b.segments = 3; b.limit_method = 'ANGLE'
    return o
arc(OUV, 2 * math.pi - OUV, 0, manteau, .1, n=80)
arc(-OUV - .05, OUV + .05, -.1, doublure, .04)
bpy.ops.mesh.primitive_torus_add(major_radius=.86, minor_radius=.17, major_segments=96, minor_segments=24, location=(0, 0, 3.02))
o = bpy.context.object; o.data.materials.append(manteau); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
for s in (-1, 1): boule((s * .45, -.35, .14), (.33, .46, .2), noir)

# ---------- pans du manteau, ouverts ----------
def pan(s):
    """Panneau trapézoïdal courbé : doublure devant, tissu derrière, liseré clair."""
    W, n = 1.12, 20
    objs = []
    for m, dy, ep, marge in ((manteau, .05, .09, 0), (doublure, -.012, .03, .06)):
        v, f = [], []
        for j in range(13):
            t = j / 12; z = Z0 + marge + (Z1 - .05 - Z0 - 2 * marge) * t
            w = W * (1.12 - .3 * t)
            for i in range(n + 1):
                u = marge + (w - 2 * marge) * i / n
                v.append((s * u, dy - .28 * math.sin(math.pi * u / w) * .5, z))
        for j in range(12):
            for i in range(n):
                q = j * (n + 1) + i; a = (q, q + 1, q + n + 2, q + n + 1); f.append(a if s > 0 else a[::-1])
        o = maille('pan', v, f, m)
        k = o.modifiers.new('s', 'SOLIDIFY'); k.thickness = ep; k.offset = 0
        b = o.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 3; b.limit_method = 'ANGLE'
        objs.append(o)
    return objs
for s in (-1, 1):
    zc = 0
    g = groupe(pan(s), (s * 1.03, -.62, 0), 1, (0, math.radians(s * -5), math.radians(s * -14)))
    # main gantée qui tient le bord
    boule((s * 2.13, -.62, 1.95), (.2, .2, .22), gant)
    for d in (-.13, 0, .13): boule((s * 2.05, -.8, 1.95 + d), (.13, .075, .07), gant)

# ---------- tête ----------
ZT = 3.78
boule((0, 0, ZT), (.84, .8, .82), peau)
hz = ZT + .52
revol('bord', [(.4, hz), (1.16, hz + .02), (1.21, hz + .06), (1.16, hz + .1), (.4, hz + .11)], noir)
revol('calotte', [(.72, hz + .05), (.71, hz + .3), (.7, hz + .75), (.67, hz + .83), (.6, hz + .86), (.01, hz + .84)], noir)
revol('ruban', [(.735, hz + .1), (.735, hz + .12), (.73, hz + .3), (.73, hz + .32)], accent)
from marque import LUNETTES, REFLETS, OBJET
lu = forme(LUNETTES, verre, .07, .02); lu.location = (0, 0, -.62)
br = [forme(REFLETS.split(' M52')[0] + ' M132' + REFLETS.split('M132')[1].split(' M154')[0], mat('reflet', '#ffffff', .3, emit=1.6), .001, 0)]
br[0].location = (0, -.064, -.62)
groupe([lu] + br, (0, -.86, ZT + .1), .92)
for s in (-1, 1):  # branches
    cube((s * .84, -.42, ZT + .23), (.05, .86, .09), verre, .02, (0, 0, s * .1))
for s in (-1, 1):
    boule((s * .2, -.79, ZT - .36), (.21, .07, .075), noir, (0, s * .28, 0))
    boule((s * .4, -.72, ZT - .33), (.09, .045, .045), noir, (0, s * -.5, 0))
boule((0, -.84, ZT - .2), (.1, .1, .09), peau)

# ---------- marchandise ----------
def manette(c, m):
    a = forme(OBJET['games'][0], m, .16, .07)
    k = [cube((-.52, -.17, .36), (.32, .06, .1), noir, .01), cube((-.52, -.17, .36), (.1, .06, .32), noir, .01)]
    for dx, dz, q in ((.52, .52, 'jaune'), (.52, .2, 'vert'), (.36, .36, 'cyan'), (.68, .36, 'violet')):
        k.append(boule((dx, -.17, dz), (.075, .05, .075), C[q]))
    for x in (-.2, .2): k.append(boule((x, -.17, .1), (.13, .09, .13), noir))
    return [a] + k
def cartouche(q):
    return [cube((0, 0, 0), (1, .18, 1.1), C['gris'], .05), cube((0, -.08, -.1), (.76, .08, .66), C[q], .03),
            cube((0, -.08, .42), (.6, .06, .07), noir, .01)]
def tel(q, rangs):
    e = [cube((0, 0, 0), (1.0, .14, 1.9), blanc, .09), cube((0, -.055, 0), (.88, .06, 1.72), mat('ecran' + q, '#0d1230', .15, emit=.4), .05)]
    cs = ['rose', 'jaune', 'cyan', 'vert', 'violet']
    for j in range(rangs):
        for i in range(3):
            e.append(cube((-.27 + .27 * i, -.1, .58 - .29 * j), (.2, .05, .2), C[cs[(i * 2 + j + len(q)) % 5]], .04))
    e.append(cube((0, -.1, -.72), (.4, .03, .05), blanc, .01))
    return e
def icone(q, d):
    o = [cube((0, 0, 0), (1, .2, 1), C[q], .13)]
    f = forme(d, blanc, .09, .02); f.scale = (.62,) * 3; f.location = (0, -.13, 0)
    return o + [f]
def caisse():
    o = [cube((0, 0, 0), (1, 1, 1), C['bois'], .02)]
    for a in (-.45, .45):
        for b in (-.45, .45):
            o += [cube((a, b, 0), (.16, .16, 1.06), C['bois2'], .02), cube((a, 0, b), (.16, 1.06, .16), C['bois2'], .02), cube((0, a, b), (1.06, .16, .16), C['bois2'], .02)]
    o.append(cube((0, -.5, 0), (1.15, .06, .14), C['bois2'], .02, (0, math.radians(45), 0)))
    return o
def tonneau():
    o = [revol('t', [(.36, -.55), (.44, -.3), (.47, 0), (.44, .3), (.36, .55)], C['bois'], 40)]
    for z, r in ((-.36, .44), (.36, .44), (-.12, .48), (.12, .48)): o.append(revol('c', [(r, z - .045), (r + .015, z), (r, z + .045)], C['acier'], 40))
    return o
def epee():
    lame = forme('M88 70 H112 V170 L100 190 L88 170 Z', C['acier'], .06, .02); lame.location = (0, 0, 0)
    return [lame, cube((0, 0, .34), (.62, .14, .1), C['jaune'], .03), cube((0, 0, .58), (.11, .11, .4), C['bois2'], .03), boule((0, 0, .82), (.1, .1, .1), C['rose'])]
def potion(q):
    v = mat('pot' + q, {'rose': ROSE, 'cyan': CYAN, 'violet': '#a97cff'}[q], .1, emit=.9, coat=1)
    return [revol('p', [(.2, -.5), (.38, -.42), (.42, -.2), (.36, .02), (.14, .2), (.13, .36), (.17, .38), (.17, .44)], v, 40), revol('b', [(.11, .4), (.12, .62), (.1, .64)], C['bois'], 24)]
def arbre():
    o = [revol('a', [(.09, -.7), (.07, -.2)], C['bois2'], 8, lisse=False)]
    for z, r in ((-.3, .46), (0, .37), (.3, .27)): o.append(revol('f', [(r, z), (.01, z + .5)], C['vert'], 7, lisse=False))
    return o
def rocher():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.5); o = bpy.context.object; o.scale = (1.1, .8, .8); o.data.materials.append(C['roche']); return [o]

r = math.radians
CX, PX = .46, 1.6
if M == 'games':
    pose = [(manette(0, blanc), (-CX - .02, -1.03, 2.42), .33, (0, r(8), r(-14))), (cartouche('cyan'), (CX, -1.0, 2.45), .36, (0, r(8), r(14))),
            (cartouche('jaune'), (-CX, -1.18, .82), .4, (0, r(-8), r(-12))), (manette(0, C['cyan']), (CX + .02, -1.24, .82), .36, (0, r(-8), r(14))),
            (cartouche('rose'), (-PX, -1.0, 2.38), .4, (0, r(-6), r(14))), (manette(0, C['jaune']), (-PX - .02, -1.0, 1.58), .37, (0, r(6), r(14))), (cartouche('vert'), (-PX - .05, -1.0, .8), .42, (0, r(8), r(14))),
            (manette(0, C['violet']), (PX, -1.0, 2.38), .36, (0, r(-6), r(-14))), (cartouche('cyan'), (PX + .02, -1.0, 1.58), .42, (0, r(8), r(-14))), (manette(0, blanc), (PX + .05, -1.0, .8), .38, (0, r(5), r(-14)))]
elif M == 'props':
    pose = [(potion('cyan'), (-CX, -1.02, 2.4), .48, (0, r(8), 0)), (potion('rose'), (CX, -1.02, 2.4), .48, (0, r(-8), 0)),
            (tonneau(), (-CX, -1.25, .78), .5, (r(12), r(-6), 0)), (rocher(), (CX, -1.25, .74), .52, (.3, .2, .6)),
            (epee(), (-PX, -1.02, 2.05), .72, (0, r(14), r(14))), (caisse(), (-PX - .06, -1.05, .8), .46, (r(16), 0, r(32))),
            (arbre(), (PX, -1.05, 2.2), .72, (r(8), r(4), 0)), (caisse(), (PX - .02, -1.05, 1.3), .36, (r(16), 0, r(-28))), (tonneau(), (PX + .08, -1.05, .68), .44, (r(12), r(8), 0))]
else:
    note = 'M80 40 L150 25 V130 A25 20 0 1 1 130 110 V65 L100 72 V145 A25 20 0 1 1 80 125 Z'
    coche = 'M40 100 L62 78 L88 104 L142 48 L164 70 L88 148 Z'
    coeur = 'M100 160 L40 98 Q22 70 44 50 Q74 32 100 66 Q126 32 156 50 Q178 70 160 98 Z'
    etoile = 'M100 30 L121 76 L170 81 L133 114 L144 163 L100 137 L56 163 L67 114 L30 81 L79 76 Z'
    lect = 'M65 42 L155 100 L65 158 Z'
    bulle = 'M40 45 H160 V130 H105 L72 160 V130 H40 Z'
    pose = [(icone('rose', coeur), (-CX, -1.02, 2.42), .4, (0, r(-6), r(-14))), (icone('jaune', etoile), (CX, -1.02, 2.42), .4, (0, r(6), r(14))),
            (icone('vert', coche), (-CX, -1.24, .8), .46, (0, r(6), r(-12))), (icone('violet', note), (CX, -1.24, .8), .46, (0, r(-6), r(14))),
            (tel('a', 4), (-PX + .02, -1.0, 2.05), .58, (0, r(-5), r(14))), (icone('cyan', bulle), (-PX - .06, -1.0, .86), .48, (0, r(7), r(14))),
            (tel('bb', 4), (PX + .03, -1.0, 1.35), .62, (0, r(5), r(-14))), (icone('rose', lect), (PX - .02, -1.0, 2.42), .4, (0, r(-7), r(-14)))]
for objs, loc, s, rot in pose: groupe(objs, loc, s, rot)

# symbole de la marque en néon, au centre de la doublure
o_, t_, k_, y_, _b = OBJET[M]
n = forme(o_ + ' ' + t_, neon, .05, .015); n.location = (0, 0, 0)
g2 = forme(LUNETTES, noir, .05, .01); g2.scale = (k_,) * 3; g2.location = (0, -.05, 1 - k_ - y_ * .01)
g3 = forme(REFLETS, neon, .02, 0); g3.scale = (k_,) * 3; g3.location = (0, -.09, 1 - k_ - y_ * .01)
groupe([n, g2, g3], (0, -1.16, 1.62 if M != 'games' else 1.6), .36 if M != 'games' else .43, (r(-8), 0, 0))

# ---------- lumières ----------
def spot(loc, cible, e, c, taille):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.color = lin(c)[:3]; l.size = taille
    o = bpy.data.objects.new('l', l); col.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(cible) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
spot((2.5, -7, 7.5), (0, 0, 2), 620, '#ffe6c4', 2.0)
spot((-5, -5.5, 3), (0, 0, 2), 170, '#cfd4ff', 3)
spot((-4.5, 3.5, 5), (0, 0, 3), 1100, RIM, 2)
spot((4.5, 3.5, 4.5), (0, 0, 3), 900, ACC, 2)
spot((0, -6, .2), (0, 0, 2), 60, ACC, 3)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = lin('#1a1430'); bg.inputs[1].default_value = .5

cam = bpy.data.cameras.new('c'); cam.lens = 70
co = bpy.data.objects.new('c', cam); col.objects.link(co); co.location = (0, -12.8, 2.75)
co.rotation_euler = (Vector((0, 0, 2.52)) - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = RES; sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
sc.render.filepath = os.path.abspath(OUT); bpy.ops.render.render(write_still=True)
