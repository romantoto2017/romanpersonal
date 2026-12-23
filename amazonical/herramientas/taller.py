"""Taller: piezas sueltas, unión y horneado de texturas PBR. Lo usan objetos.py y avion.py. Coordenadas de Blender: z arriba."""
import math
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix
from scipy import ndimage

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
    for q in bpy.data.objects: q.hide_render = q is not o  # si no, lo ya hecho le da sombra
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
    for q in bpy.data.objects: q.hide_render = False
    bpy.data.images.remove(im); print(o.name, sum(len(f.vertices) - 2 for f in o.data.polygons), 'tri'); return o


def canvas(p, scale=1.0):
    """Trama de lona: hilos cruzados."""
    k = 2400 * scale; return .5 + .25 * np.sin((p[..., 0] + p[..., 1] * .7) * k) + .25 * np.sin((p[..., 2] - p[..., 1] * .7) * k)
