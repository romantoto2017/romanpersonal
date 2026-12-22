"""Las especies, todas del Amazonas, con medidas reales (metros)."""
import numpy as np
from escultor import Animal, v3, smooth, mez, ruido, fbm, hexa, esparcir, celdas

TODAS = {}
hebras = lambda p, f=170, e=.28: (1 - e / 2 + e * fbm(p * v3(1, 1, .3), f, 2, 2))[:, None]
par = lambda p, *c: np.minimum(np.linalg.norm(p - v3(*c), axis=1), np.linalg.norm(p - v3(*c) * v3(-1, 1, 1), axis=1))  # distancia a un punto y su espejo
def fijos(c, t, **k):
    for n, h in k.items(): c[t == n] = hexa(h)[0]
    return c
def bordes(p, C, a=.0, b=.25):
    """0 en la junta entre celdas, 1 adentro; y el número de celda."""
    d, i = celdas(p, C); return smooth(a, b, (d[:, 1] - d[:, 0]) / np.maximum(d[:, 1], 1e-9)), i[:, 0], d[:, 0]


def especie(f): TODAS[f.__name__] = f; return f


def tronco(a, *, hc, hp, zc, zp, cuello, cabeza, cola=()):
    """Columna de un cuadrúpedo: huesos raiz (cadera), lomo, pecho, cuello, cabeza y cola1..n."""
    a.h('raiz', None, 0, hp, zp); zm = (zc + zp) / 2; a.h('lomo', 'raiz', 0, (hc + hp) / 2, zm); a.h('pecho', 'lomo', 0, hc, zc - (zc - zp) * .16); a.h('cuello', 'pecho', *cuello); a.h('cabeza', 'cuello', *cabeza)
    p = 'raiz'
    for i, c in enumerate(cola): a.h(f'cola{i + 1}', p, *c); p = f'cola{i + 1}'


def patas(a, delante, atras):
    """Cada una: articulaciones de arriba abajo [(x,y,z) ×4] y radios ×4."""
    for n, (P, R), pa in (('d', delante, 'pecho'), ('t', atras, 'raiz')):
        k = [f'{n}1*', f'{n}2*', f'{n}3*']; q = pa
        for h, p in zip(k, P): a.h(h, q, *p); q = h
        for i in range(3): a.rc(k[i], P[i], P[i + 1], R[i], R[i + 1], k=a.k * (.9 if i == 0 else .35))


@especie
def jaguar():
    a = Animal('jaguar', .0085, 9000, 512, .06); a.pelo0 = .011; a.datos = dict(pata=.70)
    tronco(a, hc=.60, hp=.60, zc=.42, zp=-.38, cuello=(0, .66, .44), cabeza=(0, .74, .68), cola=[(0, .60, -.52), (0, .50, -.68), (0, .38, -.82), (0, .28, -.95), (0, .24, -1.08)])
    a.el('pecho', (0, .555, .30), (.150, .205, .24)); a.el('lomo', (0, .565, .02), (.142, .165, .30)); a.el('raiz', (0, .575, -.30), (.140, .168, .21)); a.el('lomo', (0, .47, -.02), (.118, .10, .27)); a.el('pecho', (0, .69, .24), (.075, .045, .16))
    a.rc('cuello', (0, .62, .42), (0, .72, .62), .135, .112, k=.09); a.el('pecho', (0, .50, .46), (.10, .12, .10))
    # cabeza: cráneo ancho, mejillas macizas, hocico corto y hondo
    a.el('cabeza', (0, .772, .715), (.092, .082, .112)); a.el('cabeza', (0, .806, .772), (.060, .036, .055), (-24, 0, 0), k=.03)
    for g in (1, -1): a.el('cabeza', (.058 * g, .728, .748), (.050, .054, .066), k=.03); a.el('cabeza', (.0235 * g, .722, .868), (.0315, .034, .038), (0, 14 * g, 0), k=.016); a.el('cabeza', (.041 * g, .8045, .806), (.026, .0125, .024), (-14, 0, -20 * g), k=.018)
    a.rc('cabeza', (0, .784, .785), (0, .757, .878), .040, .0255, asp=1.15, k=.03); a.h('mandibula', 'cabeza', 0, .712, .755); a.rc('mandibula', (0, .690, .765), (0, .680, .866), .042, .027, asp=1.12, k=.018); a.el('mandibula', (0, .676, .884), (.022, .021, .018), k=.012); a.el('cabeza', (0, .7560, .9015), (.0215, .0125, .0105), (12, 0, 0), k=.006, tag='trufa', pelo=0)
    for g in (1, -1): a.saca('cabeza', (.0415 * g, .782, .834), (.018, .0135, .020), k=.010); a.saca('cabeza', (.0115 * g, .7525, .912), (.0045, .0032, .008), k=.002); a.saca('cabeza', (.030 * g, .7015 - .001, .868), (.036, .0030, .060), (0, 0, 13 * g), k=.005); a.saca('cabeza', (0, .728, .912), (.0016, .018, .010), k=.003)
    a.ojo('cabeza*', (.0385, .7815, .8235), .0170, (.40, .05, .92), iris=1.75, parp=(16, 22, -16)); a.oreja('cabeza*', (.066, .818, .690), (.092, .882, .684), .060, (.42, .0, .9), copa=.55, forma=.5, pelo=.007)
    for g in (1, -1): a.cono('cabeza', (.021 * g, .708, .880), (.020 * g, .676, .884), .0055, 'diente'); a.cono('mandibula', (.017 * g, .698, .884), (.018 * g, .720, .890), .005, 'diente')
    patas(a, ([(.095, .56, .33), (.105, .36, .285), (.098, .105, .330), (.098, .042, .375)], [.092, .058, .040, .036]), ([(.085, .57, -.32), (.105, .36, -.215), (.098, .165, -.385), (.098, .045, -.335)], [.105, .066, .036, .034]))
    a.el('d1*', (.105, .50, .32), (.055, .125, .095)); a.el('t1*', (.095, .47, -.28), (.066, .155, .115))
    for n, z in (('d3*', .39), ('t3*', -.315)):
        a.el(n, (.098, .036, z), (.050, .034, .062), k=.03)
        for i, x in enumerate((-.033, -.012, .012, .033)): a.el(n, (.098 + x, .026, z + .050 - abs(x) * .5), (.0165, .020, .026), k=.008); a.cono(n, (.098 + x, .026, z + .070 - abs(x) * .5), (.098 + x, .012, z + .088 - abs(x) * .5), .0045, 'una')
    a.cadena([f'cola{i}' for i in range(1, 6)], [(0, .61, -.46), (0, .50, -.68), (0, .38, -.82), (0, .28, -.95), (0, .24, -1.08)], [.050, .036, .032, .031, .026], k=.03)

    def pinta(s, p, n, t):
        oro, claro, bl, neg, den, ros = hexa('a87238', 'cb9f62', 'e9ddc8', '17100b', '8a5a2a', '93564c'); y = p[:, 1]; c = mez(oro, claro, smooth(.62, .42, y) * .9 + .25 * (fbm(p, 14) - .5)); vi = np.clip(smooth(-.25, -.75, n[:, 1]) + smooth(.42, .30, y) * smooth(.075, .05, np.abs(p[:, 0])), 0, 1); c = mez(c, bl, vi)
        hoc = smooth(.80, .86, p[:, 2]) * smooth(.752, .735, y); c = mez(c, bl, np.clip(hoc + smooth(.715, .690, y) * smooth(.70, .78, p[:, 2]), 0, 1) * .95)
        # rosetas en el cuerpo, manchas llenas en cabeza, patas y lomo
        cu = (t == 'piel'); chico = np.clip(smooth(.40, .28, y) + smooth(.50, .60, p[:, 2]) + smooth(-.60, -.70, p[:, 2]), 0, 1); q = p + .010 * (np.stack([fbm(p, 22, k) for k in range(3)], 1) - .5) * 2
        d, i = celdas(q, esparcir(p[cu], .066, 3)); R = .031 * (.8 + .4 * ruido(i[:, 0:1] * v3(1, 0, 0), 1.7)); r = d[:, 0] / R; v = p - esparcir(p[cu], .066, 3)[i[:, 0]]; an = np.arctan2(v[:, 1], v[:, 2]); cor = ruido(np.stack([np.cos(an) * 1.6, np.sin(an) * 1.6, i[:, 0] * 3.1], 1), 1.4)
        anillo = smooth(.52, .66, r) * smooth(1.12, .94, r) * smooth(.30, .42, cor); cen = smooth(.60, .50, r); lom = smooth(.028, .016, np.abs(p[:, 0])) * smooth(.66, .69, y)
        d2, i2 = celdas(q, esparcir(p[cu], .036, 5)); man = smooth(.0145, .0105, d2[:, 0] * (.85 + .4 * ruido(i2[:, 0:1] * v3(1, 0, 0), 2.3))); punto = smooth(.0075, .0045, d2[:, 0]) * cen
        c = mez(c, den, cen * (1 - chico) * .55 * (1 - vi)); c = mez(c, neg, np.clip(anillo * (1 - chico) + punto * (1 - chico) * .9 + man * np.maximum(chico, lom) , 0, 1) * (cu | (t == 'oreja')) * (1 - .9 * hoc) * .96)
        an5 = smooth(.35, .6, np.sin(p[:, 2] * 88)) * smooth(-.80, -.90, p[:, 2]); c = mez(c, neg, an5 * .95)
        oj = par(p, .0385, .7815, .8235); c = mez(c, bl, smooth(.027, .018, par(p, .030, .802, .834)) * .38); c = mez(c, neg, smooth(.0265, .0200, oj)); c = mez(c, neg, smooth(.005, .002, np.abs(y - .7015 + .23 * np.abs(p[:, 0]) - .0065)) * smooth(.825, .84, p[:, 2]) * .85); c = mez(c, neg, smooth(.004, .002, np.abs(p[:, 0])) * smooth(.905, .915, p[:, 2] + (y < .745) * .02) * (y > .712) * (y < .75) * .8); bi = smooth(.0035, .002, np.abs((y - .735) % .009 - .0045)) * smooth(.013, .018, np.abs(p[:, 0])) * smooth(.88, .885, p[:, 2]) * (y > .715) * (y < .748); c = mez(c, neg, bi * .55)
        o = t == 'oreja'; c[o] = mez(np.tile(neg, (o.sum(), 1)), np.tile(claro * .55, (o.sum(), 1)), smooth(.0, .5, n[o, 2])); c *= (.86 + .28 * fbm(p * v3(1, 1, .3), 160, 2, 2))[:, None]
        c[t == 'parpado'] = neg
        c[t == 'trufa'] = mez(c[t == 'trufa'] * .0 + oro, ros, smooth(.026, .019, np.linalg.norm((p[t == 'trufa'] - v3(0, .757, .905)) * v3(1, 1.3, 1), axis=1)))
        for k, h in (('ojo', neg * .3), ('iris', hexa('c79a32')[0]), ('una', hexa('cfc3a8')[0]), ('diente', hexa('e6dcc0')[0])): c[t == k] = h
        return c
    a.pinta = pinta; return a


@especie
def carpincho():
    a = Animal('carpincho', .0085, 7000, 512, .07); a.pelo0 = .016; a.datos = dict(pata=.45)
    tronco(a, hc=.36, hp=.40, zc=.28, zp=-.28, cuello=(0, .42, .30), cabeza=(0, .47, .46), cola=[(0, .36, -.47)])
    a.el('pecho', (0, .345, .20), (.150, .175, .21)); a.el('lomo', (0, .355, -.05), (.185, .200, .28)); a.el('raiz', (0, .365, -.27), (.170, .195, .205)); a.rc('cuello', (0, .40, .28), (0, .475, .47), .140, .110, k=.09); a.el('cola1', (0, .33, -.462), (.03, .03, .025))
    a.rc('cabeza', (0, .492, .475), (0, .480, .625), .085, .074, asp=.92, k=.05); a.el('cabeza', (0, .462, .665), (.064, .070, .052), k=.03); a.el('cabeza', (0, .515, .56), (.052, .040, .10), k=.03); a.h('mandibula', 'cabeza', 0, .42, .50); a.rc('mandibula', (0, .420, .50), (0, .412, .640), .058, .036, k=.03)
    for g in (1, -1): a.el('cabeza', (.045 * g, .455, .52), (.045, .055, .075), k=.03); a.saca('cabeza', (.026 * g, .512, .708), (.010, .007, .016), k=.006); a.saca('cabeza', (.068 * g, .522, .560), (.014, .013, .018), k=.012)
    a.saca('cabeza', (0, .426, .70), (.05, .003, .060), k=.006)
    a.ojo('cabeza*', (.0660, .5235, .557), .0135, (.92, .25, .3), parp=(18, 26, 0)); a.oreja('cabeza*', (.060, .560, .445), (.082, .602, .425), .044, (.6, .1, .8), copa=.5, forma=.6, pelo=.004)
    patas(a, ([(.105, .32, .19), (.115, .20, .175), (.105, .075, .205), (.105, .030, .235)], [.085, .046, .032, .028]), ([(.105, .34, -.27), (.130, .20, -.19), (.115, .095, -.315), (.115, .028, -.265)], [.115, .062, .036, .030]))
    a.el('t1*', (.115, .30, -.25), (.075, .13, .13)); a.el('d1*', (.115, .30, .18), (.06, .10, .09))
    for n, x0, z in (('d3*', .105, .245), ('t3*', .115, -.250)):
        for x in (-.022, 0, .022): a.rc(n, (x0 + x * .6, .026, z), (x0 + x * 1.35, .014, z + .040 - abs(x) * .5), .016, .011, k=.008, pelo=.002); a.cono(n, (x0 + x * 1.4, .013, z + .046 - abs(x) * .5), (x0 + x * 1.5, .006, z + .066 - abs(x) * .5), .008, 'una')

    def pinta(s, p, n, t):
        ro, cl, os, neg = hexa('7a4a26', 'a07443', '3f2716', '120c08'); c = mez(ro, cl, np.clip(smooth(.42, .22, p[:, 1]) * .8 + (fbm(p * v3(1, 1, .4), 30) - .5) * 1.2, 0, 1)); c = mez(c, os, np.clip(smooth(.58, .70, p[:, 2]) * .85 + smooth(.13, .04, p[:, 1]) * .8, 0, 1)); c *= (.72 + .56 * fbm(p * v3(1, 1, .22), 190, 2, 2))[:, None]
        oj = np.min(np.stack([np.linalg.norm(p - v3(.066 * g, .5235, .557), axis=1) for g in (1, -1)]), 0); c = mez(c, cl * 1.1, smooth(.034, .020, oj) * .35); c = mez(c, neg, smooth(.019, .0145, oj)); c = mez(c, neg, smooth(.005, .002, np.abs(p[:, 1] - .426)) * smooth(.64, .66, p[:, 2]) * .8)
        for k, h in (('oreja', os * 1.1), ('parpado', os * .7), ('ojo', neg * .4), ('una', hexa('2a211b')[0])): c[t == k] = h
        return c
    a.pinta = pinta; return a


import mamiferos, otros  # noqa: E402,F401  (cada archivo agrega sus especies a TODAS)
