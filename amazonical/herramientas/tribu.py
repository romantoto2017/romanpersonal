"""La tribu del juego: un pueblo inventado, no uno real. Adultos con taparrabo (y banda en el pecho las mujeres), pintura y coronas.

Uso: python tribu.py <carpeta public/data de makehuman-data> <salida.glb> [vista]      (SOLO="cazador" hace uno)
"""
import math, os, sys
import bpy, numpy as np
from mathutils import Vector
from scipy import ndimage
from humano import Humano, KI, KN, material, pack, noise, sm

DATA, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
VIEW = sys.argv[3] if len(sys.argv) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
M = 'macrodetails/'; T = math.tau; A = np.array
ROJO, NEGRO, BLANCO, OCRE = A([.50, .075, .035]), A([.060, .048, .042]), A([.80, .76, .66]), A([.66, .42, .10])
mez = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]


def pesos(P, f):
    """Pesos por hueso: f(P) -> {hueso: arreglo}."""
    W = np.zeros((len(P), len(KN)))
    for k, w in f(P).items(): W[:, KI[k]] = w
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def grilla(filas, cierra=True):
    """Caras y uv de una grilla de filas × columnas."""
    n, m = len(filas), len(filas[0]); P = A(filas).reshape(-1, 3); c = m if cierra else m - 1; U, F = [], []
    for i in range(n):
        for j in range(m + 1): U.append((j / c if cierra else j / max(1, m - 1), 1 - i / (n - 1)))
    for i in range(1, n):
        for j in range(c): a, b, k, l = (i - 1) * m + j, (i - 1) * m + (j + 1) % m, i * m + (j + 1) % m, i * m + j; u = lambda r, q: r * (m + 1) + q; F.append(([a, l, k, b], [u(i - 1, j), u(i, j), u(i, j + 1), u(i - 1, j + 1)], 0))
    return P, F, A(U)


def contorno(P, y, dy, n, c, quita=None):
    """Radio del cuerpo por ángulo a cierta altura."""
    q = P[np.abs(P[:, 1] - y) < dy]; a = np.arctan2(q[:, 0] - c[0], q[:, 2] - c[1]); r = np.hypot(q[:, 0] - c[0], q[:, 2] - c[1]); o = np.zeros(n)
    for j in range(n): d = np.abs(np.angle(np.exp(1j * (a - j / n * T)))) < T / n * 1.4; o[j] = r[d].max() if d.any() else 0
    o = np.where(o > 0, o, np.median(o[o > 0])); return ndimage.gaussian_filter1d(o, 1.2, mode='wrap')


def tex_tela(N, col, raya, seed, flecos=.16):
    """Trapo tejido a mano: trama, pliegues, guardas y borde deshilachado."""
    y, x = np.mgrid[0:N, 0:N] / N; w = .5 + .25 * np.sin(x * N * 1.3) + .25 * np.sin(y * N * 1.6); n, f = noise(N, 24, seed), noise(N, 5, seed + 1); pl = .5 + .5 * np.sin(x * 70 + 3 * n); c = A(col) * (.55 + .28 * w + .25 * pl + .25 * (n - .5))[..., None]
    for y0, g, k in raya: c = mez(c, A(k) * (.6 + .5 * w)[..., None], (np.abs(y - y0 - .012 * np.sin(x * 140) * (g > .03)) < g).astype(float))
    c = mez(c, A([.15, .10, .06]), sm(.55, .85, noise(N, 40, seed + 2)) * .6); t = noise(N, 3, seed + 3)[0][None, :] * .7 + .3 * noise(N, 9, seed + 4)[1][None, :]; al = (y > flecos * t * (.35 + .65 * (np.sin(x * N * .8) > -.2))).astype(float); return np.dstack([np.clip(c, 0, 1), al])


def tex_plumas(N):
    """Ocho plumas en fila: rojas, azules, amarillas, blancas y negras."""
    y, x = np.mgrid[0:N, 0:N] / N; o = np.zeros((N, N, 4)); C = [(.62, .04, .02), (.02, .16, .48), (.80, .52, .04), (.80, .76, .66), (.05, .045, .05), (.58, .05, .02), (.04, .30, .16), (.70, .30, .03)]; n = noise(N, 4, 3)
    for k in range(8):
        u = (x * 8 - k) * 2 - 1; d = (u >= -1) & (u < 1); w = .86 * np.sin(np.clip(y * 1.05 + .02, 0, 1) * math.pi) ** .42 * (y > .06) - .10 * (np.sin(y * 90 + k * 9 + u) > .93); q = np.abs(u) < np.maximum(w, .05 * (y < .5)); b = .62 + .38 * (.5 + .5 * np.sin((y * 1.3 - np.abs(u) * .35) * 230)); c = A(C[k]) * (b * (.8 + .4 * n))[..., None]; punta = sm(.72, .86, y) * (k % 2); c = mez(c, A(C[4]) * b[..., None], punta); c = np.where((np.abs(u) < .055)[..., None], A([.62, .54, .38]), c); m = d & q; o[m] = np.dstack([c, np.ones((N, N))])[m]
    o[..., :3] = np.where(o[..., 3:] > 0, o[..., :3], ndimage.uniform_filter(o[..., :3], (9, 9, 0)) * 2.2); return np.clip(o, 0, 1)


def nativo(id, targets, alto, piel, pelo, tez, pinta, corona=None, falda=((.36, .25, .13), ()), largo=.30, mujer=False, collar=ROJO, N=768, ratio=.30, canas=0):
    h = Humano(id, DATA, targets, alto); body, UV = Humano.body, Humano.UV; metros = lambda P: (P - [0, h.floor, 0]) * h.S; aMH = lambda p: np.asarray(p, float) / h.S + [0, h.floor, 0]; usados = np.unique([i for f in body for i in f[0]]); B = metros(h.V); C = np.zeros(len(B), bool); C[usados] = True
    brazo = sum(Humano.WB[:, i] for k, i in KI.items() if k.startswith(('upperarm', 'lowerarm', 'wrist', 'finger'))); y = B[:, 1] / alto; Nn = h.normales()
    # la tela va sobre el cuerpo: se levanta de la piel y se pinta encima
    pel = sm(.435, .455, y) * sm(.592, .580, y) * (brazo < .3); pec = sm(.668, .680, y) * sm(.768, .756, y) * (brazo < .45) if mujer else np.zeros(len(y)); h.V = h.V + Nn * ((pel * .006 + pec * .011) / h.S)[:, None]; B = metros(h.V)
    al = h.load(f'skins/{piel}/textures/' + sorted(f for f in os.listdir(f'{DATA}skins/{piel}/textures') if 'diffuse' in f and f.endswith('.png'))[0], N)[..., :3]; al = np.clip(al, 0, 1) ** 1.12 * A(tez) * (.88 + .22 * noise(N, 5, 1)[..., None]); q, hit = h.raster(body, np.hstack([B, pel[:, None], pec[:, None], brazo[:, None]]), N); pos, tp, tc, br = q[..., :3], q[..., 3], q[..., 4], q[..., 5]
    n1, n2 = noise(N, 7, 11), noise(N, 28, 12); al = mez(al, A([.20, .135, .085]), sm(.16, .0, pos[..., 1] / alto + .08 * (n2 - .5)) * (.35 + .45 * n1) + sm(.62, .85, n2) * .22)  # barro en pies y piernas
    for m, c, k in pinta(pos / alto, br): m = np.clip(m, 0, 1) * sm(.10, .34, n1 * .7 + n2 * .5) * k; al = mez(al, c * (.75 + .5 * noise(N, 3, 5))[..., None], m)
    w = .5 + .5 * np.sin(pos[..., 1] * 1500) * np.sin((pos[..., 0] + pos[..., 2]) * 1500); pl = .5 + .5 * np.sin(pos[..., 1] * 260 + 5 * n2 + 14 * pos[..., 0]); tela = A(falda[0]) * (.50 + .25 * w + .45 * pl)[..., None]; al = mez(al, np.clip(tela, 0, 1), np.clip(np.maximum(tp, tc) * 3 - 1, 0, 1)); al = np.where(hit[..., None], al, ndimage.uniform_filter(al, (5, 5, 0)))
    PIEL = material(id + '_piel', pack(id + 'P', np.dstack([al, np.ones((N, N))])), None, .52, spec=.4)
    mesh = lambda n, P, F, U, W, m, r=1: h.mesh(id + '_' + n, P, F, U, W, m, ratio=r); mesh('cuerpo', h.V, body, UV, Humano.WB, PIEL, ratio)
    eP, eF, eU, eW, _ = h.proxy('eyes/HighPolyEyes/HighPolyEyes'); eF = [f for f in eF if not (eU[f[1], 0].mean() > .86 and eU[f[1], 1].mean() < .16)]; mesh('ojos', eP, eF, eU, eW, material(id + '_ojos', pack(id + 'O', h.load('proxies/eyes/HighPolyEyes/textures/brown_eye.png' if os.path.exists(DATA + 'proxies/eyes/HighPolyEyes/textures/brown_eye.png') else 'proxies/eyes/HighPolyEyes/textures/brownlight_eye.png', 128) * A([.80, .74, .70, 1])), None, .1), .3)
    hP, hF, hU, hW, _ = h.proxy(f'hair/{pelo}/{pelo}'); mP = metros(hP); hF = [f for f in hF if not (pelo == 'bob01' and (lambda q: q[1] < .957 * alto and q[2] > B[C & (y > .93)][:, 2].mean() + .038 and abs(q[0]) < .066)(mP[f[0]].mean(0)))]; d = f'{DATA}proxies/hair/{pelo}/textures'; hc = h.load(f'proxies/hair/{pelo}/textures/' + next(f for f in sorted(os.listdir(d)) if 'diff' in f and f.endswith('.png')), 512); l = hc[..., :3].mean(2, keepdims=True); hc[..., :3] = (A([.030, .022, .019]) * (1 - canas) + A([.40, .38, .35]) * canas) * (l / max(.05, np.median(l[hc[..., 3] > .5]))) ** .8; mesh('pelo', hP, hF, hU, hW, material(id + '_pelo', pack(id + 'H', hc), None, .42, True, .4), 1 if len(hF) < 1500 else .5)
    bP, bF, bU, bW, _ = h.proxy('eyebrows/eyebrow001/eyebrow001'); q = h.load('proxies/eyebrows/eyebrow001/textures/eyebrow001.png', 128); q[..., :3] = .03; mesh('cejas', bP, bF, bU, bW, material(id + '_cejas', pack(id + 'C', q), None, .8, True, .2))
    # taparrabo: un paño alrededor de la cadera que cae recto, más largo adelante y atrás
    cu = B[C & (brazo < .3)]; n = 40; ang = np.arange(n) / n * T; cz = cu[np.abs(cu[:, 1] - .56 * alto) < .02][:, 2].mean(); filas, R0 = [], None
    for k in range(7):
        t = k / 6; yy = alto * (.583 - t * largo * .5); r = contorno(cu, max(yy, .30 * alto), .022, n, (0, cz)) + .010 + .016 * t; R0 = r if R0 is None else np.maximum(R0 * .995, r); fr = np.exp(-(np.angle(np.exp(1j * ang)) / .42) ** 2) + np.exp(-(np.angle(np.exp(1j * (ang - math.pi))) / .5) ** 2); on = 1 + .035 * t * np.sin(ang * 11 + k * .3) + .02 * t * np.sin(ang * 23); filas.append(np.stack([np.sin(ang) * R0 * on, yy - t * fr * .055 * alto, np.cos(ang) * R0 * on + cz], 1))
    P, F, U = grilla(filas); U = U * [2, 1]
    def wf(P): t = np.clip((.565 - P[:, 1] / alto) / .16, 0, 1); a = sm(-.05, .05, P[:, 0]); return {'root': 1 - .72 * t, 'upperleg01.L': .72 * t * a, 'upperleg01.R': .72 * t * (1 - a)}
    mesh('falda', aMH(P), F, U, pesos(P, wf), material(id + '_trapo', pack(id + 'F', tex_tela(256, *falda, 7)), None, .95, True, .15))
    liso = lambda n, col, r=.6: material(id + '_' + n, pack(id + n, np.clip(np.broadcast_to(A(col), (32, 32, 3)) * (.7 + .6 * noise(32, 3, 4)[..., None]), 0, 1)), None, r)
    def aro(nombre, y0, r, mat, W, c=(0, 0), g=.007, m=30, bolas=0, cae=0):  # vincha, collar, cordón
        a = np.arange(m) / m * T; f = []; r = np.broadcast_to(np.interp(a, np.append(np.arange(len(r)) / len(r) * T, T), np.append(r, r[0])) if np.ndim(r) else r, m)
        for k in range(7): b = k / 6 * T; gg = g * (1 + bolas * .45 * np.sign(np.sin(a * m / 2 + .1))); f.append(np.stack([np.sin(a) * (r + gg * np.cos(b)), y0 + gg * np.sin(b) * (2.2 if not bolas and not cae else 1) - cae * np.maximum(0, np.cos(a)) ** 1.5, np.cos(a) * (r + gg * np.cos(b)) + c[1]], 1))
        P, F, U = grilla(f); mesh(nombre, aMH(P), F, U, pesos(P, W), mat)
    aro('cinto', .580 * alto, contorno(cu, .580 * alto, .015, 40, (0, cz)) + .012, liso('cuerdaT', (.30, .21, .12), .9), lambda P: {'root': np.ones(len(P))}, (0, cz), .008)
    cab = np.vstack([B[C & (y > .86)], metros(hP) if pelo != 'short04' else np.zeros((0, 3))]); hz = B[C & (y > .93)][:, 2].mean(); cue = B[C & (brazo < .05) & (np.abs(y - .830) < .02)]; k0 = contorno(cue, .830 * alto, .02, 30, (0, cue[:, 2].mean())); aro('collar', .834 * alto, k0 + .012, liso('cuentas', collar, .35), lambda P: {'spine01': np.full(len(P), .75), 'neck01': np.full(len(P), .25)}, (0, cue[:, 2].mean()), .007, 60, 1, .055)
    if corona is not None:
        yv = .952 * alto; rv = np.minimum(contorno(cab, yv, .02, 40, (0, hz)), contorno(B[C & (y > .86)], yv, .02, 40, (0, hz)) + .014) + .003; aro('vincha', yv, rv, liso('vinchaT', corona.get('vincha', (.42, .06, .03)), .85), lambda P: {'head': np.ones(len(P))}, (0, hz), .006)
        P, F, U = [], [], []; g = np.random.default_rng(corona.get('seed', 1)); L = corona['plumas']  # [(ángulo en grados, largo, ancho, color 0..7, inclinación)]
        for a0, l, w, c, inc in L:
            a = math.radians(a0); r = np.interp(a % T, np.append(np.arange(40) / 40 * T, T), np.append(rv, rv[0])) + .006; dr = A([math.sin(a), 0, math.cos(a)]); tg = A([math.cos(a), 0, -math.sin(a)]); inc += g.uniform(-.06, .06); k0 = len(P); giro = g.uniform(-.25, .25)
            for i in range(5):
                t = i / 4; p = dr * r + A([0, yv, hz]) + dr * (math.sin(inc) * l * t + .10 * l * t * t) + A([0, 1, 0]) * (math.cos(inc) * l * t - .06 * l * t * t) + tg * giro * l * t * t * .4
                for s in (-1, 1): P.append(p + tg * s * w / 2 + dr * abs(s) * 0); U.append(((c + .5 + s * .49) / 8, t))
                if i: q = k0 + i * 2; F.append(([q - 2, q - 1, q + 1, q], [q - 2, q - 1, q + 1, q], 0))
        mesh('corona', aMH(P), F, A(U), pesos(A(P), lambda P: {'head': np.ones(len(P))}), PLUMAS)
    print(id, 'cadera', round((h.joint('upperleg01.L____head')[1] - h.floor) * h.S, 3), sum(len(p.vertices) - 2 for o in bpy.data.objects if o.parent is h.arm for p in o.data.polygons), 'tri'); return h


PLUMAS = material('tribu_plumas', pack('plumasT', tex_plumas(512)), None, .75, True, .2)
# pos viene dividido por el alto: ojos ≈ .935, boca ≈ .895, pecho ≈ .74
ban = lambda v, c, g, s=.0022: sm(g + s, g - s, np.abs(v - c))
cara = lambda p: (p[..., 1] > .868) & (p[..., 2] > -.005)
abanico = lambda a, b, n, l, w, cs, inc=.12, l2=None: [(x, l if l2 is None or i % 2 == 0 else l2, w, cs[i % len(cs)], inc) for i, x in enumerate(np.linspace(a, b, n))]


def p_guerrero(p, br):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; t = (br < .4) & (y > .60) & (y < .82)
    return [(ban(y, .934, .0135) * cara(p), ROJO, .92), (ban(y, .952, .0016) * cara(p), NEGRO, .9), (ban(y, .9165, .0014) * cara(p), NEGRO, .9), (sum(ban(y + .35 * np.abs(x), c, .0045) for c in (.700, .722, .744)) * t * (z > 0), NEGRO, .85), ((br > .6) * sum(ban(y, c, .0042) for c in (.690, .703, .60, .585)), ROJO, .9), (sum(ban(y, c, .004) for c in (.22, .235, .25)), NEGRO, .8)]


def p_cazador(p, br):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; pun = lambda f, r: sm(r + .12, r, np.hypot((x * f) % 1 - .5, (y * f) % 1 - .5)); m = sm(.905, .899, y) * cara(p)
    return [(m, NEGRO, .88), (sum(ban(np.abs(x) - .3 * (y - .92), c, .0014) for c in (.018, .026, .034)) * (y > .905) * (y < .93) * cara(p), ROJO, .9), (pun(38, .20) * (br < .4) * (y > .62) * (y < .80), BLANCO, .75), ((br > .6) * pun(44, .22), BLANCO, .7)]


def p_jefe(p, br):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return [(cara(p) * sm(.862, .872, y) * sm(.965, .958, y), BLANCO, .72), (np.maximum(ban(np.abs(x), .0165, .0085, .003) * ban(y, .9345, .0085, .003), ban(np.abs(x), .0165, .003) * (y < .932) * (y > .885)) * cara(p), NEGRO, .95), (sum(ban(np.hypot(x, y - .745), c, .0035) for c in (.018, .032, .046, .060)) * (br < .4) * (z > 0), BLANCO, .8), ((br > .5) * (np.sin(y * 520) > .35), BLANCO, .7)]


def p_cazadora(p, br):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return [(sum(ban(y - .10 * np.abs(x), c, .0017) for c in (.913, .919, .925)) * (np.abs(x) > .010) * cara(p), ROJO, .92), (ban(x, 0, .0018) * (y < .905) * cara(p), NEGRO, .9), ((br > .5) * sum(ban(y, c, .0035) for c in (.70, .712, .59, .60)), NEGRO, .85), (sum(ban(y, c, .0038) for c in (.24, .252, .264)), ROJO, .85)]


def p_curandera(p, br):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return [(ban(y, .934, .011) * cara(p), NEGRO, .9), (sum(ban(np.abs(x), c, .0013) for c in (.004, .012, .020)) * (y < .915) * cara(p), BLANCO, .85), ((br > .5) * (np.sin(y * 400 + 9 * x) > .5), ROJO, .75)]


J = lambda m, *l: [(M + n, w) for n, w in l]
GENTE = {
    'guerrero': lambda: nativo('guerrero', [(M + 'asian-male-young', .55), (M + 'african-male-young', .25), (M + 'caucasian-male-young', .20), (M + 'universal-male-young-maxmuscle-averageweight', .8), (M + 'universal-male-young-averagemuscle-averageweight', .2)], 1.74, 'young_asian_male', 'bob01', (.56, .41, .335), p_guerrero, dict(plumas=abanico(-100, 100, 23, .20, .036, (0, 0, 2, 0, 1), .16, .15)), ((.40, .27, .14), ((.30, .05, ROJO), (.42, .012, NEGRO))), .29),
    'cazador': lambda: nativo('cazador', [(M + 'asian-male-young', .6), (M + 'african-male-young', .4), (M + 'universal-male-young-averagemuscle-averageweight', .6), (M + 'universal-male-young-averagemuscle-minweight', .4)], 1.68, 'young_asian_male', 'bob01', (.53, .39, .32), p_cazador, dict(vincha=(.10, .08, .06), plumas=[(-70, .19, .034, 1, .5), (-60, .23, .036, 3, .35), (70, .16, .030, 4, .5)]), ((.30, .22, .15), ((.25, .02, OCRE),)), .24, collar=NEGRO),
    'jefe': lambda: nativo('jefe', [(M + 'asian-male-old', .35), (M + 'asian-male-young', .35), (M + 'african-male-old', .3), (M + 'universal-male-young-maxmuscle-maxweight', .6), (M + 'universal-male-old-averagemuscle-averageweight', .4)], 1.80, 'middleage_asian_male', 'long01', (.56, .42, .345), p_jefe, dict(seed=3, vincha=(.70, .64, .50), plumas=abanico(-140, 140, 31, .33, .046, (3, 0, 4, 0, 2, 1), .26, .24) + abanico(-60, 60, 11, .15, .034, (2, 7), -.05)), ((.24, .06, .035), ((.22, .035, BLANCO), (.50, .02, NEGRO), (.60, .02, BLANCO))), .36, collar=BLANCO, canas=.35),
    'cazadora': lambda: nativo('cazadora', [(M + 'asian-female-young', .6), (M + 'african-female-young', .4), (M + 'universal-female-young-averagemuscle-averageweight', .6), (M + 'universal-female-young-maxmuscle-averageweight', .4)], 1.62, 'young_asian_female', 'long01', (.57, .42, .35), p_cazadora, dict(vincha=(.42, .28, .10), plumas=abanico(-38, 38, 9, .10, .026, (6, 2, 0), .10)), ((.42, .30, .17), ((.28, .03, ROJO), (.36, .012, OCRE))), .33, True),
    'curandera': lambda: nativo('curandera', [(M + 'asian-female-old', .5), (M + 'asian-female-young', .2), (M + 'african-female-young', .3), (M + 'universal-female-young-averagemuscle-averageweight', .5), (M + 'universal-female-old-averagemuscle-averageweight', .5)], 1.58, 'middleage_asian_female', 'bob01', (.55, .405, .335), p_curandera, dict(seed=5, vincha=(.05, .20, .10), plumas=abanico(60, 300, 17, .17, .034, (6, 4, 6, 1), .45, .12)), ((.33, .13, .06), ((.30, .02, BLANCO), (.38, .02, NEGRO))), .40, True, collar=OCRE, canas=.5),
}
for id in (os.environ.get('SOLO') or ' '.join(GENTE)).split(): GENTE[id]()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=84, export_yup=True, export_animations=False, export_skins=True, export_morph=False, export_tangents=False, export_all_influences=False)
print('glb', os.path.getsize(OUT) // 1024, 'KB')
if VIEW:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .5
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .52, .5, 1); su = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); su.data.energy = 3; su.rotation_euler = (.9, .15, .75); bpy.context.collection.objects.link(su)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = 420, 560; sc.cycles.transparent_max_bounces = 12; ar = [o for o in bpy.data.objects if o.type == 'ARMATURE']
    for a in ar:
        for o in bpy.data.objects:
            if o.type == 'MESH': o.hide_render = o.parent is not a
        H = a.data.bones['head'].tail_local.z
        for i, (dx, dy, z, le) in enumerate(((.9, -3.2, H * .53, 42), (.25, -.95, H - .08, 48), (-1.2, 3.0, H * .53, 42))): cam.data.lens = le; cam.location = (dx, dy, z + .1); cam.rotation_euler = (Vector((0, 0, z)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{VIEW}_{a.name}_{i}.png'; bpy.ops.render.render(write_still=True)
