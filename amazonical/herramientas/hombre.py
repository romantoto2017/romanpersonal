"""Arma al protagonista (cuerpo, ropa, pelo, barba, esqueleto) y lo exporta a hombre.glb.

Uso: python hombre.py <carpeta public/data de makehuman-data> <salida.glb> [vista.png]
Necesita el paquete de Python "bpy". Los recursos base de MakeHuman son CC0; la barba es propia.
"""
import math, os, sys
import bpy, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from mathutils import Vector
from humano import Humano, KN, KI, material, pack, noise, normal_from, sm

DATA, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
VIEW = sys.argv[3] if len(sys.argv) > 3 else None
rnd = np.random.default_rng(7); M = 'macrodetails/'
bpy.ops.wm.read_factory_settings(use_empty=True)
H = Humano('Hombre', DATA, [(M + 'caucasian-male-young', .66), (M + 'caucasian-male-old', .16), (M + 'african-male-young', .09), (M + 'asian-male-young', .09),
                           (M + 'universal-male-young-averagemuscle-averageweight', .55), (M + 'universal-male-young-maxmuscle-averageweight', .45),
                           (M + 'height/male-young-averagemuscle-averageweight-maxheight', .10),
                           (M + 'proportions/male-young-averagemuscle-averageweight-idealproportions', .35),
                           ('head/head-rectangular', .35), ('chin/chin-jaw-drop-more', .15), ('chin/chin-width-max', .25), ('eyebrows/eyebrows-trans-depth-more', .45), ('eyebrows/eyebrows-trans-vert-less', .25),
                           ('forehead/forehead-trans-depth-backward', .2), ('nose/nose-hump-morehump', .35), ('nose/nose-width2-max', .2), ('nose/nose-point-down', .1), ('nose/nose-volume-potato', .15), ('head/head-age-more', .35),
                           ('cheek/l-cheek-volume-deflate', .35), ('cheek/r-cheek-volume-deflate', .35), ('cheek/l-cheek-bones-out', .3), ('cheek/r-cheek-bones-out', .3), ('neck/neck-scale-horiz-more', .3)], 1.80)
V, S, floor, body, WB, UV, NV, to, joint, mesh, proxy, load = H.V, H.S, H.floor, Humano.body, Humano.WB, Humano.UV, H.NV, H.to, H.joint, H.mesh, H.proxy, H.load

# ---------- Ropa ----------
cP, cF, cU, cW, cD = proxy('clothes/male_casualsuit01/male_casualsuit01')
sP, sF, sU, sW, sD = proxy('clothes/shoes02/shoes02')
hP, hF, hU, hW, _ = proxy('hair/short02/short02')
eP, eF, eU, eW, _ = proxy('eyes/HighPolyEyes/HighPolyEyes')
bP, bF, bU, bW, _ = proxy('eyebrows/eyebrow001/eyebrow001')
lP, lF, lU, lW, _ = proxy('eyelashes/Eyelashes01/Eyelashes01')
eF = [f for f in eF if not (eU[f[1], 0].mean() > .86 and eU[f[1], 1].mean() < .16)]  # sin la córnea transparente

hide = np.array(cD, bool) | np.array(sD, bool)
# Mangas arremangadas: la tela termina apenas pasado el codo, con un doblez, y queda piel desde ahí hasta la mano.
CO = {s: (V[WB[:, KI['lowerarm01.' + s]].argsort()[-1]], joint(f"lowerarm01.{s}____head"), joint(f"wrist.{s}____head")) for s in 'LR'}; DOBLEZ = .24
def antebrazo(P, s): _, e, w = CO[s]; d = w - e; return ((P - e) @ d) / (d @ d)
def enbrazo(W, s): return W[:, [KI[k] for k in KN if k.endswith('.' + s) and k.startswith(('lowerarm', 'wrist', 'finger'))]].sum(1) > .5
for s in 'LR': hide &= ~(enbrazo(WB[:len(hide)], s) & (antebrazo(V[:len(hide)], s) > DOBLEZ - .16))
fuera = np.zeros(len(cP), bool)
for s in 'LR': fuera |= enbrazo(cW, s) & (antebrazo(cP, s) > DOBLEZ)
cF = [f for f in cF if not fuera[list(f[0])].any()]
_cn = {}
for f in cF:
    for i in range(len(f[0])): _cn.setdefault(tuple(sorted((f[0][i], f[0][(i + 1) % len(f[0])]))), []).append((f, i))
cP, cU, cW = list(map(np.array, cP)), list(map(np.array, cU)), list(map(np.array, cW)); nF = []
for s in 'LR':  # doblez: el borde de la manga sale, vuelve hacia el codo y se mete
    e, w = CO[s][1:]; d = (w - e) / np.linalg.norm(w - e); L = np.linalg.norm(w - e); tir = [(k, *v[0]) for k, v in _cn.items() if len(v) == 1 and all(enbrazo(np.array([cW[i]]), s)[0] and antebrazo(np.array([cP[i]]), s)[0] > DOBLEZ - .14 for i in k)]; mapa = {}
    perfil = [(0, 0), (.012, .055), (.004, .095), (-.05, .115), (-.14, .110), (-.205, .085), (-.215, .035)]
    def anillo(i, uv):
        if i not in mapa:
            p = cP[i]; ax = e + d * ((p - e) @ d); r = p - ax; r /= np.linalg.norm(r); t0 = DOBLEZ - .012 - antebrazo(np.array([p]), s)[0]; ph = math.atan2(r[1], r[2]); mapa[i] = []
            for k, (t, q) in enumerate(perfil):
                g = 1 + .28 * math.sin(ph * 7 + k * .8 + t * 30) * (q > .06) + .18 * math.sin(ph * 3 + 1); cP.append(p + d * L * ((t0 if k else 0) + t) + r * q * .55 * g); cW.append(cW[i]); mapa[i].append(len(cP) - 1)
        b = len(cU)
        for t, q in perfil: cU.append(np.array(uv) + np.array([0, t * .10]))
        return mapa[i], b
    for k, f, j in tir:
        a, b = f[0][j], f[0][(j + 1) % len(f[0])]; ua, ub = cU[f[1][j]], cU[f[1][(j + 1) % len(f[0])]]; (A, ta), (B, tb) = anillo(a, ua), anillo(b, ub)
        for q in range(len(perfil) - 1): nF.append(([A[q], A[q + 1], B[q + 1], B[q]], [ta + q, ta + q + 1, tb + q + 1, tb + q], f[2]))
cF += nF; cP, cU, cW = np.array(cP), np.array(cU), np.array(cW)
skin = [f for f in body if not all(hide[i] for i in f[0])]

# ---------- Medidas de la cara (en decímetros, como la malla original) ----------
bodyv = np.zeros(NV, bool); bodyv[[i for f in body for i in f[0]]] = True
VN = H.normales()
eye = eP.mean(0); mid = bodyv & (np.abs(V[:, 0]) < .06) & (V[:, 2] > .9)
nose = V[mid & (V[:, 1] < eye[1]) & (V[:, 1] > eye[1] - .6)]; nose = nose[nose[:, 2].argmax()]
MY, EY = nose[1] - .255, eye[1]  # línea de la boca y altura de los ojos


def beard(p):
    """Densidad de barba (0..1) y si el punto es de bigote."""
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    t = np.clip((1.50 - z) / .95, 0, 1.1); line = MY + .02 + (EY - .02 - MY) * t ** 1.55
    d = sm(.05, -.06, y - line) * sm(.36, .50, z) * sm(-.62, -.50, y - MY)
    d *= 1 - sm(.80, .88, x)
    lips = sm(1.25, .95, np.hypot(x / .27, (y - MY + .005) / .095)); d *= 1 - lips
    m = sm(.075, .10, y - MY) * sm(.215, .165, y - MY - .06 * x / .3) * sm(.40, .30, x) * (z > 1.2)
    side = sm(.24, .29, x) * sm(.46, .38, x) * sm(.12, .04, y - MY) * (z > 1.1)
    return np.maximum(d, np.maximum(m, side)), m > .3


# ---------- Piel ----------
N = 1024; al = load('skins/young_caucasian_male/textures/young_lightskinned_male_diffuse2.png', N)[..., :3]
pos, hit = H.raster([f for f in body if WB[f[0], KI['head']].mean() > .3], V, N)
bd = np.where(hit, beard(pos)[0], 0); bd = ndimage.gaussian_filter(bd, 3.5)
fine, mott = noise(N, 2, 1), noise(N, 42, 2)
al = al * np.array([.90, .80, .72]) * (.93 + .10 * fine[..., None]) * (.93 + .14 * mott[..., None])
fr = hit * np.exp(-((pos[..., 1] - 8.45) / .16) ** 2 - ((np.abs(pos[..., 0]) - .35) / .30) ** 2) * (pos[..., 2] > 1)  # sol en pómulos y nariz
al = al * (1 - fr[..., None] * np.array([.02, .09, .10]))
stub = np.clip(bd * (.66 + .5 * (noise(N, 2, 5) - .5)), 0, .85)[..., None]
al = al * (1 - stub) + np.array([.115, .072, .045]) * stub
pore = ndimage.gaussian_filter(noise(N, 2, 9), .7) + .6 * ndimage.gaussian_filter(al.mean(2), 1) + .25 * noise(N, 5, 11)
SKIN = material('Piel', pack('piel', al), pack('pielN', normal_from(pore, .62), True), .56, spec=.42)

# ---------- Ropa: camisa caqui gastada y pantalón marrón ----------
c = load('proxies/clothes/male_casualsuit01/textures/male_casualsuit01_diffuse.png', N)[..., :3]; ao = load('proxies/clothes/male_casualsuit01/textures/male_casualsuit01_ao.png', N)[..., :1]
nr = load('proxies/clothes/male_casualsuit01/textures/male_casualsuit01_normal.png', N)[..., :3] * 2 - 1
yy, xx = np.mgrid[0:N, 0:N] / N; pants = ((xx > .335) & (xx < .715))[..., None]; lum = c.mean(2, keepdims=True)
weave = (.5 + .25 * np.sin(np.arange(N) * math.pi * .8)[None, :] + .25 * np.sin(np.arange(N) * math.pi * .8)[:, None])[..., None]
dirt, wear = noise(N, 60, 21)[..., None], noise(N, 14, 22)[..., None]
shirt = np.array([.40, .355, .245]) * (lum / .27) ** 1.15; trous = np.array([.250, .195, .140]) * (lum / .30) ** 1.1
top = (yy > .80) & (xx < .32)  # tapas de zapatos y puños: quedan como están
col = np.where(pants, trous, shirt); col = np.where(top[..., None], c * .6, col)
col = col * (.35 + .65 * ao) * (.95 + .07 * weave) * (.90 + .16 * wear)
k = .30 * sm(.45, .95, .55 * dirt + .45 * wear); col = col * (1 - k) + np.array([.12, .085, .05]) * k
nn = nr + np.dstack([np.gradient(weave[..., 0], axis=1), np.gradient(weave[..., 0], axis=0), np.zeros((N, N))]) * .25; nn /= np.linalg.norm(nn, axis=2, keepdims=True)
ROPA = material('Ropa', pack('ropa', col), pack('ropaN', nn, True), .93, spec=.2)
sh = load('proxies/clothes/shoes02/textures/shoes02_diffuse.png')[..., :3]; ZAP = material('Botines', pack('botines', sh * np.array([.95, .78, .62])), None, .72)

# ---------- Pelo ----------
hc = load('proxies/hair/short02/textures/short02_diffuse.png'); hc[..., :3] = hc[..., :3] * np.array([.62, .50, .42]); PELO = material('Pelo', pack('pelo', hc), None, .62, True, .3)
OJO = material('Ojos', pack('ojos', load('proxies/eyes/HighPolyEyes/textures/brownlight_eye.png', 256) * np.array([.92, .90, .88, 1])), None, .08)
CEJ = material('Cejas', pack('cejas', load('proxies/eyebrows/eyebrow001/textures/eyebrow001.png', 256) * np.array([.55, .45, .38, 1])), None, .8, True, .2)
PES = material('Pestañas', pack('pest', load('proxies/eyelashes/Eyelashes01/textures/eyelashes01.png', 256) * np.array([.4, .35, .3, 1])), None, .8, True, .2)


NC = 8  # mechones del atlas: 0-5 tupidos, 6-7 pelos sueltos


def strands():
    """Atlas de mechones, raíz abajo: cada pelo nace separado y se junta con sus vecinos en la punta. Se dibuja al triple y se reduce."""
    W, H_, K = 2048, 512, 3; im = Image.new('L', (W * K, H_ * K)); sh = Image.new('L', (W * K, H_ * K), 90); a, b = ImageDraw.Draw(im), ImageDraw.Draw(sh); cw = W / NC
    for col in range(NC):
        suelto = col > 5; puntas = [((col + .5) * cw + rnd.normal(0, .19 * cw), rnd.uniform(.80, .99)) for _ in range(9 if suelto else 7)]
        for i in range(13 if suelto else 78):
            x0 = (col + .5) * cw + np.clip(rnd.normal(0, .23), -.45, .45) * cw; tx, tl = puntas[rnd.integers(len(puntas))]; tx += rnd.normal(0, .035 * cw); L = H_ * tl * rnd.uniform(.62, 1.0); junta = rnd.uniform(.35, .95); on, ph, fr = rnd.uniform(1, 7), rnd.uniform(0, 6), rnd.uniform(4, 9); t0 = 0 if rnd.random() < .7 else rnd.uniform(0, .25); pts = []
            for t in np.linspace(t0, 1, 26): pts.append((np.clip(x0 + (tx - x0) * junta * t ** 1.7 + on * math.sin(ph + t * fr) * t, col * cw + 4, (col + 1) * cw - 4) * K, (H_ - L * t) * K))
            v = int(np.clip(rnd.normal(112, 40) + (70 if rnd.random() < .07 else 0), 26, 250)); g = rnd.uniform(1.5, 2.6)
            for q in range(25): w = max(1, int(round(g * K * (1 - (q / 25) ** 2.2) * min(1, .55 + q / 8) + .35 * K))); a.line(pts[q:q + 2], 255, w); b.line(pts[q:q + 2], v, w)
    al_, sh_ = (np.asarray(q.resize((W, H_), Image.LANCZOS), np.float32)[::-1] / 255 for q in (im, sh)); lleno = ndimage.gaussian_filter(sh_, 2); sh_ = np.where(al_ > .15, sh_, lleno)
    v = np.linspace(0, 1, H_)[:, None, None]; c = (np.array([.040, .023, .014]) + sh_[..., None] ** 1.7 * np.array([.42, .250, .150])) * (.42 + .72 * v ** .7) + np.array([.055, .026, .010]) * v ** 2 * sh_[..., None]; return np.dstack([c, al_])


MECH = material('Mechones', pack('mechones', strands()), None, .48, True, .4)


def samples(tris, P, dens, n):
    """n puntos al azar sobre los triángulos, según densidad × área."""
    A, B, C = P[tris[:, 0]], P[tris[:, 1]], P[tris[:, 2]]; ar = np.linalg.norm(np.cross(B - A, C - A), axis=1); w = ar * dens(((A + B + C) / 3)); k = rnd.choice(len(tris), n, p=w / w.sum())
    u, v = rnd.random((2, n)); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; return k, np.dstack([1 - u - v, u, v])[0]


def cards(name, tris, P, VNo, Wt, dens, n, flow, seg=3, cols=(0, NC), centro=None, junto=None):
    """Tiras con pelo: nacen en la piel, siguen flow (dirección, largo, ancho, caída) y sombrean como un volumen."""
    k, bc = samples(tris, P, dens, n); p = (P[tris[k]] * bc[..., None]).sum(1); nn = (VNo[tris[k]] * bc[..., None]).sum(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); w = (Wt[tris[k]] * bc[..., None]).sum(1)
    PP, FF, UU, WW, NN = junto or ([], [], [], [], [])
    for i in range(n):
        d, L, wd, grav = flow(p[i], nn[i]); d = d / np.linalg.norm(d); s = np.cross(d, nn[i]); s /= max(np.linalg.norm(s), 1e-6); a = rnd.normal(0, .5); s = s * math.cos(a) + nn[i] * math.sin(a)
        c0, b0 = rnd.integers(*cols), len(PP); q = p[i] - nn[i] * .010; rad = nn[i] if centro is None else (p[i] - centro) / np.linalg.norm(p[i] - centro); riz = rnd.normal(0, .10, 3); fl = rnd.random() < .5
        for j in range(seg + 1):
            t = j / seg
            for e in (-1, 1): PP.append(q + s * e * wd * .5 * (1 - .20 * t)); UU.append(((c0 + .5 + e * (-1 if fl else 1) * .49) / NC, .01 + .98 * t)); WW.append(w[i]); NN.append(nn[i] * .45 + rad * .55 + s * e * .30 + d * .10)
            if j < seg: m = b0 + j * 2; FF.append(([m, m + 1, m + 3, m + 2],) * 2 + (0,)); d = d + (np.array([0, -grav, 0]) + riz) / seg; d /= np.linalg.norm(d); q = q + d * L / seg
    if name is None: return PP, FF, UU, WW, NN
    o = mesh(name, np.array(PP), FF, np.array(UU), np.array(WW), MECH); nr_ = np.array(NN); nr_ /= np.linalg.norm(nr_, axis=1, keepdims=True)
    o.data.normals_split_custom_set_from_vertices([(a, -c_, b) for a, b, c_ in nr_]); return o


tri = lambda F: np.array([[f[0][0], f[0][a], f[0][a + 1]] for f in F for a in range(1, len(f[0]) - 1)])


def flow_beard(largo, ancho, alza):
    """La barba baja pegada en las mejillas y se abre y alarga hacia el mentón; el bigote cae a los costados."""
    def f(p, n):
        x, y = p[0], p[1]; m = beard(p)[1]; sx = math.copysign(1, x + 1e-6)
        if m: return np.array([sx * (.55 + 2.2 * abs(x)), -.80, .05]) + n * .30 + rnd.normal(0, .10, 3), .175 * rnd.uniform(.75, 1.15) * (.7 + .3 * largo), .060 * ancho, .55
        baja = np.clip((MY + .10 - y) / .48, 0, 1); fr = np.clip((p[2] - .75) / .65, 0, 1); L = .075 + .055 * baja + .27 * baja * fr ** 1.2
        return np.array([sx * (.06 - .16 * fr * abs(x)), -1, -.16 + .42 * fr]) + n * alza * (.7 + .6 * rnd.random()) + rnd.normal(0, .07, 3), L * largo * rnd.uniform(.72, 1.18), (.050 + .040 * baja) * ancho, .30 + .25 * baja
    return f


def flow_hair(p, n):
    top = np.clip((p[1] - 9.15) / .35, 0, 1); f = np.clip((p[2] - .9) / .6, 0, 1); sx = math.copysign(1, p[0] + 1e-6)
    d = np.array([sx * .25 + .35 * top, -.75 + .95 * top, -.75 - .1 * top]) + n * (.35 + .45 * top * f) + rnd.normal(0, .16, 3); return d, (.17 + .20 * top) * rnd.uniform(.75, 1.2), .10, .25 + .55 * top


hN = np.zeros_like(hP)
for f, _, _ in hF: hN[f] += np.cross(hP[f[2]] - hP[f[0]], hP[f[-1]] - hP[f[1]])
hN /= np.maximum(np.linalg.norm(hN, axis=1, keepdims=True), 1e-9)
if ((hP - hP.mean(0)) * hN).sum() < 0: hN = -hN
mesh('Cuerpo', V, skin, UV, WB, SKIN); mesh('Ropa', cP, cF, cU, cW, ROPA); mesh('Botines', sP, sF, sU, sW, ZAP)
mesh('Ojos', eP, eF, eU, eW, OJO); mesh('Cejas', bP, bF, bU, bW, CEJ); mesh('Pestañas', lP, lF, lU, lW, PES); mesh('Pelo', hP, hF, hU, hW, PELO)
bt = tri([f for f in skin if WB[f[0], KI['head']].mean() > .3]); cen = np.array([0, MY + .15, .55]); dB = lambda q: beard(q)[0] * (1 + 1.9 * beard(q)[1])
capas = cards(None, bt, V, VN, WB, dB, 1500, flow_beard(.62, 1.05, .22), 2, (0, 6), cen); capas = cards(None, bt, V, VN, WB, lambda q: dB(q) ** 1.6, 1350, flow_beard(1.0, 1.0, .42), 4, (0, 6), cen, capas); cards('Barba', bt, V, VN, WB, lambda q: beard(q)[0] ** .8, 260, flow_beard(1.12, 1.1, .75), 4, (6, NC), cen, capas)
ha = hc[..., 3]; solid = [f for f in hF if ha[min(int(hU[f[1], 1].mean() * len(ha)), len(ha) - 1), min(int(hU[f[1], 0].mean() * len(ha)), len(ha) - 1)] > .8]
cards('Mechones', tri(solid), hP, hN, hW, lambda q: sm(-.9, -.5, q[:, 1] - 9.2) * (.45 + .9 * sm(9.0, 9.5, q[:, 1])), 1100, flow_hair)
# ---------- Correas: una cinta apoyada sobre la camisa ----------
from mathutils.bvhtree import BVHTree
bvh = BVHTree.FromPolygons([Vector(q) for q in cP], [f[0] for f in cF]); sh_y = joint('clavicle.L____tail')[1]
wb = np.array([.5 + .5 * math.sin(i * 1.3) for i in range(128)]); st = np.zeros((128, 64, 3)); st[:] = np.array([.19, .145, .085]); st *= (.7 + .5 * wb)[:, None, None]; st[:, :5] *= .55; st[:, -5:] *= .55; st[:, 9:11] = st[:, -11:-9] = (.36, .28, .16)
CORREA = material('Correa', pack('correa', st), None, .9, spec=.2); PP, FF, UU, WW = [], [], [], []
for sx in (-1, 1):
    way = [(.95, sh_y - .15, -1.6, 0), (1.08, sh_y + .9, -.55, 1), (1.13, sh_y + 1.2, .15, 1), (1.10, sh_y + .6, 1.6, 1), (1.04, sh_y - .6, 2.2, 1), (1.04, sh_y - 1.6, 2.2, 1), (1.12, sh_y - 2.2, 1.7, 1), (1.75, sh_y - 2.75, .6, 1), (1.55, sh_y - 3.1, -.7, 1), (.75, sh_y - 3.2, -1.7, 0)]
    pts = np.array([w[:3] for w in way]) * [sx, 1, 1]; tt = np.linspace(0, len(pts) - 1, 46); sp = np.stack([ndimage.map_coordinates(pts[:, k], [tt], order=3, mode='nearest') for k in range(3)], 1); core = np.stack([sp[:, 0] * .82, np.minimum(sp[:, 1], sh_y - .25), np.zeros(len(sp))], 1); Q, NQ = [], []
    for a, c0 in zip(sp, core):
        d = Vector(c0 - a).normalized(); h = bvh.ray_cast(Vector(a), d); q = np.array(h[0]) if h[0] else a; nq = np.array(h[1]) if h[0] else -np.array(d)
        if nq @ np.array(d) > 0: nq = -nq
        Q.append(q + nq * .07); NQ.append(nq)
    Q = ndimage.gaussian_filter1d(np.array(Q), 1.3, axis=0, mode='nearest'); NQ = ndimage.gaussian_filter1d(np.array(NQ), 1.5, axis=0, mode='nearest'); T = np.gradient(Q, axis=0); ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); B0 = len(PP)
    for i in range(len(Q)):
        b_ = np.cross(T[i], NQ[i]); b_ /= np.linalg.norm(b_); n_ = NQ[i] / np.linalg.norm(NQ[i])
        for e, h, u in ((-.24, -.05, 0), (-.22, .05, .12), (0, .075, .5), (.22, .05, .88), (.24, -.05, 1)): PP.append(Q[i] + b_ * e + n_ * h); UU.append((u, ln[i] * .6)); WW.append([1.0 if n == 'spine01' else 0 for n in KN])
        if i: FF += [([B0 + (i - 1) * 5 + j, B0 + (i - 1) * 5 + j + 1, B0 + i * 5 + j + 1, B0 + i * 5 + j],) * 2 + (0,) for j in range(4)]
o = mesh('Correas', np.array(PP), FF, np.array(UU), np.array(WW), CORREA); CORREA.use_backface_culling = False
back = bvh.ray_cast(Vector((0, sh_y - 1.4, -4)), Vector((0, 0, 1)))[0]; print('espalda y mochila', [round(v, 3) for v in to(back)], 'hombro', round((sh_y - floor) * S, 3))

for o in list(bpy.data.objects):
    if o.type == 'MESH': print(o.name, len(o.data.vertices), 'v', sum(len(q.vertices) - 2 for q in o.data.polygons), 't')

# ---------- Exportar ----------
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=86, export_yup=True, export_animations=False, export_skins=True, export_tangents=False, export_all_influences=False)
print('glb', os.path.getsize(OUT) // 1024, 'KB')

# ---------- Vista previa ----------
if VIEW:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 28; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .3
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .52, .42, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    su = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); su.data.energy = 4; su.data.angle = .05; su.rotation_euler = (.9, .15, .75); bpy.context.collection.objects.link(su)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; sc.cycles.transparent_max_bounces = 24
    for i, (loc, tg, le, rs) in enumerate((((.12, -1.1, 1.68), (0, 0, 1.645), 62, (560, 640)), ((.95, -.62, 1.66), (0, -.02, 1.64), 62, (560, 640)), ((.9, -2.6, 1.35), (0, 0, 1.2), 62, (420, 640)))):
        cam.location = loc; cam.data.lens = le; cam.rotation_euler = (Vector(tg) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = rs; sc.render.filepath = f'{VIEW}_{i}.png'; bpy.ops.render.render(write_still=True)
