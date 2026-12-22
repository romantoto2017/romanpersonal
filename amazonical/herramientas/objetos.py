"""Modela los objetos del juego y les hornea texturas PBR. Todo sale de este código.

Uso: python objetos.py <carpeta de salida> [carpeta para vistas previas]
"""
import math, os, sys
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix
from scipy import ndimage
from taller import rnd, sc, sm, mix, C, B, noise, obj, softbox, tube, strip, buckle, join, bake, canvas

OUT, VIEW = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)
# ---------- Hacha de avión ----------
def hacha():
    # Cabeza: perfil lateral (x: filo +, pico -) de 21 cm, con el ojo donde entra el mango.
    S, R = 46, 20; P, F = [], []
    for i in range(S + 1):
        s = i / S; x = mix(-.108, .098, s)
        if x < -.018: t = (x + .108) / .09; yc = -.030 * (1 - t) ** 1.7; hh = mix(.0022, .021, t ** .75); th = mix(.0016, .0115, t ** .8)
        elif x < .018: yc, hh, th = 0, .0235, .0150
        else: t = (x - .018) / .08; e = t ** 1.35; yc = -.010 * e; hh = mix(.0235, .062, e) if t > .22 else mix(.0235, .021, t / .22) + (.0050 if t > .2 else 0); th = mix(.0135, .0009, t ** .62)
        for k in range(R):
            a = k / R * math.tau; ca, sa = math.cos(a), math.sin(a); y = math.copysign(abs(sa) ** .55, sa); z = math.copysign(abs(ca) ** .55, ca); cx = 0
            if x > .018: cx = -.016 * ((x - .018) / .08) ** 2 * (y * abs(y)) ** 2
            P.append((x + cx, z * th, yc + y * hh))
            if i: j = (k + 1) % R; F.append((B(i - 1, k, R), B(i - 1, j, R), B(i, j, R), B(i, k, R)))
    n = len(P); P += [(-.110, 0, -.031), (.0985, 0, -.010)]; F += [(n, (k + 1) % R, k) for k in range(R)] + [(n + 1, B(S, k, R), B(S, (k + 1) % R, R)) for k in range(R)]
    head = obj('cabeza', P, F, 0)
    z = np.linspace(.030, -.385, 60); u = (z + .385) / .415; sway = .006 * np.sin(u * 5.2); rad = .0128 + .0022 * sm(.20, 0, u) + .0050 * sm(.055, .0, u) - .0016 * sm(.45, .75, u); sleeve = z < -.150
    core = tube(1, np.stack([sway, z * 0, z], 1), rad, 18, True, (1.22, .86), up=(0, 1, 0))
    grip = tube(2, np.stack([sway, z * 0, z], 1)[sleeve], (rad + .0028 + .0008 * np.sin(z * 900))[sleeve], 20, True, (1.22, .90), up=(0, 1, 0))
    collar = tube(3, [(0, 0, -.026), (0, 0, -.030), (0, 0, -.046), (0, 0, -.050)], [.0160, .0185, .0180, .0150], 18, True, (1.15, .95), up=(0, 1, 0))
    band = tube(3, [(.004, 0, -.147), (.004, 0, -.1475), (.0045, 0, -.158), (.0045, 0, -.1585)], [.0150, .0172, .0172, .0150], 18, True, (1.22, .92), up=(0, 1, 0))
    bolts = [tube(4, [(x0, y0, z0), (x0, y0 * 1.12, z0)], [.0042, .0036], 10) for x0, z0 in ((-.008, .008), (.008, -.009)) for y0 in (-.0148, .0148)]
    o = join('hacha', [head, core, grip, collar, band] + bolts)

    def paint(P, G, AO, part, edge, col, rough, metal, h):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; n1, n2, n3 = noise(P, 60, 4), noise(P, 260, 3, 2), noise(P * C(1, 1, 9), 120, 3, 5); a = part == 0
        t = np.clip((x - .018) / .08, 0, 1); filo = sm(.80, .92, t + (n1 - .5) * .10); pico = sm(-.080, -.100, x + (n1 - .5) * .02)
        chip = sm(.60, .74, n1 * .55 + n2 * .35 + np.clip(edge, 0, 1) * 1.6 + .06 * sm(.4, .8, t)); scr = sm(.80, .90, noise(P @ np.array([[9, 0, 1.2], [0, 9, 0], [-1.2, 0, .6]]), 60, 2, 8)); bare = np.clip(np.maximum(np.maximum(filo, pico), np.maximum(chip, scr * .8)), 0, 1)
        orange = C(.80, .145, .012) * (.82 + .3 * n1)[..., None]; steel = C(.46, .46, .45) * (.7 + .5 * n3)[..., None]; rust = C(.19, .075, .028); ru = sm(.52, .75, noise(P, 90, 4, 12)) * bare * (1 - filo * .75)
        dirt = sm(.45, .8, noise(P, 35, 4, 20)) * .55; c = mix(orange * (1 - dirt * .55)[..., None], mix(steel, rust, ru[..., None]), bare[..., None])
        col[a] = c[a]; rough[a] = mix(.42 + .25 * dirt, .30 + .3 * n3 + .35 * ru, bare)[a]; metal[a] = (bare * (1 - ru * .8))[a]; h[a] = (-(bare * (1 - filo)) * .00022 + n2 * .00005)[a]
        for k, c0, r0, m0 in ((1, C(.030, .030, .032), .55, 0), (2, C(.018, .018, .019), .78, 0), (3, C(.62, .115, .012), .5, 0), (4, C(.33, .32, .30), .4, 1)):
            a = part == k; g = c0 * (.75 + .5 * n1)[..., None] + C(.07, .055, .035) * (dirt * (.7 if k < 3 else .3))[..., None]; col[a] = g[a]; rough[a] = (r0 + .2 * (n2 - .5))[a]; metal[a] = m0
        a = part == 2; hatch = np.abs(np.sin((np.arctan2(y, x) * 3 + z * 420))) * np.abs(np.sin((np.arctan2(y, x) * 3 - z * 420))); h[a] = (sm(.2, .5, hatch) * .0007)[a]; col[a] *= (.7 + .6 * sm(.2, .6, hatch))[a][:, None]
    return bake(o, 1024, paint, 1.0)


# ---------- Mochila ----------
def mochila():
    W, H, D = .31, .44, .16; y0 = D / 2 + .012
    def sag(q, u): q = q.copy(); k = sm(.2, -1, u[:, 2]); q[:, 1] += .022 * k * np.clip(u[:, 1], 0, 1); q[:, 0] *= 1 + .06 * k; return q
    body = softbox(0, (W, D, H), .060, 26, (0, y0, 0), .012, .013, 16, 1, sag)
    lid = softbox(0, (W + .022, D + .030, .120), .048, 20, (0, y0 + .004, H / 2 - .010), .012, .012, 18, 2, lambda q, u: q + np.stack([0 * u[:, 0], 0 * u[:, 0], -.050 * np.clip(u[:, 1], 0, 1) ** 2 * sm(.5, -.6, u[:, 2]) - .010 * u[:, 0] ** 2], 1))
    pocket = softbox(0, (.200, .062, .165), .028, 14, (0, y0 + D / 2 + .030, -.100), .010, .009, 22, 3, sag); pl = softbox(0, (.212, .072, .062), .026, 12, (0, y0 + D / 2 + .031, -.030), .006, .007, 24, 4)
    sides = [softbox(0, (.052, .105, .190), .024, 12, (s * (W / 2 + .022), y0, -.095), .008, .008, 22, 5 + s, sag) for s in (-1, 1)]
    r = .058; th = np.linspace(0, math.tau, 40, endpoint=False); xs = np.concatenate([[-.193, -.196, -.198], np.linspace(-.190, .190, 30), [.198, .196, .193]]); rr = np.concatenate([[.0, .030, .050], np.full(30, r), [.050, .030, .0]]); zr = H / 2 + .098
    roll = tube(1, np.stack([xs, np.full(len(xs), y0), np.full(len(xs), zr)], 1), rr + 1e-4, 36, True, rough=.09, f=26)
    ring = lambda x: strip(2, [(x, y0 + math.cos(a) * (r + .003), zr + math.sin(a) * (r + .003)) for a in np.linspace(0, math.tau, 29)], [(0, math.cos(a), math.sin(a)) for a in np.linspace(0, math.tau, 29)], .022)
    P = [body, lid, pocket, pl, *sides, roll]
    for s in (-1, 1):
        x = s * .082; f = y0 + D / 2
        path = [(x, f - .030, H / 2 + .052), (x, f + .010, H / 2 + .044), (x, f + .030, H / 2 + .015), (x, f + .034, H / 2 - .030), (x, f + .033, H / 2 - .075), (x, f + .022, H / 2 - .105), (x, f + .016, H / 2 - .150), (x, f + .018, H / 2 - .195)]; nr = [(0, .1, 1), (0, .6, 1), (0, 1, .4), (0, 1, 0), (0, 1, -.1), (0, 1, -.3), (0, 1, 0), (0, 1, 0)]
        P += [strip(2, path, nr, .026), ring(s * .115), *buckle(3, (x, f + .025, H / 2 - .130), .036, .030, .0026)]
        P += [strip(2, [(s * .055, f + .068, -.012), (s * .055, f + .072, -.040), (s * .055, f + .070, -.070), (s * .055, f + .066, -.110)], [(0, 1, .3), (0, 1, 0), (0, 1, 0), (0, 1, 0)], .018), *buckle(3, (s * .055, f + .074, -.074), .026, .022, .002)]
        P += [strip(2, [(s * .115, y0 + math.cos(a) * r, zr + math.sin(a) * r - d_) for a, d_ in ((-.35, 0), (-.8, .02), (-1.2, .035))], [(0, 1, -.2)] * 3, .022)]
    P += [tube(2, [(-.045, .020, H / 2 + .040), (-.040, .012, H / 2 + .070), (0, .008, H / 2 + .082), (.040, .012, H / 2 + .070), (.045, .020, H / 2 + .040)], .0075, 10)]
    o = join('mochila', P)

    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 14, 4), noise(P, 80, 3, 2), noise(P, 6, 3, 9); w = canvas(P); a = part == 0; hz = P[..., 2]; f = y0 + D / 2
        base = mix(C(.105, .110, .060), C(.150, .140, .080), n1[..., None]) * (.75 + .45 * w)[..., None]; fade = sm(.45, .8, n3) * .5 + .3 * np.clip(G[..., 2], 0, 1); base = mix(base, C(.24, .225, .145) * (.8 + .4 * w)[..., None], (fade * .55)[..., None])
        mud = sm(.42, .75, n1 * .6 + n2 * .3 + .35 * sm(-.05, -.22, hz)) * .75; base = mix(base, C(.085, .058, .034) * (.7 + .6 * n2)[..., None], mud[..., None]); base = mix(base, C(.30, .275, .19), (sm(.10, .32, edge) * .5)[..., None])
        # costuras: hilo claro a 1 cm de los bordes de la tapa y del bolsillo
        st = np.exp(-((hz - (H / 2 - .062)) / .0011) ** 2) + np.exp(-((hz + .052) / .0011) ** 2) * (np.abs(P[..., 0]) < .1) * (P[..., 1] > f); st = np.clip(st, 0, 1) * (np.sin(P[..., 0] * 1500) > -.4) * (G[..., 1] > .3); base = mix(base, C(.36, .32, .20), (st * .8)[..., None])
        col[a] = base[a]; rough[a] = (.90 + .08 * n2)[a]; h[a] = (w * .00022 + n2 * .0009 + st * .0005)[a]
        a = part == 1; wool = noise(P, 300, 3, 4); rib = .5 + .5 * np.sin(P[..., 0] * 260); ang = np.arctan2(P[..., 2] - zr, P[..., 1] - y0); rd = np.hypot(P[..., 2] - zr, P[..., 1] - y0); end = np.abs(P[..., 0]) > .189; spiral = .5 + .5 * np.sin(rd * 900 + ang)
        bl = C(.115, .135, .150) * (.6 + .8 * wool)[..., None]; stripe = sm(.004, .003, np.abs(np.abs(P[..., 0]) - .155)); bl = mix(bl, C(.42, .22, .07) * (.6 + .8 * wool)[..., None], (stripe * .85)[..., None]); bl = bl * np.where(end, .35 + .75 * spiral, 1)[..., None]; bl = mix(bl, C(.09, .065, .04), (sm(.5, .8, n1) * .45)[..., None]); col[a] = bl[a]; rough[a] = .97; h[a] = (wool * .0009 + np.where(end, spiral * .002, rib * .0003))[a]
        a = part == 2; le = mix(C(.120, .055, .024), C(.21, .105, .048), n1[..., None]) * (.7 + .5 * n2)[..., None]; le = mix(le, C(.33, .19, .10), (sm(.06, .25, edge) * .7)[..., None]); col[a] = le[a]; rough[a] = (.50 + .3 * n2)[a]; h[a] = (noise(P, 420, 2, 6) * .0004)[a]
        a = part == 3; br = mix(C(.52, .36, .13), C(.16, .11, .06), sm(.4, .75, n2)[..., None]); col[a] = br[a]; rough[a] = (.32 + .35 * n2)[a]; metal[a] = .95
    return bake(o, 1024, paint, .8, .8)


# ---------- Cosas para encontrar ----------
def palo():
    t = np.linspace(0, 1, 34); L = .62; P = np.stack([(t - .5) * L, .016 * np.sin(t * 5.1 + .4), .012 * np.sin(t * 7.7)], 1); rad = .0150 - .0045 * t + .0032 * np.exp(-((t - .36) / .03) ** 2) + .0024 * np.exp(-((t - .72) / .03) ** 2)
    a, b = P[12], P[24]; o = join('palo', [tube(0, P, rad, 14, True, rough=.32, f=70), tube(0, [a, a + C(.020, .022, .012), a + C(.032, .052, .026)], [.0085, .0062, .0056], 9, True, rough=.25), tube(0, [b, b + C(.018, -.016, .014), b + C(.050, -.040, .030), b + C(.090, -.052, .036)], [.0060, .0044, .0034, .0024], 8, True, rough=.25)])
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        st, n1, n2 = noise(P * C(.16, 1, 1), 190, 4), noise(P, 30, 4, 3), noise(P, 240, 2, 6); c = mix(C(.075, .050, .030), C(.27, .20, .135), sm(.25, .8, st)[..., None]) * (.75 + .5 * n1)[..., None]
        moss = sm(.55, .75, n1 * .7 + .3 * np.clip(G[..., 2], 0, 1)); c = mix(c, C(.085, .125, .030) * (.6 + .8 * n2)[..., None], (moss * .75)[..., None]); peel = sm(.66, .72, noise(P * C(.5, 1, 1), 42, 3, 9)); c = mix(c, C(.43, .32, .19) * (.8 + .3 * st)[..., None], peel[..., None])
        cut = np.abs(G[..., 0]) > .93; c[cut] = (C(.50, .36, .20) * (.6 + .5 * np.sin(np.hypot(P[..., 1], P[..., 2]) * 2600))[..., None])[cut]; col[:] = c; rough[:] = .92; h[:] = st * .0016 * (1 - peel) + moss * n2 * .0008
    return bake(o, 512, paint, .9)


def piedra():
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); P = np.array([v.co for v in bm.verts]); F = [[v.index for v in q.verts] for q in bm.faces]; bm.free(); cuts = rnd.normal(size=(26, 3)); cuts /= np.linalg.norm(cuts, axis=1, keepdims=True)
    k = np.ones(len(P))
    for c in cuts: k = np.minimum(k, rnd.uniform(.80, .97) / np.maximum(P @ c, 1e-3))
    P = P * (k * (1 + .10 * (noise(P + 5, 2.2, 4) - .5)))[:, None] * C(.068, .052, .044); o = join('piedra', [obj('r', P, F, 0)])
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 34, 5), noise(P, 260, 3, 2), noise(P, 900, 1, 4); c = mix(C(.155, .150, .140), C(.36, .345, .315), n1[..., None]) * (.75 + .5 * n2)[..., None]; c = mix(c, C(.30, .19, .10), (sm(.6, .8, noise(P, 28, 3, 8)) * .5)[..., None]); c = mix(c, C(.50, .49, .46), (sm(.05, .22, edge) * .55)[..., None]); c *= (1 - .5 * (n3 > .86))[..., None]
        m = sm(.52, .72, noise(P, 30, 4, 13) + .15 * G[..., 2]); c = mix(c, C(.10, .135, .035) * (.5 + n2)[..., None], (m * .7)[..., None]); col[:] = c; rough[:] = .88; h[:] = n1 * .0025 + n2 * .0007
    return bake(o, 512, paint, .9)


def bananas():
    A = []
    for i, (a, tw) in enumerate(((-.95, .16), (-.36, -.10), (.26, .10), (.88, -.18))):
        t = np.linspace(0, 1, 26); an = -.25 + 1.55 * t; R = .098; x = R * np.cos(an) - R; z = R * np.sin(an) * 1.0; r = .0185 * np.clip(np.sin(np.clip(t * 1.06 - .02, 0, 1) * math.pi), 0, 1) ** .42 * (1 - .10 * t); r = np.where(t < .16, mix(.0060, .0150, (t / .16) ** 1.6), r); r = np.where(t > .95, mix(r, .0050, (t - .95) / .05), r); r = ndimage.gaussian_filter1d(r, 1.3); P = np.stack([-x + .010, np.zeros(26), z], 1); q = Matrix.Rotation(a * 1.15, 3, 'Z') @ Matrix.Rotation(tw, 3, 'X'); P = np.array([q @ Vector(v) for v in P]); A.append(tube(0, P, r, 14, True, up=(0, 0, 1)))
    o = join('bananas', A + [tube(1, [(-.012, 0, -.050), (-.004, 0, -.038), (.008, 0, -.027), (.016, 0, -.022)], [.0060, .0078, .0096, .0060], 12, True, (1, 1.7), rough=.2)]); z0 = -.03
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 42, 4), noise(P, 260, 3, 3), noise(P, 90, 3, 7); u = sm(-.02, .075, P[..., 2]); c = mix(C(.40, .42, .05), C(.74, .47, .035), sm(-.10, .75, u + (n1 - .5) * .35)[..., None]); c = c * (.86 + .25 * n1)[..., None]
        br = np.maximum(sm(.72, .80, n3 * .6 + n2 * .4), sm(.12, .34, edge) * .55); br = np.maximum(br, sm(.090, .100, P[..., 2])); c = mix(c, C(.065, .038, .016), (br * .85)[..., None]); s = sm(.022, -.030, P[..., 2] + (n1 - .5) * .02); c = mix(c, C(.23, .25, .045), (s * .75)[..., None]); c[part == 1] = (C(.055, .040, .022) * (.6 + .9 * n2)[..., None])[part == 1]; col[:] = c; rough[:] = .46 + .25 * n2; h[:] = n2 * .0003
    return bake(o, 512, paint, .8, .8)


def flor():
    """Flor medicinal: corola de seis pétalos violáceos, centro amarillo y tres hojas."""
    A = [tube(1, [(0, 0, -.150), (.006, .003, -.090), (-.002, 0, -.030), (0, 0, 0)], [.0030, .0026, .0024, .0034], 8)]
    def blade(part, L, W, n, bend, twist, az, at, tip=1.0):
        P, F = [], []; ns, nk = 14, 6
        for i in range(ns + 1):
            t = i / ns; w = W * math.sin(math.pi * min(1, t ** .8 * 1.0)) ** .85 * (1 if t < .5 else tip) + .0006
            for k in range(nk + 1): s = k / nk * 2 - 1; r = L * t; P.append((r * math.cos(bend * t), s * w * .5, r * math.sin(bend * t) * .9 + abs(s) ** 1.6 * w * .22 + .0016 * math.sin(t * 16 + s * 3 + n)))
            if i: F += [(b0 := (i - 1) * (nk + 1) + k, b0 + 1, b0 + nk + 2, b0 + nk + 1) for k in range(nk)]
        q = Matrix.Rotation(az, 3, 'Z') @ Matrix.Rotation(twist, 3, 'X'); return obj('b', [Vector(at) + q @ Vector(v) for v in P], F, part)
    for i in range(6): A.append(blade(0, .046 if i % 2 else .050, .027 if i % 2 else .022, i, .50 if i % 2 else .18, rnd.normal(0, .12), i * math.tau / 6, (0, 0, 0)))
    for i, (az, z) in enumerate(((.4, -.118), (2.5, -.092), (4.6, -.064))): A.append(blade(2, .078 - i * .010, .034 - i * .004, i, .45 - .1 * i, .1, az, (0, 0, z)))
    A += [tube(3, [(0, 0, .000), (0, 0, .010), (0, 0, .015)], [.0058, .0062, .0030], 10)] + [tube(3, [(0, 0, .010), (math.cos(a) * .008, math.sin(a) * .008, .021), (math.cos(a) * .012, math.sin(a) * .012, .024)], [.0007, .0006, .0014], 5) for a in np.linspace(0, math.tau, 9, endpoint=False)]
    o = join('flor', A); s = o.modifiers.new('g', 'SOLIDIFY'); s.thickness = .0006; bpy.ops.object.modifier_apply(modifier='g')
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        r, an = np.hypot(P[..., 0], P[..., 1]), np.arctan2(P[..., 1], P[..., 0]); n1, n2 = noise(P, 60, 3), noise(P, 500, 2, 3); v = .5 + .5 * np.cos(an * 6 * 9)
        pe = mix(C(.80, .62, .82), C(.40, .10, .52), sm(.012, .045, r + (n1 - .5) * .012)[..., None]) * (.8 + .25 * v)[..., None]; pe = mix(pe, C(.62, .50, .10), (sm(.013, .007, r))[..., None]); le = mix(C(.045, .110, .022), C(.10, .20, .040), n1[..., None]) * (.8 + .4 * n2)[..., None]
        for k, c in ((0, pe), (1, C(.10, .17, .045) * np.ones_like(P)), (2, le), (3, C(.72, .42, .03) * (.6 + .8 * n2)[..., None])): col[part == k] = c[part == k]
        rough[:] = np.where(part == 2, .5, .68); h[:] = v * .0002 * (part == 0) + n2 * .0002
    return bake(o, 512, paint, .7, .6)


def carne():
    """Tajo de carne cruda con su capa de grasa."""
    def fn(p, u): r = 1 + .16 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 3 + .6) + .08 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 5); q = p.copy(); q[:, :2] *= r[:, None]; q[:, 2] += .006 * np.sin(p[:, 0] * 40) * (u[:, 2] > 0); return q
    o = join('carne', [softbox(0, (.165, .115, .042), .019, 16, puff=.006, wr=.014, f=26, seed=3, fn=fn), tube(1, [(.052, .012, -.016), (.052, .012, .0), (.052, .012, .0235)], [.0125, .0135, .0125], 16)])
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 34, 4), noise(P * C(.35, 1, 1), 210, 3, 3), noise(P, 90, 4, 7); c = mix(C(.20, .012, .012), C(.42, .045, .038), n2[..., None]) * (.7 + .5 * n1)[..., None]; v = sm(.035, .012, np.abs(noise(P * C(.6, 1, .6), 46, 3, 11) - .5)) * sm(.45, .65, n1); c = mix(c, C(.66, .47, .38), (v * .85)[..., None])
        g = sm(.026, .040, P[..., 1] + .012 * (n1 - .5)) ; c = mix(c, C(.74, .60, .46) * (.8 + .3 * n3)[..., None], (g * .92)[..., None]); a = part == 1; rr = np.hypot(P[..., 0] - .052, P[..., 1] - .012); c[a] = np.where((rr < .007)[..., None], C(.38, .06, .05), C(.74, .66, .54) * (.8 + .3 * n3)[..., None])[a]; col[:] = c; rough[:] = .26 + .3 * g; h[:] = n2 * .0010 + v * .0006
    return bake(o, 512, paint, 1, .7)


def cuero():
    """Piel recién sacada, enrollada: pelo afuera, cara de carne en los bordes."""
    t = np.linspace(0, 1, 70); a = t * math.tau * 2.4; r = .030 + .020 * t; P, F = [], []
    for j in range(15):
        u = j / 14 - .5; w = 1 + .05 * math.sin(j * 1.7)
        for i in range(70): P.append(((u * .34 + .010 * math.sin(i * .35 + j)) , r[i] * w * math.cos(a[i]) + (.04 * max(0, t[i] - .93) / .07), max(-.048, r[i] * w * math.sin(a[i]) - (.018 * max(0, t[i] - .93) / .07))))
        if j: F += [((j - 1) * 70 + i, (j - 1) * 70 + i + 1, j * 70 + i + 1, j * 70 + i) for i in range(69)]
    s = obj('piel', P, F, 0); m = s.modifiers.new('g', 'SOLIDIFY'); m.thickness = .005; m.offset = 0; bpy.context.view_layer.objects.active = s; bpy.ops.object.modifier_apply(modifier='g'); o = join('cuero', [s] + [tube(1, [(x + .012 * math.sin(k), .054 * math.cos(k), .054 * math.sin(k)) for k in np.linspace(0, math.tau, 22)], .0035, 7, False) for x in (-.07, .08)])
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2, n3 = noise(P, 22, 4), noise(P * C(.25, 1, 1), 420, 3, 3), noise(P, 60, 4, 8); out = P[..., 1] * G[..., 1] + P[..., 2] * G[..., 2] > .0; c = mix(C(.11, .055, .024), C(.36, .20, .095), n2[..., None]) * (.65 + .6 * n1)[..., None]; i = mix(C(.50, .32, .25), C(.30, .07, .06), sm(.45, .7, n3)[..., None]); c = np.where(out[..., None], c, i); c = np.where((np.abs(np.abs(P[..., 0]) - .175) < .006)[..., None], C(.42, .16, .12), c); col[:] = c; rough[:] = np.where(out, .95, .4); h[:] = n2 * .0014 * out; a = part == 1; col[a] = (C(.30, .22, .12) * (.6 + .7 * n2)[..., None])[a]; rough[a] = .9
    return bake(o, 512, paint, 1, .75)


def pescado():
    """Pescado de río, entero."""
    t = np.linspace(0, 1, 40); L = .30; hh = .044 * np.sin(np.clip(t * 1.04, 0, 1) ** .62 * math.pi) ** .8 + .006 * sm(.8, .95, t) + .004; th = hh * .46; P, F = [], []; R = 20
    for i in range(40):
        for k in range(R): a = k / R * math.tau; P.append(((t[i] - .5) * L, hh[i] * math.cos(a) + .006 * math.sin(t[i] * 4), th[i] * math.sin(a) * (1 - .15 * abs(math.cos(a))) + th.max()))
        if i: F += [((i - 1) * R + k, (i - 1) * R + (k + 1) % R, i * R + (k + 1) % R, i * R + k) for k in range(R)]
    n = len(P); P += [(-.5 * L - .003, 0, th.max()), (.5 * L, 0, th.max())]; F += [(n, (k + 1) % R, k) for k in range(R)] + [(n + 1, 39 * R + k, 39 * R + (k + 1) % R) for k in range(R)]; aleta = lambda pts: obj('f', [(x, y, th.max() + d) for d in (-.0012, .0012) for x, y in pts], [tuple(range(len(pts))), tuple(range(2 * len(pts) - 1, len(pts) - 1, -1))] + [(i, (i + 1) % len(pts), len(pts) + (i + 1) % len(pts), len(pts) + i) for i in range(len(pts))], 1, False)
    o = join('pescado', [obj('c', P, F, 0), aleta([(.142, -.008), (.190, -.052), (.176, 0), (.192, .050), (.142, .010)]), aleta([(-.02, .040), (.012, .072), (.062, .046), (.070, .026)]), aleta([(.045, -.036), (.062, -.064), (.092, -.040), (.090, -.018)]), tube(2, [(-.116, .008, th.max() + .0118), (-.116, .008, th.max() + .0165)], [.0075, .005], 14)])
    def paint(P, G, AO, part, edge, col, rough, metal, h):
        n1, n2 = noise(P, 40, 4), noise(P, 420, 3, 3); x, y = P[..., 0], P[..., 1]; e = np.sin(x * 640 + (np.floor(y * 130) % 2) * math.pi) * np.sin(y * 130 * math.pi); b = sm(-.02, .035, y); c = mix(C(.56, .55, .50), C(.075, .085, .075), b[..., None]) * (.75 + .35 * n1)[..., None] * (.85 + .2 * e)[..., None]; c = mix(c, C(.50, .14, .05), (sm(-.012, -.035, y) * .5)[..., None]); ag = np.abs(x + .080 + .4 * y * y / .05) < .0022; c[ag & (part == 0)] = C(.12, .02, .02); ca = x < -.085; c = np.where(ca[..., None], c * .75 + C(.03, .03, .02), c); m = part == 1; c[m] = (C(.32, .15, .07) * (.5 + .7 * (np.sin((x * .7 + y) * 1400) > 0))[..., None])[m]; m = part == 2; c[m] = np.where((np.hypot(x + .116, y - .008) < .0035)[..., None], C(.01, .01, .01), C(.55, .42, .12))[m]; col[:] = c; rough[:] = .28 + .2 * n2; h[:] = e * .0005 * (~ca) * (part == 0); metal[:] = .25 * (part == 0)
    return bake(o, 512, paint, 1, .7)


# ---------- Lona del inventario: arrugas en el relieve y en el mapa de normales ----------
def lona():
    N, W, H = 1024, 2.1, 1.5; yy, xx = np.mgrid[0:N, 0:N] / (N - 1); p = np.dstack([xx * W, yy * H, np.zeros((N, N))]); w1 = noise(p, 2.2, 3, 1); warp = p + np.dstack([noise(p, 3, 2, 4), noise(p, 3, 2, 6), np.zeros((N, N))]) * .35
    h = .030 * w1; crease = np.zeros((N, N))
    for i in range(26):  # tela estrujada: suma de pliegues rectos con fase torcida
        a, f = rnd.uniform(0, math.pi), rnd.uniform(1.2, 7); t = (warp[..., 0] * math.cos(a) + warp[..., 1] * math.sin(a)) * f + rnd.random() + .35 * noise(p, 2.4, 2, 30 + i); k = np.abs(t - np.floor(t) - .5) * 2; fade = sm(.42, .72, noise(p, 1.9, 2, 60 + i)); h += (k - .5) * fade * .013 / f ** .75; crease += fade * np.exp(-((1 - k) / .035) ** 2) * .5
    h = ndimage.gaussian_filter(h, 1.8); crease = np.clip(ndimage.gaussian_filter(crease, 1.0), 0, 1)
    for f in (.333, .667): h += .006 * np.exp(-((xx - f) / .004) ** 2)  # dobleces de haber estado guardada
    h += .006 * np.exp(-((yy - .5) / .005) ** 2); d = np.minimum(np.minimum(xx, 1 - xx) * W, np.minimum(yy, 1 - yy) * H); hem = sm(.034, .030, d); h += hem * .0025
    fine = canvas(np.dstack([xx * W, np.zeros((N, N)), yy * H]), .22); gx, gy = np.gradient(h, axis=1) / (W / N), np.gradient(h, axis=0) / (H / N); n = np.dstack([-gx, -gy, np.ones((N, N))]); n[..., :2] += (noise(p, 500, 1, 2)[..., None] - .5) * .10; n /= np.linalg.norm(n, axis=2, keepdims=True)
    n1, n2 = noise(p, 5, 5, 12), noise(p, 60, 3, 14); c = mix(C(.150, .165, .150), C(.235, .240, .205), n1[..., None]) * (.86 + .16 * fine)[..., None] * (.85 + .3 * n2)[..., None]; c = mix(c, C(.36, .36, .31), (crease * .5)[..., None]); mud = sm(.56, .78, noise(p, 3.1, 5, 20)); c = mix(c, C(.10, .072, .045), (mud * .55)[..., None]); c = c * (1 - .28 * hem * (d > .026))[..., None]
    for gx0 in np.linspace(.03, W - .03, 7):
        for gy0 in (.03, H - .03): r = np.hypot(xx * W - gx0, yy * H - gy0); c[r < .013] = C(.42, .34, .20); c[r < .0065] = C(.012, .012, .010)
    c = np.clip(c * (.72 + .28 * sm(-.02, .03, h - ndimage.gaussian_filter(h, 24) + .006))[..., None], 0, 1); srgb = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); gu, gv = 56, 40; P, F, U = [], [], []
    for j in range(gv + 1):
        for i in range(gu + 1): u, v = i / gu, j / gv; P.append(((u - .5) * W + .008 * math.sin(v * 9), (v - .5) * H + .010 * math.sin(u * 11), h[int(v * (N - 1)), int(u * (N - 1))])); U.append((u, v))
        if j: F += [((j - 1) * (gu + 1) + i, (j - 1) * (gu + 1) + i + 1, j * (gu + 1) + i + 1, j * (gu + 1) + i) for i in range(gu)]
    o = obj('lona', P, F, 0); uv = o.data.uv_layers.new(name='UV'); uv.data.foreach_set('uv', np.array([U[l.vertex_index] for l in o.data.loops], np.float32).ravel()); m = bpy.data.materials.new('lona'); m.use_nodes = True; nd, L = m.node_tree.nodes, m.node_tree.links; o.data.materials.append(m); b = nd['Principled BSDF']; b.inputs['Roughness'].default_value = .72
    for k, a, data in (('C', srgb, False), ('N', n * .5 + .5, True)):
        i = bpy.data.images.new('lona' + k, N, N, alpha=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; i.pixels.foreach_set(np.dstack([a, np.ones((N, N))]).astype(np.float32).ravel()); i.update(); i.pack(); t = nd.new('ShaderNodeTexImage'); t.image = i
        if data: q = nd.new('ShaderNodeNormalMap'); L.new(t.outputs[0], q.inputs['Color']); L.new(q.outputs[0], b.inputs['Normal'])
        else: L.new(t.outputs[0], b.inputs['Base Color'])
    print('lona', len(F) * 2, 'tri'); return o


SOLO = os.environ.get('SOLO', '').split(); O = [f() for f in (hacha, mochila, palo, piedra, bananas, flor, carne, cuero, pescado, lona) if not SOLO or f.__name__ in SOLO]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'objetos.glb'), export_format='GLB', export_image_format='WEBP', export_image_quality=88, export_yup=True, export_animations=False, export_attributes=False)
print('glb', os.path.getsize(os.path.join(OUT, 'objetos.glb')) // 1024, 'KB')

if VIEW:
    sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .4; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .5, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    su = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); su.data.energy = 4; su.data.angle = .08; su.rotation_euler = (.8, .3, .6); bpy.context.collection.objects.link(su); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60; sc.render.resolution_x = sc.render.resolution_y = 520
    for o in O:
        for q in O: q.hide_render = q is not o
        c = sum((Vector(b) for b in o.bound_box), Vector()) / 8; r = max(o.dimensions); d = Vector({'mochila': (.9, 1.6, .7), 'lona': (0, -1, 1.6)}.get(o.name, (.5, -1.5, .8))).normalized(); cam.location = c + d * r * 2.3; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.clip_start = .01; su.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); su.rotation_euler.x += .5; su.rotation_euler.z += .6; sc.render.filepath = f'{VIEW}/o_{o.name}.png'; bpy.ops.render.render(write_still=True)
