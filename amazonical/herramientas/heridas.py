"""Pinta las heridas del antebrazo y el detalle de piel.

Uso: python heridas.py <carpeta img>
heridas.webp   RGBA, columnas: arañazo, mordida, picadura, víbora, corte, raspón; filas: fresca, infectada, sanando.
heridas_n.webp RG relieve, B brillo húmedo.   piel.webp RG relieve de poros, B vello, A no se usa.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

N = 512; OUT = sys.argv[1]; Y, X = np.mgrid[0:N, 0:N] / N - .5 + .5 / N
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: a + (b - a) * t
C = lambda *c: np.array(c, float) / 255


def ruido(f, oct=4, seed=0, per=False):
    r = np.random.default_rng(seed); s = np.zeros((N, N)); a = .5
    for o in range(oct):
        n = max(2, int(f * 2 ** o)); g = r.random((n, n)); s += a * nd.zoom(np.pad(g, 3, mode='wrap'), N / n, order=3, mode='grid-wrap', grid_mode=True)[int(3 * N / n):int(3 * N / n) + N, int(3 * N / n):int(3 * N / n) + N]; a *= .5
    return np.clip((s / (1 - .5 ** oct) - .5) * 1.25 + .5, 0, 1)


class Lienzo:
    def __init__(s, seed): s.c = np.zeros((N, N, 3)); s.a = np.zeros((N, N)); s.h = np.zeros((N, N)); s.m = np.zeros((N, N)); s.n1, s.n2, s.n3, s.n4 = ruido(5, 5, seed), ruido(18, 5, seed + 1), ruido(60, 3, seed + 2), ruido(150, 2, seed + 3)
    def capa(s, col, k):  # pinta encima, con alfa premultiplicada bien resuelta
        k = np.clip(k, 0, 1); a = k + s.a * (1 - k); s.c = np.where(a[..., None] > 1e-4, (np.broadcast_to(col, s.c.shape) * k[..., None] + s.c * (s.a * (1 - k))[..., None]) / np.maximum(a, 1e-4)[..., None], s.c); s.a = a
    def moja(s, k): s.m = np.maximum(s.m, np.clip(k, 0, 1))


def tajo(L, pts, w, estado, hondo=1.):
    """Desgarro a lo largo de pts: carne abierta, borde levantado, sangre o pus o costra según el estado."""
    P = np.array(pts, float); t = np.linspace(0, 1, 60); k = np.linspace(0, 1, len(P)); q = np.stack([np.interp(t, k, P[:, i]) for i in (0, 1)], 1); q = nd.gaussian_filter1d(q, 3, axis=0, mode='nearest'); d = np.full((N, N), 9.); u = np.zeros((N, N)); xx, yy = X + (L.n2 - .5) * .035 + (L.n3 - .5) * .012, Y + (L.n1 - .5) * .05 + (L.n3 - .5) * .012
    for i in range(59):
        a, b = q[i], q[i + 1]; v = b - a; h = np.clip(((xx - a[0]) * v[0] + (yy - a[1]) * v[1]) / (v @ v + 1e-12), 0, 1); e = np.hypot(xx - a[0] - v[0] * h, yy - a[1] - v[1] * h); m = e < d; d[m] = e[m]; u[m] = ((i + h) / 59)[m]
    W = w * (np.sin(np.clip(u, 0, 1) * np.pi) ** .55) * (.62 + .75 * L.n2) + .0015; s = d / W; dentro = sm(1.05, .82, s); fondo = sm(.75, .25, s); borde = np.exp(-((s - 1.12) / .20) ** 2)
    if estado == 0:
        L.capa(C(176, 52, 44), .55 * sm(w * 3.2, 0, d - W) * (.6 + .6 * L.n2)); L.capa(C(228, 158, 138), borde * .8 * (.5 + .7 * L.n3)); L.capa(mix(C(150, 22, 18), C(96, 6, 8), L.n2[..., None]), dentro); L.capa(mix(C(196, 58, 44), C(120, 12, 12), L.n3[..., None]), dentro * (1 - fondo) * sm(.35, .6, L.n3)); L.capa(mix(C(30, 1, 2), C(70, 4, 5), L.n3[..., None]), fondo * .92); g = sm(.62, .75, L.n3) * fondo; L.capa(C(214, 172, 96), g * .55 * hondo); L.moja(dentro * (.7 + .5 * L.n3))
    elif estado == 1:
        L.capa(C(158, 34, 40), .82 * sm(w * 6.5, 0, d - W) * (.55 + .6 * L.n1)); L.capa(C(104, 26, 58), .5 * sm(w * 3.4, 0, d - W) * sm(.4, .7, L.n1)); L.capa(C(226, 196, 120), borde * (.55 + .6 * L.n3)); L.capa(mix(C(60, 44, 20), C(128, 116, 48), L.n2[..., None]), dentro); L.capa(mix(C(214, 200, 112), C(168, 164, 70), L.n3[..., None]), dentro * sm(.42, .58, L.n2) * .95); L.capa(mix(C(18, 12, 8), C(44, 26, 14), L.n4[..., None]), np.maximum(fondo * sm(.62, .42, L.n2), dentro * sm(.66, .74, L.n1))); L.capa(C(96, 8, 10), dentro * sm(.68, .78, L.n3) * .8); L.moja(dentro * (.5 + .6 * sm(.4, .6, L.n2)))
    else:
        L.capa(C(206, 110, 100), .5 * sm(w * 2.6, 0, d - W) * (.6 + .5 * L.n2)); L.capa(C(224, 150, 138), borde * .75); gr = sm(.58, .66, L.n3) * .7; L.capa(mix(C(52, 20, 14), C(96, 42, 26), L.n2[..., None]), sm(.95, .70, s) * .96); L.capa(C(24, 10, 8), gr * sm(.9, .6, s)); L.capa(C(150, 88, 60), sm(.7, .8, L.n4) * sm(.9, .7, s) * .5); L.moja(dentro * .06)
    L.h += -dentro * .0 + borde * .55 * (1 if estado < 2 else .3) + (-fondo * 1.0 * hondo * (1 if estado == 0 else .5) if estado < 2 else sm(.95, .6, s) * (.55 + .5 * L.n3)) + dentro * (L.n3 - .5) * .5
    return s, u


def pozo(L, x, y, r, estado, halo=3.):
    """Agujero de colmillo o aguijón."""
    d = np.hypot(X - x + (L.n2 - .5) * r * .9, Y - y + (L.n3 - .5) * r * .7) / r
    if estado == 0: L.capa(C(170, 40, 40), .6 * sm(halo, .6, d)); L.capa(C(222, 150, 132), np.exp(-((d - 1.1) / .22) ** 2) * .8); L.capa(C(110, 8, 9), sm(1.05, .85, d)); L.capa(C(24, 1, 2), sm(.7, .35, d)); L.moja(sm(1.1, .7, d))
    elif estado == 1: L.capa(C(148, 30, 44), .8 * sm(halo * 1.9, .5, d) * (.6 + .5 * L.n1)); L.capa(C(222, 206, 128), sm(1.75, 1.15, d) * .95); L.capa(C(150, 142, 58), sm(1.0, .7, d)); L.capa(C(26, 16, 10), sm(.55, .3, d)); L.moja(sm(1.8, 1.0, d) * .8)
    else: L.capa(C(206, 116, 104), .5 * sm(halo * .8, .6, d)); L.capa(C(58, 24, 16), sm(1.0, .75, d))
    L.h += sm(halo, .9, d) * .35 * (1.5 if estado == 1 else 1) - sm(.8, .3, d) * (1 if estado < 2 else -.4)


def chorro(L, x, y, n, seed, largo=.22):
    """Hilos de sangre que se corrieron."""
    r = np.random.default_rng(seed)
    for i in range(n):
        a, b, l, w = x + r.uniform(-.13, .13), y + r.uniform(-.05, .05), largo * r.uniform(.4, 1), r.uniform(.004, .010); t = np.clip((Y - b) / l, 0, 1); d = np.abs(X - a - .02 * np.sin(Y * 22 + i * 2) * t); k = sm(w * (1.25 - .5 * t), w * .5 * (1 - .5 * t), d) * (Y > b) * (Y < b + l); g = np.hypot(X - a - .02 * np.sin((b + l) * 22 + i * 2), Y - b - l) < w * 1.25; k = np.maximum(k, nd.gaussian_filter(g.astype(float), 1.2)); L.capa(mix(C(120, 8, 8), C(72, 2, 4), L.n3[..., None]), k * .95); L.moja(k); L.h += k * .4


def aranazo(e):
    L = Lienzo(11 + e); r = np.random.default_rng(5)
    if e == 0: chorro(L, 0, .02, 6, 3)
    for i, x in enumerate((-.20, -.065, .075, .205)): j = r.uniform(-.05, .05); tajo(L, [(x - .05 + j * .3, -.36 + abs(i - 1.5) * .05 + j), (x - .005, -.10), (x + .015, .10), (x + .055, .33 - abs(i - 1.4) * .06 + j)], (.021, .032, .030, .019)[i], e, .9)
    return L


def mordida(e):
    L = Lienzo(41 + e); r = np.random.default_rng(8)
    if e < 2: L.capa(C(92, 24, 62), .55 * sm(.46, .10, np.hypot(X, Y * 1.05) + (L.n1 - .5) * .2))
    if e == 0: chorro(L, .02, .08, 7, 9, .28)
    for s in (-1, 1):
        for i in range(8): a = (i / 7 - .5) * 2.1; x, y = .30 * np.sin(a) * 1.02, s * (.15 + .16 * np.cos(a)); pozo(L, x, y, r.uniform(.017, .031) * (1.25 if i in (1, 6) else 1), e, 2.6)
    tajo(L, [(-.17, -.20), (-.05, -.09), (.09, -.13), (.20, -.05)], .046, e); tajo(L, [(-.14, .17), (0, .09), (.13, .16)], .036, e); tajo(L, [(.03, -.08), (.05, .10)], .020, e, .8); return L


def picadura(e):
    L = Lienzo(71 + e); d = np.hypot(X, Y) + (L.n1 - .5) * .06
    if e == 0: L.capa(C(206, 74, 68), .8 * sm(.34, .06, d)); L.capa(C(238, 186, 172), .75 * sm(.15, .06, d)); pozo(L, 0, 0, .020, 0, 2)
    elif e == 1: L.capa(C(150, 28, 44), .88 * sm(.44, .10, d) * (.7 + .4 * L.n1)); L.capa(C(94, 20, 60), .6 * sm(.26, .12, d)); L.capa(C(230, 216, 140), sm(.135, .100, d)); L.capa(C(188, 178, 84), sm(.10, .03, d) * sm(.35, .6, L.n2)); pozo(L, .005, 0, .022, 1, 1); L.moja(sm(.15, .08, d) * .9)
    else: L.capa(C(204, 112, 100), .6 * sm(.22, .06, d)); pozo(L, 0, 0, .032, 2, 2)
    L.h += (np.maximum(0, 1 - (d / .33) ** 2) ** 1.5 * 1.1 + (sm(.15, .05, d) * .8 if e == 1 else 0)) * (1 if e < 2 else .35); return L


def vibora(e):
    L = Lienzo(101 + e); d = np.hypot(X, Y * 1.1) + (L.n1 - .5) * .16
    if e < 2: L.capa(mix(C(96, 26, 74), C(48, 18, 62), L.n2[..., None]), (.80 if e else .62) * sm(.47, .08, d)); L.capa(C(168, 48, 62), .5 * sm(.5, .3, d) * sm(.15, .33, d)); L.capa(C(118, 122, 60), .35 * sm(.5, .36, d) * sm(.28, .4, d) * (e + .3))
    if e == 1: L.capa(C(24, 14, 22), sm(.20, .08, d) * sm(.4, .6, L.n2) * .9)
    if e == 0: chorro(L, 0, .02, 3, 4, .16)
    for s in (-1, 1): pozo(L, s * .105, .012 * s, .024, e, 2.4)
    if e == 1:  # ampollas
        r = np.random.default_rng(2)
        for i in range(7): a = r.uniform(0, 6.28); q = r.uniform(.14, .30); w = r.uniform(.024, .046); z = np.hypot(X - np.cos(a) * q, Y - np.sin(a) * q) / w; L.capa(C(196, 150, 120), sm(1, .85, z) * .75); L.capa(C(232, 208, 160), sm(.6, .1, z) * .5); L.h += np.sqrt(np.maximum(0, 1 - z * z)) * 1.1; L.moja(sm(1, .6, z))
    L.h += np.maximum(0, 1 - (d / .45) ** 2) * .9 * (1 if e < 2 else .2); return L


def corte(e):
    L = Lienzo(131 + e)
    if e == 0: chorro(L, 0, .02, 8, 6, .30)
    tajo(L, [(-.37, -.13), (-.16, -.03), (.08, .015), (.35, .12)], .056, e); tajo(L, [(.10, .02), (.20, -.07), (.25, -.10)], .017, e, .7)
    return L


def raspon(e):
    L = Lienzo(161 + e); st = nd.gaussian_filter(np.random.default_rng(4).random((N, N)), (1.0, 9)); st = (st - st.min()) / np.ptp(st); d = np.hypot(X / 1.0, Y / .72) + (L.n1 - .5) * .22; k = sm(.40, .24, d); p = sm(.50, .60, st * .6 + L.n2 * .4) * k
    if e == 0: L.capa(C(196, 78, 68), k * .75); L.capa(mix(C(168, 30, 26), C(112, 10, 12), L.n3[..., None]), p); L.capa(C(70, 3, 5), sm(.63, .70, L.n3) * k * .9); L.capa(C(84, 62, 40), sm(.70, .76, L.n4) * k * .8); L.moja(p * .8)
    elif e == 1: L.capa(C(156, 32, 40), sm(.50, .22, d) * .85); L.capa(mix(C(206, 190, 104), C(150, 140, 60), L.n3[..., None]), p * .95); L.capa(C(40, 22, 14), sm(.56, .64, L.n2) * k * .9); L.moja(p * .8)
    else: L.capa(C(204, 116, 104), k * .5); L.capa(mix(C(60, 26, 18), C(104, 50, 32), L.n3[..., None]), p * .95)
    L.h += p * (.4 if e < 2 else .7) * (L.n3 - .2) - k * .15; return L


if __name__ == '__main__':
    T = [aranazo, mordida, picadura, vibora, corte, raspon]; A = np.zeros((3 * N, 6 * N, 4)); R = np.zeros((3 * N, 6 * N, 3)); marco = sm(.5, .44, np.maximum(np.abs(X), np.abs(Y)))
    for i, f in enumerate(T):
        for e in range(3):
            L = f(e); a = L.a * marco; h = nd.gaussian_filter(L.h * marco, 1.2) * 9; gy, gx = np.gradient(h); A[e * N:e * N + N, i * N:i * N + N] = np.dstack([np.clip(L.c, 0, 1), a]); R[e * N:e * N + N, i * N:i * N + N] = np.dstack([.5 - np.clip(gx, -1, 1) * .5, .5 + np.clip(gy, -1, 1) * .5, np.clip(L.m * marco, 0, 1)])
    # el color se extiende bajo el alfa cero para que los bordes no se oscurezcan al reducir
    vac = A[..., 3] < .02; idx = nd.distance_transform_edt(vac, return_distances=False, return_indices=True); A[..., :3] = A[idx[0], idx[1], :3]
    im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); im(A).save(OUT + '/heridas.webp', quality=86, method=6, exact=True); im(R).resize((3 * N, 3 * N // 2), Image.LANCZOS).save(OUT + '/heridas_n.webp', quality=88, method=6)
    r = np.random.default_rng(1); p = np.zeros((N, N)); vello = np.zeros((N * 2, N * 2))
    c = r.random((1500, 2)) * N; g = np.zeros((N, N)); g[c[:, 0].astype(int), c[:, 1].astype(int)] = 1; D = nd.distance_transform_edt(np.tile(1 - g, (3, 3)))[N:2 * N, N:2 * N]; p = np.clip(D / 9, 0, 1) ** .6 + (ruido(64, 2, 5) - .5) * .5 + (ruido(9, 3, 6) - .5) * .5
    from PIL import ImageDraw
    vi = Image.new('L', (N * 2, N * 2)); dr = ImageDraw.Draw(vi)
    for i in range(330):
        x, y = r.random(2) * N * 2; a = r.normal(1.35, .30); l = r.uniform(50, 150); cu = r.normal(0, .5); q = [(x + math_l * np.cos(a + cu * math_l / l), y + math_l * np.sin(a + cu * math_l / l)) for math_l in np.linspace(0, l, 12)]
        for ox in (-2 * N, 0, 2 * N):
            for oy in (-2 * N, 0, 2 * N): dr.line([(u + ox, v + oy) for u, v in q], fill=int(r.uniform(120, 255)), width=2)
    vello = np.asarray(vi.resize((N, N), Image.LANCZOS), float) / 255; pg = nd.gaussian_filter(p, .8, mode='wrap') * 5; gx = np.roll(pg, -1, 1) - np.roll(pg, 1, 1); gy = np.roll(pg, -1, 0) - np.roll(pg, 1, 0)
    im(np.dstack([.5 - np.clip(gx, -1, 1) * .5, .5 + np.clip(gy, -1, 1) * .5, vello])).save(OUT + '/piel.webp', quality=88, method=6)
    if len(sys.argv) > 2: b = np.array(C(196, 142, 116)); im(A[..., :3] * A[..., 3:] + b * (1 - A[..., 3:])).resize((1536, 768)).save(sys.argv[2])
