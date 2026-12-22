"""Reptiles, anfibios, aves, peces e invertebrados."""
import numpy as np
from escultor import Animal, v3, smooth, mez, ruido, fbm, hexa, esparcir, celdas
from especies import especie, tronco, patas, hebras, par, fijos, bordes
from mamiferos import cuerpo, garras


# ---------- Reptiles ----------
@especie
def caiman():
    a = Animal('caiman', .0115, 9500, 512, .05); a.pelo0 = 0; a.brillo0 = .5; a.datos = dict(pata=.24, reptil=1)
    a.h('raiz', None, 0, .25, -.42); a.h('lomo', 'raiz', 0, .26, 0); a.h('pecho', 'lomo', 0, .26, .32); a.h('cuello', 'pecho', 0, .26, .52); a.h('cabeza', 'cuello', 0, .27, .72); a.h('mandibula', 'cabeza', 0, .235, .76); L = [(0, .25, -.62), (0, .235, -.92), (0, .215, -1.22), (0, .19, -1.52), (0, .165, -1.82), (0, .14, -2.10)]
    for i, c in enumerate(L): a.h(f'cola{i + 1}', 'raiz' if i == 0 else f'cola{i}', *c)
    cuerpo(a, ('lomo', (0, .235, .02), (.225, .150, .44)), ('pecho', (0, .230, .34), (.190, .135, .26)), ('raiz', (0, .235, -.40), (.190, .140, .30))); a.rc('cuello', (0, .245, .46), (0, .262, .72), .135, .115, asp=1.15, k=.08)
    a.cadena([f'cola{i}' for i in range(1, 7)], [(0, .24, -.60), (0, .235, -.92), (0, .215, -1.22), (0, .19, -1.52), (0, .165, -1.82), (0, .14, -2.10), (0, .125, -2.30)], [.140, .112, .092, .074, .056, .038, .014], asp=.72, k=.06)
    a.el('cabeza', (0, .275, .80), (.135, .070, .13), k=.05); a.rc('cabeza', (0, .272, .88), (0, .252, 1.24), .058, .032, asp=1.95, k=.05); a.el('cabeza', (0, .270, 1.245), (.044, .026, .038), k=.02); a.rc('mandibula', (0, .212, .76), (0, .212, 1.215), .046, .0225, asp=2.25, k=.02)
    for g in (1, -1): a.el('cabeza', (.056 * g, .328, .880), (.030, .028, .040), k=.02); a.el('cabeza', (.020 * g, .290, 1.252), (.013, .011, .014), k=.008); a.saca('cabeza', (.022 * g, .302, 1.258), (.005, .005, .006), k=.002); a.el('mandibula', (.09 * g, .222, .78), (.05, .045, .09), k=.03)
    a.saca('cabeza', (0, .2355, 1.10), (.16, .0045, .26), k=.006); a.ojo('cabeza*', (.0690, .3325, .892), .0195, (.86, .30, .40), iris=2.2, rendija=.22, parp=(12, 22, 0))
    r = np.random.default_rng(4)
    for i in range(13):
        z = .86 + i * .030; w = .108 - (z - .86) * .125 + .010 * np.sin(i * 1.3)
        a.cono('cabeza*', (w, .238, z), (w * 1.02, .238 - .021 * (.7 + .5 * r.random()), z), .0062, 'diente', lados=5, seg=2)
        if i % 2: a.cono('mandibula*', (w * .93, .230, z + .014), (w * .97, .252, z + .014), .0058, 'diente', lados=5, seg=2)
    patas(a, ([(.140, .235, .34), (.250, .170, .27), (.275, .060, .37), (.285, .028, .42)], [.066, .046, .034, .028]), ([(.140, .235, -.42), (.265, .185, -.32), (.285, .070, -.46), (.300, .028, -.38)], [.088, .060, .038, .030]))
    for n, x, z in (('d3*', .287, .43), ('t3*', .302, -.37)):
        for d in (-.034, -.011, .011, .034): a.rc(n, (x + d * .6, .024, z), (x + d * 1.5, .011, z + .062 - abs(d) * .7), .0135, .0075, k=.006); a.cono(n, (x + d * 1.5, .012, z + .066 - abs(d) * .7), (x + d * 1.65, .003, z + .092 - abs(d) * .7), .0058, 'una')
    for i in range(20):
        z = -.72 - i * .078; q = 1 if z < -1.30 else 0; h = .050 * (1 - i / 34)
        for g in ((0,) if q else (1, -1)): f = f'cola{min(6, max(1, int((-z - .62) / .30) + 1))}'; y = np.interp(-z, [.6, .92, 1.22, 1.52, 1.82, 2.10, 2.30], [.37, .342, .302, .262, .220, .177, .140]); x = g * .055 * (1 - (-z - .7) / .75); a.lamina(f, [(x, y - .012, z + .032), (x, y - .012, z), (x, y - .012, z - .036)], [(x * 1.1, y + h * .35, z + .010), (x * 1.15, y + h, z - .024), (x * 1.1, y + h * .45, z - .044)], 'cresta', m=1)
    def esc(p):  # placas del lomo: hileras de quillas
        t = smooth(.29, .335, p[:, 1]) * smooth(.48, .42, p[:, 2]) * smooth(-2.0, -1.5, p[:, 2]); fx = np.abs((p[:, 0] / .052 + .5) % 1 - .5) * 2; fz = np.abs((p[:, 2] / .072) % 1 - .5) * 2; return -(t * np.clip(1 - fx * 1.25, 0, 1) * smooth(1., .55, fz) * .017 + smooth(.02, .06, p[:, 2] * 0 + .05) * (ruido(p, 46) - .5) * .004)
    a.arruga = esc

    def pinta(s, p, n, t):
        ne, gr, cl, am = hexa('1b1b17', '3b3a30', 'c9c1a0', '8b8564'); y, z = p[:, 1], p[:, 2]; e, i, _ = bordes(p * v3(1, 1.2, .8), esparcir(p * v3(1, 1.2, .8), .021, 2), .02, .30); c = mez(ne, gr, np.clip(ruido(i[:, None] * v3(1.1, .3, .7), 2.3) * .8 + (fbm(p, 6) - .5) * .8, 0, 1)); ba = smooth(.35, .75, np.sin(z * 17 + 1.2 * np.sin(p[:, 0] * 9)) * .5 + .5 * fbm(p, 8)) * smooth(-.1, .5, 1 - np.abs(n[:, 1])); c = mez(c, am, ba * .42)
        v = np.clip(smooth(-.30, -.85, n[:, 1]) * (np.abs(p[:, 0]) < .24), 0, 1); c = mez(c, cl, v * .9); j = (z > .74) & (y < .238); c = mez(c, am * 1.15, j * .8); c = mez(c, ne, j * smooth(.3, .6, np.sin(z * 58)) * .75); c *= (.42 + .58 * e)[:, None] * (.8 + .4 * fbm(p, 40, 3))[:, None]
        return fijos(c, t, ojo='050505', iris='8d7a2c', parpado='2a2a22', una='2a2720', diente='cfc4a4', cresta='22221c')
    a.pinta = pinta; return a


def vibora(id, largo, radio, n, tris, tex, cab, pinta_, paso):
    """Serpiente: vértebras sueltas (v0 = cuello) que el juego acomoda sobre el rastro; la cabeza mira a +z."""
    a = Animal(id, paso, tris, tex, radio * .5); a.pelo0 = 0; a.brillo0 = .55; a.datos = dict(sierpe=n, seg=round(largo / n, 4), radio=radio); z = lambda i: -largo * i / n; R = lambda i: radio * np.interp(i / n, [0, .10, .35, .62, .85, .97, 1], cab['perfil'])
    a.h('cabeza', None, 0, radio, 0); [a.h(f'v{i}', None, 0, radio, z(i)) for i in range(n)]
    for i in range(n): a.rc(f'v{i}', (0, R(i), z(i)), (0, R(i + 1), z(i + 1)), R(i), R(i + 1), asp=1.12, k=radio * .05)
    w, l, h = cab['w'], cab['l'], cab['h']; y = R(0); a.rc('cabeza', (0, y, 0), (0, y, l * .28), R(0), h * .85, asp=1.1); a.el('cabeza', (0, y + h * .05, l * .36), (w, h, l * .34)); a.rc('cabeza', (0, y, l * .45), (0, y - h * .10, l * .93), h * .82, h * .50, asp=w / h * .74, k=h * .8); a.saca('cabeza', (0, y - h * .22, l * .72), (w * 1.6, h * .05, l * .42), k=h * .05)
    for g in (1, -1): a.el('cabeza', (w * .60 * g, y + h * .62, l * .56), (w * .30, h * .26, l * .16), k=h * .3); a.saca('cabeza', (w * .32 * g, y + h * .18, l * 1.0), (w * .07, h * .10, l * .03), k=h * .05)
    a.ojo('cabeza*', (w * .66, y + h * .42, l * .60), h * cab['ojo'], (.85, .25, .45), iris=2.3, rendija=.25); a.pinta = pinta_; a.lz = l; return a


@especie
def anaconda():
    def pinta(s, p, n, t):
        ve, ne, am, cl = hexa('4d5226', '12130d', 'b08a35', 'b3a777'); z = p[:, 2]; u = np.arctan2(p[:, 0], np.maximum(p[:, 1] - .10, -.2) + .02); q = np.stack([p[:, 0], p[:, 1], z], 1); e, i, _ = bordes(q, esparcir(q, .013, 3), .02, .28); c = mez(ve, ve * .7, ruido(i[:, None] * v3(.9, .4, 1.3), 1.9)); c = mez(c, cl, smooth(-.35, -.85, n[:, 1]) * .85)
        K = .155; m = np.floor(z / K); jz = (ruido(m[:, None] * v3(1, 1.3, .7), 2.7) - .5) * .05; dz = z - (m + .5) * K - jz; ar = smooth(.055, .046, np.sqrt((dz * 1.0) ** 2 + ((np.abs(p[:, 0]) - .042) * .9) ** 2)) * smooth(.12, .15, p[:, 1]); la = np.sqrt((dz - .035) ** 2 + (p[:, 1] - .105) ** 2); c = mez(c, ne, ar * (z < -.05)); la_ = (np.abs(p[:, 0]) > .06) * (z < -.05); c = mez(c, ne, smooth(.036, .030, la) * la_); c = mez(c, am, smooth(.022, .017, la) * la_)
        ca = z > .02; ra = smooth(.013, .008, np.abs(p[:, 1] - .118 - (z - .16) * .10)) * ca * smooth(.21, .15, z); c = mez(c, am, smooth(.018, .012, np.abs(p[:, 1] - .131 - (z - .16) * .10)) * ca * .5 * smooth(.21, .15, z)); c = mez(c, ne, ra); c *= (.45 + .55 * e)[:, None] * (.85 + .3 * fbm(p, 30))[:, None]; return fijos(c, t, ojo='060605', iris='6d5320')
    return vibora('anaconda', 4.6, .105, 26, 8000, 512, dict(perfil=[.60, .74, 1., .98, .60, .26, .10], w=.068, l=.235, h=.052, ojo=.22), pinta, .0085)


@especie
def yarara():
    def pinta(s, p, n, t):
        br, os, cl, bo = hexa('6b5638', '2d2115', 'b9a67e', 'd0c09a'); z = p[:, 2]; e, i, _ = bordes(p, esparcir(p, .0046, 3), .02, .30); c = mez(br, br * .72, ruido(i[:, None] * v3(.9, .4, 1.3), 1.9)); K = .078; f = np.abs((z / K) % 1 - .5) * 2; lado = np.abs(p[:, 0]) / .027; tr = smooth(.10, -.02, f - .30 - .55 * lado); ed = smooth(.16, .0, np.abs(f - .30 - .55 * lado)); alt = smooth(.012, .020, p[:, 1]); cu = z < -.01; c = mez(c, os, tr * alt * cu * .92); c = mez(c, bo, ed * alt * cu * .75); c = mez(c, cl, smooth(-.3, -.8, n[:, 1]) * .85)
        c = mez(c, os, smooth(.0045, .0028, np.abs(p[:, 1] - .024 + (z - .035) * -.10)) * (z > .005) * smooth(.050, .040, z) * .9); c *= (.42 + .58 * e)[:, None] * (.85 + .3 * fbm(p, 90))[:, None]; return fijos(c, t, ojo='050403', iris='a9893c')
    return vibora('yarara', 1.35, .0265, 22, 6500, 512, dict(perfil=[.50, .72, 1., .92, .52, .24, .08], w=.0265, l=.066, h=.0165, ojo=.24), pinta, .0030)


@especie
def iguana():
    a = Animal('iguana', .0046, 7000, 512, .024); a.pelo0 = 0; a.brillo0 = .25; a.datos = dict(pata=.12, reptil=1, trepa=1)
    a.h('raiz', None, 0, .085, -.12); a.h('lomo', 'raiz', 0, .09, -.02); a.h('pecho', 'lomo', 0, .092, .08); a.h('cuello', 'pecho', 0, .100, .14); a.h('cabeza', 'cuello', 0, .115, .20); L = [(0, .08, -.20), (0, .062, -.34), (0, .045, -.48), (0, .032, -.62), (0, .022, -.76)]
    for i, c in enumerate(L): a.h(f'cola{i + 1}', 'raiz' if i == 0 else f'cola{i}', *c)
    cuerpo(a, ('lomo', (0, .082, -.01), (.050, .052, .13)), ('pecho', (0, .084, .085), (.044, .046, .07)), ('raiz', (0, .080, -.12), (.042, .044, .08))); a.rc('cuello', (0, .092, .13), (0, .112, .20), .036, .030, k=.03); a.el('cabeza', (0, .120, .215), (.026, .029, .036), k=.016); a.rc('cabeza', (0, .116, .225), (0, .106, .262), .023, .0125, asp=1.1, k=.012); a.saca('cabeza', (0, .1005, .262), (.03, .0011, .036), k=.0015)
    a.lamina('cabeza', [(0, .098, .235 - .09 * i / 6) for i in range(7)], [(0, .098 - .062 * np.sin(np.pi * (i + .6) / 7), .228 - .085 * i / 6) for i in range(7)], 'papada', m=3); [a.el('cabeza', (.0235 * g, .1015, .208), (.006, .0085, .0085), k=.003, tag='tambor') for g in (1, -1)]; a.ojo('cabeza*', (.0215, .1255, .2275), .0062, (.92, .12, .3), iris=2., parp=(16, 20, 0))
    a.cadena([f'cola{i}' for i in range(1, 6)], [(0, .080, -.18), (0, .062, -.34), (0, .045, -.48), (0, .032, -.62), (0, .022, -.76), (0, .015, -.92)], [.034, .021, .015, .0105, .0070, .0028], k=.02)
    for i in range(34):
        z = .175 - i * .0165; y = np.interp(-z, [-.18, -.10, .02, .14, .22, .34, .46], [.140, .132, .134, .122, .106, .083, .060]); h = .034 * np.exp(-((z - .10) / .13) ** 2) + .009; b = 'cuello' if z > .12 else 'pecho' if z > .05 else 'lomo' if z > -.06 else 'raiz' if z > -.18 else 'cola1' if z > -.33 else 'cola2'; a.cono(b, (0, y - .004, z), (0, y + h, z - h * .75), .0036, 'cresta', lados=4, seg=2)
    patas(a, ([(.034, .082, .085), (.082, .070, .055), (.092, .022, .100), (.095, .008, .118)], [.017, .0125, .0095, .0078]), ([(.032, .078, -.125), (.090, .068, -.085), (.092, .024, -.150), (.098, .008, -.128)], [.026, .017, .0105, .0085]))
    for n, x, z in (('d3*', .096, .120), ('t3*', .100, -.124)):
        for d in (-.011, -.005, .001, .007, .013): a.rc(n, (x + d * .4, .007, z), (x + d * 1.6, .0035, z + (.040 if d > 0 else .030)), .0038, .0020, k=.002); a.cono(n, (x + d * 1.6, .004, z + (.040 if d > 0 else .030)), (x + d * 1.8, .001, z + (.052 if d > 0 else .040)), .0017, 'una', lados=4, seg=2)

    def pinta(s, p, n, t):
        ve, os, am, ne = hexa('5f7a2f', '35471f', 'a59a58', '1a1a12'); z = p[:, 2]; e, i, _ = bordes(p, esparcir(p, .0060, 2), .02, .3); c = mez(ve, os, ruido(i[:, None] * v3(.7, .5, 1.1), 2.1) * .7); c = mez(c, am, np.clip(fbm(p, 12) * 1.6 - .5, 0, 1) * .5); b = smooth(.35, .7, np.sin(z * 52 + p[:, 1] * 30)); c = mez(c, ne, b * smooth(-.16, -.24, z) * .7); c = mez(c, ne, b * .22 * (z < .1)); c = mez(c, am, smooth(-.3, -.8, n[:, 1]) * .5); c *= (.5 + .5 * e)[:, None] * (.85 + .3 * fbm(p, 60))[:, None]
        q = t == 'papada'; c[q] = mez(np.tile(ve, (q.sum(), 1)), np.tile(am, (q.sum(), 1)), fbm(p[q], 40)); return fijos(c, t, ojo='070604', iris='b0702a', parpado='586b30', cresta='6b6a3a', una='1e1b14', tambor='9aa870')
    a.pinta = pinta; return a


@especie
def motelo():
    a = Animal('motelo', .0044, 6500, 512, .02); a.pelo0 = 0; a.brillo0 = .38; a.datos = dict(pata=.09, reptil=1, tortuga=1); K = 'caparazon'
    tronco(a, hc=.10, hp=.10, zc=.10, zp=-.10, cuello=(0, .085, .155), cabeza=(0, .112, .215), cola=[(0, .06, -.19)])
    a.el('lomo', (0, .066, 0), (.142, .130, .210), k=.03, tag=K, piso=.052); a.el('lomo', (0, .054, 0), (.130, .024, .195), k=.02, tag=K); a.saca('lomo', (0, .050, .235), (.075, .038, .06), k=.02); a.saca('lomo', (0, .048, -.225), (.06, .03, .04), k=.02)
    a.rc('cuello', (0, .068, .12), (0, .108, .205), .032, .025, k=.012); a.el('cabeza', (0, .116, .228), (.025, .023, .036), k=.012); a.rc('cabeza', (0, .112, .24), (0, .106, .264), .019, .012, k=.010); a.saca('cabeza', (0, .0995, .262), (.03, .0011, .030), k=.0015); a.ojo('cabeza*', (.0215, .1200, .2420), .0058, (.90, .18, .4), parp=(12, 18, 0)); a.rc('cola1', (0, .062, -.175), (0, .040, -.225), .014, .006, k=.01)
    patas(a, ([(.085, .070, .12), (.112, .055, .135), (.112, .030, .150), (.112, .020, .156)], [.030, .029, .027, .026]), ([(.078, .066, -.12), (.105, .050, -.135), (.105, .030, -.145), (.105, .020, -.143)], [.032, .031, .029, .028])); garras(a, 'd3*', .112, .012, .176, (-.018, -.009, 0, .009, .018), .0045, .014); garras(a, 't3*', .105, .012, -.118, (-.016, -.005, .005, .016), .0045, .014)
    C = [(0, .20, .155), (0, .215, .075), (0, .215, -.010), (0, .21, -.095), (0, .16, -.170)] + [(g * x, y, z) for g in (1, -1) for x, y, z in ((.105, .135, .120), (.118, .145, .035), (.118, .145, -.050), (.100, .135, -.130))]; B = [(g * (.150 * np.sin(f) + .002), .066, .220 * np.cos(f)) for g in (1, -1) for f in np.linspace(.12, 3.02, 12)]; S = np.array(C + B, float)
    def cel(p): d, i = celdas(p * v3(1, .85, 1), S * v3(1, .85, 1)); return (d[:, 1] - d[:, 0]), i[:, 0], d[:, 0]
    def ar(p): e, i, d = cel(p); m = smooth(.045, .06, p[:, 1]) * (np.linalg.norm(p * v3(1, 0, .68), axis=1) > .05 * 0); return m * (smooth(.010, .0, e) * .0050 - smooth(.05, .0, d) * (i < 13) * .006)
    a.arruga = ar

    def pinta(s, p, n, t):
        ne, br, am, na = hexa('1f1812', '4b3521', 'b5852f', 'c46a1f'); k = t == K; e, i, d = cel(p); an = np.sin(e * 620 + fbm(p, 40) * 3) * .5 + .5; ce = np.where(i < 13, smooth(.034, .016, d), smooth(.018, .008, d)); c = mez(br, ne, np.clip(smooth(.0, .035, e) * .3 + an * .45 + fbm(p, 30) * .4, 0, 1)); c = mez(c, am, ce * (.75 + .25 * fbm(p, 70))); c = mez(c, ne * .6, smooth(.0045, .001, e) * .9); c = mez(c, am * .8, smooth(-.4, -.8, n[:, 1]) * .6)
        q = ~k; f, j, _ = bordes(p, esparcir(p[q], .0085, 3), .02, .30); w = ruido(j[:, None] * v3(1.7, .6, .9), 1.7); h = mez(ne * 1.8, br, w); big = (w > .60) * (n[:, 2] > -.4); h = mez(h, am, big * .85 * (p[:, 1] < .08)); h = mez(h, am, (p[:, 2] > .20) * smooth(.35, .55, w) * .9); h *= (.45 + .55 * f)[:, None]; c[q] = h[q]; c *= (.85 + .3 * fbm(p, 90))[:, None]; return fijos(c, t, ojo='050403', parpado='3a2b1c', una='8d7a5b')
    a.pinta = pinta; return a


@especie
def rana():
    a = Animal('rana', .0048, 4500, 256, .03, escala=.1); a.pelo0 = 0; a.brillo0 = .9; a.datos = dict(pata=.016, salta=1, rel=.004)
    tronco(a, hc=.13, hp=.10, zc=.06, zp=-.12, cuello=(0, .15, .10), cabeza=(0, .165, .14)); cuerpo(a, ('lomo', (0, .115, -.02), (.080, .068, .13)), ('raiz', (0, .100, -.11), (.062, .050, .07)), ('cabeza', (0, .150, .135), (.074, .050, .080)))
    a.saca('cabeza', (0, .1380, .20), (.09, .002, .07), k=.002)
    for g in (1, -1): a.el('cabeza', (.050 * g, .183, .140), (.024, .024, .026), k=.012)
    a.ojo('cabeza*', (.0575, .1870, .1440), .0215, (.85, .25, .35)); patas(a, ([(.060, .105, .05), (.110, .070, .015), (.105, .020, .080), (.110, .010, .100)], [.021, .016, .012, .010]), ([(.045, .090, -.13), (.125, .080, .010), (.080, .035, -.140), (.110, .010, -.020)], [.030, .026, .015, .011]))
    for n, x, z in (('d3*', .112, .105), ('t3*', .112, -.015)):
        for d in (-.022, -.007, .009, .024): a.rc(n, (x, .010, z), (x + d * 1.6, .007, z + .050 - abs(d) * .4), .0060, .0045, k=.004); a.el(n, (x + d * 1.7, .007, z + .055 - abs(d) * .4), (.0085, .0045, .0085), k=.003)

    def pinta(s, p, n, t):
        ne, am, az = hexa('0c0c10', 'e0a315', '2f66c8'); f = fbm(p * v3(1.5, 1, .55), 9, 3, 2); c = mez(ne, am, smooth(.50, .54, np.abs(np.sin(p[:, 0] * 34 + f * 5)) * .6 + f * .35) * (p[:, 1] > .075)); l = np.char.startswith(t.astype(str), 'piel') & ((np.abs(p[:, 0]) > .082) | (p[:, 1] < .06)); c[l] = mez(np.tile(az, (l.sum(), 1)), np.tile(ne, (l.sum(), 1)), smooth(.52, .60, ruido(p[l], 38))); return fijos(c, t, ojo='050506')
    a.pinta = pinta; return a


# ---------- Peces ----------
def aletas(a, *L):
    for h, A, B in L: a.lamina(h, A, B, 'aleta', m=3)


@especie
def pirana():
    a = Animal('pirana', .0036, 4500, 256, .02); a.pelo0 = 0; a.brillo0 = .72; a.datos = dict(nada='h', rel=.010)
    a.h('raiz', None, 0, 0, 0); a.h('cabeza', 'raiz', 0, 0, .06); a.h('mandibula', 'cabeza', 0, -.018, .075); a.h('cola1', 'raiz', 0, 0, -.06); a.h('cola2', 'cola1', 0, 0, -.115)
    cuerpo(a, ('raiz', (0, .002, .0), (.022, .074, .098)), ('cabeza', (0, -.004, .070), (.021, .048, .046))); a.rc('cola1', (0, .004, -.07), (0, .004, -.125), .030, .012, asp=.5, k=.03); a.rc('mandibula', (0, -.034, .070), (0, -.022, .112), .018, .012, asp=1.1, k=.012); a.saca('cabeza', (0, -.010, .112), (.03, .0014, .030), (-18, 0, 0), k=.002)
    a.ojo('cabeza*', (.0165, .010, .088), .0105, (.98, .05, .2), iris=2.7)
    for i in range(6): x = .013 - i * .0014; z = .092 + i * .0042; a.cono('mandibula*', (x, -.0155 + i * .0012, z), (x, -.0075 + i * .0012, z), .0019, 'diente', lados=4, seg=2)
    aletas(a, ('raiz', [(0, .070 - .010 * i / 6, .010 - .075 * i / 6) for i in range(7)], [(0, .118 - .045 * i / 6, -.012 - .080 * i / 6) for i in range(7)]), ('raiz', [(0, -.062 + .042 * i / 6, -.015 - .075 * i / 6) for i in range(7)], [(0, -.105 + .060 * i / 6, -.040 - .070 * i / 6) for i in range(7)]), ('cola2', [(0, .014 - .024 * i / 8, -.125) for i in range(9)], [(0, .075 - .142 * i / 8, -.205 + .040 * np.sin(np.pi * i / 8)) for i in range(9)]), ('raiz*', [(.020, -.022 - .014 * i / 4, .040) for i in range(5)], [(.042, -.020 - .045 * i / 4, -.006 + .004 * i) for i in range(5)]))

    def pinta(s, p, n, t):
        gr, pl, ro, ne = hexa('48535a', 'a9b0ae', 'b5281a', '15171a'); e, i, _ = bordes(p, esparcir(p, .0055, 2), .0, .3); y = p[:, 1]; c = mez(gr, pl, np.clip(smooth(.05, -.01, y) * .8 + ruido(i[:, None] * v3(.8, .3, 1.7), 2.2) * .5 - .1, 0, 1)); c = mez(c, ro, smooth(.0, -.030, y + p[:, 2] * -.18) * .92); c = mez(c, ne, smooth(.62, .70, ruido(p, 85, 4)) * smooth(-.02, .03, y) * .6); c *= (.6 + .4 * e)[:, None]; q = t == 'aleta'; c[q] = mez(np.tile(ne * 1.5, (q.sum(), 1)), np.tile(ro, (q.sum(), 1)), (y[q] < 0).astype(float)); return fijos(c, t, ojo='070404', iris='a5200f', diente='e5dfcd')
    a.pinta = pinta; return a


@especie
def paiche():
    a = Animal('paiche', .0115, 5500, 512, .06); a.pelo0 = 0; a.brillo0 = .68; a.datos = dict(nada='h')
    a.h('raiz', None, 0, 0, 0); a.h('pecho', 'raiz', 0, 0, .40); a.h('cabeza', 'pecho', 0, .01, .72); a.h('cola1', 'raiz', 0, 0, -.35); a.h('cola2', 'cola1', 0, 0, -.68); a.h('cola3', 'cola2', 0, 0, -.98)
    cuerpo(a, ('pecho', (0, 0, .35), (.135, .165, .45)), ('raiz', (0, 0, -.12), (.135, .170, .55))); a.cadena(['cola1', 'cola2', 'cola3'], [(0, 0, -.35), (0, 0, -.68), (0, 0, -.98), (0, 0, -1.12)], [.135, .100, .062, .045], asp=.62, k=.08); a.el('cabeza', (0, .005, .80), (.098, .088, .18), k=.06); a.rc('cabeza', (0, .015, .86), (0, .022, 1.04), .062, .035, asp=1.5, k=.05); a.saca('cabeza', (0, .035, 1.05), (.10, .004, .08), (30, 0, 0), k=.006); a.ojo('cabeza*', (.0845, .040, .925), .0130, (.95, .2, .2), iris=2.)
    aletas(a, ('cola2', [(0, .125 - .075 * i / 8, -.40 - .62 * i / 8) for i in range(9)], [(0, .125 - .075 * i / 8 + .095 * np.sin(np.pi * (i + 1) / 10), -.47 - .64 * i / 8) for i in range(9)]), ('cola2', [(0, -.130 + .080 * i / 8, -.46 - .56 * i / 8) for i in range(9)], [(0, -.130 + .080 * i / 8 - .095 * np.sin(np.pi * (i + 1) / 10), -.53 - .58 * i / 8) for i in range(9)]), ('cola3', [(0, .045 - .09 * i / 8, -1.10) for i in range(9)], [(0, .115 * np.cos(np.pi * i / 8), -1.16 - .13 * np.sin(np.pi * i / 8)) for i in range(9)]), ('pecho*', [(.10, -.10 - .012 * i, .56 - .012 * i) for i in range(5)], [(.20, -.18 - .012 * i, .44 - .045 * i) for i in range(5)]))

    def pinta(s, p, n, t):
        gr, os, ro, cl = hexa('5d6660', '262b29', 'a3281c', '9ba194'); z = p[:, 2]; e, i, d = bordes(p * v3(1, 1, .8), esparcir(p[z < .62] * v3(1, 1, .8), .040, 2), .0, .22); c = mez(gr, cl, np.clip(smooth(.05, -.12, p[:, 1]) * .8 + ruido(i[:, None] * v3(.8, .3, 1.7), 2.2) * .4, 0, 1)); w = ruido(i[:, None] * v3(1.9, .7, .4), 3.3); c = mez(c, ro, smooth(-.05, -.75, z + (w - .5) * .35) * smooth(.012, .022, d) * .95); c = mez(c, os, smooth(.62, .70, z) * .65); c *= np.where(z > .64, .75 + .35 * fbm(p, 22), .38 + .62 * e)[:, None]
        q = t == 'aleta'; c[q] = mez(np.tile(os, (q.sum(), 1)), np.tile(ro, (q.sum(), 1)), smooth(.45, .6, ruido(p[q], 28))); return fijos(c, t, ojo='080807', iris='7a6a40')
    a.pinta = pinta; return a


@especie
def raya():
    a = Animal('raya', .0062, 5000, 512, .03); a.pelo0 = 0; a.brillo0 = .7; a.datos = dict(nada='r')
    a.h('raiz', None, 0, .02, 0); a.h('ala1*', 'raiz', .10, .02, 0); a.h('ala2*', 'ala1*', .19, .015, 0); [a.h(f'cola{i + 1}', 'raiz' if i == 0 else f'cola{i}', 0, .02, -.20 - .10 * i) for i in range(4)]
    a.el('raiz', (0, .022, 0), (.125, .042, .20), k=.03); a.el('ala1*', (.125, .014, 0), (.085, .020, .19), k=.03); a.el('ala2*', (.195, .010, 0), (.065, .009, .15), k=.02); a.el('raiz', (0, .012, .02), (.24, .010, .235), k=.02); a.cadena([f'cola{i + 1}' for i in range(4)], [(0, .022, -.19), (0, .022, -.30), (0, .020, -.40), (0, .018, -.50), (0, .018, -.60)], [.026, .017, .012, .008, .003], k=.02); a.cono('cola2', (0, .036, -.33), (0, .046, -.40), .006, 'diente'); a.el('raiz*', (.042, .058, .085), (.018, .017, .022), k=.012); a.ojo('raiz*', (.0500, .0640, .0890), .0098, (.75, .45, .4), iris=2.2)

    def pinta(s, p, n, t):
        br, os, na, cl = hexa('4e3d2a', '1e1610', 'c9822f', 'cbbfa6'); q = p * v3(1, 0, 1); S = esparcir(q, .050, 4); d, i = celdas(q, S); R = .013 * (.75 + .5 * ruido(i[:, :1] * v3(1, .3, .8), 2.2)); c = mez(br, os, np.clip(fbm(p, 26) * 1.3 - .3, 0, 1)); up = smooth(-.1, .2, n[:, 1]); c = mez(c, os * .6, smooth(R * 1.45, R * 1.2, d[:, 0]) * up); c = mez(c, na, smooth(R, R * .8, d[:, 0]) * up * .95); c = mez(c, os, smooth(R * .45, R * .3, d[:, 0]) * up * .5); c = mez(c, cl, 1 - up); return fijos(c, t, ojo='070605', iris='b5903a', diente='c8bd9f')
    a.pinta = pinta; return a


# ---------- Aves ----------
def ave(id, pinta_, *, L, cuello, pico, ala, cola, pata, cuerpo_=(1., 1.), paso=.0042, tris=6000, copete=0, datos=None):
    """Ave con las alas abiertas; el juego las pliega al posarse. L = largo del cuerpo; medidas en unidades de L."""
    a = Animal(id, paso, tris, 512, L * .12); a.pelo0 = 0; a.brillo0 = .12; h = pata['alto']; w, g_ = cuerpo_; a.datos = dict(pata=h, vuela=1, rel=.010, **(datos or {})); y = h + L * .30
    a.h('raiz', None, 0, y, 0); a.h('cuello', 'raiz', 0, y + L * .14, L * .30); C = [v3(0, y + L * b, L * c) for b, c in cuello]; n = len(C)
    for i in range(1, n - 1): a.h(f'cuello{i}', 'cuello' if i == 1 else f'cuello{i - 1}', *C[i])
    uc = f'cuello{n - 2}' if n > 2 else 'cuello'; a.h('cabeza', uc, *C[-1]); a.h('cola', 'raiz', 0, y - L * .14, -L * .36)
    a.el('raiz', (0, y, 0), (L * .20 * w, L * .215 * g_, L * .46), (-24, 0, 0)); a.el('raiz', (0, y + L * .06, L * .17), (L * .185 * w, L * .20 * g_, L * .24)); r0 = L * pico['cuello0']; r1 = L * pico['cuello1']
    a.cadena(['cuello'] + [f'cuello{i}' for i in range(1, n - 1)] + ['cabeza'], C, list(np.linspace(r0, r1, n)), k=min(L * .10, r1 * .75)); R = L * pico['r']; hc = C[-1] + v3(0, R * .15, R * .3); a.el('cabeza', hc, (R * .86, R * .95, R * 1.12), k=L * .06)
    b0 = hc + v3(0, -R * .05, R * .85); pl, ph, pw, cu = L * pico['l'], L * pico['h'], L * pico['w'], pico['curva']; N = 7; S = [(t, b0 + v3(0, -cu * pl * t * t, pl * t)) for t in np.linspace(0, 1, N)]
    for sup in (1, 0):  # mitad de arriba y de abajo del pico
        V, F, M = [], [], 8; le = 1. if sup else pico.get('abajo', .92)
        for t, c in S:
            e = (1 - t ** pico.get('pun', 2.2)) + .04; c = c.copy(); c[2] = b0[2] + (c[2] - b0[2]) * le; 
            if not sup: c[1] = b0[1] - cu * pl * t * t * .75
            for j in range(M): f = np.pi * j / (M - 1); V.append(c + v3(np.cos(f) * pw * .5 * e, np.sin(f) * (ph * .58 if sup else -ph * .40) * e, 0))
        for i in range(N - 1): F += [[i * M + j, i * M + (j + 1) % M, (i + 1) * M + (j + 1) % M, (i + 1) * M + j] for j in range(M)]
        a.pieza(V, F if sup else [f[::-1] for f in F], 'cabeza', 'pico' if sup else 'pico2', 0, .5)
    a.ojo('cabeza*', hc + v3(R * .72, R * .18, R * .42), R * pico.get('ojo', .20), (.93, .1, .3), iris=pico.get('iris', 1.6))
    # alas: hombro, codo, muñeca
    s0, s1, s2, s3 = [v3(L * x, y + L * .17 + L * yy, L * z) for x, yy, z in ((.14, 0, .17), (.14 + ala['a'] * .34, .03, .10), (.14 + ala['a'] * .62, .03, .20), (.14 + ala['a'], 0, .02))]; a.h('ala1*', 'raiz', *s0); a.h('ala2*', 'ala1*', *s1); a.h('ala3*', 'ala2*', *s2)
    a.rc('ala1*', s0, s1, L * .060, L * .042, k=L * .05, tag='ala'); a.rc('ala2*', s1, s2, L * .040, L * .030, k=L * .02, tag='ala'); a.rc('ala3*', s2, s2 + (s3 - s2) * .45, L * .028, L * .012, k=L * .02, tag='ala'); cu_ = L * ala['c']; up = (0, 1, 0)
    for i in range(4): t = (i + .5) / 4; q = s0 + (s1 - s0) * t; a.pluma('ala1*', q + v3(0, -L * .015 - i * 1e-4, 0), q + v3(L * .02, -L * .03, -cu_ * .95), L * ala['a'] * .17, up, 'pl2')
    for i in range(8): t = (i + .5) / 8; q = s1 + (s2 - s1) * t; a.pluma('ala2*', q + v3(0, -L * .012 - i * 1e-4, 0), q + v3(L * .04 * t, -L * .02, -cu_ * (1 + .05 * t)), L * ala['a'] * .115, up, 'pl2')
    for i in range(9): t = i / 8; q = s2 + (s3 - s2) * (.05 + .45 * t); f = np.radians(6 + 74 * t ** 1.15); l = cu_ * (1.02 + .50 * np.sin(np.pi * min(1, .25 + t * .75))); a.pluma('ala3*', q + v3(0, -i * 1.5e-4, 0), q + v3(np.sin(f) * l, 0, -np.cos(f) * l), L * ala['a'] * .105, up, 'pl1')
    for i in range(9): t = (i + .5) / 9; q = s0 + (s1 - s0) * min(1, t * 1.9) if t < .52 else s1 + (s2 - s1) * (t - .52) / .48; a.pluma('ala1*' if t < .52 else 'ala2*', q + v3(0, L * .022, L * .03), q + v3(0, L * .006, -cu_ * .52), L * ala['a'] * .115, up, 'cob')
    for i in range(cola['n']): q = (i / (cola['n'] - 1) - .5) * 2; f = np.radians(cola['abre'] * q); l = L * cola['l'] * (1 - abs(q) * cola['esc']); o = v3(0, y - L * .14, -L * .30); a.pluma('cola', o + v3(q * L * .05, -abs(q) * L * .012 + L * .02, 0), o + v3(np.sin(f) * l, -l * cola['cae'], -np.cos(f) * l), L * cola['w'], up, 'pcola')
    px = L * .085; a.h('t1*', 'raiz', px, y - L * .16, -L * .06); a.h('t2*', 't1*', px, h * .52 + L * .02, -L * .04 - h * .10); a.h('t3*', 't2*', px, L * .012, 0); a.rc('t1*', (px, y - L * .12, -L * .04), (px, h * .55 + L * .02, -L * .04 - h * .09), L * pata['muslo'], L * pata['r'] * 1.5, k=L * .05); a.rc('t2*', (px, h * .55 + L * .02, -L * .04 - h * .10), (px, L * .02, 0), L * pata['r'], L * pata['r'], k=L * .01, tag='pata')
    for f in pata['dedos']: d = v3(np.sin(np.radians(f)), 0, np.cos(np.radians(f))); o = v3(px, L * pata['r'] * .9, 0); l = L * pata['dedo'] * (.7 if abs(f) > 100 else 1); a.rc('t3*', o, o + d * l, L * pata['r'] * .9, L * pata['r'] * .6, k=L * .01, tag='pata'); a.cono('t3*', o + d * l * .96, o + d * l * 1.32 - v3(0, L * pata['r'] * .8, 0), L * pata['r'] * .6, 'una', lados=5)
    for i in range(copete): q = i / max(1, copete - 1) - .5; a.pluma('cabeza', hc + v3(q * R * .9, R * .75, -R * .35), hc + v3(q * R * 2.2, R * 1.7, -R * 1.9), R * .42, (0, 1, 1), 'copete')
    a.y0, a.L0 = y, L; a.pinta = pinta_; return a


barbas = lambda p, f=150: (.78 + .44 * (np.sin(p[:, 2] * f + fbm(p, 60) * 6) * .5 + .5) * .5 + .22 * fbm(p, 220))[:, None]


def loro(id, col):
    def pinta(s, p, n, t):
        cu, co, p2, p1, qa, qb, vi = hexa(*col); y, z = p[:, 1], p[:, 2]; L = s.L0; c = np.tile(cu, (len(p), 1)); e, i, _ = bordes(p, esparcir(p, .012, 3), .0, .35); c *= (.72 + .28 * e)[:, None]; c = mez(c, vi, smooth(s.y0 - L * .02, s.y0 - L * .10, y) * (z < L * .30)) if col[6] != col[0] else c
        ca = par(p, L * .075, s.y0 + L * .425, L * .47); c = mez(c, hexa('e6dfd2')[0], smooth(L * .125, L * .105, ca) * smooth(.3, .6, np.abs(n[:, 0])) * (t == 'piel')); lin = smooth(.6, .9, np.sin(y * 640)) * .5; c = mez(c, cu * .4, lin * smooth(L * .115, L * .095, ca) * (t == 'piel') * smooth(.3, .6, np.abs(n[:, 0])))
        for k, v in (('ala', cu), ('cob', co), ('pl2', p2), ('pl1', p1)): q = t == k; c[q] = v * barbas(p[q])
        q = t == 'cob'; c[q] = (mez(co, p2, smooth(L * .02, -L * .10, z[q])) if q.any() else 0) * barbas(p[q]); q = np.isin(t, ('pl1', 'pl2')); c[q] = mez(c[q], np.tile(qb, (q.sum(), 1)), (n[q, 1] < 0) * .75); q = t == 'pcola'; c[q] = mez(np.tile(qa, (q.sum(), 1)), np.tile(p1, (q.sum(), 1)), smooth(-L * .9, -L * 1.5, z[q])) * barbas(p[q])
        return fijos(c, t, ojo='060505', iris='d8cf9a', pico='d9cdb4' if id == 'guacamayo' else '1b1a1a', pico2='161413', pata='3a3634', una='17130f')
    return ave(id, pinta, L=.36, cuello=[(.16, .20), (.30, .30), (.42, .37)], pico=dict(cuello0=.175, cuello1=.140, r=.155, l=.205, h=.235, w=.14, curva=1.0, pun=2.4, abajo=.50, ojo=.17, iris=2.2), ala=dict(a=1.35, c=.50), cola=dict(n=9, l=1.40, w=.085, abre=9, esc=.55, cae=.12), pata=dict(alto=.055, r=.022, muslo=.07, dedo=.11, dedos=(18, -18, 160, -160)), datos=dict(posa=1))


@especie
def guacamayo(): return loro('guacamayo', ('a8140f', 'a8140f', 'c98d12', '1b3f9c', 'a8140f', '8f1a12', 'a8140f'))


@especie
def guacamayoazul(): return loro('guacamayoazul', ('1763ad', '1763ad', '1558a5', '153f8f', '1558a5', 'c9930f', 'd99e12'))


@especie
def tucan():
    def pinta(s, p, n, t):
        ne, bl, am, ro, az = hexa('0d0d10', 'e9e3d2', 'd9a514', 'a5180f', '3b86c4'); L = s.L0; y, z = p[:, 1], p[:, 2]; c = np.tile(ne, (len(p), 1)); q = t == 'piel'; g = smooth(L * .20, L * .26, z) * smooth(s.y0 + L * .46, s.y0 + L * .41, y) * smooth(s.y0 - L * .06, s.y0 + L * .02, y); c = mez(c, bl, g * q); c = mez(c, ro, smooth(L * .05, L * .025, np.abs(y - s.y0 + L * .02)) * smooth(L * .16, L * .22, z) * q * .9); c = mez(c, ro, smooth(L * .05, 0, np.linalg.norm((p - v3(0, s.y0 - L * .16, -L * .30)) * v3(.6, 1, 1), axis=1) - L * .06) * q * (n[:, 1] < .1))
        c = mez(c, az, smooth(L * .062, L * .050, par(p, L * .10, s.y0 + L * .475, L * .43)) * q); w = np.char.startswith(t.astype(str), 'p') & ~q; c[w] = ne * 1.4 * barbas(p[w]); c *= (.85 + .3 * fbm(p, 120))[:, None]
        for k in ('pico', 'pico2'): q = t == k; zz = (z[q] - L * .52) / (L * .62); b = np.tile(hexa('3a1510')[0], (q.sum(), 1)); b = mez(b, np.tile(am, (q.sum(), 1)), smooth(.40, .75, n[q, 1]) if k == 'pico' else 0 * zz); b = mez(b, np.tile(hexa('4d8fb8')[0], (q.sum(), 1)), smooth(-.2, -.6, n[q, 1]) * .8 if k == 'pico2' else 0 * zz); b = mez(b, np.tile(am, (q.sum(), 1)), smooth(.09, .05, zz)); b = mez(b, np.tile(ne, (q.sum(), 1)), smooth(.03, .015, np.abs(zz - .10))); c[q] = b
        return fijos(c, t, ojo='050505', iris='7a5a28', pata='54779a', una='1a1714')
    return ave('tucan', pinta, L=.27, cuello=[(.16, .20), (.32, .31), (.44, .37)], pico=dict(cuello0=.18, cuello1=.14, r=.155, l=.68, h=.235, w=.15, curva=.17, pun=2.8, abajo=.95, ojo=.17, iris=1.9), ala=dict(a=1.05, c=.52), cola=dict(n=8, l=.68, w=.13, abre=10, esc=.12, cae=.05), pata=dict(alto=.05, r=.024, muslo=.075, dedo=.13, dedos=(18, -18, 160, -160)), datos=dict(posa=1), paso=.0034)


@especie
def garza():
    def pinta(s, p, n, t):
        bl = hexa('e6e4dc')[0]; c = np.tile(bl, (len(p), 1)); w = np.isin(t, ('pl1', 'pl2', 'cob', 'pcola')); c[w] *= (.86 + .14 * barbas(p[w])); e, i, _ = bordes(p, esparcir(p, .022, 3), .0, .4); c *= (.88 + .12 * e)[:, None]; return fijos(c, t, ojo='050505', iris='d8c040', pico='c98f1c', pico2='b57d18', pata='16161a', una='101012')
    return ave('garza', pinta, L=.42, cuello=[(.12, .30), (.30, .52), (.62, .46), (.92, .42), (1.20, .50), (1.34, .62)], pico=dict(cuello0=.10, cuello1=.045, r=.085, l=.30, h=.055, w=.045, curva=.02, pun=1.3, abajo=.98, ojo=.17, iris=2.2), ala=dict(a=1.75, c=.62), cola=dict(n=6, l=.42, w=.12, abre=12, esc=.1, cae=.12), pata=dict(alto=.44, r=.014, muslo=.055, dedo=.20, dedos=(0, 38, -38, 180)), paso=.0052, tris=6500, datos=dict(vadea=1))


@especie
def arpia():
    def pinta(s, p, n, t):
        gr, os, bl, ne = hexa('8d8d89', '2b2c2e', 'd9d5ca', '111113'); L = s.L0; y, z = p[:, 1], p[:, 2]; c = np.tile(bl, (len(p), 1)); q = t == 'piel'; e, i, _ = bordes(p, esparcir(p, .020, 3), .0, .4); c = mez(c, os, smooth(-.15, .35, n[:, 1] - n[:, 2] * .5) * q); c = mez(c, ne, smooth(s.y0 + L * .16, s.y0 + L * .22, y) * smooth(s.y0 + L * .36, s.y0 + L * .31, y) * q); c = mez(c, gr, smooth(s.y0 + L * .33, s.y0 + L * .37, y) * q); c *= (.72 + .28 * e)[:, None]
        for k in ('ala', 'cob', 'pl2', 'pl1', 'pcola', 'copete'):
            q = t == k; b = smooth(.25, .6, np.sin(z[q] * 62 + np.abs(p[q, 0]) * 30)) if k in ('pl1', 'pl2', 'pcola') else np.zeros(q.sum()); c[q] = mez(np.tile(gr if b.any() else os * 1.3, (q.sum(), 1)), np.tile(os, (q.sum(), 1)), b) * barbas(p[q])
        return fijos(c, t, ojo='050505', iris='6a5230', pico='1c1c1e', pico2='1c1c1e', pata='c2a238', una='141212')
    return ave('arpia', pinta, L=.56, cuello=[(.14, .24), (.27, .34), (.38, .38)], pico=dict(cuello0=.18, cuello1=.13, r=.135, l=.15, h=.15, w=.085, curva=.75, pun=1.7, abajo=.6, ojo=.18, iris=2.1), ala=dict(a=1.55, c=.62), cola=dict(n=9, l=.78, w=.14, abre=14, esc=.1, cae=.08), pata=dict(alto=.17, r=.030, muslo=.10, dedo=.14, dedos=(0, 42, -42, 180)), paso=.0066, tris=6500, copete=5, datos=dict(posa=1))


@especie
def paujil():
    def pinta(s, p, n, t):
        ne, ca, ro = hexa('0f0f14', '5a2a17', 'a3200f'); L = s.L0; c = np.tile(ne, (len(p), 1)); e, i, _ = bordes(p, esparcir(p, .016, 3), .0, .4); q = t == 'piel'; c = mez(c, ca, smooth(s.y0 - L * .10, s.y0 - L * .18, p[:, 1]) * (p[:, 2] < 0) * q); c *= (.7 + .3 * e)[:, None]; w = np.isin(t, ('ala', 'pl1', 'pl2', 'cob', 'pcola', 'copete')); c[w] = ne * 1.35 * barbas(p[w]); w = t == 'pcola'; c[w] = mez(c[w], np.tile(hexa('d8d2c4')[0], (w.sum(), 1)), smooth(-L * 1.00, -L * 1.03, p[w, 2])); return fijos(c, t, ojo='050505', iris='7a2a18', pico='b3221a', pico2='a01c14', pata='9a2a1c', una='3a2a24')
    return ave('paujil', pinta, L=.42, cuello=[(.14, .28), (.36, .42), (.58, .44), (.72, .48)], pico=dict(cuello0=.15, cuello1=.075, r=.105, l=.14, h=.15, w=.075, curva=.55, pun=1.8, abajo=.8, ojo=.17, iris=1.7), ala=dict(a=1.0, c=.55), cola=dict(n=9, l=.72, w=.14, abre=12, esc=.08, cae=.06), pata=dict(alto=.24, r=.022, muslo=.085, dedo=.13, dedos=(0, 38, -38, 180)), cuerpo_=(1.12, 1.12), paso=.0050, tris=6500, copete=6, datos=dict(camina=1))


# ---------- Invertebrados ----------
@especie
def tarantula():
    a = Animal('tarantula', .0052, 7000, 256, .022, escala=.25); a.pelo0 = .020; a.datos = dict(pata=.02, arana=1); a.h('raiz', None, 0, .11, 0); a.h('abdomen', 'raiz', 0, .115, -.06); a.el('raiz', (0, .115, .045), (.075, .042, .088), pelo=.012); a.el('abdomen', (0, .130, -.150), (.092, .080, .112), pelo=.030); a.rc('raiz*', (.028, .105, .125), (.026, .080, .165), .026, .017, k=.012); a.cono('raiz*', (.026, .078, .165), (.022, .038, .168), .008, 'una', curva=(0, 0, .01))
    for i, (f, l) in enumerate(((28, 1.05), (66, .92), (108, .92), (150, 1.10))):
        d = v3(np.sin(np.radians(f)), 0, np.cos(np.radians(f))); o = v3(0, .110, .045) + d * v3(.062, 0, .070); k = o + d * .165 * l + v3(0, .110, 0); t = o + d * .345 * l + v3(0, -.035, 0); e = o + d * .455 * l + v3(0, -.103, 0); a.h(f'p{i}a*', 'raiz', *o); a.h(f'p{i}b*', f'p{i}a*', *k); a.h(f'p{i}c*', f'p{i}b*', *t); a.rc(f'p{i}a*', o, k, .0185, .0165, k=.012); a.rc(f'p{i}b*', k, t, .0155, .0125, k=.004); a.rc(f'p{i}c*', t, e, .0125, .0085, k=.004)
    o = v3(.030, .105, .120); a.rc('raiz*', o, o + v3(.035, .055, .070), .013, .012, k=.008); a.rc('raiz*', o + v3(.035, .055, .070), o + v3(.045, -.070, .150), .012, .008, k=.004); a.bola('raiz', (.006, .158, .080), .006, 'ojo'); a.bola('raiz', (-.006, .158, .080), .006, 'ojo', hacia=(-1, 0, 0))

    def pinta(s, p, n, t):
        br, os = hexa('4a3120', '1c120c'); c = mez(br, os, np.clip(fbm(p, 24) * 1.5 - .35, 0, 1)); c *= hebras(p * v3(1, 1, 1), 180, .5); return fijos(c, t, ojo='050404', una='120c0a')
    a.pinta = pinta; return a


@especie
def morpho():
    a = Animal('morpho', .0032, 1500, 256, .008, escala=.5); a.pelo0 = 0; a.datos = dict(mariposa=1); a.h('raiz', None, 0, 0, 0); a.h('ala*', 'raiz', .006, .004, 0); a.rc('raiz', (0, 0, .030), (0, 0, -.045), .0085, .0055, k=.006); a.el('raiz', (0, .001, .038), (.007, .007, .007)); a.cono('raiz*', (.002, .004, .042), (.020, .016, .085), .0009, 'ojo', lados=3)
    f = [np.array(q, float) for q in ([(0, .030), (.045, .062), (.100, .078), (.135, .066), (.128, .035), (.112, .008), (.080, -.004), (.040, -.006), (0, -.002)], [(0, .004), (.050, .002), (.088, -.004), (.108, -.030), (.098, -.066), (.070, -.092), (.040, -.092), (.016, -.066), (0, -.030)])]
    for k, q in enumerate(f): B = np.concatenate([np.linspace(q[i], q[i + 1], 3)[:-1] for i in range(len(q) - 1)] + [q[-1:]]); a.lamina('ala*', [(.005, .004 - k * .0006, .014 - .018 * k - .006 * i / len(B)) for i in range(len(B))], [(.005 + x, .004 - k * .0006, z) for x, z in B], f'ala{k}', m=5, brillo=.55)

    def pinta(s, p, n, t):
        az, ce, ne, br = hexa('0b3fb0', '2f9be0', '07070a', '4b3a28'); R = np.linalg.norm(p * v3(1, 0, 1.15), axis=1); L0 = np.where(t == 'ala0', .128, .098); u = R / L0; ve = smooth(.10, .02, np.abs(((np.arctan2(p[:, 2], np.abs(p[:, 0]) + 1e-4)) * 5.5) % 1 - .5) * 1.0); c = mez(az, ce, np.clip(u * 1.1 - .1, 0, 1)); c = mez(c, ne, ve * .55); c = mez(c, ne, smooth(.80, .92, u + (fbm(p, 60) - .5) * .12)); pu = smooth(.0045, .003, celdas(p, esparcir(p, .016, 2))[0][:, 0]) * smooth(.92, .97, u); c = mez(c, hexa('e4e2da')[0], pu); c = mez(c, br * 1.0, (n[:, 1] < 0) * .0); q = t == 'piel'; c[q] = hexa('1a1512')[0]; return fijos(c, t, ojo='0a0808')
    a.pinta = pinta; return a
