"""Escultor de animales: une volúmenes suaves (huesos, músculos), saca la malla, le reparte los huesos, la pinta y la empaqueta.

Cada especie se describe en especies*.py con las medidas reales en metros: x a los lados, y arriba, z hacia el hocico.
Necesita bpy, numpy, scipy, scikit-image y Pillow. Se corre con armar.py.
"""
import json, os, struct
for _k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS'): os.environ.setdefault(_k, '1')  # se esculpen 4 a la vez
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

v3 = lambda *a: np.array(a, np.float64)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mez = lambda a, b, t: np.asarray(a) * (1 - np.asarray(t)[..., None]) + np.asarray(b) * np.asarray(t)[..., None]


def ruido(p, f=1., s=0):
    """Ruido de valores 3D en 0..1."""
    q = p * f + 37.7 * s + 1000; i = np.floor(q).astype(np.int64); t = q - i; t = t * t * (3 - 2 * t); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                n = (i[..., 0] + a) * 374761393 ^ (i[..., 1] + b) * 668265263 ^ (i[..., 2] + c) * 2147483647; n = (n ^ (n >> 13)) * 1274126177 & 0xffffffff; n = ((n ^ (n >> 16)) & 0xffff) / 65535.
                o = o + n * np.where(a, t[..., 0], 1 - t[..., 0]) * np.where(b, t[..., 1], 1 - t[..., 1]) * np.where(c, t[..., 2], 1 - t[..., 2])
    return o


def fbm(p, f=1., s=0, oct=4): return sum(ruido(p, f * 2.03 ** k, s + k) * .5 ** (k + 1) for k in range(oct)) / (1 - .5 ** oct)


def rot(e):
    a, b, c = np.radians(e); X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]]); Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Y @ X @ Z


class Animal:
    def __init__(s, id, paso=.008, tris=7000, tex=512, k=.05, escala=1.):
        s.escala = escala; s.id, s.paso, s.tris, s.tex, s.k = id, paso, tris, tex, k; s.huesos, s.pr, s.men, s.partes, s.puntos = {}, [], [], [], {}; s.pelo0 = .012; s.brillo0 = .1; s.arruga = None; s.datos = {}; s.pinta = lambda a, p, n, t: np.full((len(p), 3), .4)

    # ---------- Huesos ----------
    def h(s, nombre, padre, *p):
        if '*' in nombre:
            for l, g in (('L', 1), ('R', -1)): s.huesos[nombre.replace('*', l)] = ((padre or '').replace('*', l) or None, v3(p[0] * g, p[1], p[2]))
        else: s.huesos[nombre] = (padre, v3(*p))
        return v3(*p)

    def pos(s, n): return s.huesos[n.replace('*', 'L')][1]

    def _par(s, hueso):
        n = lambda l: hueso.replace('*', l if hueso.replace('*', l) in s.huesos else '')
        return [(n('L'), 1), (n('R'), -1)] if '*' in hueso else [(hueso, 1)]

    # ---------- Volúmenes ----------
    def rc(s, hueso, a, b, ra, rb, asp=1., k=None, tag='piel', pelo=None, alto=1.):
        """Cono redondeado de a hasta b; asp ensancha a los lados."""
        for h, g in s._par(hueso): m = v3(g, 1, 1); s.pr.append(dict(t='rc', h=h, a=v3(*a) * m, b=v3(*b) * m, ra=ra, rb=rb, asp=asp, k=s.k if k is None else k, tag=tag, pelo=s.pelo0 if pelo is None else pelo))

    def cadena(s, huesos, puntos, radios, **o):
        for i in range(len(puntos) - 1): s.rc(huesos[min(i, len(huesos) - 1)], puntos[i], puntos[i + 1], radios[i], radios[i + 1], **o)

    def el(s, hueso, c, r, e=(0, 0, 0), k=None, tag='piel', pelo=None, menos=False, piso=None):
        for h, g in s._par(hueso):
            (s.men if menos else s.pr).append(dict(t='el', h=h, c=v3(*c) * v3(g, 1, 1), r=v3(*r) if np.ndim(r) else v3(r, r, r), M=rot((e[0], e[1] * g, e[2] * g)), piso=piso, k=s.k if k is None else k, tag=tag, pelo=s.pelo0 if pelo is None else pelo))

    def saca(s, hueso, c, r, e=(0, 0, 0), k=.01): s.el(hueso, c, r, e, k, menos=True)

    @staticmethod
    def _d(q, p):
        if q['t'] == 'el':
            u = (p - q['c']) @ q['M']; r = q['r']; k0 = np.linalg.norm(u / r, axis=-1); k1 = np.linalg.norm(u / (r * r), axis=-1); d = np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9)); return d if q['piso'] is None else np.maximum(d, q['piso'] - p[..., 1])
        a, b, ra, rb, w = q['a'], q['b'], q['ra'], q['rb'], q['asp']; e = v3(1 / w, 1, 1); c = v3(a[0], 0, 0)  # se achata respecto del centro del tubo
        cx = lambda x, t: x
        ba = b - a; L = max(float(ba @ ba), 1e-9); t = np.clip(((p - a) @ ba) / L, 0, 1); d = p - (a + t[..., None] * ba); d = d * e; return (np.linalg.norm(d, axis=-1) - (ra + (rb - ra) * t)) * min(1., w)

    def sdf(s, p):
        d = None
        for q in s.pr:
            x = s._d(q, p)
            if d is None: d = x; continue
            k = max(q['k'], 1e-5); h = np.maximum(k - np.abs(d - x), 0) / k; d = np.minimum(d, x) - h * h * k * .25
        for q in s.men: x = -s._d(q, p); k = max(q['k'], 1e-5); h = np.maximum(k - np.abs(d - x), 0) / k; d = np.maximum(d, x) + h * h * k * .25
        return d if s.arruga is None else d + s.arruga(p)

    def normal(s, p, e=None):
        e = e or s.paso * .6; o = np.zeros_like(p)
        for i in range(3): d = np.zeros(3); d[i] = e; o[:, i] = s.sdf(p + d) - s.sdf(p - d)
        return o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)

    # ---------- Piezas sueltas ----------
    def pieza(s, V, F, hueso, tag, pelo=0., brillo=None, N=None):
        """Malla aparte pegada a un hueso; con * se espeja."""
        V = np.asarray(V, float); F = [list(f) for f in F]
        for h, g in s._par(hueso): s.partes.append(dict(V=V * v3(g, 1, 1), F=[f[::-1] for f in F] if g < 0 else F, h=h, tag=tag, pelo=pelo, brillo=brillo))

    def bola(s, hueso, c, r, tag, brillo=.9, ap=None, hacia=(1, 0, 0), n=(10, 7), corte=1.):
        """Esfera o casquete (corte<1) que mira hacia un lado."""
        z = v3(*hacia); z = z / np.linalg.norm(z); x = np.cross(v3(0, 1, 0) if abs(z[1]) < .9 else v3(1, 0, 0), z); x /= np.linalg.norm(x); y = np.cross(z, x); V, F = [v3(*c) + z * r], []
        for i in range(1, n[1] + 1):
            t = np.pi * corte * i / n[1]
            for j in range(n[0]): f = 2 * np.pi * j / n[0]; V.append(v3(*c) + r * (z * np.cos(t) + (x * np.cos(f) * (ap or 1) + y * np.sin(f)) * np.sin(t)))
        for j in range(n[0]): F.append([0, 1 + j, 1 + (j + 1) % n[0]])
        for i in range(n[1] - 1):
            for j in range(n[0]): a, b = 1 + i * n[0] + j, 1 + i * n[0] + (j + 1) % n[0]; F.append([a, a + n[0], b + n[0], b])
        s.pieza(V, F, hueso, tag, 0, brillo)

    def ojo(s, hueso, c, r, hacia, iris=None, rendija=None, parp=None):
        """Globo oscuro; con iris (tamaño) agrega el disco de color y la pupila (rendija = pupila angosta); parp = (apertura arriba, abajo en grados, inclinación)."""
        d = v3(*hacia); d /= np.linalg.norm(d); s.bola(hueso, c, r, 'ojo', hacia=d)
        if parp:
            lado = np.cross(v3(0, 1, 0), d); lado /= np.linalg.norm(lado); u = np.cross(d, lado); g = np.radians(parp[2] if len(parp) > 2 else 0); u, ab = u * np.cos(g) + lado * np.sin(g), None
            for sg, ang in ((1, parp[0]), (-1, parp[1])): q = np.radians(ang); s.bola(hueso, c, r * 1.13, 'parpado', .15, hacia=u * sg * np.cos(q) - d * np.sin(q), n=(12, 5), corte=.5)
        if iris: s.bola(hueso, v3(*c) + d * r * .035, r, 'iris', hacia=d, n=(12, 3), corte=.24 * iris); s.bola(hueso, v3(*c) + d * r * .07, r, 'ojo', hacia=d, n=(10, 2), corte=.10 if not rendija else .19 * iris, ap=rendija)

    def cono(s, hueso, a, b, r, tag='una', lados=6, curva=(0, 0, 0), brillo=.45, seg=3, ap=1.):
        a, b, cu = v3(*a), v3(*b), v3(*curva); V, F = [], []; ax = (b - a) / np.linalg.norm(b - a); x = np.cross(ax, v3(0, 1, 0) if abs(ax[1]) < .9 else v3(1, 0, 0)); x /= np.linalg.norm(x); y = np.cross(ax, x)
        for i in range(seg):
            t = i / seg
            for j in range(lados): f = 2 * np.pi * j / lados; V.append(a + (b - a) * t + cu * 4 * t * (1 - t) + r * (1 - t) ** .8 * (x * np.cos(f) + y * np.sin(f) * ap))
        V.append(b)
        for i in range(seg - 1):
            for j in range(lados): p, q = i * lados + j, i * lados + (j + 1) % lados; F.append([p, q, q + lados, p + lados])
        for j in range(lados): F.append([(seg - 1) * lados + j, (seg - 1) * lados + (j + 1) % lados, seg * lados])
        s.pieza(V, F, hueso, tag, 0, brillo)

    def oreja(s, hueso, base, punta, ancho, mira, copa=.35, tag='oreja', pelo=.004, forma=.55, grueso=.0025, n=(6, 6)):
        """Oreja ahuecada: mira es hacia dónde se abre."""
        a, b = v3(*base), v3(*punta); u = b - a; m = v3(*mira); m = m - u * (m @ u) / (u @ u); m /= np.linalg.norm(m); w = np.cross(u / np.linalg.norm(u), m); V, F = [], []; A, B = n
        for lado in (0, 1):
            for i in range(A + 1):
                t = i / A; an = ancho * (.42 + .58 * np.sin(np.pi * min(1, t / forma * .5 + .0)) if t < forma else np.cos(np.pi / 2 * ((t - forma) / (1 - forma)) ** 1.5) ** .8) * .5 + 1e-4
                for j in range(B + 1): q = 2 * j / B - 1; V.append(a + u * t + w * q * an + m * (copa * an * (q * q - .5) * 1.6 + copa * .4 * ancho * (t - .5) ** 2) + (m * -grueso * 2 if lado else 0))
        W = B + 1; K = (A + 1) * W
        for i in range(A):
            for j in range(B): p = i * W + j; F.append([p, p + 1, p + W + 1, p + W]); F.append([K + p, K + p + W, K + p + W + 1, K + p + 1])
        for i in range(A):
            p = i * W; F.append([p, p + W, K + p + W, K + p]); p += B; F.append([p, K + p, K + p + W, p + W])
        s.pieza(V, F, hueso, tag, pelo, .15)

    def lamina(s, hueso, A, B, tag, m=2, brillo=.2, comba=0., pesos=None):
        """Hoja entre dos curvas de igual cantidad de puntos (aletas, alas, crestas)."""
        A, B = np.asarray(A, float), np.asarray(B, float); n = len(A); V = np.concatenate([A * (1 - j / m) + B * (j / m) + v3(0, comba * np.sin(np.pi * j / m), 0) for j in range(m + 1)]); s.pieza(V, [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(m) for i in range(n - 1)], hueso, tag, 0, brillo)

    def pluma(s, hueso, a, b, ancho, arriba, tag, comba=.06):
        a, b, u = v3(*a), v3(*b), v3(*arriba); e = b - a; w = np.cross(e, u); w /= np.linalg.norm(w); u = np.cross(w, e); u /= np.linalg.norm(u); L = np.linalg.norm(e); V = []
        for t, k in ((0, .35), (.45, 1.), (.82, .85), (1., .12)): c = a + e * t + u * comba * L * np.sin(np.pi * t); V += [c - w * ancho * k * .5 - u * ancho * .10 * k, c, c + w * ancho * k * .5 - u * ancho * .10 * k]
        s.pieza(V, [[i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3] for i in range(3) for j in range(2)], hueso, tag, 0, .2)

    # ---------- Malla ----------
    def malla(s):
        import bpy
        lo, hi = np.full(3, 1e9), np.full(3, -1e9)
        for q in s.pr:
            if q['t'] == 'el': R = q['r'].max(); a, b = q['c'] - R, q['c'] + R
            else: R = max(q['ra'], q['rb']) * max(1, q['asp']); a, b = np.minimum(q['a'], q['b']) - R, np.maximum(q['a'], q['b']) + R
            lo, hi = np.minimum(lo, a), np.maximum(hi, b)
        lo -= s.paso * 3; hi += s.paso * 3; K = 6; m = np.ceil((hi - lo) / s.paso / K).astype(int) + 1; C = np.stack(np.meshgrid(*[np.arange(q) for q in m], indexing='ij'), -1).reshape(-1, 3); dc = s.sdf(lo + (C + .5 - .5 / K) * K * s.paso); D = np.repeat(np.repeat(np.repeat(dc.reshape(m), K, 0), K, 1), K, 2).astype(np.float32)
        cer = C[np.abs(dc) < K * s.paso * 1.25 + s.k * .25]; O = np.stack(np.meshgrid(*[np.arange(K)] * 3, indexing='ij'), -1).reshape(-1, 3)
        for a in range(0, len(cer), 4000): I = (cer[a:a + 4000, None] * K + O[None]).reshape(-1, 3); D[I[:, 0], I[:, 1], I[:, 2]] = s.sdf(lo + I * s.paso)
        V, F, _, _ = marching_cubes(D, 0, spacing=(s.paso,) * 3); V += lo; F = F[:, ::-1]
        s.trozos = int(ndimage.label(D < 0)[1])
        bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('a'); me.from_pydata(V.tolist(), [], F.tolist()); ob = bpy.data.objects.new('a', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, s.tris / len(F)); m.use_symmetry = True; m.symmetry_axis = 'X'; bpy.ops.object.modifier_apply(modifier='d')
        V = np.array([q.co[:] for q in me.vertices]); F = [list(q.vertices) for q in me.polygons]
        # pesos: manda el volumen más cercano y se reparte en las uniones
        HN = list(s.huesos); W = np.zeros((len(V), len(HN))); tg, pl = np.empty(len(V), object), np.zeros(len(V)); ds = np.stack([s._d(q, V) for q in s.pr]); dm = ds.min(0); tau = np.array([max(.004, .22 * (min(q['r']) if q['t'] == 'el' else (q['ra'] + q['rb']) / 2)) for q in s.pr]); w = np.exp(-(ds - dm) / tau[:, None]); w[w < .02] = 0
        for i, q in enumerate(s.pr): W[:, HN.index(q['h'])] += w[i]
        gan = ds.argmin(0); tags = np.array([q['tag'] for q in s.pr], object)[gan]; pl = (w * np.array([q['pelo'] for q in s.pr])[:, None]).sum(0) / w.sum(0); W /= W.sum(1, keepdims=True); N = s.normal(V)
        G = [(V, F, W, N, tags, pl, np.full(len(V), s.brillo0))]
        for q in s.partes:
            P = q['V']; w = np.zeros((len(P), len(HN))); w[:, HN.index(q['h'])] = 1; n = np.zeros_like(P)
            for f in q['F']:
                m = np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]])
                for i in f: n[i] += m
            G.append((P, q['F'], w, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12), np.full(len(P), q['tag'], object), np.full(len(P), q['pelo']), np.full(len(P), .5 if q['brillo'] is None else q['brillo'])))
        # todo junto a Blender para desplegar la piel
        VV, FF, o = [], [], 0
        for g in G: VV.append(g[0]); FF += [[i + o for i in f] for f in g[1]]; o += len(g[0])
        VV = np.concatenate(VV); me = bpy.data.meshes.new('b'); me.from_pydata(VV.tolist(), [], FF); ob2 = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(ob2); ob.select_set(False); ob2.select_set(True); bpy.context.view_layer.objects.active = ob2
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=.004, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
        W, N, T, L, B = (np.concatenate([g[i] for g in G]) for i in (2, 3, 4, 5, 6)); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi)
        uq = np.round(uv * 65535).astype(np.int64); key = vi.astype(np.int64) << 34 | uq[:, 0] << 17 | uq[:, 1]; _, ix, inv = np.unique(key, return_index=True, return_inverse=True); vi2 = vi[ix]
        nn = N; ao = np.ones(len(VV)); K = float(np.ptp(VV, axis=0).max())
        for h in (.012, .03, .06): ao -= np.clip(1 - s.sdf(VV + nn * h * K) / (h * K), 0, 1) * .16
        s.A = np.clip(ao, .35, 1)[vi2]; s.V, s.N, s.W, s.T, s.L, s.B, s.UV, s.F = VV[vi2], N[vi2], W[vi2], T[vi2], L[vi2], B[vi2], uq[ix] / 65535., inv.reshape(-1, 3); s.HN = HN
        return s

    # ---------- Pintura ----------
    def pintar(s):
        n = s.tex; P, Nm, M, A = np.zeros((n, n, 3)), np.zeros((n, n, 3)), np.zeros((n, n), bool), np.zeros((n, n)); T = np.zeros((n, n), np.int32); tn = sorted(set(s.T)); ti = np.array([tn.index(t) for t in s.T])
        for f in s.F:
            q = s.UV[f] * n - .5; lo = np.maximum(np.floor(q.min(0) - 1).astype(int), 0); hi = np.minimum(np.ceil(q.max(0) + 1).astype(int), n - 1); X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); (ax, ay), (bx, by), (cx, cy) = q; de = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(de) < 1e-9: continue
            u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / de; v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / de; w = 1 - u - v; e = -.6 / max(1., np.sqrt(abs(de))); ok = (u > e) & (v > e) & (w > e)
            if not ok.any(): continue
            y, x = Y[ok], X[ok]; b = np.clip(np.stack([u[ok], v[ok], w[ok]], 1), 0, 1); b /= b.sum(1, keepdims=True); nu = ~M[y, x] | ((u[ok] >= 0) & (v[ok] >= 0) & (w[ok] >= 0)); y, x, b = y[nu], x[nu], b[nu]; P[y, x] = b @ s.V[f]; Nm[y, x] = b @ s.N[f]; A[y, x] = b @ s.A[f]; T[y, x] = ti[f[0]]; M[y, x] = True
        s.cuerpo = np.array(['piel'], object); p, nn, t = P[M], Nm[M], np.array(tn, object)[T[M]]; nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); col = np.clip(s.pinta(s, p, nn, t), 0, 1)
        col = col * A[M][:, None]; I = np.zeros((n, n, 3)); I[M] = col; ix = ndimage.distance_transform_edt(~M, return_distances=False, return_indices=True); return I[ix[0], ix[1]]


SRGB = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - .055)


def hexa(*l): return [np.array([(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)]) for c in l]


def esparcir(p, d, semilla=1):
    """Puntos separados al menos d sobre la superficie (para manchas y escamas)."""
    r = np.random.default_rng(semilla); q = p[r.permutation(len(p))[:min(len(p), 60000)]]; out = []; g = {}
    for a in q:
        k = tuple(np.floor(a / d).astype(int)); ok = True
        for i in range(-1, 2):
            for j in range(-1, 2):
                for l in range(-1, 2):
                    for b in g.get((k[0] + i, k[1] + j, k[2] + l), ()):
                        if (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 < d * d: ok = False; break
        if ok: g.setdefault(k, []).append(a); out.append(a)
    return np.array(out)


def celdas(p, C, k=2): d, i = cKDTree(C).query(p, k=k); return d, i


def empacar(s):
    """Cabecera y bytes de un animal: posición i16, pelo/brillo u8, normal i8, uv u16, huesos y pesos u8, índices u16."""
    V = s.V * s.escala; s.L = s.L * s.escala; c = (V.max(0) + V.min(0)) / 2; e = float(np.abs(V - c).max()); n = len(V); W = np.pad(s.W, ((0, 0), (0, max(0, 4 - s.W.shape[1])))); o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); o[w == 0] = 0; w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); w[:, 0] += 255 - w.sum(1); A = np.zeros((n, 24), np.uint8)
    A[:, 0:6] = np.round((V - c) / e * 32767).astype('<i2').view(np.uint8).reshape(n, 6); mp = max(1e-6, float(s.L.max())); A[:, 6] = np.round(s.L / mp * 255); A[:, 7] = np.round(s.B * 255); A[:, 8:11] = np.round(s.N * 127).astype(np.int8).view(np.uint8); A[:, 12:16] = np.round(s.UV * 65535).astype('<u2').view(np.uint8).reshape(n, 4); A[:, 16:20] = o; A[:, 20:24] = w; assert n < 65536, s.id
    b = A.tobytes() + s.F.astype('<u2').tobytes(); b += b'\0' * (-len(b) % 4)
    HN = s.HN; return dict(id=s.id, c=[round(float(x), 5) for x in c], e=round(e, 6), v=n, i=int(s.F.size), pelo=round(mp, 4), h=[[k, HN.index(q[0]) if q[0] else -1, *[round(float(x) * s.escala, 5) for x in q[1]]] for k, q in s.huesos.items()], **s.datos), b
