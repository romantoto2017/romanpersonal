"""Cuerpos humanos a partir de los recursos CC0 de MakeHuman: malla, esqueleto simplificado, ropa, pelo y texturas.

Lo usan hombre.py (el protagonista) y gente.py (los pasajeros). Necesita el paquete de Python "bpy".
"""
import json, math, os
import bpy, numpy as np
from PIL import Image
from scipy import ndimage
from mathutils import Vector

sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
KEEP = {'root': None, 'spine03': 'root', 'spine01': 'spine03', 'neck01': 'spine01', 'head': 'neck01'}
for s in 'LR':
    KEEP |= {f'clavicle.{s}': 'spine01', f'upperarm01.{s}': f'clavicle.{s}', f'lowerarm01.{s}': f'upperarm01.{s}', f'lowerarm02.{s}': f'lowerarm01.{s}', f'wrist.{s}': f'lowerarm02.{s}',
             f'upperleg01.{s}': 'root', f'lowerleg01.{s}': f'upperleg01.{s}', f'foot.{s}': f'lowerleg01.{s}'}
    for k in range(1, 6):
        for j in range(1, 4): KEEP[f'finger{k}-{j}.{s}'] = f'wrist.{s}' if j == 1 else f'finger{k}-{j - 1}.{s}'
KN = list(KEEP); KI = {n: i for i, n in enumerate(KN)}


def reduce(n):
    n = n.replace('____head', '')
    if n in KEEP: return n
    s = n[-2:] if n[-2:] in ('.L', '.R') else ''
    b = n[:-2] if s else n
    for a, c in (('spine05', 'root'), ('pelvis', 'root'), ('spine04', 'root'), ('spine02', 'spine03'), ('breast', 'spine01'), ('neck', 'neck01'), ('shoulder01', 'upperarm01'), ('upperarm', 'upperarm01'),
                 ('metacarpal', 'wrist'), ('upperleg', 'upperleg01'), ('lowerleg', 'lowerleg01'), ('toe', 'foot')):
        if b.startswith(a): return c + (s if c not in ('root', 'spine03', 'spine01', 'neck01') else '')
    return 'head'


def faces(d):
    """Decodifica las caras del formato JSON v3 de three.js."""
    f, i, out = d['faces'], 0, []
    while i < len(f):
        t = f[i]; i += 1; q = 4 if t & 1 else 3
        v = f[i:i + q]; i += q
        m = f[i] if t & 2 else 0; i += 1 if t & 2 else 0
        i += 1 if t & 4 else 0
        uv = f[i:i + q] if t & 8 else [0] * q; i += q if t & 8 else 0
        i += 1 if t & 16 else 0
        i += q if t & 32 else 0
        i += 1 if t & 64 else 0
        i += q if t & 128 else 0
        out.append((v, uv, m))
    return out


# ---------- Texturas ----------
def new_image(name, a, alpha=False):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=alpha); im.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel()); im.update(); im.pack(); return im


def material(name, image, normal=None, rough=.7, alpha=False, spec=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    t = N.new('ShaderNodeTexImage'); t.image = image; L.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    if alpha:
        g = N.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .42; L.new(t.outputs['Alpha'], g.inputs[0]); L.new(g.outputs[0], b.inputs['Alpha'])
    if normal:
        n = N.new('ShaderNodeTexImage'); n.image = normal; k = N.new('ShaderNodeNormalMap'); L.new(n.outputs['Color'], k.inputs['Color']); L.new(k.outputs['Normal'], b.inputs['Normal'])
    return m


def noise(size, cell, seed=0):
    r = np.random.default_rng(seed).random((size // cell + 1,) * 2); return np.clip(ndimage.zoom(r, size / r.shape[0], order=3, mode='wrap')[:size, :size], 0, 1)


def normal_from(h, k):
    dx, dy = np.gradient(h, axis=1) * k, np.gradient(h, axis=0) * k; n = np.dstack([-dx, -dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n


def pack(name, a, normal=False):
    a = np.dstack([a * .5 + .5, np.ones(a.shape[:2])]) if normal else a
    if a.shape[2] == 3: a = np.dstack([a, np.ones(a.shape[:2])])
    im = new_image(name, a, True); im.colorspace_settings.name = 'Non-Color' if normal else 'sRGB'; return im


class Humano:
    """Un cuerpo con sus proporciones (targets: [(nombre, peso)…]) y su alto en metros."""
    base = raw = names = None

    def __init__(s, nombre, data, targets, alto):
        C = Humano
        if C.base is None:
            C.base = json.load(open(data + 'models/human_full_size.json')); C.raw = np.memmap(data + 'targets/targets.bin', dtype='<i2', mode='r')
            C.names = {n: i for i, n in enumerate(sorted(json.load(open(data + '../../src/json/targets/target-list.json'))['targets']))}
            C.BN = [b['name'] for b in C.base['bones']]; C.rmap = np.array([KI[reduce(n)] for n in C.BN]); C.WB = s.weights(C.base['skinIndices'], C.base['skinWeights'])
            C.body = [f for f in faces(C.base) if f[2] == 0]; C.UV = np.array(C.base['uvs'][0]).reshape(-1, 2)
        s.data, s.nombre = data, nombre; V = np.array(C.base['vertices'], float).reshape(-1, 3); s.NV = len(V)
        for n, w in targets: V += s.target(n) * w
        s.V = V; i = [i for f in C.body for i in f[0]]; s.floor = V[i, 1].min(); s.S = alto / (V[i, 1].max() - s.floor); s.arm = None; s.esqueleto()

    def target(s, n):
        i = Humano.names['data/targets/' + n + '.target']; return np.array(Humano.raw[i * s.NV * 3:(i + 1) * s.NV * 3], float).reshape(-1, 3) * 1e-3

    def to(s, p): return Vector((p[0] * s.S, -p[2] * s.S, (p[1] - s.floor) * s.S))  # y arriba -> z arriba

    def joint(s, n): return s.V[Humano.base['metadata']['joint_pos_idxs'][n]].mean(0)

    @staticmethod
    def weights(si, sw):
        si, sw = np.array(si).reshape(-1, 4), np.array(sw, float).reshape(-1, 4); W = np.zeros((len(si), len(KN)))
        for c in range(4): np.add.at(W, (np.arange(len(si)), Humano.rmap[np.clip(si[:, c], 0, len(Humano.BN) - 1)]), sw[:, c])
        return W / np.maximum(W.sum(1, keepdims=True), 1e-9)

    def proxy(s, path, V=None):
        d = json.load(open(s.data + 'proxies/' + path + '.json')); r = np.array(d['ref_vIdxs']); w = np.array(d['weights'], float); md = d['metadata']; V = s.V if V is None else V
        P = (V[r] * w[..., None]).sum(1) + np.array(d['offsets'], float); W = np.clip((Humano.WB[r] * w[..., None]).sum(1), 0, None); W /= W.sum(1, keepdims=True)
        return P, faces(d), np.array(d['uvs'][0]).reshape(-1, 2), W, md.get('deleteVerts') or md.get('delete_verts') or []

    def esqueleto(s):
        arm = s.arm = bpy.data.objects.new(s.nombre, bpy.data.armatures.new(s.nombre)); bpy.context.collection.objects.link(arm)
        bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); TAIL = {'spine03': 'spine02', 'spine01': 'spine01', 'neck01': 'neck03', 'root': 'spine05'}
        for n, p in KEEP.items():
            b = arm.data.edit_bones.new(n); b.head = s.to(s.joint(n + '____head')); t = n
            for a, c in (('upperarm', 'upperarm02'), ('upperleg', 'upperleg02'), ('lowerleg', 'lowerleg02')):
                if n.startswith(a): t = c + n[-2:]
            b.tail = s.to(s.joint(TAIL.get(n, t) + '____tail'))
            if n.startswith('wrist'): b.tail = s.to(s.joint('finger3-1' + n[-2:] + '____head'))
            if p: b.parent = arm.data.edit_bones[p]
        bpy.ops.object.mode_set(mode='OBJECT')

    def mesh(s, name, P, F, UV, W, mat, smooth=True, claves=None, ratio=1):
        """claves: {nombre: posiciones} para gestos; ratio < 1 simplifica la malla (sin gestos)."""
        used = sorted({i for f in F for i in f[0]}); idx = {v: i for i, v in enumerate(used)}
        me = bpy.data.meshes.new(name); me.from_pydata([s.to(P[i]) for i in used], [], [[idx[i] for i in f[0]] for f in F]); uv = me.uv_layers.new(name='UV')
        uv.data.foreach_set('uv', np.array([UV[j] for f in F for j in f[1]], np.float32).ravel()); me.validate(); me.materials.append(mat)
        me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.parent = s.arm
        for k, n in enumerate(KN):
            w = W[used, k]; ids = np.nonzero(w > .004)[0]
            if len(ids):
                g = o.vertex_groups.new(name=n)
                for i in ids: g.add([int(i)], float(w[i]), 'REPLACE')
        if ratio < 1:
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
        if claves:
            o.shape_key_add(name='Basis')
            for n, Q in claves.items(): k = o.shape_key_add(name=n, from_mix=False); k.value = 0; k.data.foreach_set('co', np.array([s.to(Q[i]) for i in used], np.float32).ravel())
        o.modifiers.new('Esqueleto', 'ARMATURE').object = s.arm
        return o

    def load(s, path, size=None):
        im = Image.open(s.data + path).convert('RGBA')
        if size: im = im.resize((size, size), Image.LANCZOS)
        return np.asarray(im, np.float32)[::-1] / 255  # fila 0 abajo, como Blender

    def raster(s, F, P, size, UV=None):
        """Pinta un atributo por vértice (n×k) en el espacio UV."""
        UV = Humano.UV if UV is None else UV; k = P.shape[1]; out = np.zeros((size, size, k)); hit = np.zeros((size, size), bool)
        for v, u, _ in F:
            for a in ((0, 1, 2), (0, 2, 3))[:len(v) - 2]:
                q = UV[[u[j] for j in a]] * size - .5; c = P[[v[j] for j in a]]
                lo = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(q.max(0)).astype(int) + 2, size)
                e = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
                if abs(e) < 1e-9 or (hi <= lo).any(): continue
                yy, xx = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]]
                b1 = ((xx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (yy - q[0, 1])) / e; b2 = ((q[1, 0] - q[0, 0]) * (yy - q[0, 1]) - (xx - q[0, 0]) * (q[1, 1] - q[0, 1])) / e
                m = (b1 > -.15) & (b2 > -.15) & (b1 + b2 < 1.15); y, x = yy[m], xx[m]
                out[y, x] = c[0] + b1[m][:, None] * (c[1] - c[0]) + b2[m][:, None] * (c[2] - c[0]); hit[y, x] = True
        return out, hit

    def normales(s, P=None, F=None):
        P = s.V if P is None else P; F = Humano.body if F is None else F; N = np.zeros_like(P)
        for f, _, _ in F: q = P[f]; N[f] += np.cross(q[2] - q[0], q[-1] - q[1])
        return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
