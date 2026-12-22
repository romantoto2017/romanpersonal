"""Renderiza el logo de madera, la tabla de los botones y el tablero de los paneles (WebP con transparencia).

Uso: python letreros.py <fuente.woff2> <carpeta de salida> [logo|tabla|tablero]
"""
import math, os, sys
import bpy, numpy as np
from mathutils import Vector, Matrix

FONT, OUT, ONLY = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else None)
rnd = np.random.default_rng(5)


def scene(w, h, ortho, samples=72):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 88; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; b = wd.node_tree.nodes['Background']; b.inputs[0].default_value = (.42, .55, .40, 1); b.inputs[1].default_value = .55
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.type = 'ORTHO'; c.data.ortho_scale = ortho; c.location = (0, -10, 0); c.rotation_euler = (math.pi / 2, 0, 0); bpy.context.collection.objects.link(c); sc.camera = c
    for e, col, rot, ang in ((5.2, (1, .86, .64), (.75, 0, -.62), .12), (1.5, (.55, .85, .60), (1.1, 0, 1.2), .5)):
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = e; l.data.color = col; l.data.angle = ang; l.rotation_euler = rot; bpy.context.collection.objects.link(l)
    return sc


def mat(name, dark, light, grain=(1.2, 9, 9), rough=.85, moss=0, bump=.5, seed=0, scale=1.0):
    """Madera por nodos: veta estirada, nudos, grietas y musgo donde mira hacia arriba."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .25
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = [g * scale for g in grain]; mp.inputs['Location'].default_value = (seed * 3.7, seed, seed * 1.3); L.new(tc.outputs['Object'], mp.inputs[0])
    def noise(sc, det, src, dist=0): n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = det; n.inputs['Distortion'].default_value = dist; L.new(src, n.inputs['Vector']); return n.outputs[0]
    def ramp(f, *st):
        r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        while len(e) < len(st): e.new(.5)
        for q, (p, c) in zip(e, st): q.position = p; q.color = (*c, 1) if len(c) == 3 else c
        L.new(f, r.inputs[0]); return r.outputs[0]
    g = noise(3.2, 9, mp.outputs[0], .7); g2 = noise(14, 6, mp.outputs[0], .2); big = noise(1.6 * scale, 4, tc.outputs['Object']); k = lambda v: (v, v, v)
    col = ramp(g, (.28, [c * .45 for c in dark]), (.45, dark), (.62, light), (.75, [c * .55 for c in light]))
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .8; L.new(col, mx.inputs[6]); L.new(ramp(g2, (.30, k(.35)), (.55, k(1.0))), mx.inputs[7]); col = mx.outputs[2]
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .75; L.new(col, mx.inputs[6]); L.new(ramp(big, (.34, (.35, .40, .30)), (.62, k(1.0))), mx.inputs[7]); col = mx.outputs[2]
    if moss:
        ge = N.new('ShaderNodeNewGeometry'); se = N.new('ShaderNodeSeparateXYZ'); L.new(ge.outputs['Normal'], se.inputs[0]); a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; L.new(se.outputs[2], a.inputs[0]); a.inputs[1].default_value = .55; L.new(noise(2.6 * scale, 8, tc.outputs['Object']), a.inputs[2]); mm = ramp(a.outputs[0], (1.02 - moss, k(0)), (1.14 - moss, k(1)))
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(mm, mx.inputs[0]); L.new(col, mx.inputs[6]); L.new(ramp(noise(26 * scale, 5, tc.outputs['Object']), (.35, (.030, .050, .010)), (.65, (.150, .205, .035))), mx.inputs[7]); col = mx.outputs[2]
    L.new(col, b.inputs['Base Color']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .05 / scale; ad = N.new('ShaderNodeMath'); ad.operation = 'ADD'; L.new(g, ad.inputs[0]); L.new(g2, ad.inputs[1]); L.new(ad.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m


def flat(name, c, rough=.6, trans=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Subsurface Weight'].default_value = trans; b.inputs['Subsurface Scale'].default_value = .05; return m


def obj(name, P, F, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in P], [], F); me.materials.append(m); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o


def tube(P, r, m, sides=10):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; s = c.splines.new('NURBS'); s.points.add(len(P) - 1); s.use_endpoint_u = True; s.order_u = 4
    for q, p in zip(s.points, P): q.co = (*map(float, p), 1)
    o = bpy.data.objects.new('t', c); c.materials.append(m); c.use_fill_caps = True; bpy.context.collection.objects.link(o); return o


def leaves(items, mats):
    """Hojas acorazonadas con nervadura: items = (pos, dirección, normal, largo)."""
    B = [([], []) for _ in mats]
    for p, d, n, L in items:
        P, F = B[rnd.integers(len(mats))]; d = d / np.linalg.norm(d); s = np.cross(d, n); s /= np.linalg.norm(s); n = np.cross(s, d); b = len(P); cu = rnd.uniform(.15, .5); ns = 9
        for i in range(ns + 1):
            t = i / ns; w = .46 * L * math.sin(math.pi * t ** .62) ** .8 * (1 - .25 * t) + .001
            for e in (-1, -.5, 0, .5, 1): P.append(p + d * L * t + s * w * e + n * L * (-cu * t * t + .20 * abs(e) * w / L * 1.6 + .015 * math.sin(t * 22) * abs(e)))
            if i: F += [(b + (i - 1) * 5 + k, b + (i - 1) * 5 + k + 1, b + i * 5 + k + 1, b + i * 5 + k) for k in range(4)]
    for (P, F), m in zip(B, mats): P and obj('hojas', P, F, m)


def moss(o, n, size, m, up=.35, off=0):
    """Mata corta de musgo en las caras que miran hacia arriba."""
    dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); V = np.array([o.matrix_world @ v.co for v in me.vertices]); T = np.array([t.vertices for t in me.loop_triangles]); A, B, C = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; c = np.cross(B - A, C - A); ar = np.linalg.norm(c, axis=1); nn = c / np.maximum(ar, 1e-9)[:, None]
    ce = (A + B + C) / 3; pat = .5 + .5 * np.sin(ce[:, 0] * 2.3 + off) * np.cos(ce[:, 0] * 5.1 + ce[:, 2] * 3 + off); w = ar * np.clip(nn[:, 2] - up, 0, 1) * (.15 + pat ** 2); k = rnd.choice(len(T), n, p=w / w.sum()); u, v = rnd.random((2, n)); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]
    p = A[k] + (B[k] - A[k]) * u[:, None] + (C[k] - A[k]) * v[:, None]; d = nn[k] * .8 + rnd.normal(0, .45, (n, 3)); d[:, 2] += .25; L = size * rnd.uniform(.4, 1.3, n)[:, None]; s = np.cross(d, rnd.normal(size=(n, 3))); s /= np.linalg.norm(s, axis=1, keepdims=True); P = np.stack([p - s * L * .16, p + s * L * .16, p + d * L], 1).reshape(-1, 3); obj('musgo', P, [(i, i + 1, i + 2) for i in range(0, 3 * n, 3)], m, False)


def plank(w, h, d, m, at=(0, 0, 0), rough=.03, seed=0):
    """Tabla con cantos comidos y puntas desparejas."""
    nx, nz = 120, 12; r = np.random.default_rng(seed); prof = lambda k: np.convolve(r.normal(0, 1, k + 16), np.hanning(9) / 4, 'valid')[:k]; top, bot = prof(nx + 1) * rough, prof(nx + 1) * rough; el, er = prof(nz + 1) * rough * 3, prof(nz + 1) * rough * 3; P, F = [], []
    for y in (-1, 1):
        for j in range(nz + 1):
            for i in range(nx + 1):
                u, v = i / nx, j / nz; x = (u - .5) * w + el[j] * (1 - u) ** 8 + er[j] * u ** 8; z = (v - .5) * h + top[i] * v ** 3 + bot[i] * (1 - v) ** 3; e = min(min(u, 1 - u) * w, min(v, 1 - v) * h) / .05; P.append((x + at[0], y * d / 2 * min(1, .55 + .45 * e) + at[1], z + at[2]))
    n = (nx + 1) * (nz + 1)
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; F += [(a, a + 1, a + nx + 2, a + nx + 1), (n + a, n + a + nx + 1, n + a + nx + 2, n + a + 1)]
    ring = [i for i in range(nx)] + [j * (nx + 1) + nx for j in range(nz)] + [nz * (nx + 1) + i for i in range(nx, 0, -1)] + [j * (nx + 1) for j in range(nz, 0, -1)]
    F += [(a, n + a, n + b, b) for a, b in zip(ring, ring[1:] + ring[:1])]; return obj('tabla', P, F, m)


def save(sc, name): sc.render.filepath = os.path.join(OUT, name + '.webp'); bpy.ops.render.render(write_still=True); print(name, os.path.getsize(sc.render.filepath) // 1024, 'KB')


ROPE = lambda: mat('soga', (.17, .115, .055), (.42, .31, .17), (30, 30, 30), .95, bump=.9)
GREENS = lambda: [flat('h%d' % i, c, .42, .12) for i, c in enumerate(((.030, .085, .016), (.055, .135, .022), (.095, .185, .030), (.020, .060, .014)))]


def logo():
    sc = scene(1680, 460, 10.6); c = bpy.data.curves.new('t', 'FONT'); c.font = bpy.data.fonts.load(FONT); c.body = 'AMAZONICAL'; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.size = 1.62; c.space_character = 1.10; c.extrude = .19; c.bevel_depth = .035; c.bevel_resolution = 3; c.resolution_u = 10
    t = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(t); t.rotation_euler = (math.pi / 2, 0, 0); bpy.context.view_layer.update(); W = t.dimensions.x; k = 9.7 / W; t.scale = (k, k, k); c.materials.append(mat('madera', (.125, .062, .026), (.46, .27, .125), (.42, 5.5, 5.5), .8, moss=.32, bump=.75)); t.location.z = -.06; bpy.context.view_layer.update()
    # cada letra apenas torcida, como clavada a mano
    for i, ch in enumerate(c.body): c.body_format[i].kerning = 0
    H = t.dimensions.y * k / 2 if t.dimensions.y > 3 else t.dimensions.y / 2; m = flat('musgo', (.085, .135, .018), .9); m2 = flat('musgo2', (.155, .200, .030), .9); moss(t, 26000, .060, m, .25); moss(t, 12000, .052, m2, .35, 2.0)
    vine = mat('liana', (.055, .040, .018), (.17, .13, .06), (6, 6, 6), .9); it = []; h = .62
    for sx, x0, x1, z0, am, ph in ((1, -5.1, -3.5, .46, .16, .3), (1, -2.3, -.9, .52, .10, 1.4), (1, 1.5, 5.15, .50, .15, 2.1), (1, -4.4, 1.0, -.60, .10, 1.0), (1, 2.2, 5.0, -.58, .12, 4.0)):
        xs = np.linspace(x0, x1, 46); P = np.stack([xs, -.30 + .16 * np.sin(xs * 3.1 + ph), z0 + am * np.sin(xs * 1.7 + ph) + .05 * np.sin(xs * 6 + ph)], 1); tube(P, .024, vine)
        for i in range(2, 45):
            for _ in range(rnd.integers(1, 4) if z0 > 0 else rnd.integers(0, 3)):
                a = rnd.uniform(0, math.tau); it.append((P[i] + rnd.normal(0, .02, 3), np.array([math.cos(a), -.35, math.sin(a) * .7 - .55]), np.array([rnd.normal(0, .35), -1, .55 + rnd.normal(0, .3)]), rnd.uniform(.12, .25)))
    for x0, z0, n in ((-4.8, .42, 9), (4.7, .46, 8), (-1.75, .55, 4)):  # gajos que cuelgan
        for j in range(3): Lh = rnd.uniform(.35, .75); xs = x0 + rnd.normal(0, .16); P = np.stack([xs + .05 * np.sin(np.linspace(0, 4, 9) + j), np.full(9, -.34 - .03 * j), z0 - np.linspace(0, Lh, 9)], 1); tube(P, .010, vine); it += [(P[i], np.array([rnd.normal(0, .8), -.3, -.9]), np.array([rnd.normal(0, .3), -1, .4]), rnd.uniform(.09, .16)) for i in range(1, 9) for _ in range(2)]
    leaves(it, GREENS()); save(sc, 'logo')


def tabla():
    sc = scene(1040, 176, 6.6); plank(6.2, .92, .16, mat('m', (.110, .058, .026), (.40, .25, .125), (.26, 6, 6), .85, moss=.10, bump=.8, seed=2), seed=4, rough=.018); so = ROPE()
    for x in (-2.78, 2.78):
        for k in range(3): xs = x + (k - 1) * .060; tube([(xs, .10, -.50), (xs, -.02, -.53), (xs + .01, -.115, -.46), (xs - .01, -.120, 0), (xs + .01, -.115, .46), (xs, -.02, .53), (xs, .10, .50)], .029, so)
    save(sc, 'tabla')


def tablero():
    sc = scene(1360, 900, 10.2, 64); m = [mat('m%d' % i, (.060 + .012 * i, .036 + .006 * i, .020), (.215 + .03 * i, .135 + .02 * i, .072), (.20, 5, 5), .9, bump=.7, seed=i * 5 + 1, scale=.9) for i in range(3)]
    for i in range(6): plank(9.5, .985, .14, m[i % 3], (rnd.normal(0, .04), .06 + rnd.uniform(-.015, .015), (i - 2.5) * 1.0), seed=20 + i, rough=.015)
    bam = mat('bambu', (.16, .125, .040), (.43, .36, .145), (.35, 7, 7), .5, bump=.25); bv = mat('bambuV', (.16, .125, .040), (.43, .36, .145), (7, 7, .35), .5, bump=.25)
    def cane(a, b, mt):
        a, b = np.array(a, float), np.array(b, float); tube([a + (b - a) * t for t in np.linspace(0, 1, 8)], .135, mt); L = np.linalg.norm(b - a)
        for s in np.arange(rnd.uniform(.3, .8), L, 1.25): q = a + (b - a) * s / L; e = (b - a) / L * .022; tube([q - e, q, q + e], .150, mt)
    for z in (-3.05, 3.05): cane((-4.98, -.10, z), (4.98, -.10, z), bam)
    for x in (-4.62, 4.62): cane((x, -.22, -3.32), (x, -.22, 3.32), bv)
    so = ROPE()
    for x in (-4.62, 4.62):
        for z in (-3.05, 3.05):
            for s in (-1, 1):
                for k in range(4): o = (k - 1.5) * .062; tube([(x - .20 + o * .7, -.05, z - s * .20 - s * o * .7), (x - .15 + o * .7, -.30, z - s * .15 - s * o * .7), (x + o * .7, -.395 - .02 * (s > 0), z - s * o * .7), (x + .15 + o * .7, -.30, z + s * .15 - s * o * .7), (x + .20 + o * .7, -.05, z + s * .20 - s * o * .7)], .034, so)
    vine = mat('liana', (.055, .040, .018), (.17, .13, .06), (6, 6, 6), .9); it = []
    for x0, x1, ph in ((-5.0, -1.6, 0), (2.6, 5.0, 2)):
        xs = np.linspace(x0, x1, 26); P = np.stack([xs, -.26 + .10 * np.sin(xs * 3 + ph), 3.05 + .13 * np.sin(xs * 2.2 + ph)], 1); tube(P, .022, vine)
        for i in range(1, 25):
            for _ in range(3): a = rnd.uniform(0, math.tau); it.append((P[i], np.array([math.cos(a), -.3, math.sin(a) * .5 - .5]), np.array([rnd.normal(0, .35), -1, .5]), rnd.uniform(.13, .27)))
    leaves(it, GREENS()); save(sc, 'tablero')


for f in (logo, tabla, tablero):
    if ONLY in (None, f.__name__): f()
