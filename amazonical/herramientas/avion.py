"""El avión: módulos de cabina (pared, techo, piso, asiento) que se repiten, la cola partida y lo que quedó tirado.

Uso: python avion.py <salida.glb> [carpeta de vistas]      SOLO="asiento cola" arma solo esas piezas.
Coordenadas de Blender: x a la derecha, y hacia la trompa, z arriba; el eje del fuselaje pasa por z=0 y el piso queda en -0,62.
"""
import math, os, sys
import bpy, numpy as np
from mathutils import Vector
from scipy import ndimage
from taller import rnd, sc, sm, mix, C, B, noise, obj, softbox, tube, strip, buckle, join, bake, canvas

OUT = sys.argv[1]; VIEW = sys.argv[2] if len(sys.argv) > 2 else None
RI, RO, PISO, PASO, VZ = 1.50, 1.62, -.62, .84, .335  # radios interior y exterior, piso, largo de fila, alto de la ventana
lado = lambda r, z: np.sqrt(np.maximum(r * r - np.asarray(z, float) ** 2, 0))


def tira(part, filas, cerrar=False):
    """Superficie por filas de puntos (m×n×3)."""
    G = np.array(filas, float); m, n = G.shape[:2]; F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n if cerrar else n - 1)]
    return obj('s', G.reshape(-1, 3), F, part)


def aro(k, n=40, e=2.6):
    """Contorno de ventana (superelipse) y su rayo hasta el rectángulo de la fila."""
    a = np.arange(n) / n * math.tau; esq = [math.atan2(sz * .385, sx * PASO / 2) % math.tau for sx in (1, -1) for sz in (1, -1)]; a = np.sort(np.concatenate([a, esq])); c, s = np.cos(a), np.sin(a)
    r = (np.abs(c / (.125 * k)) ** e + np.abs(s / (.18 * k)) ** e) ** (-1 / e); q = np.minimum(PASO / 2 / np.maximum(np.abs(c), 1e-6), .385 / np.maximum(np.abs(s), 1e-6)); return c * r, s * r, c * q, s * q


def ventana(part, sg, y0, radio, k, loops=4, part2=None, hondo=None):
    """Paño de pared con el hueco de la ventana; hondo: embudo hacia afuera."""
    u, v, U, V = aro(k); f = []
    for t in np.linspace(0, 1, loops) ** 1.3: a, b = mix(u, U, t), mix(v, V, t); f.append(np.stack([sg * lado(radio, VZ + b), y0 + a, VZ + b], 1))
    out = [tira(part, f, True)]
    if hondo:
        g = []
        for t in (0, .06, .5, 1): a, b, _, _ = aro(mix(k, 1, t)); r = mix(radio, hondo, t) + (.006 if 0 < t < .1 else 0); g.append(np.stack([sg * lado(r, VZ + b), y0 + a, VZ + b], 1))
        out.append(tira(part2, g, True))
    return out


def perfil(part, pts, y0=-PASO / 2, y1=PASO / 2, n=2, cerrar=False):
    p = np.array(pts, float); return tira(part, [np.stack([p[:, 0], np.full(len(p), y), p[:, 1]], 1) for y in np.linspace(y0, y1, n)], cerrar)


plastico = lambda P, n1, tono=C(.60, .585, .55): tono * (.94 + .08 * n1)[..., None]


# ---------- Cabina ----------
def pared():
    q = []
    for sg in (-1, 1):
        z = np.linspace(PISO, -.05, 7); q.append(perfil(0, np.stack([sg * lado(RI, z), z], 1))); z = np.linspace(.72, .90, 3); q.append(perfil(0, np.stack([sg * lado(RI, z), z], 1)))
        q += ventana(0, sg, 0, RI, 1.30, 5, 1, RO - .03)
        q.append(perfil(2, [(sg * (lado(RI, PISO) - .035), PISO), (sg * (lado(RI, PISO + .02) - .038), PISO + .02), (sg * (lado(RI, PISO + .16) - .03), PISO + .16), (sg * lado(RI, PISO + .17), PISO + .17)]))
        a = [(sg * (lado(RI, v) - .004), PASO / 2 * .985, v) for v in np.linspace(PISO + .17, .88, 14)]; q.append(tube(3, a, .006, 6, False))
    o = join('pared', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 5, 3), noise(P, 420, 2, 3), noise(P, 60, 4, 6); c = plastico(P, n1); c = c * (1 - .10 * sm(.55, .8, n3))[..., None]; col[:] = c; rough[:] = .62 + .1 * n2; h[:] = n2 * .0001
        a = part == 2; col[a] = (C(.085, .095, .115) * (.6 + .8 * n2)[..., None])[a]; rough[a] = .95; a = part == 3; col[a] = C(.30, .30, .29)
        a = part == 1; col[a] = (c * 1.05)[a]
    return bake(o, 1024, paint, 1, .6)


BIN = [(-1.235, .855), (-1.10, .815), (-.86, .795), (-.66, .800), (-.560, .815), (-.525, .840)]  # panza del portaequipaje (lado izquierdo), con las luces de lectura
TAPA = [(-.522, .845), (-.505, .90), (-.500, 1.00), (-.512, 1.10), (-.540, 1.19), (-.580, 1.255)]
def techo():
    q = []; e = PASO / 2
    for s in (-1, 1):
        m = lambda L: [(x * -s, z) for x, z in L]
        q.append(perfil(0, m(BIN))); hueco = [(-.525, .842), (-.60, .85), (-1.10, .87), (-1.16, 1.02), (-.98, 1.17), (-.70, 1.245), (-.585, 1.26)]; q.append(perfil(1, m(hueco), -e + .012, e - .012))
        for y in (-e, e): L = np.array(m(hueco + TAPA[::-1][1:-1])); n = len(L); q.append(obj('t', [(x, y + (-.012 if y > 0 else .012) * d, z) for d in (0, 1) for x, z in L], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0, False))
        q.append(perfil(0, m([(-.585, 1.258), (-.50, 1.300), (-.44, 1.315)]))); q.append(perfil(2, m([(-.44, 1.315), (-.425, 1.335), (-.36, 1.342), (-.345, 1.325)]))); q.append(perfil(0, m([(-.345, 1.325), (-.33, 1.318), (-.15, 1.345), (0, 1.352)])))
        for k in (-1, 1):  # luces de lectura, salida de aire y cartel
            c = (-s * -.80 + k * .055, .10, .789); q.append(tube(3, [c, (c[0], c[1], c[2] - .006)], [.020, .016], 14)); d = (-s * -.80 + k * .055, -.02, .789); q.append(tube(4, [d, (d[0], d[1], d[2] - .012)], [.024, .013], 14))
        q.append(softbox(5, (.13, .055, .006), .002, 3, at=(-s * -.80, .20, .790)))
    o = join('techo', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2 = noise(P, 4, 3), noise(P, 420, 2, 3); col[:] = plastico(P, n1, C(.64, .63, .60)); rough[:] = .55 + .1 * n2; h[:] = n2 * .00008
        for k, c, r in ((1, C(.20, .20, .20), .9), (2, C(.95, .90, .78), .4), (3, C(.85, .80, .66), .2), (4, C(.10, .10, .11), .4), (5, C(.05, .05, .055), .25)): a = part == k; col[a] = c; rough[a] = r
        a = part == 5; x, y = np.abs(P[..., 0]) - .80, P[..., 1] - .20; s = (np.abs(np.hypot(x + .03, y) - .013) < .003) | (np.abs(np.hypot(x - .03, y) - .013) < .003) | ((np.abs(x + .03 - y) < .003) & (np.hypot(x + .03, y) < .016)); col[a & s] = C(.9, .32, .08)
        col[(part == 0) & (np.abs(np.abs(P[..., 1]) - PASO / 2) < .004)] *= .5
    return bake(o, 1024, paint, 1, .7)


def tapa():
    """Puerta del portaequipaje izquierdo; bisagra arriba, en el origen."""
    ox, oz = TAPA[-1]; e = PASO / 2 - .006; L = [(x - ox, z - oz) for x, z in TAPA]; I = [(x - .014, z) for x, z in L][::-1]; q = [perfil(0, L + I, -e, e, 3, True)]
    n = len(L) * 2; pts = L + I; q += [obj('t', [(x, y, z) for x, z in pts], [tuple(range(n))], 0, False) for y in (-e, e)]; q.append(softbox(1, (.014, .11, .030), .005, 4, at=(L[1][0] + .004, 0, L[1][1] + .01))); o = join('tapa', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h): n1, n2 = noise(P, 5, 3), noise(P, 300, 2, 3); col[:] = plastico(P, n1, C(.66, .65, .62)); rough[:] = .45 + .1 * n2; col[part == 1] = C(.25, .25, .25); h[:] = n2 * .00006
    return bake(o, 256, paint, 1, .6)


def piso():
    w = lado(RI, PISO) - .02; q = [perfil(0, [(x, PISO) for x in np.linspace(-w, w, 9)], n=4)]
    for x in (-1.12, -.52, .52, 1.12): q.append(softbox(1, (.030, PASO, .008), .003, 3, at=(x, 0, PISO + .003)))
    for x in (-.335, .335): q.append(softbox(2, (.022, PASO, .005), .002, 3, at=(x, 0, PISO + .002)))
    o = join('piso', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 7, 4), noise(P, 520, 2, 3), noise(P, 170, 2, 9); x, y = P[..., 0], P[..., 1]; pas = np.abs(x) < .335; c = np.where(pas[..., None], C(.050, .075, .115), C(.040, .050, .070)) * (.45 + 1.1 * n2)[..., None]; d = (np.abs(((x * 9) % 1) - .5) + np.abs(((y / PASO * 7) % 1) - .5)) < .13; c = np.where((d & pas)[..., None], C(.34, .20, .08) * (.5 + n2)[..., None], c); c = c * (.75 + .4 * n1)[..., None]
        col[:] = c; rough[:] = .97; h[:] = n2 * .0012; a = part == 1; col[a] = C(.42, .42, .42); metal[a] = .9; rough[a] = .4; a = part == 2; col[a] = (C(.55, .58, .35) * (.9 + .2 * n3)[..., None])[a]; rough[a] = .5
    return bake(o, 512, paint, 1, .4)


def asiento():
    """Par de asientos: mira hacia +y, origen en el piso, entre los dos."""
    q = []; rec = math.radians(13)
    def resp(p, u): z = p[:, 2]; y = p[:, 1] - .035 * np.exp(-((z - .30) / .14) ** 2) * (u[:, 1] > 0) + .05 * np.abs(u[:, 0]) ** 3 * (u[:, 1] > .5) * sm(.35, .6, z); c, s = math.cos(rec), math.sin(rec); return np.stack([p[:, 0], y * c - z * s, y * s + z * c], 1)
    for x in (-.235, .235):
        q.append(softbox(0, (.425, .455, .125), .045, 7, at=(x, .235, .415), puff=.014, wr=.010, f=9, seed=x * 9, fn=lambda p, u: p + np.stack([p[:, 0] * 0, p[:, 0] * 0, .028 * (np.abs(u[:, 0]) ** 3) * (u[:, 2] > 0) + .02 * sm(-.5, 1, u[:, 1])], 1)))
        b = softbox(0, (.430, .105, .72), .045, 8, at=(0, 0, 0), puff=.016, wr=.010, f=8, seed=x * 5, fn=lambda p, u: resp(p + [0, 0, .36], u)); b.location = (x, .01, .43); q.append(b)
        h = softbox(1, (.300, .128, .175), .045, 5, puff=.012, fn=lambda p, u: resp(p + [0, .004, .635], u)); h.location = (x, .01, .43); q.append(h)
        t = softbox(2, (.385, .018, .235), .008, 3, fn=lambda p, u: resp(p + [0, -.066, .37], u)); t.location = (x, .01, .43); q.append(t); l = softbox(3, (.05, .012, .018), .004, 1, fn=lambda p, u: resp(p + [0, -.074, .50], u)); l.location = (x, .01, .43); q.append(l)
        k = softbox(4, (.36, .030, .19), .010, 4, wr=.012, f=20, fn=lambda p, u: resp(p + [0, -.070, .135], u)); k.location = (x, .01, .43); q.append(k)
        for d, r in ((-.05, .1), (.04, -.06)): m = softbox(6 if d < 0 else 7, (.15, .004, .22), .001, 1, fn=lambda p, u: resp(np.stack([p[:, 0] * math.cos(r) - p[:, 2] * math.sin(r) + d, p[:, 1] - .078, p[:, 2] * math.cos(r) + p[:, 0] * math.sin(r) + .19], 1), u)); m.location = (x, .01, .43); q.append(m)
        for s in (-1, 1): q.append(strip(8, [(x + s * .19, .06, .47), (x + s * .15, .17, .492), (x + s * .09, .26, .494), (x + s * .03, .30, .495)], [(0, 0, 1)] * 4, .045, .003))
        q.append(softbox(3, (.055, .045, .012), .004, 1, at=(x, .31, .499)))
    for x in (-.468, 0, .468): q += [softbox(5, (.052, .40, .045), .018, 4, at=(x, .20, .655)), softbox(3, (.026, .05, .24), .008, 2, at=(x, .06, .54)), softbox(3, (.026, .035, .20), .008, 2, at=(x, .34, .54))]
    for x in (-.30, .30): q += [tube(3, [(x, .02, .33), (x, .06, .16), (x, .10, .012)], .018, 7), tube(3, [(x, .40, .33), (x, .39, .16), (x, .36, .012)], .018, 7), softbox(3, (.04, .44, .022), .008, 2, at=(x, .22, .014))]
    for y in (.06, .38): q.append(tube(3, [(-.45, y, .335), (.45, y, .335)], .017, 10))
    o = join('asiento', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 14, 4), noise(P, 500, 2, 3), canvas(P, .55); x, z = P[..., 0], P[..., 2]; c = mix(C(.040, .085, .125), C(.060, .120, .165), n1[..., None]) * (.62 + .45 * n3 + .25 * n2)[..., None]; r = np.abs(((np.abs(x) - .235) * 26 + .5) % 1 - .5) < .06; c = np.where(r[..., None], c * 1.7 + C(.10, .045, .01), c)
        col[:] = c; rough[:] = .95; h[:] = n3 * .0004; dat = {1: (C(.60, .58, .53) * (.85 + .2 * n3)[..., None], .9, 0), 2: (C(.36, .36, .35) * (.95 + .1 * n1)[..., None], .5, 0), 3: (C(.42, .42, .42) * (.8 + .3 * n1)[..., None], .42, .85), 4: (C(.045, .050, .060) * (.7 + .6 * n2)[..., None], .9, 0), 5: (C(.055, .055, .060) * (.9 + .2 * n2)[..., None], .55, 0), 6: (np.where((noise(P, 30, 2, 4) > .52)[..., None], C(.55, .20, .06), C(.10, .32, .36)), .35, 0), 7: (np.where((np.abs((z * 90) % 1 - .5) < .2)[..., None], C(.15, .15, .16), C(.75, .74, .70)), .4, 0), 8: (C(.075, .078, .085) * (.7 + .5 * n3)[..., None], .8, 0)}
        for k, (g, ro, me) in dat.items(): a = part == k; col[a] = np.broadcast_to(g, col.shape)[a]; rough[a] = ro; metal[a] = me; h[a] *= .3
        a = part <= 1; col[a] *= (1 - .35 * sm(.6, .85, noise(P, 16, 4, 8)))[a][:, None]
    return bake(o, 1024, paint, 1, .75)


def mamparo():
    """Tabique del fondo con el paso a la cocina y el carro de la comida al lado."""
    q = []
    for s in (-1, 1):
        z = np.concatenate([np.linspace(PISO, 1.0, 12)]); L = [(s * .37, v) for v in np.linspace(PISO, 1.34, 14)]; R = [(s * float(lado(RI, v)), v) for v in np.linspace(PISO, 1.34, 14)]
        for y in (-.02, .02): q.append(tira(0, [[(x, y, v) for x, v in L], [(x, y, v) for x, v in R]]))
        q.append(tira(1, [[(s * .37, -.03, v) for _, v in L], [(s * .355, 0, v) for _, v in L], [(s * .37, .03, v) for _, v in L]]))
        q.append(softbox(2, (.5, .05, .62), .02, 6, at=(s * .72, .035, -.10)))
    q.append(softbox(1, (.76, .06, .14), .02, 5, at=(0, 0, 1.33))); q.append(softbox(4, (.30, .02, .07), .008, 4, at=(0, .035, 1.33))); o = join('mamparo', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2 = noise(P, 5, 3), noise(P, 300, 2, 3); col[:] = plastico(P, n1, C(.50, .47, .42)); rough[:] = .5; w = noise(P * C(1, 1, .12), 40, 3, 5); a = part == 2; col[a] = (mix(C(.16, .085, .040), C(.27, .155, .075), w[..., None]))[a]; col[part == 1] = C(.40, .40, .39); metal[part == 1] = .6; a = part == 4; col[a] = C(.03, .10, .05); x, z = P[..., 0], P[..., 2] - 1.33; col[a & (np.abs(z) < .018) & (np.abs(((x + .15) * 22) % 1 - .5) < .33)] = C(.55, .95, .6); h[:] = n2 * .0001
    return bake(o, 512, paint, 1, .6)


def carrito():
    q = [softbox(0, (.30, .62, .86), .012, 8, at=(0, 0, .52)), softbox(1, (.32, .64, .03), .012, 5, at=(0, 0, .965)), softbox(1, (.32, .64, .03), .012, 5, at=(0, 0, .085))]
    for s in (-1, 1): q += [softbox(2, (.27, .012, .78), .006, 5, at=(0, s * .312, .52)), softbox(1, (.035, .02, .12), .006, 4, at=(.10, s * .322, .72)), tube(1, [(-.14, s * .315, 1.0), (-.10, s * .33, 1.03), (.10, s * .33, 1.03), (.14, s * .315, 1.0)], .009, 10)]
    for x in (-.12, .12):
        for y in (-.27, .27): q.append(tube(3, [(x - .012, y, .035), (x + .012, y, .035)], .035, 16))
    o = join('carrito', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 20, 4), noise(P * C(1, 1, 14), 60, 3, 3), noise(P, 60, 3, 8); s = sm(.78, .86, noise(P @ np.array([[6, 0, 1], [0, 6, 0], [-1, 0, .5]]), 22, 2, 8)); c = C(.40, .41, .42) * (.8 + .25 * n2)[..., None] * (1 + .5 * s)[..., None]; c = mix(c, c * .45, (sm(.55, .8, n1) * .5)[..., None]); col[:] = c; metal[:] = .85; rough[:] = .38 + .2 * n3; a = part == 2; col[a] = (C(.10, .20, .26) * (.85 + .3 * n1)[..., None])[a]; metal[a] = 0; rough[a] = .5; a = part == 3; col[a] = C(.03, .03, .03); metal[a] = 0
    return bake(o, 512, paint, 1, .7)


# ---------- La cola partida ----------
LARGO = 7.6  # desde el tabique (y=0) hasta donde se partió
def corte(a): return LARGO + .75 * (noise(np.stack([np.cos(a) * 1.3, np.sin(a) * 1.3, a * 0], -1), 1.1, 3, 4) - .5) * 2 + .18 * np.sign(np.sin(a * 17 + 1)) * noise(np.stack([a, a * 0, a * 0], -1), 3, 1, 9)
def cola():
    q = []; e = .84
    def abre(P):  # la chapa se abre hacia afuera junto al corte
        P = np.array(P, float); a = np.arctan2(P[:, 2], P[:, 0]); d = corte(a) - P[:, 1]; k = np.exp(-np.maximum(d, 0) / .20) * (P[:, 1] > 2); n = noise(np.stack([np.cos(a) * 2, np.sin(a) * 2, P[:, 1]], 1), 2.6, 3, 2) - .42; r = np.hypot(P[:, 0], P[:, 2]); f = 1 + k * n * .55 / r * RO; P[:, 0] *= f; P[:, 2] *= f; b = .05 * (noise(P, .9, 3, 7) - .5) + .10 * np.exp(-((a + 1.2) / .4) ** 2) * (noise(P, 1.4, 2, 5) - .7); f = 1 + b / r * (r > 1.45); P[:, 0] *= f; P[:, 2] *= f; return P
    ang = lambda z: math.asin(z / RO); filas = int(LARGO / e) + 2; Y = np.arange(0, filas * 6 + 1) * e / 6
    for a0, a1, n in ((ang(.72), math.pi - ang(.72), 26), (math.pi - ang(-.05), math.tau + ang(-.05), 40)): A = np.linspace(a0, a1, n); q.append(tira(0, [np.stack([RO * np.cos(A), np.full(n, y), RO * np.sin(A)], 1) for y in Y]))
    for i in range(filas):
        for s in (-1, 1): q += ventana(0, s, (i + .5) * e, RO, 1.0, 5); u, v, _, _ = aro(1.0); u2, v2, _, _ = aro(1.16); yy = (i + .5) * e; q.append(tira(1, [np.stack([s * lado(RO + .004, VZ + b), yy + a, VZ + b], 1) for a, b in ((u, v), (u2, v2))], True))
    for o in q:  # corta la chapa y dobla el borde
        me = o.data; P = np.array([v.co for v in me.vertices]); F = [list(p.vertices) for p in me.polygons]; ce = np.array([P[f].mean(0) for f in F]); ok = ce[:, 1] < corte(np.arctan2(ce[:, 2], ce[:, 0])); part = int(me.attributes['parte'].data[0].value) if len(me.vertices) else 0; used = sorted({i for f, k in zip(F, ok) if k for i in f}); o['fuera'] = not used
        if used: ix = {v: i for i, v in enumerate(used)}; n = obj('c', abre(P[used]), [[ix[i] for i in f] for f, k in zip(F, ok) if k], part); o['n'] = n.name
    viejos = q; q = [bpy.data.objects[o['n']] for o in viejos if 'n' in o]
    for o in viejos: bpy.data.objects.remove(o)
    for i in range(int((LARGO + .5) / .42) - 9, int((LARGO + .5) / .42) + 1):  # cuadernas a la vista
        y = i * .42; A = np.linspace(0, math.tau, 61)[:-1]; ok = corte(A) + .25 * noise(np.stack([A, A * 0 + i, A * 0], 1), 3, 1, 3) > y - .15; run = []
        for a, k in list(zip(A, ok)) + [(0, False)]:
            if k: run.append(a); continue
            if len(run) > 3: L = np.array(run); dob = .10 * rnd.normal(size=2); q.append(tira(2, [np.stack([r * np.cos(L), np.full(len(L), y + d) + dob[0] * sm(.7, 1, np.linspace(0, 1, len(L))), r * np.sin(L)], 1) for r, d in ((RI + .01, .03), (RI + .01, 0), (RO - .01, 0), (RO - .01, .03))]))
            run = []
    for a in np.linspace(0, math.tau, 38)[:-1]:  # larguerillos que asoman
        L = float(corte(np.array([a]))[0]); s = rnd.uniform(.05, .60); t = np.linspace(0, 1, 6); d = rnd.normal(0, .16, 2); r = RO - .035; q.append(tube(2, np.stack([(r + d[0] * t ** 2) * np.cos(a) , L - .8 + t * (.8 + s), (r + d[0] * t ** 2) * np.sin(a) + d[1] * t ** 3], 1), .011, 5))
    for i in range(16):  # aislación rota
        a = rnd.uniform(0, math.tau); L = float(corte(np.array([a]))[0]); w = rnd.uniform(.12, .30); T = np.linspace(-w, w, 7); q.append(tira(3, [np.stack([(RI + .05 - .10 * u * rnd.uniform(.4, 1)) * np.cos(a + T), np.full(7, L - .30 + u * rnd.uniform(.35, .6)) + rnd.normal(0, .03, 7), (RI + .05 - .10 * u) * np.sin(a + T) - .12 * u * u], 1) for u in np.linspace(0, 1, 5)]))
    for i in range(12):  # cables
        a = rnd.uniform(.3, 2.8); L = float(corte(np.array([a]))[0]); t = np.linspace(0, 1, 12); l = rnd.uniform(.3, .9); q.append(tube(4, np.stack([(RI + .03) * np.cos(a) * (1 - .15 * t) + .05 * np.sin(t * 7 + i), L - .35 + .55 * t ** .6, (RI + .03) * np.sin(a) - l * t ** 1.8], 1), .006, 5))
    A = np.linspace(0, math.tau, 53)[:-1]; T = np.linspace(0, 1, 40); f = []  # cono de cola
    for t in T: r = RO * (1 - t ** 1.7) ** .85 * .93 + .11; zc = .78 * t ** 1.5; f.append(np.stack([r * np.cos(A) * (1 - .12 * t), np.full(52, -9.4 * t), zc + r * np.sin(A)], 1))
    q.append(tira(0, f[::-1], True)); q.append(tube(5, [(0, -9.34, .78), (0, -9.55, .79)], [.17, .15], 18, False))
    def ala(raiz, punta, cr, cp, gr, vec, n=9, corta=1, part=0, rota=0):
        x = (1 - np.cos(np.linspace(0, math.pi, 13))) / 2; th = 5 * (.2969 * np.sqrt(x) - .126 * x - .3516 * x ** 2 + .2843 * x ** 3 - .1036 * x ** 4); cx = np.concatenate([x[::-1], x[1:-1]]); ct = np.concatenate([th[::-1], -th[1:-1]]); g = []
        for i in np.linspace(0, corta, n): c = mix(cr, cp, i); o = mix(np.array(raiz, float), np.array(punta, float), i); w = o[None] + np.stack([cx * 0, -cx * c, cx * 0], 1) + np.array(vec)[None] * (ct * c * gr)[:, None]; w[:, 2] += rota * i * i; g.append(w)
        q.append(tira(part, g, True)); m = len(cx); q.append(obj('p', g[-1], [tuple(range(m))], part if corta == 1 else 2, False))
    ala((0, -4.7, 1.15), (0, -7.9, 5.0), 3.7, 1.55, .10, (1, 0, 0), 14, part=6); ala((0, -3.0, 1.35), (0, -5.2, 1.75), 2.0, .4, .10, (1, 0, 0), 4, part=6)
    ala((.35, -7.0, 1.05), (3.9, -8.4, 1.25), 1.9, .85, .10, (0, 0, 1), 10, part=0); ala((-.35, -7.0, 1.05), (-3.9, -8.4, 1.25), 1.9, .85, .10, (0, 0, 1), 7, corta=.46, part=0, rota=-.9)
    o = join('cola', q); me = o.data; pt = me.attributes['parte'].data  # la chapa mira hacia afuera
    for p in me.polygons:
        k = int(pt[p.vertices[0]].value); c = p.center
        if k == 0 and abs(c.x) < 1.75 and c.y > -6.8 and p.normal.x * c.x + p.normal.z * (c.z - max(0, -c.y / 9.4) ** 1.5 * .78) < 0: p.flip()
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; n1, n2, n3, n4 = noise(P, .9, 5), noise(P, 14, 4, 2), noise(P, 120, 3, 4), noise(P, 3.4, 5, 9); a = np.arctan2(z, x); c = np.broadcast_to(C(.66, .67, .67), P.shape) * (.92 + .1 * n2)[..., None]; c = np.where((z < -.55)[..., None], C(.36, .38, .40) * (.9 + .15 * n2)[..., None], c)
        s = -.14 + .05 * np.maximum(0, -y) ** 1.35; ban = (z < s) & (z > s - .30 - .05 * np.maximum(0, -y)); fil = (z >= s) & (z < s + .055); c = np.where(ban[..., None], C(.020, .125, .150), c); c = np.where(fil[..., None], C(.74, .25, .035), c)
        a6 = part == 6; d = (z - 1.2) - (-y - 5.0) * .75; ct = np.where((d > 0)[..., None], C(.020, .125, .150), C(.66, .67, .67)); ct = np.where((np.abs(d) < .16)[..., None], C(.74, .25, .035), ct); c = np.where(a6[..., None], ct * (.9 + .14 * n2)[..., None], c)
        L = np.minimum(np.abs((y / .84 + .5) % 1 - .5) * .84, np.abs((a / math.tau * 14) % 1 - .5) / 14 * math.tau * RO); junta = sm(.009, .004, L); rem = (sm(.026, .022, np.abs(L - .03) + .018)) * (np.sin((y + a * 1.6) * 210) > .2); c = c * (1 - .55 * junta)[..., None]; h[:] = -junta * .0015 + rem * .0006
        cu = sm(-9.6, -8.6, y) ; ho = sm(.45, .8, noise(P * C(1, .25, 1), 2.4, 4, 11)) * sm(-7, 6, y) * .5; ho = np.maximum(ho, sm(LARGO - 1.6, LARGO + .2, y + n4 * 1.3 - .5) * .85); c = mix(c, C(.022, .020, .018) * (.6 + n3)[..., None], (ho * (.45 + .7 * n2)).clip(0, .92)[..., None])
        ra = sm(.80, .88, noise(P * C(1, .10, 1), 26, 3, 6)) * sm(.35, .7, n4); c = mix(c, C(.52, .53, .54) * (.7 + .5 * n3)[..., None], (ra * .85)[..., None]); metal[:] = ra * .7; ba = sm(-.55 + .5 * (n4 - .5), -1.35 + .5 * (n4 - .5), z + .5 * (n2 - .5)) * (np.abs(y) < 11) + sm(.60, .78, n4 * .7 + n2 * .3) * .45; c = mix(c, C(.115, .072, .038) * (.6 + .8 * n3)[..., None], ba.clip(0, .93)[..., None]); col[:] = c; rough[:] = .36 + .45 * np.maximum(ba, ho).clip(0, 1) + .1 * n2
        for k, g, ro, me in ((1, C(.40, .41, .42), .4, .8), (2, C(.34, .36, .30), .5, .6), (3, C(.52, .43, .17), .98, 0), (4, C(.05, .05, .055), .6, 0), (5, C(.10, .085, .075), .5, .8)): m = part == k; col[m] = (g * (.55 + .8 * n2)[..., None])[m]; rough[m] = ro; metal[m] = me
        m = part == 4; col[m] = np.where((np.sin(a * 40) > .3)[..., None], C(.45, .08, .04), np.where((np.sin(a * 40) < -.4)[..., None], C(.06, .12, .32), C(.05, .05, .05)))[m]
    return bake(o, 2048, paint, 1, .55, .003)


# ---------- Cosas sueltas ----------
def valija():
    q = [softbox(0, (.36, .22, .52), .045, 12, at=(0, 0, .30), puff=.006)] + [softbox(1, (.365, .012, .525), .006, 5, at=(0, 0, .30))]; q += [tube(1, [(-.07, 0, .56), (-.06, 0, .59), (.06, 0, .59), (.07, 0, .56)], .010, 10), tube(2, [(-.09, .10, .55), (-.09, .10, .74), (.09, .10, .74), (.09, .10, .55)], .007, 8)]
    for x in (-.13, .13): q += [tube(1, [(x - .012, y, .025), (x + .012, y, .025)], .025, 14) for y in (-.07, .07)]
    o = join('valija', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h): n1, n2 = noise(P, 14, 4), noise(P, 220, 3, 3); r = sm(.3, .6, np.abs(((P[..., 0] + .5) * 14) % 1 - .5) * 2); s = sm(.8, .88, noise(P @ np.array([[5, 0, 1], [0, 5, 0], [-1, 0, .5]]), 24, 2, 8)); col[:] = C(.62, .60, .56) * (.8 + .2 * n1)[..., None] * (1 - .4 * s)[..., None]; rough[:] = .45 + .3 * s; h[:] = r * .004 * (part == 0) + n2 * .0002; col[part == 1] = C(.03, .03, .032); a = part == 2; col[a] = C(.5, .5, .5); metal[a] = .9; rough[a] = .3
    return bake(o, 512, paint, 1, .7)


def mascara():
    t = np.linspace(0, 1, 10); q = [tube(0, [(0, 0, .0), (0, 0, .012), (0, 0, .05), (0, 0, .066)], [.040, .043, .034, .012], 18, False), tube(1, [(0, 0, .066), (0, 0, .085)], [.012, .012], 10), tube(2, np.stack([.012 * np.sin(t * 9), .010 * np.cos(t * 7), .085 + t * .62], 1), .0032, 6), strip(3, [(.042, 0, .012), (.055, .05, -.03), (0, .085, -.06), (-.055, .05, -.03), (-.042, 0, .012)], [(1, 0, 0), (1, 1, 0), (0, 1, 0), (-1, 1, 0), (-1, 0, 0)], .006, .001)]; o = join('mascara', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        for k, c, r in ((0, C(.80, .56, .04), .45), (1, C(.7, .7, .7), .4), (2, C(.72, .74, .74), .3), (3, C(.75, .74, .70), .8)): a = part == k; col[a] = c; rough[a] = r
    return bake(o, 128, paint, 1, .5)


def fierro():
    """Pedazo de larguero de aluminio arrancado; punta en el origen, sale hacia +y."""
    t = np.linspace(0, 1, 26); ax = np.stack([.03 * np.sin(t * 4), t * .95 - .16, .05 * t ** 2 + .015 * np.sin(t * 9)], 1); f = []
    for i, u in enumerate(t): w = mix(.006, .036, sm(0, .22, u)) * (1 + .15 * math.sin(u * 23)); g = u * 1.5; L = np.array([(-1, -.8), (-1, .8), (-.75, .8), (-.75, -.55), (.75, -.55), (.75, .8), (1, .8), (1, -.8)]) * w; f.append(np.stack([ax[i, 0] + L[:, 0] * math.cos(g) - L[:, 1] * math.sin(g), np.full(8, ax[i, 1]) + rnd.normal(0, .004, 8) * (u > .9) * 6, ax[i, 2] + L[:, 0] * math.sin(g) + L[:, 1] * math.cos(g)], 1))
    o = join('fierro', [tira(0, f, True), obj('p', f[-1], [tuple(range(8))], 0, False)])
    def paint(P, G, AO, part, edge, col, rough, metal, h): n1, n2, n3 = noise(P, 30, 4), noise(P * C(1, .1, 1), 160, 3, 3), noise(P, 90, 3, 7); c = C(.46, .47, .47) * (.7 + .45 * n2)[..., None]; pr = sm(.45, .6, n1) * .8; c = mix(c, C(.30, .33, .14), pr[..., None]); s = sm(.26, .02, P[..., 1] + (n3 - .5) * .20); c = mix(c, C(.13, .008, .006), (s * .95)[..., None]); col[:] = c; metal[:] = .8 * (1 - pr) * (1 - s); rough[:] = mix(.4, .22, s); h[:] = n2 * .0005
    return bake(o, 256, paint, 1, .6)


def bandeja():
    """Bandeja de avión: plato con tapa abierta, pan, vaso y postre."""
    borde = lambda w, d, h, t: [(sx * (w / 2 - k), sy * (d / 2 - k)) for k in (0,) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    q = [softbox(0, (.36, .25, .008), .003, 6, at=(0, 0, .004))] + [softbox(0, s, .004, 4, at=p) for s, p in (((.36, .010, .020), (0, .121, .010)), ((.36, .010, .020), (0, -.121, .010)), ((.010, .25, .020), (.176, 0, .010)), ((.010, .25, .020), (-.176, 0, .010)))]
    q += [softbox(1, (.165, .125, .035), .014, 8, at=(-.075, -.040, .026)), softbox(2, (.145, .105, .014), .006, 9, at=(-.075, -.040, .043), wr=.022, f=48)]
    q += [softbox(3, (.085, .058, .045), .022, 9, at=(-.10, .072, .031), wr=.008, f=40), tube(4, [(.115, .062, .010), (.115, .062, .085)], [.026, .034], 18, False), tube(5, [(.115, .062, .058), (.115, .062, .060)], [.030, .030], 18), softbox(6, (.085, .075, .030), .010, 7, at=(.105, -.055, .024)), softbox(7, (.075, .065, .010), .004, 6, at=(.105, -.055, .038), wr=.010, f=60)]
    q += [softbox(4, (.012, .15, .003), .001, 4, at=(.032, -.01, .012)), softbox(8, (.06, .13, .004), .001, 5, at=(.0, .055, .012), wr=.004, f=30)]; o = join('bandeja', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 70, 4), noise(P, 420, 3, 3), noise(P, 26, 3, 5); xs = P[..., 0] + .075 + (n1 - .5) * .03; gr = noise(P, 700, 1, 9); com = np.where((xs > .015)[..., None], C(.74, .66, .46) * (.72 + .5 * gr)[..., None], C(.36, .13, .035) * (.55 + .9 * n1)[..., None]); com = np.where(((gr > .74) & (xs > .0))[..., None], C(.17, .30, .05), com)
        for k, c, r, m in ((0, C(.20, .24, .28), .5, 0), (1, C(.62, .62, .62), .3, .9), (2, com, .35, 0), (3, mix(C(.55, .30, .10), C(.72, .52, .26), n1[..., None]), .7, 0), (4, C(.72, .74, .75), .2, 0), (5, C(.42, .20, .02), .05, 0), (6, C(.70, .70, .68), .35, 0), (7, mix(C(.42, .22, .10), C(.60, .42, .26), n1[..., None]), .5, 0), (8, C(.72, .71, .68), .95, 0)): a = part == k; col[a] = np.broadcast_to(c, col.shape)[a]; rough[a] = r; metal[a] = m
        h[:] = n2 * .0006 * (part == 2) + n1 * .0008 * (part == 3)
    return bake(o, 512, paint, 1, .7)


def botiquin():
    """Caja de primeros auxilios abierta, colgada de la pared."""
    q = [softbox(0, (.34, .012, .26), .010, 8, at=(0, .10, .13))] + [softbox(0, s, .006, 5, at=p) for s, p in (((.34, .10, .012), (0, .055, .006)), ((.34, .10, .012), (0, .055, .254)), ((.012, .10, .26), (-.164, .055, .13)), ((.012, .10, .26), (.164, .055, .13)))]
    d = softbox(0, (.34, .035, .26), .010, 8); d.rotation_euler = (0, 0, -1.9); d.location = (-.21, -.155, .13); q.append(d); q += [softbox(1, (.14, .003, .045), .001, 3, at=(0, .112, .13)), softbox(3, (.10, .05, .05), .006, 5, at=(-.09, .05, .04)), softbox(3, (.05, .05, .11), .006, 5, at=(.11, .05, .07)), tube(4, [(.02, .05, .015), (.02, .05, .085)], .022, 14), tube(5, [(-.10, .03, .10), (-.10, .08, .10)], .034, 18)]; o = join('botiquin', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2 = noise(P, 30, 4), noise(P, 260, 3, 3); x, y, z = P[..., 0], P[..., 1], P[..., 2] - .13; col[:] = C(.72, .72, .70) * (.85 + .15 * n1)[..., None]; rough[:] = .45; dx = (x + .21) * math.cos(1.9) - (y + .155) * math.sin(1.9); a = (part == 0) & (y < .0); cr = (np.abs(dx) < .025) & (np.abs(z) < .075) | (np.abs(z) < .025) & (np.abs(dx) < .075); col[a & cr] = C(.02, .30, .08)
        for k, c, r in ((1, C(.02, .30, .08), .4), (3, C(.75, .30, .10), .6), (4, C(.75, .32, .03), .25), (5, C(.80, .79, .75), .95)): m = part == k; col[m] = c * (.85 + .2 * n2[m])[:, None]; rough[m] = r
    return bake(o, 512, paint, 1, .8)


def medicamento():
    """Frasco de pastillas, blíster y venda."""
    q = [tube(0, [(-.045, 0, .0), (-.045, 0, .003), (-.045, 0, .060), (-.045, 0, .066)], [.018, .020, .020, .016], 22), tube(1, [(-.045, 0, .064), (-.045, 0, .066), (-.045, 0, .083), (-.045, 0, .085)], [.019, .0215, .0215, .020], 22), softbox(2, (.050, .085, .002), .0008, 6, at=(.018, -.030, .0025)), tube(3, [(.040, .010, .022), (.040, .060, .022)], .022, 20)]
    q += [tube(4, [(.004 + i * .014, -.060 + j * .017, .003), (.004 + i * .014, -.060 + j * .017, .0072)], [.0052, .0035], 10) for i in range(3) for j in range(4)]; o = join('medicamento', q)
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2 = noise(P, 60, 4), noise(P, 500, 3, 3); z = P[..., 2]; col[:] = C(.62, .20, .02); rough[:] = .18; e = (part == 0) & (z > .014) & (z < .050); col[e] = C(.82, .81, .78); col[e & (np.abs(z - .042) < .004)] = C(.55, .03, .03); col[e & (np.abs((z * 330) % 1 - .5) < .17) & (z < .035) & (np.abs(np.arctan2(P[..., 1], -(P[..., 0] + .045))) < 1.0)] = C(.12, .12, .13); a = part == 1; col[a] = C(.80, .80, .78); rough[a] = .5; h[a] = (np.abs(np.sin(np.arctan2(P[..., 1], P[..., 0] + .045) * 16)) * .0006)[a]
        a = part == 2; col[a] = C(.66, .67, .68); metal[a] = .7; rough[a] = .35; a = part == 4; col[a] = C(.82, .82, .84); rough[a] = .25; a = part == 3; r = np.hypot(P[..., 0] - .040, z - .022); col[a] = (C(.72, .68, .58) * (.75 + .3 * canvas(P, 1.4))[..., None] * (1 - .3 * (np.sin(r * 2400) > .4) * (np.abs(G[..., 1]) > .8))[..., None])[a]; rough[a] = .95
    return bake(o, 512, paint, 1, .8)


PIEZAS = [pared, techo, tapa, piso, asiento, mamparo, carrito, cola, valija, mascara, fierro, bandeja, botiquin, medicamento]
if __name__ == '__main__':
    solo = os.environ.get('SOLO', '').split(); O = [f() for f in PIEZAS if not solo or f.__name__ in solo]
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_yup=True, export_animations=False, export_attributes=False); print('glb', os.path.getsize(OUT) // 1024, 'KB')
    if VIEW:
        sc.cycles.samples = 16; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .4; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.6, .62, .6, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
        su = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); su.data.energy = 3; su.data.angle = .08; bpy.context.collection.objects.link(su); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50; sc.render.resolution_x = sc.render.resolution_y = 420
        for o in O:
            for q in O: q.hide_render = q is not o
            c = sum((Vector(b) for b in o.bound_box), Vector()) / 8; r = max(o.dimensions); V = {'cola': [(1, .9, .35), (-.5, 1.2, .15)], 'asiento': [(.7, 1.2, .5), (.7, -1.2, .5)], 'techo': [(.3, .6, -1.2)], 'medicamento': [(-.4, -1.2, .9)], 'bandeja': [(.3, -1, 1.2)], 'botiquin': [(.3, -1.3, .3)]}.get(o.name, [(.8, 1.2, .5)])
            for i, d in enumerate(V): d = Vector(d).normalized(); cam.location = c + d * r * 1.75; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.clip_start = .01; su.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); su.rotation_euler.x += .4; su.rotation_euler.z += .5; sc.render.filepath = f'{VIEW}/a_{o.name}{i}.png'; bpy.ops.render.render(write_still=True)
