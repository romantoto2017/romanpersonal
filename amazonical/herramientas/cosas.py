"""Las cosas de la versión 3: armas, armaduras, recursos, comida y lo que traían los pasajeros. Todo sale de este código.

Uso: python cosas.py <carpeta de salida> [carpeta para vistas previas]   (SOLO="arco lanza" hornea solo esas)
Las armas nacen con el origen en el agarre: mango hacia z, filo o frente hacia +x. Lo demás, acostado sobre z = 0.
"""
import math, os, sys
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from PIL import Image
from taller import rnd, sc, sm, mix, C, B, noise, obj, softbox, tube, strip, join, bake, canvas

OUT, VIEW = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)
A = lambda *l: np.array(l, float)
L = np.linspace
T = math.tau


# ---------- Materiales: f(P, G, edge) -> color, rugosidad, metal, altura ----------
def liso(c, r=.5, m=0, var=.25, desgaste=None):
    def f(P, G, e):
        n = noise(P, 70, 4, 1); k = C(*c) * (1 - var / 2 + var * n)[..., None]
        if desgaste is not None: k = mix(k, C(*desgaste), (sm(.10, .34, e + (n - .5) * .2) * .8)[..., None])
        return k, r + .15 * (n - .5), m, noise(P, 420, 2, 3) * .0001
    return f


def madera(c0=(.17, .10, .055), c1=(.40, .27, .155), eje=2, r=.8, f=150):
    def q(P, G, e):
        s = np.ones(3); s[eje] = .06; a, b = noise(P * s, f, 4, 2), noise(P * s, f * 4, 2, 5); k = mix(C(*c0), C(*c1), sm(.25, .8, a)[..., None]) * (.8 + .4 * b)[..., None]
        k = mix(k, C(*c1) * 1.25, (sm(.12, .4, e) * .5)[..., None]); return k, r - .1 * a, 0, a * .0006 + b * .0002
    return q


def corteza(c0=(.075, .050, .030), c1=(.27, .20, .135), eje=2, musgo=.5):
    def q(P, G, e):
        s = np.ones(3); s[eje] = .18; st, n1, n2 = noise(P * s, 190, 4), noise(P, 30, 4, 3), noise(P, 240, 2, 6); k = mix(C(*c0), C(*c1), sm(.25, .8, st)[..., None]) * (.75 + .5 * n1)[..., None]
        m = sm(.56, .76, n1) * musgo; k = mix(k, C(.085, .125, .030) * (.6 + .8 * n2)[..., None], m[..., None]); return k, .93, 0, st * .0016 + m * n2 * .0008
    return q


def acero(c=(.50, .50, .49), oxido=.4, r=.28, dam=0):
    def q(P, G, e):
        n, s = noise(P, 60, 4, 2), noise(P * C(1, 1, .08), 900, 2, 4); o = sm(.62, .8, noise(P, 75, 4, 12)) * oxido; k = C(*c) * (.75 + .35 * s)[..., None]
        if dam: w = .5 + .5 * np.sin(P[..., 2] * 190 + 9 * noise(P, 26, 3, 7) + P[..., 0] * 260); k = k * (.55 + .75 * w)[..., None]
        k = mix(k, C(.19, .075, .028) * (.6 + .8 * n)[..., None], o[..., None]); return k, mix(r + .18 * (s - .5), .8, o), 1 - .85 * o, -o * .0003 + s * .00004
    return q


def tela(c, c2=None, f=1., raya=None, r=.95, sucio=.4):
    def q(P, G, e):
        w = canvas(P, f); n, m = noise(P, 24, 4), noise(P, 90, 3, 5); k = np.broadcast_to(C(*c), P.shape) if raya is None else np.where(raya(P)[..., None], C(*c2), C(*c))
        k = k * (.72 + .30 * w + .25 * (m - .5))[..., None]; k = mix(k, C(.16, .11, .065) * (.6 + .7 * m)[..., None], (sm(.5, .8, n) * sucio)[..., None]); return k, r, 0, w * .00016 + m * .0010
    return q


def cuerin(c=(.17, .085, .040), r=.55):
    def q(P, G, e):
        n, g = noise(P, 34, 4), noise(P, 520, 2, 6); k = C(*c) * (.65 + .6 * n + .2 * (g - .5))[..., None]; k = mix(k, C(*c) * 2.1, (sm(.08, .3, e) * .6)[..., None]); return k, r + .2 * (n - .5), 0, g * .0004
    return q


def hueso(c=(.66, .57, .40)):
    def q(P, G, e):
        n, p, s = noise(P, 40, 4), noise(P, 520, 2, 3), sm(.60, .82, noise(P, 26, 4, 9)); k = C(*c) * (.72 + .45 * n)[..., None]; k = mix(k, C(.20, .115, .050) * (.6 + .8 * p)[..., None], (s * .75 + sm(-.05, -.3, e) * .6).clip(0, 1)[..., None]); return k, .62, 0, n * .0008 - (p > .78) * .0005
    return q


def vidrio(c=(.045, .10, .040), r=.06): return liso(c, r, 0, .12)
def oro(c=(.90, .60, .16), r=.24): return lambda P, G, e: (mix(C(*c), C(.20, .10, .02), (sm(-.02, -.22, e) * .8)[..., None]) * (.82 + .3 * noise(P, 120, 3))[..., None], r + .15 * noise(P, 200, 2), 1, noise(P, 300, 2) * .0001)


def soga(path, c=(.42, .32, .18), vueltas=520, r=.007):
    """Tres cabos torcidos: la hélice se pinta según el punto más cercano del recorrido."""
    pts = np.array(path, float); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); tg = np.gradient(pts, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); k = cKDTree(pts)
    def q(P, G, e):
        _, i = k.query(P.reshape(-1, 3)); v = P.reshape(-1, 3) - pts[i]; t = tg[i]; u = np.cross(t, C(.31, .22, .92)); u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9; w = np.cross(t, u); al = (v * t).sum(1); a = np.arctan2((v * w).sum(1), (v * u).sum(1)); s = (.5 + .5 * np.cos(3 * a + (d[i] + al) * vueltas)).reshape(P.shape[:2]) ** .6
        n, fi = noise(P, 50, 3), noise(P, 1400, 1, 2); return C(*c) * (.32 + .75 * s + .35 * (n - .5) + .25 * (fi - .5)).clip(.1, 2)[..., None], .95, 0, s * r * .32 + fi * .0002
    return q


def color(fn, r=.6, m=0, h=None): return lambda P, G, e: (fn(P, G, e), r, m, 0 if h is None else h(P))


# ---------- Formas ----------
def item(nombre, tam, piezas, bump=1.0, ao=.75, tope=6000):
    """piezas: lista de (material, forma o lista de formas); cada material es una parte. tope: triángulos, para el celular."""
    ms, os_ = [], []; tri = sum(len(p.vertices) - 2 for _, fs in piezas for o in (fs if isinstance(fs, list) else [fs]) for p in o.data.polygons)
    if tri > tope: [reduce(o, tope / tri) for _, fs in piezas for o in (fs if isinstance(fs, list) else [fs])]
    for k, (m, fs) in enumerate(piezas):
        ms.append(m)
        for o in (fs if isinstance(fs, list) else [fs]):
            at = o.data.attributes['parte']; at.data.foreach_set('value', [float(k)] * len(o.data.vertices)); os_.append(o)
    o = join(nombre, os_)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        for k, m in enumerate(ms):
            a = part == k
            if a.any():
                c, r, me, hh = m(P, G, edge); col[a] = np.broadcast_to(c, P.shape)[a]; rough[a] = np.clip(np.broadcast_to(r, a.shape)[a], .04, 1); metal[a] = np.broadcast_to(me, a.shape)[a]; h[a] = np.broadcast_to(hh, a.shape)[a]
    return bake(o, tam, paint, bump, ao)


def giro(o, rx=0, ry=0, rz=0, at=(0, 0, 0), s=1):
    M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Scale(s, 4); o.data.transform(M); return o


torno = lambda prof, lados=28, at=(0, 0, 0): giro(tube(0, [(0, 0, z) for _, z in prof], [max(r, 1e-4) for r, _ in prof], lados, True, up=(0, 1, 0)), at=at)
ovillo = lambda c, ax, rx, ry, n, paso, r, v=1: [(c[0] + math.cos(a) * rx + ax[0] * a / T * paso, c[1] + math.sin(a) * ry + ax[1] * a / T * paso, c[2] + ax[2] * a / T * paso) for a in L(0, T * n, int(n * 16 * v))]


def loza(contorno, z0, z1, bisel=.0015, malla=False):
    """Contorno plano (x, y) extruido con canto matado."""
    Q = np.array(contorno, float); c = Q.mean(0); n = len(Q); d = Q - c; k = 1 - bisel / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); P, F = [], []
    for z, q in ((z0, c + d * k), (z0 + bisel, Q), (z1 - bisel, Q), (z1, c + d * k)): P += [(x, y, z) for x, y in q]
    P += [(c[0], c[1], z0), (c[0], c[1], z1)]
    for j in range(3): F += [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for i in range(n)]
    F += [(4 * n, (i + 1) % n, i) for i in range(n)] + [(4 * n + 1, 3 * n + i, 3 * n + (i + 1) % n) for i in range(n)]
    return obj('l', P, F, 0, False)


def filo(zs, lomo, corte, g, curva=lambda z: 0, canal=0):
    """Hoja de acero: por cada z, el lomo y el filo (x) y el grueso."""
    P, F = [], []; R = 8
    for i, z in enumerate(zs):
        a, b, h = lomo(z), corte(z), g(z); o = curva(z); w = b - a
        for x, y in ((a, -h * .9), (a + w * .25, -h), (a + w * .62, -h * .8), (b - w * .06, -h * .10), (b, 0), (b - w * .06, h * .10), (a + w * .62, h * .8), (a + w * .25, h)): P.append((x + o, y, z))
        P.append((a + o, h * .9, z))
        if i: F += [((i - 1) * 9 + k, (i - 1) * 9 + (k + 1) % 9, i * 9 + (k + 1) % 9, i * 9 + k) for k in range(9)]
    m = (len(zs) - 1) * 9; F += [tuple(range(9))[::-1], tuple(m + k for k in range(9))]; return obj('f', P, F, 0)


def sdf(fn, caja, paso):
    """Malla de un campo de distancias (marching cubes)."""
    lo, hi = np.array(caja, float); g = [np.arange(a, b + paso, paso) for a, b in zip(lo, hi)]; X = np.stack(np.meshgrid(*g, indexing='ij'), -1); V, F, _, _ = marching_cubes(fn(X), 0, spacing=(paso,) * 3); return obj('s', V + lo, F[:, ::-1], 0)


def reduce(o, r):
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d'); return o


el = lambda X, c, r: (np.linalg.norm((X - C(*c)) / C(*r), axis=-1) - 1) * min(r)
def cap(X, a, b, ra, rb=None):
    a, b = C(*a), C(*b); t = np.clip(((X - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(X - a - t[..., None] * (b - a), axis=-1) - (ra + ((rb if rb is not None else ra) - ra) * t)
def une(k, *d):
    o = d[0]
    for x in d[1:]: h = np.clip(k - np.abs(o - x), 0, None) / k; o = np.minimum(o, x) - h * h * k * .25
    return o
saca = lambda k, a, b: -une(k, -a, b)


def roca(r, seed, cortes=22, f=.10):
    g = np.random.default_rng(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); P = np.array([v.co for v in bm.verts]); F = [[v.index for v in q.verts] for q in bm.faces]; bm.free(); c = g.normal(size=(cortes, 3)); c /= np.linalg.norm(c, axis=1, keepdims=True); k = np.ones(len(P))
    for q in c: k = np.minimum(k, g.uniform(.78, .97) / np.maximum(P @ q, 1e-3))
    return obj('r', P * (k * (1 + f * (noise(P + 5 + seed, 2.2, 4) - .5)))[:, None] * C(*r), F, 0)


def mroca(P, G, e):
    n1, n2 = noise(P, 34, 5), noise(P, 260, 3, 2); c = mix(C(.155, .150, .140), C(.36, .345, .315), n1[..., None]) * (.75 + .5 * n2)[..., None]; return mix(c, C(.50, .49, .46), (sm(.05, .22, e) * .55)[..., None]), .88, 0, n1 * .0025 + n2 * .0007


def rama(p0, p1, r0, r1, curva=.02, seed=0, n=26, lados=12, nudos=2):
    p0, p1 = A(*p0), A(*p1); t = L(0, 1, n); d = p1 - p0; l = np.linalg.norm(d); d /= l; u = np.cross(d, [.3, .9, .2]); u /= np.linalg.norm(u); v = np.cross(d, u); g = np.random.default_rng(seed)
    P = p0 + np.outer(t, p1 - p0) + np.outer(curva * l * np.sin(t * 3.1 + seed), u) + np.outer(curva * .6 * l * np.sin(t * 6.7 + seed * 2), v); r = mix(r0, r1, t)
    for _ in range(nudos): r = r + r0 * .22 * np.exp(-((t - g.uniform(.15, .85)) / .025) ** 2)
    return tube(0, P, r, lados, True, rough=.28, f=70), P


def atado(c, eje, r, n=5, g=.0042, sep=1.02):
    """Vueltas de soga alrededor de un palo; devuelve (forma, material)."""
    e = C(*eje) / np.linalg.norm(eje); u = np.cross(e, [.2, .3, .93] if abs(e[2]) < .9 else [1, .1, 0]); u /= np.linalg.norm(u); v = np.cross(e, u); a = L(0, T * n, n * 18); P = C(*c) + np.outer(np.cos(a), u) * (r if np.isscalar(r) else r[0]) + np.outer(np.sin(a), v) * (r if np.isscalar(r) else r[1]) + np.outer((a / T - n / 2) * g * 2 * sep, e); return tube(0, P, g, 7, True), P


def venda(c, eje, r, largo, col, seed=0):
    """Tira de tela enroscada, con vueltas que se montan."""
    e = C(*eje); t = L(0, 1, 40); rr = r * (1.10 + .10 * np.abs(((t * 6.3) % 1) - .5) + .03 * np.sin(t * 50 + seed)); return tube(0, C(*c) + np.outer((t - .5) * largo, e), rr, 14, True, up=(0, 1, 0) if abs(e[1]) < .9 else (0, 0, 1)), tela(col, raya=None, sucio=.6)


def pluma_f(l, w, curva=.12, n=14, asim=.35):
    """Pluma: raquis y dos vexilos con cortes, acostada a lo largo de x."""
    P, F = [], []; t = L(0, 1, n)
    for i, k in enumerate(t):
        h = w * math.sin(min(1, k * 1.15 + .02) * math.pi) ** .55 * (0 if k < .14 else 1); y = curva * l * k * k; z = .10 * l * (k - k * k)
        for s, q in ((-1, 1 - asim), (-.45, 1 - asim), (0, 0), (.45, 1), (1, 1)): P.append((k * l, y + s * h * q - (.35 * h if abs(s) == 1 else 0) * 0, z + abs(s) * h * .22 + .0004))
        if i: F += [((i - 1) * 5 + j, (i - 1) * 5 + j + 1, i * 5 + j + 1, i * 5 + j) for j in range(4)]
    v = obj('v', P, F, 0); m = v.modifiers.new('g', 'SOLIDIFY'); m.thickness = .0006; bpy.context.view_layer.objects.active = v; bpy.ops.object.modifier_apply(modifier='g')
    return v, tube(0, [(-.02 * l + k * l, curva * l * k * k, .10 * l * (k - k * k) + .0008) for k in L(0, .97, 12)], L(.016, .003, 12) * l * .55, 6)


def mpluma(c1, c2, l):
    def q(P, G, e):
        x = P[..., 0] / l; b = .5 + .5 * np.sin((P[..., 0] * .8 + np.abs(P[..., 1]) * 1.4) * 5200 / 1.0 * .5); n = noise(P, 90, 3); return mix(C(*c1), C(*c2), sm(.35, .8, x + (n - .5) * .3)[..., None]) * (.62 + .35 * b + .3 * n)[..., None], .7, 0, b * .0001
    return q


def hoja_f(l, w, seed=0, curva=.25, at=(0, 0, 0), rz=0, rx=0, ry=0, s=1):
    """Hoja ancha con nervadura y borde ondulado, a lo largo de x."""
    P, F = [], []; n, m = 14, 8
    for i in range(n + 1):
        k = i / n; h = w * math.sin(math.pi * k ** .8) ** .8 + .0006
        for j in range(m + 1): u = j / m * 2 - 1; P.append((k * l, u * h, curva * l * (k - k * k) - .22 * h * (1 - abs(u)) + .05 * h * math.sin(k * 26 + u * 3 + seed) * abs(u) + .004))
        if i: F += [((i - 1) * (m + 1) + j, (i - 1) * (m + 1) + j + 1, i * (m + 1) + j + 1, i * (m + 1) + j) for j in range(m)]
    o = obj('h', P, F, 0); q = o.modifiers.new('g', 'SOLIDIFY'); q.thickness = .0008; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='g'); return giro(o, rx, ry, rz, at, s)


def mhoja(c0=(.055, .115, .022), c1=(.13, .22, .045), l=.3, w=.05, inv=None):
    def q(P, G, e):
        p = P if inv is None else inv(P); n, f = noise(P, 30, 4), noise(P, 400, 2, 5); k = mix(C(*c0), C(*c1), n[..., None]); v = np.exp(-(p[..., 1] / .0022) ** 2); r = np.abs(((p[..., 0] - np.abs(p[..., 1]) * .8) * 62) % 1 - .5); v = np.maximum(v, sm(.10, .0, r) * .5 * sm(.002, .008, np.abs(p[..., 1])))
        k = mix(k * (.8 + .4 * f)[..., None], C(.28, .34, .11), (v * .6)[..., None]); k = mix(k, C(.23, .15, .05), (sm(.68, .85, noise(P, 44, 3, 8)) * .6)[..., None]); return k, .42 + .2 * n, 0, -v * .0004
    return q


# ---------- Armas ----------
def hachaImp():
    mango, P = rama((0, 0, -.36), (.004, 0, .115), .0135, .0155, .012, 3, 34); cab = giro(roca((.088, .017, .040), 4, 30), 0, -.10, 0, (.028, 0, .060)); a, pa = atado((0, .0, .046), (0, 0, 1), .021, 5, .0036); b, pb = atado((.004, .0, .076), (.25, 0, 1), .021, 5, .0036); x, px = atado((.012, 0, .060), (1, 0, .15), (.030, .022), 3, .0034)
    return item('hachaImp', 512, [(corteza(musgo=.25), mango), (mroca, cab), (soga(pa), a), (soga(pb), b), (soga(px), x)])


def lanza():
    a, _ = rama((0, 0, -.72), (0, 0, .50), .0150, .0135, .006, 1, 40, 12, 3); b, _ = rama((.012, .004, .28), (.004, 0, .80), .0120, .0105, .004, 5, 24, 12, 1); pun = tube(0, [(.004, 0, z) for z in L(.79, 1.0, 14)], np.append(L(.0108, .0022, 13), .0004), 10, True); q1, p1 = atado((.007, .002, .325), (0, 0, 1), .0235, 5, .0034); q2, p2 = atado((.007, .002, .455), (0, 0, 1), .0225, 5, .0034)
    quem = color(lambda P, G, e: mix(C(.45, .32, .18) * (.7 + .5 * noise(P * C(1, 1, .1), 260, 3))[..., None], C(.028, .020, .015), sm(.86, .96, P[..., 2] + .05 * (noise(P, 60, 3) - .5))[..., None]), .7, 0, lambda P: noise(P * C(1, 1, .1), 300, 3) * .0008)
    return item('lanza', 512, [(corteza(musgo=.35), a), (corteza((.11, .07, .04), (.32, .22, .13), musgo=.1), b), (quem, pun), (soga(p1), q1), (soga(p2), q2)])


def _arco(nombre, real):
    z = L(-.66, .66, 60); u = np.abs(z) / .66
    if real: x = -.30 * u ** 1.9 + .20 * sm(.72, 1, u) * (u - .72) / .28; r = mix(.0175, .0075, u ** 1.2); cab = tube(0, np.stack([x, z * 0, z], 1), r, 14, True, (1.35, .75), up=(0, 1, 0))
    else: x = -.235 * u ** 2 + .008 * np.sin(z * 9); r = mix(.0165, .0085, u); cab = tube(0, np.stack([x, .006 * np.sin(z * 7), z], 1), r, 12, True, (1, 1), up=(0, 1, 0), rough=.24, f=60)
    pz = z[3], z[-4]; px = x[3], x[-4]; cuerda = tube(0, [(px[0], 0, pz[0]), (px[0] * .5 + px[1] * .5, 0, 0), (px[1], 0, pz[1])], .0013 if real else .0017, 6, True); nud = [tube(0, [(px[k], 0, pz[k] - .008), (px[k], 0, pz[k] + .008)], r[3] * 1.28, 10, True) for k in (0, 1)]
    if real:
        g = [tube(0, np.stack([np.interp(L(a, b, 6), z, x), L(a, b, 6) * 0, L(a, b, 6)], 1), np.interp(L(a, b, 6), z, r) * 1.22, 14, True, (1.35, .8), up=(0, 1, 0)) for a, b in ((-.60, -.52), (.52, .60), (-.33, -.29), (.29, .33), (-.095, -.070), (.070, .095))]; ap = tube(0, np.stack([x, z * 0, z], 1)[np.abs(z) < .075], .0195, 16, True, (1.2, .9), up=(0, 1, 0)); gem = [giro(roca((.010, .007, .014), 9, 14, 0), at=(.022, 0, s * .31)) for s in (-1, 1)]
        lac = lambda P, G, e: (mix(C(.012, .020, .045), C(.05, .16, .24), (sm(.45, .55, .5 + .5 * np.sin(P[..., 2] * 130 + 5 * noise(P, 40, 3))) * .5)[..., None]), .16, .25, 0)
        return item(nombre, 512, [(lac, cab), (liso((.75, .72, .62), .6), cuerda), (oro(), nud + g), (cuerin((.22, .035, .025)), ap), (liso((.02, .42, .30), .05), gem)])
    v, m = venda((.0, 0, 0), (0, 0, 1), .0185, .13, (.42, .35, .24)); return item(nombre, 512, [(corteza((.10, .06, .034), (.30, .20, .12), musgo=.2), cab), (soga([(px[0], 0, a) for a in L(pz[0], pz[1], 40)], (.50, .42, .28), 900, .002), cuerda), (soga([(px[0], 0, pz[0]), (px[0], 0, pz[0] + .01)]), nud), (m, v)])
def arco(): return _arco('arco', False)
def arcoReal(): return _arco('arcoReal', True)


def flecha():
    v, _ = rama((-.34, 0, 0), (.33, 0, 0), .0042, .0040, .003, 2, 20, 8, 1); pun = giro(roca((.030, .0095, .0042), 3, 20, .04), at=(.352, 0, 0)); at_, p = atado((.322, 0, 0), (1, 0, 0), .0052, 4, .0014); pl = []
    for k in range(3): o, rq = pluma_f(.105, .016, 0, 9, .1); pl += [giro(o, 1.571 + k * T / 3, 0, math.pi, (-.215, 0, 0)), giro(rq, 1.571 + k * T / 3, 0, math.pi, (-.215, 0, 0))]
    q, pq = atado((-.225, 0, 0), (1, 0, 0), .0052, 3, .0012); return item('flecha', 256, [(madera((.24, .16, .08), (.48, .35, .19), 0), v), (mroca, pun), (soga(p, vueltas=1500, r=.002), at_), (mpluma((.55, .035, .020), (.62, .42, .05), .3), pl), (soga(pq, vueltas=1500, r=.002), q)])


def tirachinas():
    a, _ = rama((0, 0, -.115), (0, 0, .030), .0125, .0135, .01, 2, 16, 12, 1); b, _ = rama((0, -.004, .022), (.004, -.052, .105), .0115, .0090, .03, 3, 14, 11, 0); c, _ = rama((0, .004, .022), (.004, .052, .105), .0115, .0090, .03, 4, 14, 11, 0); el_ = [tube(0, [(.002, s * .050, .092), (-.05, s * .036, .078), (-.098, s * .016, .062)], .0030, 8, True, (1.8, .7)) for s in (-1, 1)]; bo = softbox(0, (.018, .046, .026), .006, 6, (-.104, 0, .060)); ci = [tube(0, [(.003, s * .0475, .083), (.004, s * .0530, .1)], .0125, 14, True) for s in (-1, 1)] + [tube(0, [(0, 0, z) for z in L(-.075, -.005, 12)], .0152, 14, True)]
    return item('tirachinas', 256, [(corteza(musgo=.1), [a, b, c]), (liso((.30, .30, .31), .45), el_ + ci), (cuerin(), bo)])


def botella(nombre, tam, vid, etiqueta, trapo=False, tapa=(.05, .05, .05), lleno=None):
    pr = [(.0, 0), (.030, .000), (.0345, .004), (.035, .02), (.035, .125), (.033, .142), (.022, .162), (.0135, .176), (.0125, .205), (.0145, .207), (.0145, .214), (.012, .216)]; cu = torno(pr, 32); et = torno([(.0353, .035), (.0356, .036), (.0356, .105), (.0353, .106)], 32); P = [(vid, cu), (etiqueta, et)]
    if trapo:
        tr = tube(0, [(0, 0, .200), (0, 0, .220), (.006, .002, .236), (.024, .004, .243), (.040, .002, .225), (.046, .004, .196)], [.0112, .0125, .014, .014, .016, .017], 12, True, (1, .55), rough=.5, f=60); P.append((tela((.50, .44, .34), sucio=.7), tr))
    else: P.append((liso(tapa, .45), torno([(.0150, .200), (.0155, .201), (.0155, .222), (.0145, .224)], 20)))
    for _, o in P: giro(o, 0, 1.571, .5, (-.10, -.05, .035)) if not trapo else giro(o, at=(0, 0, -.10))
    return item(nombre, tam, P)
def molotov(): return botella('molotov', 512, vidrio((.050, .032, .010), .07), color(lambda P, G, e: mix(C(.50, .42, .28), C(.35, .05, .03), (np.abs(P[..., 2] + .032) < .011)[..., None]) * (.7 + .4 * noise(P, 90, 4))[..., None], .8), True)
def alcohol(): return botella('alcohol', 512, vidrio((.16, .065, .012), .06), color(lambda P, G, e: C(.62, .55, .38) * (.72 + .4 * noise(P, 90, 4))[..., None] * (1 - .8 * (np.abs(noise(P * C(1, 1, 1), 160, 1, 4) - .5) < .06))[..., None], .75), tapa=(.42, .30, .08))


def agua():
    z = L(.03, .16, 40); pr = [(0, 0), (.028, .0), (.0325, .006)] + [(.0325 + .0011 * math.sin(q * 520) * (1 if q < .075 or q > .125 else 0), q) for q in z] + [(.030, .172), (.019, .188), (.0125, .196), (.0125, .206)]; cu = torno(pr, 28); et = torno([(.0333, .078), (.0337, .079), (.0337, .122), (.0333, .123)], 28); ta = torno([(.0148, .198), (.0152, .199), (.0152, .214), (.0135, .216)], 22)
    for o in (cu, et, ta): giro(o, 0, 1.571, -.4, (-.10, .04, .034))
    return item('agua', 256, [(liso((.42, .56, .62), .10, 0, .15), cu), (color(lambda P, G, e: mix(C(.04, .20, .46), C(.75, .82, .86), (noise(P, 60, 2) > .55)[..., None]), .4), et), (liso((.05, .22, .60), .4), ta)])


def antorcha():
    v, _ = rama((0, 0, -.32), (0, 0, .22), .0135, .0155, .012, 7, 26); cab = tube(0, [(0, 0, z) for z in L(.12, .29, 18)], np.interp(L(0, 1, 18), [0, .1, .5, .85, 1], [.018, .029, .034, .029, .010]) * (1 + .06 * np.sin(L(0, 40, 18))), 16, True, rough=.28, f=55); at_, p = atado((0, 0, .135), (0, 0, 1), .024, 4, .0034)
    q = lambda P, G, e: (mix(C(.30, .20, .10) * (.6 + .7 * canvas(P))[..., None], C(.016, .013, .011), sm(.17, .24, P[..., 2] + .05 * (noise(P, 50, 3) - .5))[..., None]), .9, 0, noise(P, 160, 3) * .003); return item('antorcha', 256, [(corteza(musgo=.2), v), (q, cab), (soga(p), at_)])


def machete():
    h = filo(L(.055, .50, 26), lambda z: -.014 - .004 * (z - .05), lambda z: .022 + .020 * float(sm(.05, .42, z)) - .062 * float(sm(.44, .505, z)) ** 2, lambda z: .0016); m = [softbox(0, (.034, .021, .135), .008, 8, (.002, 0, -.018), fn=lambda q, u: q + np.stack([.005 * np.sin(q[:, 2] * 45), 0 * q[:, 0], 0 * q[:, 0]], 1))]; r = [torno([(.0042, -.0112), (.0042, .0112)], 10) for _ in range(3)]; [giro(o, 1.571, 0, 0, (.002, 0, z)) for o, z in zip(r, (-.06, -.018, .024))]; v, mv = venda((.001, 0, -.052), (0, 0, 1), .0205, .040, (.30, .26, .20))
    return item('machete', 512, [(acero((.36, .36, .35), .85, .42), h), (madera((.10, .055, .028), (.24, .14, .075)), m), (oro((.62, .48, .24), .4), r), (mv, v)])


def katana():
    cv = lambda z: -.055 * ((z - .12) / .74) ** 2; h = filo(np.append(L(.135, .80, 34), [.825, .842, .852]), lambda z: -.0125 + .010 * float(sm(.82, .855, z)), lambda z: .0145 - .024 * float(sm(.815, .855, z)), lambda z: .0036, cv); ts = loza([(math.cos(a) * .037 * (1 + .05 * math.cos(4 * a)), math.sin(a) * .033 * (1 + .05 * math.cos(4 * a))) for a in L(0, T, 40, endpoint=False)], .118, .1245); hab = tube(0, [(0, 0, .1235), (0, 0, .15)], [.0125, .0118], 14, True, (1.3, .55), up=(0, 1, 0))
    ma = tube(0, [(.004 * math.sin(z * 9), 0, z) for z in L(-.135, .118, 30)], .0150, 18, True, (1.18, .82), up=(0, 1, 0)); po = [tube(0, [(0, 0, a), (0, 0, a + .002), (0, 0, b - .002), (0, 0, b)], [.0145, .0168, .0168, .0145], 18, True, (1.2, .86), up=(0, 1, 0)) for a, b in ((-.150, -.130), (.104, .1185))]; bo = [tube(0, [(.012, .012, -.14), (.03, .02, -.16), (.034, .015, -.20), (.028, .02, -.245)], .0028, 8, True)]
    def tsuka(P, G, e):
        a = np.arctan2(P[..., 1], P[..., 0]); z = P[..., 2] * 34; d = np.abs(((z + a / T * 2) % 1) - .5) < .26; d2 = np.abs(((z - a / T * 2) % 1) - .5) < .26; w = d | d2; s = noise(P, 700, 2); return np.where(w[..., None], C(.36, .018, .022) * (.55 + .7 * s)[..., None], C(.62, .58, .46) * (.5 + .7 * noise(P, 900, 1))[..., None]), .8, 0, w * .0016 + s * .0002
    def hoja(P, G, e):
        x = P[..., 0] - cv(P[..., 2]); on = sm(-.001, .002, x - .0052 + .0022 * np.sin(P[..., 2] * 120) + .003 * (noise(P, 90, 3) - .5)); s = noise(P * C(1, 1, .1), 500, 3); return mix(C(.34, .36, .40), C(.86, .87, .88), on[..., None]) * (.85 + .25 * s)[..., None], mix(.12, .30, on), 1, 0
    return item('katana', 512, [(hoja, h), (oro(), [ts, hab] + po), (tsuka, ma), (tela((.42, .02, .03), sucio=0), bo)])


def hachaReal():
    S, R = 50, 20; P, F = [], []
    for i in range(S + 1):
        x = mix(-.128, .128, i / S); s = abs(x); 
        if s < .020: hh, th, yc = .030, .0175, 0
        else: t = (s - .020) / .108; e = t ** 1.25; hh = mix(.024, .094, e); th = mix(.0150, .0010, t ** .7); yc = -.006 * e
        for k in range(R):
            a = k / R * T; y = math.copysign(abs(math.sin(a)) ** .5, math.sin(a)); z = math.copysign(abs(math.cos(a)) ** .5, math.cos(a)); cx = -math.copysign(.026 * max(0, (s - .02) / .108) ** 2 * (y * abs(y)) ** 2, x) if s > .02 else 0; P.append((x + cx, z * th, yc + y * hh + .055))
            if i: j = (k + 1) % R; F.append((B(i - 1, k, R), B(i - 1, j, R), B(i, j, R), B(i, k, R)))
    n = len(P); P += [(-.128, 0, .049), (.128, 0, .049)]; F += [(n, (k + 1) % R, k) for k in range(R)] + [(n + 1, B(S, k, R), B(S, (k + 1) % R, R)) for k in range(R)]; cab = obj('c', P, F, 0)
    z = L(-.44, .115, 60); ma = tube(0, np.stack([.004 * np.sin(z * 9), z * 0, z], 1), .0140 + .003 * np.exp(-((z + .43) / .02) ** 2), 18, True, (1.2, .9), up=(0, 1, 0)); gr = tube(0, [(.004 * math.sin(a * 9), 0, a) for a in L(-.36, -.10, 44)], .0162 + .0008 * np.sin(L(0, 88, 44)), 18, True, (1.2, .92), up=(0, 1, 0)); o_ = [torno([(.016, a), (.0205, a + .003), (.0205, a + .011), (.016, a + .014)], 18) for a in (-.098, -.374, .100)] + [torno([(.004, -.470), (.013, -.462), (.019, -.448), (.017, -.436)], 18)]; gem = [giro(roca((.013, .006, .013), 5, 12, 0), at=(0, s * .0185, .055)) for s in (-1, 1)]
    def filo_(P, G, e):
        x, z = np.abs(P[..., 0]), P[..., 2] - .055; f = sm(.100, .108, x); gr_ = np.abs(np.sin(x * 210 + 2.2 * np.sin(z * 95))) * np.abs(np.cos(z * 120 + 1.5 * np.sin(x * 130))); o = (gr_ > .74) * sm(.03, .036, x) * sm(.098, .092, x); br = (np.abs(x - .096) < .0016) | (np.abs(x - .030) < .0016); o = np.maximum(o, br); s = noise(P * C(1, 1, .2), 380, 3); c = mix(C(.055, .060, .075) * (.7 + .8 * s)[..., None], C(.80, .80, .80), f[..., None]); return mix(c, C(.92, .62, .17), o[..., None]), mix(.30, .16, f), 1, -o * .0006 + 0
    return item('hachaReal', 512, [(filo_, cab), (madera((.045, .020, .012), (.13, .058, .032)), ma), (cuerin((.20, .030, .022)), gr), (oro(), o_), (liso((.45, .010, .018), .04), gem)])


def motosierra():
    cu = softbox(0, (.25, .115, .125), .026, 14, (.045, 0, -.015), .006); ti = softbox(0, (.10, .118, .090), .022, 10, (.150, 0, -.020), .004); tan = softbox(0, (.12, .10, .045), .016, 8, (.04, 0, -.085)); ta = giro(torno([(.017, 0), (.018, .002), (.018, .012), (.016, .014)], 22), 1.571, 0, 0, (.06, -.049, -.085)); man = [tube(0, [(-.075, 0, .015), (-.115, 0, .025), (-.135, 0, -.005), (-.130, 0, -.055), (-.075, 0, -.080)], .0135, 14, True, (1, .85)), tube(0, [(.10, -.075, -.05), (.10, -.082, .02), (.10, -.045, .085), (.10, .03, .090), (.10, .078, .04), (.10, .074, -.05)], .0105, 12, True), softbox(0, (.012, .13, .075), .005, 6, (.163, 0, .060))]
    esp = np.array([(x, z) for x, z in [(.18, -.030)] + [(q, -.032) for q in L(.2, .50, 8)] + [(.525 + .032 * math.sin(a), -.0 - .032 * math.cos(a)) for a in L(0.1, math.pi - .1, 12)] + [(q, .032) for q in L(.50, .2, 8)] + [(.18, .030)]]); P = [(x, s * .0022, z) for s in (-1, 1) for x, z in esp]; n = len(esp); F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; es = obj('e', P, F, 0, False); cad = []
    loop = np.vstack([esp, esp[:1]]); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(loop, axis=0), axis=1))]); 
    for q in np.arange(.006, d[-1] - .03, .0145): x, z = np.interp(q, d, loop[:, 0]), np.interp(q, d, loop[:, 1]); x2, z2 = np.interp(q + .004, d, loop[:, 0]), np.interp(q + .004, d, loop[:, 1]); a = math.atan2(z2 - z, x2 - x); c = softbox(0, (.0115, .0066, .0078), .0012, 2); cad.append(giro(c, 0, -a, 0, (x + math.sin(a) * .0018, 0, z - math.cos(a) * .0018)))
    esc = giro(torno([(.013, 0), (.016, .003), (.016, .020), (.012, .022)], 18), -1.571, 0, 0, (.115, .058, -.05)); tir = giro(torno([(.031, 0), (.034, .003), (.034, .010), (.026, .013)], 26), 1.571, 0, 0, (.020, -.056, .0))
    rojo = lambda P, G, e: (lambda n, w: (mix(mix(C(.52, .018, .014), C(.85, .82, .74), ((np.abs(P[..., 2] - .012 - .12 * (P[..., 0] - .05)) < .010))[..., None]) * (.85 + .25 * n)[..., None], C(.30, .29, .28), w[..., None]), .30 + .4 * w, w * .7, 0))(noise(P, 40, 4), sm(.10, .30, e + .25 * (noise(P, 120, 3) - .5)))
    return item('motosierra', 512, [(rojo, [cu, tan]), (liso((.16, .16, .165), .45, .6), [ti, esc]), (liso((.022, .022, .024), .7), man + [tir]), (acero((.62, .62, .61), .15, .25), es), (acero((.20, .20, .21), .3, .35), cad), (oro(), ta)])


# ---------- Armaduras ----------
def _hueso(a, b, r, seed=0):
    a, b = C(*a), C(*b); t = L(0, 1, 26); d = b - a; u = np.cross(d, [0, 0, 1]); u = u / (np.linalg.norm(u) + 1e-9); k = r * (.62 + .55 * np.exp(-(t / .07) ** 2) + .55 * np.exp(-((t - 1) / .07) ** 2)); P = a + np.outer(t, d) + np.outer(.03 * np.linalg.norm(d) * np.sin(t * math.pi), u); q = [tube(0, P, k, 11, True, rough=.12, f=50)]
    for e, s in ((a, -1), (b, 1)): q += [giro(roca((r * 1.05, r * .85, r * .9), 3 + seed, 4, .06), at=tuple(e + u * r * g + d / np.linalg.norm(d) * s * r * .1)) for g in (-.75, .75)]
    return q


def armHueso():
    base = softbox(0, (.33, .40, .030), .013, 16, (0, 0, .017), .006, .014, 14, 3); H, so, ms = [], [], []
    for i in range(7): y = -.155 + i * .052; w = .150 - .035 * abs(i - 2.6) / 3.4; H += [q for s in (-1, 1) for q in _hueso((s * .012, y, .044), (s * w, y + .022, .034), .0105, i)]
    H += _hueso((0, -.185, .052), (0, .185, .050), .0135)
    for s in (-1, 1): p = [(s * (.080 + .01 * math.sin(a * 3)), -.185 + a * .37, .050 + .004 * math.sin(a * 44)) for a in L(0, 1, 44)]; so.append(tube(0, p, .0038, 7, True)); ms.append(p)
    hom = [strip(0, [(s * .10, .19, .03), (s * .115, .225, .036), (s * .11, .262, .020)], [(0, -.2, 1), (0, 0, 1), (0, .5, 1)], .05, .006) for s in (-1, 1)]
    return item('armHueso', 512, [(tela((.36, .29, .19), sucio=.7), [base] + hom), (hueso(), H), (soga(ms[0] + ms[1]), so)], 1, .85)


def armHojas():
    base = softbox(0, (.33, .40, .028), .013, 16, (0, 0, .016), .006, .012, 14, 5); H = []; g = np.random.default_rng(4)
    for i in range(6):
        for j in range(5): H.append(hoja_f(.115, .030, i * 5 + j, .25, (-.128 + j * .064 + (i % 2) * .018 - .009, .190 - i * .058, .032 + .002 * (6 - i)), -1.571 + g.uniform(-.25, .25)))
    hom = [strip(0, [(s * .10, .19, .03), (s * .115, .225, .036), (s * .11, .262, .020)], [(0, -.2, 1), (0, 0, 1), (0, .5, 1)], .05, .006) for s in (-1, 1)]
    ver = lambda P, G, e: (mix(C(.028, .070, .016), C(.10, .19, .040), noise(P, 22, 4)[..., None]) * (.75 + .5 * noise(P, 260, 2, 5))[..., None], .5, 0, noise(P, 300, 2) * .0004); return item('armHojas', 512, [(escamas(), [base] + hom), (ver, H)], 1, .9)


def escamas(c0=(.055, .095, .035), c1=(.20, .24, .09)):
    def q(P, G, e):
        p = P * C(1, 1, 1); u, v = p[..., 0] * 170, p[..., 1] * 170; v2 = v + .5 * (np.floor(u) % 2); s = np.hypot((u % 1) - .5, (v2 % 1) - .5); n, b = noise(P, 16, 4), noise(P, 60, 3, 5); k = mix(C(*c0), C(*c1), sm(.35, .7, n)[..., None]) * (1.15 - .9 * sm(.25, .6, s))[..., None] * (.8 + .4 * b)[..., None]; return k, .5, 0, -sm(.2, .6, s) * .0009
    return q


# ---------- Del monte ----------
def piedrita(): return item('piedrita', 128, [(mroca, giro(roca((.0165, .0135, .0105), 12, 14, .12), at=(0, 0, .009)))])
def hoja(): return item('hoja', 256, [(mhoja(), hoja_f(.30, .062, 1, .16, (-.15, 0, 0))), (madera((.16, .20, .05), (.30, .32, .10), 0), tube(0, [(-.20, .006, .004), (-.17, .002, .005), (-.145, 0, .003)], [.0030, .0032, .0028], 7))])


def savia():
    b = softbox(0, (.105, .062, .014), .005, 8, (0, 0, .008), wr=.006, f=40); g = [giro(roca((.030, .019, .013), 21, 2, .22), at=(.004, 0, .021)), giro(roca((.014, .011, .008), 22, 2, .2), at=(-.032, .010, .017)), giro(roca((.010, .009, .007), 23, 2, .2), at=(.036, -.012, .016))]
    amb = lambda P, G, e: (mix(C(.40, .13, .008), C(.85, .42, .045), sm(.012, .034, P[..., 2] + .01 * noise(P, 90, 3))[..., None]), .05, 0, noise(P, 60, 3) * .0008); return item('savia', 256, [(corteza(eje=0, musgo=.3), b), (amb, g)])


def pluma(): v, r = pluma_f(.15, .017, .16, 18); return item('pluma', 256, [(mpluma((.62, .030, .018), (.030, .16, .50), .15), v), (liso((.62, .55, .42), .5), r)], 1, .4)
def _femur(): return _hueso((-.125, 0, .020), (.125, .006, .020), .0165)
def huesoI(): return item('hueso', 256, [(hueso(), _femur())])
def diente(): return item('diente', 128, [(lambda P, G, e: (mix(C(.40, .27, .12), C(.78, .70, .52), sm(-.012, .012, P[..., 0])[..., None]) * (.8 + .3 * noise(P * C(.2, 1, 1), 300, 3))[..., None], .28, 0, noise(P * C(.2, 1, 1), 400, 2) * .0002), tube(0, [(-.028 + .060 * t, .016 * t * t, .0085) for t in L(0, 1, 16)], .0078 * (1 - L(0, 1, 16) ** 2.2) + .0004, 12, True, (1, .85)))])


def calavera():
    def f(X):
        x = np.abs(X[..., 0]); X = np.stack([x, X[..., 1], X[..., 2]], -1)  # frente hacia -y, z arriba
        d = une(.03, el(X, (0, .012, .118), (.071, .088, .070)), el(X, (0, -.030, .108), (.056, .050, .050)), el(X, (0, -.050, .062), (.036, .034, .040)))
        d = une(.012, d, cap(X, (.028, -.076, .098), (.052, -.056, .094), .008), cap(X, (.050, -.055, .076), (.062, -.012, .080), .0075, .0065), cap(X, (.030, -.070, .070), (.050, -.055, .076), .010), cap(X, (.050, -.054, .094), (.049, -.055, .076), .0065))
        d = une(.010, d, cap(X, (.050, -.010, .055), (.043, -.028, .010), .0085, .0085), cap(X, (.043, -.028, .010), (.010, -.078, .002), .0095, .0105), cap(X, (0, -.080, .003), (.012, -.077, .003), .0115))
        d = saca(.010, d, el(X, (.031, -.090, .083), (.0205, .036, .0175))); d = saca(.006, d, une(.004, cap(X, (.004, -.100, .058), (.0045, -.080, .066), .0075, .005), cap(X, (0, -.10, .072), (0, -.075, .074), .0045)))
        d = saca(.010, d, el(X, (.058, -.030, .086), (.018, .030, .026))); d = saca(.006, d, cap(X, (0, -.030, .030), (0, -.055, .020), .026)); d = saca(.004, d, el(X, (0, -.094, .0285), (.034, .014, .0030)))
        a = np.arctan2(x, -(X[..., 1] + .040)); R = np.hypot(x, X[..., 1] + .040)
        for z0, s in ((.036, 1), (.021, -1)):  # dientes
            k = (a / .155) % 1 - .5; t = np.maximum(np.abs(R - .0385) - .0036, np.abs(X[..., 2] - z0) - .0068) + .006 * np.abs(k) ** 2; t = np.maximum(t, a - 1.12); d = une(.0025, d, t)
        return d
    o = reduce(sdf(f, ((-.085, -.110, -.015), (.085, .112, .20)), .0026), .10); o.data.transform(Matrix.Translation((0, 0, .012))); return item('calavera', 512, [(hueso((.70, .61, .44)), o)], 1, 1)


def cueroLagarto():
    t = L(0, 1, 60); a = t * T * 2.2; r = .024 + .018 * t; P, F = [], []
    for j in range(13):
        u = j / 12 - .5
        for i in range(60): P.append((u * .30 + .008 * math.sin(i * .4 + j), r[i] * math.cos(a[i]) + .05 * max(0, t[i] - .92) / .08, max(-.040, r[i] * math.sin(a[i])) + .042))
        if j: F += [((j - 1) * 60 + i, (j - 1) * 60 + i + 1, j * 60 + i + 1, j * 60 + i) for i in range(59)]
    s = obj('p', P, F, 0); m = s.modifiers.new('g', 'SOLIDIFY'); m.thickness = .0035; bpy.context.view_layer.objects.active = s; bpy.ops.object.modifier_apply(modifier='g'); q, p = atado((.0, 0, .042), (1, 0, 0), .046, 3, .003); return item('cueroLagarto', 256, [(escamas((.05, .12, .03), (.24, .34, .10)), s), (soga(p), q)])


def caparazon():
    n, m = 44, 16; P, F = [], []
    for i in range(m + 1):
        k = i / m * 1.57
        for j in range(n): a = j / n * T; P.append((math.cos(a) * math.sin(k) * .150 * (1 + .05 * float(sm(1.2, 1.57, k))), math.sin(a) * math.sin(k) * .112, math.cos(k) ** .8 * .088 + .004))
        if i: F += [(B(i - 1, j, n), B(i - 1, (j + 1) % n, n), B(i, (j + 1) % n, n), B(i, j, n)) for j in range(n)]
    o = obj('c', P, F, 0); q = o.modifiers.new('g', 'SOLIDIFY'); q.thickness = .006; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='g'); cen = np.array([(x * .062 + (y % 2) * .031, y * .052) for x in range(-3, 4) for y in range(-2, 3)]); k = cKDTree(cen)
    def q(P, G, e): d, _ = k.query(P[..., :2].reshape(-1, 2), k=2); d1, d2 = d[:, 0].reshape(P.shape[:2]), d[:, 1].reshape(P.shape[:2]); b = d2 - d1; an = .5 + .5 * np.sin(d1 * 900); c = mix(C(.42, .27, .07), C(.055, .035, .018), sm(.006, .022, d1)[..., None]) * (.75 + .25 * an + .3 * noise(P, 60, 3))[..., None]; return mix(C(.03, .022, .014), c, sm(.0, .005, b)[..., None]), .42, 0, sm(0, .006, b) * .002 + an * .0002
    return item('caparazon', 256, [(q, o)])


def hongo():
    S, Z = [], []
    for x, y, h, r, i in ((-.018, 0, .062, .030, 0), (.026, .012, .045, .022, 1), (.006, -.026, .034, .017, 2)): P = [(x * .5, y * .5, 0), (x * .9, y * .9, h * .5), (x, y, h)]; Z.append(tube(0, P, [r * .24, r * .19, r * .22], 10, True)); k = L(0, 1, 9); S.append(giro(tube(0, [(0, 0, z) for z in np.concatenate([h - .004 + .004 * k[:3], h + r * .62 * np.sin(k * 1.57)])], np.concatenate([[.001, r * .5, r * .97], r * np.cos(k * 1.55) + .0006]), 20, True, up=(0, 1, 0)), 0, 0, 0, (x, y, 0)))
    c = lambda P, G, e: (mix(C(.40, .20, .075), C(.70, .50, .26), (sm(.55, .8, noise(P, 60, 4)) * .8)[..., None]) * (.7 + .4 * noise(P, 200, 2))[..., None], .5, 0, noise(P, 180, 3) * .0008); return item('hongo', 256, [(liso((.72, .64, .48), .7), Z), (c, S)])


def veneno():
    c = torno([(.002, .0), (.022, .002), (.032, .018), (.034, .034), (.026, .052), (.012, .062), (.0105, .078), (.013, .082)], 26); t = torno([(.0100, .078), (.0108, .080), (.0095, .100), (.007, .102)], 14); q, p = atado((0, 0, .066), (0, 0, 1), .0125, 4, .0022); d = lambda P, G, e: (mix(C(.34, .19, .075), C(.03, .20, .30), (sm(.030, .024, np.abs(P[..., 2] - .034) + .004 * np.sin(np.arctan2(P[..., 1], P[..., 0]) * 8)) * (np.abs(np.sin(np.arctan2(P[..., 1], P[..., 0]) * 4 + P[..., 2] * 120)) > .5))[..., None]) * (.7 + .5 * noise(P, 70, 4))[..., None], .5, 0, noise(P, 200, 2) * .0004); return item('veneno', 256, [(d, c), (madera(), t), (soga(p), q)])


def bayas():
    g = np.random.default_rng(6); Q, R_ = [], []
    for k in range(5): p = [(0, 0, .030), (.03 + .05 * .3, 0, .028), (.085, 0, .013)]; a = -.7 + k * .35; R_.append(giro(tube(0, p, [.003, .0022, .001], 6), 0, 0, a, (-.05, 0, 0))); [Q.append(giro(roca((.0068, .0068, .0068), 3, 1, .02), at=(-.05 + math.cos(a + g.uniform(-.16, .16)) * d, math.sin(a + g.uniform(-.14, .14)) * d, g.uniform(.008, .024)))) for d in L(.030, .105, 9)]
    for o in Q: reduce(o, .22)
    return item('bayas', 256, [(liso((.028, .012, .050), .32, 0, .5), Q), (liso((.22, .24, .07), .8), R_)])


def coco():
    P = giro(roca((.062, .055, .055), 31, 1, .10), at=(0, 0, .054)); f = lambda P, G, e: (lambda a, b: (mix(C(.095, .055, .026), C(.40, .27, .13), sm(.3, .75, a)[..., None]) * (.7 + .5 * b)[..., None], .95, 0, a * .003))(noise(P * C(.12, 1, 1), 260, 3), noise(P, 40, 3)); return item('coco', 256, [(f, P)])


def cacao():
    t = L(0, 1, 26); n = 40; P, F = [], []
    for i, k in enumerate(t):
        r = .034 * math.sin(math.pi * min(1, k * .93 + .03)) ** .6 * (1 - .25 * k)
        for j in range(n): a = j / n * T; q = r * (1 + .07 * math.cos(a * 10) + .05 * float(noise(C(k * .1, math.cos(a) * .03, math.sin(a) * .03), 90, 3)[()] if False else 0)); P.append((-.080 + .160 * k, q * math.cos(a), q * math.sin(a) + .031))
        if i: F += [(B(i - 1, j, n), B(i - 1, (j + 1) % n, n), B(i, (j + 1) % n, n), B(i, j, n)) for j in range(n)]
    F += [tuple(range(n))[::-1], tuple(25 * n + j for j in range(n))]; f = lambda P, G, e: (mix(C(.62, .24, .025), C(.42, .055, .020), sm(.35, .7, noise(P, 22, 4))[..., None]) * (.7 + .5 * noise(P, 160, 3))[..., None], .45, 0, noise(P, 220, 3) * .0016); return item('cacao', 256, [(f, obj('c', P, F, 0)), (madera(eje=0), tube(0, [(-.100, .004, .034), (-.078, 0, .031)], [.0045, .0055], 8))])


# ---------- De la gente ----------
def lata():
    pr = [(0, 0), (.034, 0), (.0365, .002), (.0360, .006)] + [(.0355 + .0009 * math.sin(z * 900), z) for z in L(.010, .096, 26)] + [(.0360, .100), (.0365, .104), (.035, .106), (.0335, .1035), (0, .1032)]; c = torno(pr, 36); e = torno([(.0366, .018), (.0369, .019), (.0369, .088), (.0366, .089)], 36); a = tube(0, [(.012 + .008 * math.cos(q), .006 * math.sin(q), .1062) for q in L(0, T, 14)], .0014, 6, False)
    r = lambda P, G, e: (lambda y: (np.where((np.abs(P[..., 2] - .053) < .017)[..., None], C(.80, .72, .50), np.where((np.abs(P[..., 2] - .053) < .020)[..., None], C(.75, .50, .10), C(.50, .035, .022))) * (.75 + .3 * noise(P, 60, 4))[..., None], .45, 0, 0))(0); return item('lata', 256, [(acero((.58, .58, .57), .3, .3), [c, a]), (r, e)])


def mani():
    b = softbox(0, (.115, .080, .030), .012, 16, (0, 0, .017), .004, .012, 50, 4, lambda q, u: q * np.stack([1 + 0 * u[:, 0], 1 - .10 * u[:, 0] ** 4, 1 - .82 * u[:, 0] ** 6], 1)); f = lambda P, G, e: (np.where((np.hypot(P[..., 0] * .8, P[..., 1]) < .022)[..., None], C(.88, .62, .10), np.where((np.abs(P[..., 0]) > .050)[..., None], C(.62, .60, .55), mix(C(.06, .24, .46), C(.03, .12, .30), sm(-.03, .03, P[..., 1])[..., None]))) * (.75 + .4 * noise(P, 40, 3))[..., None], .20, .55, noise(P * C(1, .3, 1), 120, 3) * .0016); return item('mani', 256, [(f, b)])


def telaI(): return item('tela', 256, [(tela((.46, .36, .23), sucio=.55), [softbox(0, (.190 - i * .008, .135 - i * .006, .015), .0066, 14, (.003 * i, -.002 * i, .008 + i * .0125), .001, .008, 26, i) for i in range(4)])])


def cuerda():
    P = []
    for k in range(7): R = .052 + .013 * (k % 3); z = .008 + .011 * (k // 3) + .002 * (k % 3); P += [(R * math.cos(a) * 1.05, R * .86 * math.sin(a), z + .002 * math.sin(a * 3 + k)) for a in L(0, T, 36, endpoint=False)]
    P += [(.078, .006, .026), (.100, .024, .010), (.118, .052, .007)]; P = np.array(P); P = np.stack([ndimage.gaussian_filter1d(P[:, i], 1.6) for i in range(3)], 1); at_ = [(0 + .066, .000 + .030 * math.cos(a) * .5, .018 + .020 * math.sin(a)) for a in L(0, T * 2.5, 40)]; ar = [(.060 + .026 * math.cos(a), -.006 + .004 * (a / T), .019 + .021 * math.sin(a)) for a in L(0, T * 3, 50)]
    return item('cuerda', 512, [(soga(P), tube(0, P, .0066, 8, True)), (soga(ar), tube(0, ar, .0045, 7, True))])


def cinta():
    pr = [(.026, .002), (.050, .000), (.0515, .002), (.0515, .046), (.050, .048), (.026, .046), (.0245, .044), (.0245, .004), (.026, .002)]; a = L(0, T, 40, endpoint=False); P = [(r * math.cos(q), r * math.sin(q), z) for r, z in pr[:-1] for q in a]; n, m = 40, 8; F = [(B(i, j, n), B(i, (j + 1) % n, n), B((i + 1) % m, (j + 1) % n, n), B((i + 1) % m, j, n)) for i in range(m) for j in range(n)]
    f = lambda P, G, e: (lambda r: (np.where((r < .0300)[..., None], C(.34, .24, .14), C(.36, .37, .39) * (.75 + .25 * np.sin(r * 9000) * (np.abs(G[..., 2]) > .7) + .2 * noise(P, 70, 3))[..., None]), np.where(r < .03, .9, .32), 0, 0))(np.hypot(P[..., 0], P[..., 1])); return item('cinta', 256, [(f, [obj('c', P, F, 0), strip(0, [(.0515, .0, .024), (.0525, .016, .024), (.060, .034, .024)], [(1, .1, 0), (1, .2, 0), (.8, .5, 0)], .044, .0006)])])


def reloj():
    c = torno([(0, .004), (.019, .004), (.0205, .006), (.0205, .012), (.0190, .0142), (.0172, .0145), (.0168, .0135)], 36); d = torno([(.0170, .0128), (.0170, .0134)], 32); ag = [giro(softbox(0, (.0012, l, .0006), .0002, 1, (0, l / 2, .0139)), 0, 0, a) for l, a in ((.0125, .6), (.0085, 2.4))]; co = tube(0, [(.0200, 0, .009), (.0245, 0, .009)], .0022, 10); m = [strip(0, [(0, s * q[0], q[1]) for q in ((.017, .008), (.026, .0075), (.045, .004), (.070, .003), (.095, .0035))], [(0, 0, 1)] * 5, .0185, .0026) for s in (-1, 1)]
    e = lambda P, G, q: (lambda a, r: (np.where(((np.abs((a / T * 12) % 1 - .5) > .46) & (r > .0128) & (r < .0158))[..., None], C(.85, .82, .74), C(.018, .024, .038)), .10, 0, 0))(np.arctan2(P[..., 1], P[..., 0]), np.hypot(P[..., 0], P[..., 1])); return item('reloj', 256, [(acero((.72, .70, .66), .05, .2), [c, co]), (e, d), (liso((.85, .83, .78), .3, .5), ag), (cuerin((.085, .040, .022)), m)])


def moneda():
    g = np.random.default_rng(2); P = [giro(torno([(0, 0), (.0118, 0), (.0122, .0004), (.0122, .0018), (.0114, .0022), (.0104, .0018), (0, .0018)], 28), g.uniform(-.12, .12), g.uniform(-.1, .1), 0, (x, y, z)) for x, y, z in ((0, 0, .0005), (.018, .006, .0005), (.006, .019, .001), (.010, .008, .0030), (-.012, .012, .0008))]; f = lambda P, G, e: (mix(C(.78, .55, .20), C(.18, .10, .045), sm(.42, .75, noise(P, 130, 4))[..., None]), .35, .95, noise(P, 420, 3) * .0006); return item('moneda', 256, [(f, P)])


def billete():
    H = []
    for i, a in enumerate((-.32, -.10, .12, .34)):
        P, F = [], []
        for j in range(11):
            for k in range(6): x, y = (j / 10 - .5) * .140, (k / 5 - .5) * .066; P.append((x, y, .003 + i * .0022 + .0035 * math.sin(x * 55 + i) * (abs(x) * 9)))
            if j: F += [((j - 1) * 6 + k, (j - 1) * 6 + k + 1, j * 6 + k + 1, j * 6 + k) for k in range(5)]
        o = obj('b', P, F, 0); m = o.modifiers.new('g', 'SOLIDIFY'); m.thickness = .0004; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='g'); H.append((color(lambda P, G, e, a=a: (lambda x, y: mix(np.where(((np.hypot(x / .017, y / .022) < 1))[..., None], C(.30, .36, .24), np.where(((np.abs(np.abs(x) - .064) < .0016) | (np.abs(np.abs(y) - .029) < .0014))[..., None], C(.10, .22, .12), C(.42, .50, .34))), C(.12, .24, .14), ((.5 + .5 * np.sin(x * 1500 + 4 * np.sin(y * 300))) * .30)[..., None]) * (.75 + .35 * noise(P, 70, 3))[..., None])(P[..., 0] * math.cos(a) + P[..., 1] * math.sin(a), -P[..., 0] * math.sin(a) + P[..., 1] * math.cos(a)), .85), giro(o, 0, 0, a)))
    return item('billete', 256, H)


def camisa():
    r = lambda P: (np.abs((P[..., 0] * 52) % 1 - .5) < .10) | (np.abs((P[..., 1] * 52) % 1 - .5) < .10); c = [softbox(0, (.225, .285, .022), .010, 18, (0, 0, .012), .002, .007, 18, 1), softbox(0, (.215, .150, .014), .006, 14, (0, .062, .026), .002, .006, 22, 2)]; cu = [softbox(0, (.085, .034, .012), .005, 8, (s * .036, .128, .035), .001, .002, 30, 3) for s in (-1, 1)]; [giro(o, 0, 0, 0) for o in cu]; bo = [torno([(.0048, .0335), (.0048, .0355), (.0036, .036)], 12, (0, y, 0)) for y in (.100, .060, .020)]; return item('camisa', 512, [(tela((.33, .055, .045), (.055, .085, .15), raya=r, sucio=.5), c + cu), (liso((.80, .76, .66), .3), bo)])


def zapatilla():
    def q(X):
        x, y, z = X[..., 0], X[..., 1], X[..., 2]; w = .040 - .010 * sm(.03, -.10, x) + .004 * sm(0, .08, x); d = np.maximum(une(.03, el(X, (.070, 0, .030), (.068, w.mean() + .004, .034)), el(X, (-.055, 0, .038), (.068, .034, .052)), el(X, (0, 0, .034), (.090, .036, .040))), .012 - z); return saca(.010, d, el(X, (-.052, 0, .094), (.044, .0225, .052)))
    o = reduce(sdf(q, ((-.15, -.06, 0), (.16, .06, .12)), .0035), .22); su = loza([((.150 if math.cos(a) > 0 else .132) * math.cos(a) * 1.0, (.047 if math.cos(a) > 0 else .040) * np.sign(math.sin(a)) * abs(math.sin(a)) ** .75) for a in L(0, T, 40, endpoint=False)], .0, .018, .003); co = [tube(0, [(x, -.018, .066 - x * .28 + .002), (x + .004, 0, .072 - x * .28 + .002), (x, .018, .066 - x * .28 + .002)], .0024, 7) for x in (.010, .026, .042, .058)]
    m = lambda P, G, e: (np.where((np.abs(P[..., 2] - .030 - .22 * np.maximum(0, -P[..., 0])) < .006)[..., None], C(.70, .68, .62), C(.055, .075, .125)) * (.7 + .5 * noise(P, 60, 4))[..., None], .8, 0, canvas(P) * .0002); return item('zapatilla', 256, [(m, o), (liso((.60, .57, .50), .7, 0, .5), su), (liso((.75, .72, .66), .8), co)])


def encendedor():
    c = softbox(0, (.058, .024, .012), .005, 10, (-.008, 0, .0065)); t = softbox(0, (.018, .022, .011), .003, 6, (.030, 0, .0065)); r = giro(torno([(.0052, -.0035), (.0056, -.003), (.0056, .003), (.0052, .0035)], 18), 0, 0, 0, (.0405, .003, .0068)); return item('encendedor', 128, [(liso((.55, .02, .03), .15, 0, .1), c), (acero((.68, .68, .66), .1, .22), [t, r])])


def pila(): f = lambda P, G, e: (np.where((P[..., 0] > .010)[..., None], C(.62, .30, .09), C(.020, .020, .022)), .25, .5, 0); q = [giro(torno([(.0068, -.0245), (.0071, -.024), (.0071, .0232), (.0060, .0242)], 20), 0, 1.571, 0, (0, y, .0072)) for y in (-.0085, .0085)]; p = [giro(torno([(.0026, .0240), (.0026, .0264)], 12), 0, 1.571, 0, (0, y, .0072)) for y in (-.0085, .0085)]; return item('pila', 128, [(f, q), (acero(oxido=0), p)])


def celular():
    c = softbox(0, (.072, .148, .0085), .0036, 12, (0, 0, .0048)); s = softbox(0, (.066, .138, .0012), .0005, 2, (0, 0, .0090)); g = np.random.default_rng(5); ra = [(g.uniform(0, T), g.uniform(-1, 1)) for _ in range(13)]
    def m(P, G, e):
        x, y = P[..., 0] - .012, P[..., 1] - .030; a, r = np.arctan2(y, x), np.hypot(x, y); q = np.zeros(x.shape)
        for a0, k in ra: d = np.abs(np.arctan2(np.sin(a - a0 - k * r * 5), np.cos(a - a0 - k * r * 5))) * r; q = np.maximum(q, sm(.0007, .0002, d))
        for r0 in (.012, .026, .045): q = np.maximum(q, sm(.0008, .0002, np.abs(r - r0 * (1 + .16 * np.sin(a * 7 + r0 * 99)))))
        return mix(C(.010, .012, .016), C(.55, .58, .60), (q * .85)[..., None]), .06 + .4 * q, 0, -q * .0003
    return item('celular', 256, [(liso((.055, .055, .060), .3, .6), c), (m, s)])


def anteojos():
    ar = [tube(0, [(s * .034 + .024 * math.cos(a), .003 * math.cos(a) * s, .021 + .019 * math.sin(a)) for a in L(0, T, 30)], .0021, 8, False) for s in (-1, 1)]; pu = tube(0, [(-.011, 0, .026), (0, -.002, .030), (.011, 0, .026)], .0020, 8); pa = [tube(0, [(s * .058, 0, .028), (s * .060, .010, .029), (s * .057, .080, .027), (s * .052, .112, .014)], .0021, 8) for s in (-1, 1)]; vi = [giro(tube(0, [(s * .034, q, .021) for q in (-.0007, .0007)], [.0232, .0232], 26, True, (1, .80), up=(0, 0, 1)), 0, 0, 0) for s in (-1, 1)]; return item('anteojos', 256, [(liso((.030, .018, .012), .25), ar + [pu] + pa), (liso((.20, .24, .24), .05), vi)])


def pasaporte():
    c = softbox(0, (.088, .125, .0045), .0018, 6, (0, 0, .0028)); f = lambda P, G, e: (lambda x, y: (mix(C(.018, .030, .095) * (.7 + .6 * noise(P, 80, 3))[..., None], C(.80, .60, .24), ((((np.abs(np.hypot(x, y - .008) - .019) < .0011) | (np.hypot(x, y - .008) < .008) | ((np.abs(y - .043) < .0022) & (np.abs(x) < .026) & (np.sin(x * 1700) > -.5)) | ((np.abs(y + .032) < .0018) & (np.abs(x) < .020) & (np.sin(x * 1900) > -.5))) & (G[..., 2] > .8)) * .9)[..., None]), .55, 0, noise(P, 700, 2) * .0002))(P[..., 0], P[..., 1]); return item('pasaporte', 256, [(f, c)])


def gasolina():
    c = softbox(0, (.235, .115, .270), .024, 18, (0, 0, .137), .004, fn=lambda q, u: q + np.stack([0 * u[:, 0], -np.sign(u[:, 1]) * .006 * (np.abs(np.abs(u[:, 0]) - np.abs(u[:, 2])) < .10) * (np.abs(u[:, 1]) > .95) * (np.abs(u[:, 0]) < .8), 0 * u[:, 0]], 1)); a = [tube(0, [(x, -.030, .262), (x, -.030, .300), (x, .030, .300), (x, .030, .262)], .008, 9) for x in (-.035, .0, .035)]; b = giro(torno([(.020, 0), (.020, .030), (.024, .031), (.024, .050), (.020, .052)], 20), 0, .55, 0, (.080, 0, .252)); f = lambda P, G, e: (lambda n, w: (mix(C(.50, .030, .018) * (.7 + .5 * n)[..., None], C(.20, .085, .035), w[..., None]), .42 + .4 * w, w * .3, -w * .0004))(noise(P, 18, 4), np.clip(sm(.60, .74, noise(P, 40, 5, 3)) + sm(.10, .28, e), 0, 1) * .85); return item('gasolina', 512, [(f, [c] + a), (liso((.05, .05, .05), .5), b)])


def foto():
    """Polaroid de Toñito: el retrato sale de la vista previa de gente.py."""
    r = os.environ.get('RETRATO'); im = np.asarray(Image.open(r).convert('RGB').resize((256, 256)), float)[::-1] / 255 if r else np.full((256, 256, 3), .4); im = im ** 2.2; c = loza([(-.044, -.053), (.044, -.053), (.044, .053), (-.044, .053)], 0, .0016, .0004); s = obj('s', [(x, y, .0018) for y in L(-.030, .046, 5) for x in L(-.038, .038, 5)], [(j * 5 + i, j * 5 + i + 1, j * 5 + i + 6, j * 5 + i + 5) for j in range(4) for i in range(4)], 0)
    f = lambda P, G, e: (ndimage.map_coordinates(im, np.stack([np.repeat((np.clip((P[..., 1] + .030) / .076, 0, 1) * 255)[..., None], 3, -1), np.repeat((np.clip((P[..., 0] + .038) / .076, 0, 1) * 255)[..., None], 3, -1), np.broadcast_to(np.arange(3), P.shape)]), order=1) * C(1.05, .95, .78) * .9 + .02, .22, 0, 0); return item('foto', 256, [(liso((.74, .70, .60), .5, 0, .3), c), (f, s)], 1, .2)


def osito():
    def q(X): x = np.abs(X[..., 0]); Y = np.stack([x, X[..., 1], X[..., 2]], -1); return une(.012, el(Y, (0, 0, .062), (.040, .034, .046)), el(Y, (0, -.004, .132), (.037, .034, .034)), el(Y, (0, -.034, .124), (.017, .014, .013)), el(Y, (.030, 0, .162), (.015, .008, .015)), cap(Y, (.034, 0, .088), (.066, -.014, .060), .013, .014), cap(Y, (.024, -.010, .026), (.040, -.058, .016), .016, .0165))
    o = reduce(sdf(q, ((-.09, -.09, -.01), (.09, .05, .19)), .0042), .30); oj = [giro(roca((.0045, .003, .0045), 2, 1, 0), at=(s * .0135, -.0355, .142)) for s in (-1, 1)] + [giro(roca((.0062, .004, .0045), 2, 1, 0), at=(0, -.0475, .128))]; [reduce(k, .15) for k in oj]; f = lambda P, G, e: (lambda n, p: (mix(np.where((((np.hypot(P[..., 0], P[..., 2] - .058) < .026) & (P[..., 1] < 0)) | (P[..., 1] < -.040))[..., None], C(.52, .37, .21), C(.27, .145, .062)) * (.55 + .8 * p)[..., None], C(.09, .06, .035), (sm(.55, .8, n) * .6)[..., None]), .98, 0, p * .0022))(noise(P, 26, 4), noise(P, 420, 3, 4)); giro(o, 0, 0, 0); return item('osito', 256, [(f, o), (liso((.012, .010, .010), .12), oj)])


def collar():
    a = L(0, T, 34, endpoint=False); P = [(.070 * math.cos(q), .056 * math.sin(q), .006) for q in a]; s = [giro(roca((.0065, .0050, .0055), int(i) % 5, 2, .06), 0, 0, a[i] + 1.57, P[i]) for i in range(34)]; [reduce(k, .18) for k in s]; d = [tube(0, [(P[i][0] * (1 + t * .36), P[i][1] * (1 + t * .40), .006 + .001 * math.sin(t * 3)) for t in L(.02, 1, 9)], .0048 * (1 - L(0, 1, 9) ** 2) + .0003, 8) for i in range(17, 34, 2)]; g = lambda P, G, e: (np.where((np.sin(np.arctan2(P[..., 1], P[..., 0]) * 8.5) > .2)[..., None], C(.40, .025, .018), C(.030, .020, .016)) * (.7 + .5 * noise(P, 200, 2))[..., None], .35, 0, 0); return item('collar', 256, [(g, s), (hueso((.78, .70, .52)), d)])


def maletaAb():
    """Valija abierta de un hachazo: dos bandejas, la tapa volcada y la ropa revuelta."""
    b = [softbox(0, (.46, .34, .13), .03, 14, (0, 0, .065)), giro(softbox(0, (.46, .34, .09), .03, 14, (0, 0, 0)), 1.05, 0, 0, (0, .285, .165))]; f = [softbox(0, (.415, .295, .02), .008, 6, (0, 0, .128)), giro(softbox(0, (.415, .295, .02), .008, 6, (0, 0, -.041)), 1.05, 0, 0, (0, .285, .165))]; g = np.random.default_rng(3); r = [giro(softbox(0, (.20, .13, .035), .013, 12, (0, 0, 0), .004, .022, 16, k), g.uniform(-.2, .2), g.uniform(-.2, .2), g.uniform(0, 3), (g.uniform(-.12, .12), g.uniform(-.09, .09), .145 + k * .010)) for k in range(4)]; h = [tube(0, [(-.05, -.172, .075), (-.045, -.195, .078), (.045, -.195, .078), (.05, -.172, .075)], .008, 9)] + [softbox(0, (.03, .012, .03), .004, 3, (s * .13, -.172, .11)) for s in (-1, 1)]
    return item('maletaAb', 512, [(liso((.42, .42, .42), .55, 0, .35, (.16, .15, .14)), b), (tela((.09, .10, .12), sucio=.2), f), (tela((.16, .25, .34), sucio=.2), r[:2]), (tela((.48, .42, .33), sucio=.2), r[2:]), (liso((.05, .05, .055), .4, .3), h)], 1, .9)


TODO = [hachaImp, lanza, arco, arcoReal, flecha, tirachinas, molotov, antorcha, machete, katana, hachaReal, motosierra, armHueso, armHojas, piedrita, hoja, savia, pluma, huesoI, diente, calavera, cueroLagarto, caparazon, hongo, veneno, bayas, coco, cacao, lata, agua, mani, telaI, cuerda, cinta, alcohol, reloj, moneda, billete, camisa, zapatilla, encendedor, pila, celular, anteojos, pasaporte, gasolina, foto, osito, collar, maletaAb]
SOLO = os.environ.get('SOLO', '').split(); O = []
for f in TODO:
    if SOLO and f.__name__ not in SOLO: continue
    rnd = np.random.default_rng(11); O.append(f()); sys.stdout.flush()
sal = os.path.join(OUT, os.environ.get('SALIDA', 'cosas.glb')); bpy.ops.export_scene.gltf(filepath=sal, export_format='GLB', export_image_format='WEBP', export_image_quality=84, export_yup=True, export_animations=False, export_attributes=False); print('glb', os.path.getsize(sal) // 1024, 'KB')

if VIEW:
    sc.cycles.samples = 20; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .4; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .5, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    su = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); su.data.energy = 4; su.data.angle = .08; bpy.context.collection.objects.link(su); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60; cam.data.clip_start = .005; sc.render.resolution_x = sc.render.resolution_y = 260
    for o in O:
        for q in O: q.hide_render = q is not o
        c = sum((Vector(b) for b in o.bound_box), Vector()) / 8; r = max(o.dimensions); d = Vector((.45, -1.5, 1.1)).normalized(); cam.location = c + d * r * 2.0; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler(); su.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); su.rotation_euler.x += .5; su.rotation_euler.z += .6; sc.render.filepath = f'{VIEW}/c_{o.name}.png'; bpy.ops.render.render(write_still=True)
