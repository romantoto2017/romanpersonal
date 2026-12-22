"""Modela los objetos del juego y les hornea texturas PBR. Todo sale de este código.

Uso: python objetos.py <carpeta de salida> [carpeta para vistas previas]
"""
import math, os, sys
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix
from scipy import ndimage

OUT, VIEW = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)
rnd = np.random.default_rng(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.render.bake.margin = 6; sc.render.bake.margin_type = 'EXTEND'
VOL = np.random.default_rng(3).random((32, 32, 32)).astype(np.float32)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a * (1 - t) + b * t
C = lambda *c: np.array(c, float)


def noise(p, f, o=1, seed=0.):
    """Ruido de valor fractal en 3D, 0..1."""
    v, a, s = 0, 1, 0
    for i in range(o):
        q = (np.asarray(p) * f * 2 ** i + seed * 7.3 + i * 5.1).reshape(-1, 3).T; fr = q - np.floor(q); q = np.floor(q) + fr * fr * (3 - 2 * fr)
        v = v + a * ndimage.map_coordinates(VOL, q, order=1, mode='grid-wrap').reshape(np.asarray(p).shape[:-1]); s += a; a *= .5
    return v / s


# ---------- Piezas ----------
def obj(name, P, F, part, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, q)) for q in P], [], [tuple(map(int, f)) for f in F]); me.validate(); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); a = me.attributes.new('parte', 'FLOAT', 'POINT'); a.data.foreach_set('value', [float(part)] * len(me.vertices)); return o


def softbox(part, size, r, n=10, at=(0, 0, 0), puff=0, wr=0, f=14, seed=0, fn=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=n, use_grid_fill=True); P = np.array([v.co for v in bm.verts]); F = [[v.index for v in q.verts] for q in bm.faces]; bm.free()
    h = np.array(size) / 2; q = P * h; r = min(r, h.min() * .98); i = np.clip(q, -(h - r), h - r); d = q - i; ln = np.linalg.norm(d, axis=1, keepdims=True); d = d / np.maximum(ln, 1e-9); q = i + d * r
    u = np.clip(P, -1, 1); q = q + d * puff * ((1 - u[:, :1] ** 2) + (1 - u[:, 1:2] ** 2) + (1 - u[:, 2:] ** 2)) * .5
    if wr: q = q + d * (noise(q + 3, f, 3, seed)[:, None] - .5) * wr
    if fn: q = fn(q, u)
    return obj('p', q + np.array(at), F, part)


def tube(part, pts, rad, sides=12, cap=True, sq=(1, 1), up=(0, 0, 1), rough=0, f=30):
    """Tubo por puntos; rad: número o lista; sq aplasta la sección."""
    pts = np.array(pts, float); n = len(pts); rad = np.broadcast_to(np.array(rad, float), (n,)); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); P, F = [], []; U = np.array(up, float)
    for i in range(n):
        a = np.cross(T[i], U); a = a if np.linalg.norm(a) > 1e-3 else np.cross(T[i], [1, .3, 0]); a /= np.linalg.norm(a); b = np.cross(a, T[i])
        for k in range(sides):
            t = k / sides * math.tau; P.append(pts[i] + a * math.cos(t) * rad[i] * sq[0] + b * math.sin(t) * rad[i] * sq[1])
            if i: j = (k + 1) % sides; F.append((B(i - 1, k, sides), B(i - 1, j, sides), B(i, j, sides), B(i, k, sides)))
    P = np.array(P)
    if rough: c = np.repeat(pts, sides, axis=0); d = P - c; P = c + d * (1 + rough * (noise(P, f, 3)[:, None] - .5))
    if cap:
        P = np.vstack([P, pts[0], pts[-1]]); m = n * sides
        F += [(m, (k + 1) % sides, k) for k in range(sides)] + [(m + 1, B(n - 1, k, sides), B(n - 1, (k + 1) % sides, sides)) for k in range(sides)]
    return obj('t', P, F, part)


B = lambda i, k, s: i * s + k


def strip(part, pts, nrm, w, t=.004):
    """Correa plana por puntos con normal conocida."""
    pts, nrm = np.array(pts, float), np.array(nrm, float); T = np.gradient(pts, axis=0); P, F = [], []
    for i in range(len(pts)):
        n = nrm[i] / np.linalg.norm(nrm[i]); s = np.cross(T[i], n); s /= np.linalg.norm(s)
        for e, h in ((-.5, 0), (-.48, 1), (.48, 1), (.5, 0)): P.append(pts[i] + s * e * w + n * h * t)
        if i: F += [(i * 4 - 4 + k, i * 4 - 3 + k, i * 4 + 1 + k, i * 4 + k) for k in range(3)]
    m = len(pts) * 4 - 4; F += [(0, 1, 2, 3)[::-1], (m, m + 1, m + 2, m + 3)]
    return obj('s', P, F, part)


def buckle(part, at, w, h, r=.0022):
    x, y, z = at; q = [(x - w / 2, y, z - h / 2), (x + w / 2, y, z - h / 2), (x + w / 2, y, z + h / 2), (x - w / 2, y, z + h / 2)]; pts = []
    for a, b in zip(q, q[1:] + q[:1]): pts += [np.array(a) * (1 - t) + np.array(b) * t for t in (.12, .5, .88)]
    pts += pts[:2]; return [tube(part, pts, r, 7, False), tube(part, [(x, y + .001, z - h / 2), (x, y + .002, z + h / 2)], r * .7, 6)]


def join(name, objs):
    objs = [o for q in objs for o in (q if isinstance(q, list) else [q])]
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = objs[0]; o.name = o.data.name = name
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o


# ---------- Horneado: mapas de posición, normal, oclusión y parte; el color se pinta en numpy ----------
def bake(o, size, paint, bump=1.0, ao=.75, margin=.006):
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=margin, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
    m = bpy.data.materials.new(o.name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; o.data.materials.clear(); o.data.materials.append(m); out = N['Material Output']; bsdf = N['Principled BSDF']; geo = N.new('ShaderNodeNewGeometry'); em = N.new('ShaderNodeEmission'); at = N.new('ShaderNodeAttribute'); at.attribute_name = 'parte'
    im = bpy.data.images.new('tmp', size, size, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; ti = N.new('ShaderNodeTexImage'); ti.image = im; N.active = ti; R = {}
    def go(k, kind='EMIT'):
        im.generated_color = (0, 0, 0, 0); im.pixels.foreach_set(np.zeros(size * size * 4, np.float32)); bpy.ops.object.bake(type=kind, margin=6); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); R[k] = a.reshape(size, size, 4)[..., :3].astype(float)
    L.new(em.outputs[0], out.inputs[0])
    for k, s in (('pos', geo.outputs['Position']), ('nor', geo.outputs['Normal']), ('pt', geo.outputs['Pointiness']), ('part', at.outputs['Fac'])): L.new(s, em.inputs[0]); go(k)
    L.new(bsdf.outputs[0], out.inputs[0]); go('ao', 'AO')
    P, G, AO, part = R['pos'], R['nor'], R['ao'][..., 0], np.rint(R['part'][..., 0]).astype(int); edge = np.clip((R['pt'][..., 0] - .5) * 2, -1, 1)
    col, rough, metal, h = np.zeros(P.shape), np.full(AO.shape, .8), np.zeros(AO.shape), np.zeros(AO.shape); paint(P, G, AO, part, edge, col, rough, metal, h)
    # el relieve se toma en metros: gradiente de altura contra gradiente de posición en la textura
    px = np.linalg.norm(np.gradient(P, axis=1), axis=2); px = np.clip(np.median(px[px > 1e-6]), 1e-6, None); jump = np.linalg.norm(np.gradient(P, axis=1), axis=2) + np.linalg.norm(np.gradient(P, axis=0), axis=2) > px * 7
    gx, gy = np.gradient(h, axis=1) / px * bump, np.gradient(h, axis=0) / px * bump; gx[jump] = gy[jump] = 0; n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    lin = np.clip(col * (1 - ao + ao * AO[..., None]), 0, 1); srgb = np.where(lin < .0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - .055)
    def img(k, a, data):
        i = bpy.data.images.new(o.name + k, size, size, alpha=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; i.pixels.foreach_set(np.dstack([np.clip(a, 0, 1), np.ones(a.shape[:2])]).astype(np.float32).ravel()); i.update(); i.pack(); t = N.new('ShaderNodeTexImage'); t.image = i; return t
    c, no, orm = img('C', srgb, False), img('N', n * .5 + .5, True), img('R', np.dstack([AO, rough, metal]), True)
    L.new(c.outputs[0], bsdf.inputs['Base Color']); nm = N.new('ShaderNodeNormalMap'); L.new(no.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], bsdf.inputs['Normal']); sp = N.new('ShaderNodeSeparateColor'); L.new(orm.outputs[0], sp.inputs[0]); L.new(sp.outputs[1], bsdf.inputs['Roughness']); L.new(sp.outputs[2], bsdf.inputs['Metallic'])
    for q in (geo, em, at, ti): N.remove(q)
    bpy.data.images.remove(im); print(o.name, sum(len(f.vertices) - 2 for f in o.data.polygons), 'tri'); return o


def canvas(p, scale=1.0):
    """Trama de lona: hilos cruzados."""
    k = 2400 * scale; return .5 + .25 * np.sin((p[..., 0] + p[..., 1] * .7) * k) + .25 * np.sin((p[..., 2] - p[..., 1] * .7) * k)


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


O = [f() for f in (hacha, mochila, palo, piedra, bananas, flor, lona)]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'objetos.glb'), export_format='GLB', export_image_format='WEBP', export_image_quality=88, export_yup=True, export_animations=False, export_attributes=False)
print('glb', os.path.getsize(os.path.join(OUT, 'objetos.glb')) // 1024, 'KB')

if VIEW:
    sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .4; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .5, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    su = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); su.data.energy = 4; su.data.angle = .08; su.rotation_euler = (.8, .3, .6); bpy.context.collection.objects.link(su); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60; sc.render.resolution_x = sc.render.resolution_y = 520
    for o in O:
        for q in O: q.hide_render = q is not o
        c = sum((Vector(b) for b in o.bound_box), Vector()) / 8; r = max(o.dimensions); d = Vector({'mochila': (.9, 1.6, .7), 'lona': (0, -1, 1.6)}.get(o.name, (.5, -1.5, .8))).normalized(); cam.location = c + d * r * 2.3; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.clip_start = .01; su.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); su.rotation_euler.x += .5; su.rotation_euler.z += .6; sc.render.filepath = f'{VIEW}/o_{o.name}.png'; bpy.ops.render.render(write_still=True)
