"""Arma al protagonista (cuerpo, ropa, pelo, barba, esqueleto) y lo exporta a hombre.glb.

Uso: python hombre.py <carpeta public/data de makehuman-data> <salida.glb> [vista.png]
Necesita el paquete de Python "bpy". Los recursos base de MakeHuman son CC0; la barba es propia.
"""
import json, math, os, sys
import bpy, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from mathutils import Vector

DATA, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
VIEW = sys.argv[3] if len(sys.argv) > 3 else None
rnd = np.random.default_rng(7)
base = json.load(open(DATA + 'models/human_full_size.json'))
NV = len(base['vertices']) // 3
raw = np.memmap(DATA + 'targets/targets.bin', dtype='<i2', mode='r')
names = sorted(json.load(open(DATA + '../../src/json/targets/target-list.json'))['targets'])


def target(n):
    i = names.index('data/targets/' + n + '.target')
    return np.array(raw[i * NV * 3:(i + 1) * NV * 3], float).reshape(-1, 3) * 1e-3


# ---------- Cuerpo ----------
V = np.array(base['vertices'], float).reshape(-1, 3)
M = 'macrodetails/'
for n, w in [(M + 'caucasian-male-young', .66), (M + 'caucasian-male-old', .16), (M + 'african-male-young', .09), (M + 'asian-male-young', .09),
             (M + 'universal-male-young-averagemuscle-averageweight', .55), (M + 'universal-male-young-maxmuscle-averageweight', .45),
             (M + 'height/male-young-averagemuscle-averageweight-maxheight', .10),
             (M + 'proportions/male-young-averagemuscle-averageweight-idealproportions', .35),
             ('head/head-rectangular', .35), ('chin/chin-jaw-drop-more', .15), ('chin/chin-width-max', .25), ('eyebrows/eyebrows-trans-depth-more', .45), ('eyebrows/eyebrows-trans-vert-less', .25),
             ('forehead/forehead-trans-depth-backward', .2), ('nose/nose-hump-morehump', .35), ('nose/nose-width2-max', .2), ('nose/nose-point-down', .1), ('nose/nose-volume-potato', .15), ('head/head-age-more', .35),
             ('cheek/l-cheek-volume-deflate', .35), ('cheek/r-cheek-volume-deflate', .35), ('cheek/l-cheek-bones-out', .3), ('cheek/r-cheek-bones-out', .3), ('neck/neck-scale-horiz-more', .3)]:
    V += target(n) * w
FACES_UV = base['uvs'][0]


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


BF = faces(base)
body = [f for f in BF if f[2] == 0]

# ---------- Esqueleto simplificado ----------
JP = base['metadata']['joint_pos_idxs']
joint = lambda n: V[JP[n]].mean(0)
KEEP = {'root': None, 'spine03': 'root', 'spine01': 'spine03', 'neck01': 'spine01', 'head': 'neck01'}
for s in 'LR':
    KEEP |= {f'clavicle.{s}': 'spine01', f'upperarm01.{s}': f'clavicle.{s}', f'lowerarm01.{s}': f'upperarm01.{s}', f'lowerarm02.{s}': f'lowerarm01.{s}', f'wrist.{s}': f'lowerarm02.{s}',
             f'upperleg01.{s}': 'root', f'lowerleg01.{s}': f'upperleg01.{s}', f'foot.{s}': f'lowerleg01.{s}'}
    for k in range(1, 6):
        for j in range(1, 4): KEEP[f'finger{k}-{j}.{s}'] = f'wrist.{s}' if j == 1 else f'finger{k}-{j - 1}.{s}'


def reduce(n):
    n = n.replace('____head', '')
    if n in KEEP: return n
    s = n[-2:] if n[-2:] in ('.L', '.R') else ''
    b = n[:-2] if s else n
    for a, c in (('spine05', 'root'), ('pelvis', 'root'), ('spine04', 'root'), ('spine02', 'spine03'), ('breast', 'spine01'), ('neck', 'neck01'), ('shoulder01', 'upperarm01'), ('upperarm', 'upperarm01'),
                 ('metacarpal', 'wrist'), ('upperleg', 'upperleg01'), ('lowerleg', 'lowerleg01'), ('toe', 'foot')):
        if b.startswith(a): return c + (s if c not in ('root', 'spine03', 'spine01', 'neck01') else '')
    return 'head'


BN = [b['name'] for b in base['bones']]; KN = list(KEEP); KI = {n: i for i, n in enumerate(KN)}
rmap = np.array([KI[reduce(n)] for n in BN])


def weights(si, sw):
    si, sw = np.array(si).reshape(-1, 4), np.array(sw, float).reshape(-1, 4)
    W = np.zeros((len(si), len(KN)))
    for c in range(4): np.add.at(W, (np.arange(len(si)), rmap[np.clip(si[:, c], 0, len(BN) - 1)]), sw[:, c])
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


WB = weights(base['skinIndices'], base['skinWeights'])


def proxy(path):
    d = json.load(open(DATA + 'proxies/' + path + '.json')); r = np.array(d['ref_vIdxs']); w = np.array(d['weights'], float); o = np.array(d['offsets'], float)
    md = d['metadata']; sc = np.ones(3)
    P = (V[r] * w[..., None]).sum(1) + o * sc
    W = (WB[r] * w[..., None]).sum(1); W = np.clip(W, 0, None); W /= W.sum(1, keepdims=True)
    dv = md.get('deleteVerts') or md.get('delete_verts') or []
    return P, faces(d), np.array(d['uvs'][0]).reshape(-1, 2), W, dv


# ---------- Escena ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
S = 1.80 / (V[[i for f in body for i in f[0]], 1].max() - V[[i for f in body for i in f[0]], 1].min())
floor = V[[i for f in body for i in f[0]], 1].min()
to = lambda p: Vector((p[0] * S, -p[2] * S, (p[1] - floor) * S))  # y arriba -> z arriba

arm = bpy.data.objects.new('Hombre', bpy.data.armatures.new('Hombre')); bpy.context.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
TAIL = {'spine03': 'spine02', 'spine01': 'spine01', 'neck01': 'neck03', 'root': 'spine05'}
for n, p in KEEP.items():
    b = arm.data.edit_bones.new(n); b.head = to(joint(n + '____head')); t = n
    if n.startswith('upperarm'): t = 'upperarm02' + n[-2:]
    elif n.startswith('upperleg'): t = 'upperleg02' + n[-2:]
    elif n.startswith('lowerleg'): t = 'lowerleg02' + n[-2:]
    b.tail = to(joint(TAIL.get(n, t) + '____tail'))
    if n.startswith('wrist'): b.tail = to(joint('finger3-1' + n[-2:] + '____head'))
    if p: b.parent = arm.data.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')


def tex(path, gray=False):
    im = bpy.data.images.load(os.path.abspath(path)); im.pack(); im.colorspace_settings.name = 'Non-Color' if gray else 'sRGB'; return im


def px(im): return np.array(im.pixels[:], np.float32).reshape(im.size[1], im.size[0], 4)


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


def mesh(name, P, F, UV, W, mat, smooth=True):
    used = sorted({i for f in F for i in f[0]}); idx = {v: i for i, v in enumerate(used)}
    me = bpy.data.meshes.new(name); me.from_pydata([to(P[i]) for i in used], [], [[idx[i] for i in f[0]] for f in F]); uv = me.uv_layers.new(name='UV')
    uv.data.foreach_set('uv', np.array([UV[j] for f in F for j in f[1]], np.float32).ravel()); me.validate(); me.materials.append(mat)
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.parent = arm
    for k, n in enumerate(KN):
        w = W[used, k]; ids = np.nonzero(w > .004)[0]
        if len(ids):
            g = o.vertex_groups.new(name=n)
            for i in ids: g.add([int(i)], float(w[i]), 'REPLACE')
    o.modifiers.new('Esqueleto', 'ARMATURE').object = arm
    return o


# ---------- Ropa ----------
cP, cF, cU, cW, cD = proxy('clothes/male_casualsuit01/male_casualsuit01')
sP, sF, sU, sW, sD = proxy('clothes/shoes02/shoes02')
hP, hF, hU, hW, _ = proxy('hair/short02/short02')
eP, eF, eU, eW, _ = proxy('eyes/HighPolyEyes/HighPolyEyes')
bP, bF, bU, bW, _ = proxy('eyebrows/eyebrow001/eyebrow001')
lP, lF, lU, lW, _ = proxy('eyelashes/Eyelashes01/Eyelashes01')
UV = np.array(FACES_UV).reshape(-1, 2)
eF = [f for f in eF if not (eU[f[1], 0].mean() > .86 and eU[f[1], 1].mean() < .16)]  # sin la córnea transparente

hide = np.array(cD, bool) | np.array(sD, bool)
skin = [f for f in body if not all(hide[i] for i in f[0])]

# ---------- Medidas de la cara (en decímetros, como la malla original) ----------
SI, SW = np.array(base['skinIndices']).reshape(-1, 4), np.array(base['skinWeights'], float).reshape(-1, 4)
group = lambda *pre: np.isin(SI, [i for i, n in enumerate(BN) if n.startswith(pre)])
lipw = (SW * group('oris')).sum(1)
bodyv = np.zeros(NV, bool); bodyv[[i for f in body for i in f[0]]] = True
VN = np.zeros_like(V)
for f, _, _ in body:
    q = V[f]; VN[f] += np.cross(q[2] - q[0], q[-1] - q[1])
VN /= np.maximum(np.linalg.norm(VN, axis=1, keepdims=True), 1e-9)
eye = eP.mean(0); mid = bodyv & (np.abs(V[:, 0]) < .06) & (V[:, 2] > .9)
nose = V[mid & (V[:, 1] < eye[1]) & (V[:, 1] > eye[1] - .6)]; nose = nose[nose[:, 2].argmax()]
MY, EY = nose[1] - .255, eye[1]  # línea de la boca y altura de los ojos
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def beard(p):
    """Densidad de barba (0..1) y si el punto es de bigote."""
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    t = np.clip((1.50 - z) / .95, 0, 1.1); line = MY + .02 + (EY - .02 - MY) * t ** 1.55
    d = sm(.05, -.06, y - line) * sm(.36, .50, z) * sm(-.62, -.50, y - MY)
    d *= 1 - sm(.80, .88, x)
    lips = sm(1.25, .95, np.hypot(x / .27, (y - MY + .005) / .095)); d *= 1 - lips
    m = sm(.075, .10, y - MY) * sm(.215, .165, y - MY - .06 * x / .3) * sm(.40, .30, x) * (z > 1.2)
    side = sm(.24, .29, x) * sm(.46, .38, x) * sm(.12, .04, y - MY) * (z > 1.1)
    return np.maximum(d, np.maximum(m, side)), m > .3


def raster(F, P, size):
    """Pinta un atributo por vértice (n×k) en el espacio UV de la piel."""
    k = P.shape[1]; out = np.zeros((size, size, k)); hit = np.zeros((size, size), bool)
    for v, u, _ in F:
        for a in ((0, 1, 2), (0, 2, 3))[:len(v) - 2]:
            q = UV[[u[j] for j in a]] * size - .5; c = P[[v[j] for j in a]]
            lo = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(q.max(0)).astype(int) + 2, size)
            e = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
            if abs(e) < 1e-9: continue
            yy, xx = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]]
            b1 = ((xx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (yy - q[0, 1])) / e; b2 = ((q[1, 0] - q[0, 0]) * (yy - q[0, 1]) - (xx - q[0, 0]) * (q[1, 1] - q[0, 1])) / e
            m = (b1 > -.15) & (b2 > -.15) & (b1 + b2 < 1.15); y, x = yy[m], xx[m]
            out[y, x] = c[0] + b1[m][:, None] * (c[1] - c[0]) + b2[m][:, None] * (c[2] - c[0]); hit[y, x] = True
    return out, hit


def load(path, size=None):
    im = Image.open(DATA + path).convert('RGBA')
    if size: im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, np.float32)[::-1] / 255  # fila 0 abajo, como Blender


def noise(size, cell, seed=0):
    r = np.random.default_rng(seed).random((size // cell + 1,) * 2); return np.clip(ndimage.zoom(r, size / r.shape[0], order=3, mode='wrap')[:size, :size], 0, 1)


def normal_from(h, k):
    dx, dy = np.gradient(h, axis=1) * k, np.gradient(h, axis=0) * k; n = np.dstack([-dx, -dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n


def pack(name, a, normal=False):
    a = np.dstack([a * .5 + .5, np.ones(a.shape[:2])]) if normal else a
    if a.shape[2] == 3: a = np.dstack([a, np.ones(a.shape[:2])])
    im = new_image(name, a, True); im.colorspace_settings.name = 'Non-Color' if normal else 'sRGB'; return im


# ---------- Piel ----------
N = 1024; al = load('skins/young_caucasian_male/textures/young_lightskinned_male_diffuse2.png', N)[..., :3]
pos, hit = raster([f for f in body if WB[f[0], KI['head']].mean() > .3], V, N)
bd = np.where(hit, beard(pos)[0], 0); bd = ndimage.gaussian_filter(bd, 3.5)
fine, mott = noise(N, 2, 1), noise(N, 42, 2)
al = al * np.array([.90, .80, .72]) * (.93 + .10 * fine[..., None]) * (.93 + .14 * mott[..., None])
fr = hit * np.exp(-((pos[..., 1] - 8.45) / .16) ** 2 - ((np.abs(pos[..., 0]) - .35) / .30) ** 2) * (pos[..., 2] > 1)  # sol en pómulos y nariz
al = al * (1 - fr[..., None] * np.array([.02, .09, .10]))
stub = np.clip(bd * (.60 + .45 * (noise(N, 2, 5) - .5)), 0, .8)[..., None]
al = al * (1 - stub) + np.array([.115, .072, .045]) * stub
pore = ndimage.gaussian_filter(noise(N, 2, 9), .7) + .6 * ndimage.gaussian_filter(al.mean(2), 1) + .25 * noise(N, 5, 11)
SKIN = material('Piel', pack('piel', al), pack('pielN', normal_from(pore, .62), True), .56, spec=.42)

# ---------- Ropa: camisa caqui gastada y pantalón marrón ----------
c = load('proxies/clothes/male_casualsuit01/textures/male_casualsuit01_diffuse.png', N)[..., :3]; ao = load('proxies/clothes/male_casualsuit01/textures/male_casualsuit01_ao.png', N)[..., :1]
nr = load('proxies/clothes/male_casualsuit01/textures/male_casualsuit01_normal.png', N)[..., :3] * 2 - 1
yy, xx = np.mgrid[0:N, 0:N] / N; pants = ((xx > .335) & (xx < .715))[..., None]; lum = c.mean(2, keepdims=True)
weave = (.5 + .25 * np.sin(np.arange(N) * math.pi * .8)[None, :] + .25 * np.sin(np.arange(N) * math.pi * .8)[:, None])[..., None]
dirt, wear = noise(N, 60, 21)[..., None], noise(N, 14, 22)[..., None]
shirt = np.array([.40, .355, .245]) * (lum / .27) ** 1.15; trous = np.array([.250, .195, .140]) * (lum / .30) ** 1.1
top = (yy > .80) & (xx < .32)  # tapas de zapatos y puños: quedan como están
col = np.where(pants, trous, shirt); col = np.where(top[..., None], c * .6, col)
col = col * (.35 + .65 * ao) * (.95 + .07 * weave) * (.90 + .16 * wear)
k = .30 * sm(.45, .95, .55 * dirt + .45 * wear); col = col * (1 - k) + np.array([.12, .085, .05]) * k
nn = nr + np.dstack([np.gradient(weave[..., 0], axis=1), np.gradient(weave[..., 0], axis=0), np.zeros((N, N))]) * .25; nn /= np.linalg.norm(nn, axis=2, keepdims=True)
ROPA = material('Ropa', pack('ropa', col), pack('ropaN', nn, True), .93, spec=.2)
sh = load('proxies/clothes/shoes02/textures/shoes02_diffuse.png')[..., :3]; ZAP = material('Botines', pack('botines', sh * np.array([.95, .78, .62])), None, .72)

# ---------- Pelo ----------
hc = load('proxies/hair/short02/textures/short02_diffuse.png'); hc[..., :3] = hc[..., :3] * np.array([.62, .50, .42]); PELO = material('Pelo', pack('pelo', hc), None, .62, True, .3)
OJO = material('Ojos', pack('ojos', load('proxies/eyes/HighPolyEyes/textures/brownlight_eye.png', 256) * np.array([.92, .90, .88, 1])), None, .08)
CEJ = material('Cejas', pack('cejas', load('proxies/eyebrows/eyebrow001/textures/eyebrow001.png', 256) * np.array([.55, .45, .38, 1])), None, .8, True, .2)
PES = material('Pestañas', pack('pest', load('proxies/eyelashes/Eyelashes01/textures/eyelashes01.png', 256) * np.array([.4, .35, .3, 1])), None, .8, True, .2)


def strands():
    """Atlas de 4 mechones; la raíz va abajo. Se dibuja al triple y se reduce."""
    W, H, K = 1024, 256, 3; im = Image.new('L', (W * K, H * K)); sh = Image.new('L', (W * K, H * K), 90); a, b = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    for col in range(4):
        for _ in range(58):
            x0 = (col + .5 + rnd.normal(0, .20)) * W / 4; L = H * rnd.uniform(.5, .97) * (1 - .35 * abs(x0 / W * 4 - col - .5) * 2); pts = []; lean, wav, ph = rnd.normal(0, 26), rnd.uniform(0, 9), rnd.uniform(0, 6)
            lo, hi = col * W / 4 + 5, (col + 1) * W / 4 - 5
            t0 = rnd.uniform(0, .30)
            for t in np.linspace(t0, 1, 18): pts.append((np.clip(x0 + lean * t * t + wav * math.sin(ph + t * 7) * t, lo, hi) * K, (H - L * t) * K))
            v = int(np.clip(rnd.normal(118, 46), 30, 245))
            for j in range(17):
                w = max(1, int(round((2.5 * min(1, .35 + j / 4) * (1 - (j / 17) ** 2) + .6) * K))); a.line(pts[j:j + 2], 255, w); b.line(pts[j:j + 2], v, w)
    al_, sh_ = (np.asarray(q.resize((W, H), Image.LANCZOS), np.float32)[::-1] / 255 for q in (im, sh))
    sh_ = np.where(al_ > .15, sh_, .42); c = np.array([.052, .030, .018]) + sh_[..., None] ** 1.6 * np.array([.40, .245, .145]); return np.dstack([c, al_])


MECH = material('Mechones', pack('mechones', strands()), None, .58, True, .35)


def samples(tris, P, dens, n):
    """n puntos al azar sobre los triángulos, según densidad × área."""
    A, B, C = P[tris[:, 0]], P[tris[:, 1]], P[tris[:, 2]]; ar = np.linalg.norm(np.cross(B - A, C - A), axis=1); w = ar * dens(((A + B + C) / 3)); k = rnd.choice(len(tris), n, p=w / w.sum())
    u, v = rnd.random((2, n)); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; return k, np.dstack([1 - u - v, u, v])[0]


def cards(name, tris, P, VNo, Wt, dens, n, flow, seg=3):
    k, bc = samples(tris, P, dens, n); p = (P[tris[k]] * bc[..., None]).sum(1); nn = (VNo[tris[k]] * bc[..., None]).sum(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); w = (Wt[tris[k]] * bc[..., None]).sum(1)
    PP, FF, UU, WW, NN = [], [], [], [], []
    for i in range(n):
        d, L, wd, grav = flow(p[i], nn[i]); d = d / np.linalg.norm(d); s = np.cross(d, nn[i]); s /= max(np.linalg.norm(s), 1e-6); a = rnd.normal(0, .45); s = s * math.cos(a) + nn[i] * math.sin(a)
        c0, b0 = rnd.integers(4), len(PP); q = p[i] - nn[i] * .012
        for j in range(seg + 1):
            t = j / seg
            for e in (-1, 1): PP.append(q + s * e * wd * .5 * (1 - .25 * t)); UU.append(((c0 + .5 + e * .49) / 4, .01 + .98 * t)); WW.append(w[i]); NN.append(nn[i] * .75 + d * .1 + s * e * .35)
            if j < seg: m = b0 + j * 2; FF.append(([m, m + 1, m + 3, m + 2],) * 2 + (0,)); d = d + np.array([0, -grav, 0]) / seg; d /= np.linalg.norm(d); q = q + d * L / seg
    o = mesh(name, np.array(PP), FF, np.array(UU), np.array(WW), MECH); nr_ = np.array(NN); nr_ /= np.linalg.norm(nr_, axis=1, keepdims=True)
    o.data.normals_split_custom_set_from_vertices([(a, -c_, b) for a, b, c_ in nr_]); return o


tri = lambda F: np.array([[f[0][0], f[0][a], f[0][a + 1]] for f in F for a in range(1, len(f[0]) - 1)])


def flow_beard(p, n):
    x, y = p[0], p[1]; m = beard(p)[1]; sx = math.copysign(1, x + 1e-6)
    if m: return np.array([sx * (.35 + 1.6 * abs(x)), -.75, .1]) + n * .42 + rnd.normal(0, .12, 3), .165 * rnd.uniform(.8, 1.2), .085, .5
    down = np.clip((MY + .12 - y) / .5, 0, 1); front = np.clip((p[2] - .8) / .6, 0, 1)
    return np.array([sx * -.05, -1, .02 + .22 * front]) + n * (.40 + .15 * rnd.random()), (.115 + .27 * down * (.45 + .55 * front)) * rnd.uniform(.75, 1.2), .062 + .07 * down, .35


def flow_hair(p, n):
    top = np.clip((p[1] - 9.15) / .35, 0, 1); f = np.clip((p[2] - .9) / .6, 0, 1); sx = math.copysign(1, p[0] + 1e-6)
    d = np.array([sx * .25 + .35 * top, -.75 + .95 * top, -.75 - .1 * top]) + n * (.35 + .45 * top * f) + rnd.normal(0, .16, 3); return d, (.17 + .20 * top) * rnd.uniform(.75, 1.2), .12, .25 + .55 * top


hN = np.zeros_like(hP)
for f, _, _ in hF: hN[f] += np.cross(hP[f[2]] - hP[f[0]], hP[f[-1]] - hP[f[1]])
hN /= np.maximum(np.linalg.norm(hN, axis=1, keepdims=True), 1e-9)
if ((hP - hP.mean(0)) * hN).sum() < 0: hN = -hN
mesh('Cuerpo', V, skin, UV, WB, SKIN); mesh('Ropa', cP, cF, cU, cW, ROPA); mesh('Botines', sP, sF, sU, sW, ZAP)
mesh('Ojos', eP, eF, eU, eW, OJO); mesh('Cejas', bP, bF, bU, bW, CEJ); mesh('Pestañas', lP, lF, lU, lW, PES); mesh('Pelo', hP, hF, hU, hW, PELO)
bt = tri([f for f in skin if WB[f[0], KI['head']].mean() > .3]); cards('Barba', bt, V, VN, WB, lambda q: beard(q)[0] * (1 + 2.2 * beard(q)[1]), 1900, flow_beard)
ha = hc[..., 3]; solid = [f for f in hF if ha[min(int(hU[f[1], 1].mean() * len(ha)), len(ha) - 1), min(int(hU[f[1], 0].mean() * len(ha)), len(ha) - 1)] > .8]
cards('Mechones', tri(solid), hP, hN, hW, lambda q: sm(-.9, -.5, q[:, 1] - 9.2) * (.45 + .9 * sm(9.0, 9.5, q[:, 1])), 900, flow_hair)
# ---------- Correas: una cinta apoyada sobre la camisa ----------
from mathutils.bvhtree import BVHTree
bvh = BVHTree.FromPolygons([Vector(q) for q in cP], [f[0] for f in cF]); sh_y = joint('clavicle.L____tail')[1]
wb = np.array([.5 + .5 * math.sin(i * 1.3) for i in range(128)]); st = np.zeros((128, 64, 3)); st[:] = np.array([.19, .145, .085]); st *= (.7 + .5 * wb)[:, None, None]; st[:, :5] *= .55; st[:, -5:] *= .55; st[:, 9:11] = st[:, -11:-9] = (.36, .28, .16)
CORREA = material('Correa', pack('correa', st), None, .9, spec=.2); PP, FF, UU, WW = [], [], [], []
for sx in (-1, 1):
    way = [(.95, sh_y - .15, -1.6, 0), (1.08, sh_y + .9, -.55, 1), (1.13, sh_y + 1.2, .15, 1), (1.10, sh_y + .6, 1.6, 1), (1.04, sh_y - .6, 2.2, 1), (1.04, sh_y - 1.6, 2.2, 1), (1.12, sh_y - 2.2, 1.7, 1), (1.75, sh_y - 2.75, .6, 1), (1.55, sh_y - 3.1, -.7, 1), (.75, sh_y - 3.2, -1.7, 0)]
    pts = np.array([w[:3] for w in way]) * [sx, 1, 1]; tt = np.linspace(0, len(pts) - 1, 46); sp = np.stack([ndimage.map_coordinates(pts[:, k], [tt], order=3, mode='nearest') for k in range(3)], 1); core = np.stack([sp[:, 0] * .82, np.minimum(sp[:, 1], sh_y - .25), np.zeros(len(sp))], 1); Q, NQ = [], []
    for a, c0 in zip(sp, core):
        d = Vector(c0 - a).normalized(); h = bvh.ray_cast(Vector(a), d); q = np.array(h[0]) if h[0] else a; nq = np.array(h[1]) if h[0] else -np.array(d)
        if nq @ np.array(d) > 0: nq = -nq
        Q.append(q + nq * .07); NQ.append(nq)
    Q = ndimage.gaussian_filter1d(np.array(Q), 1.3, axis=0, mode='nearest'); NQ = ndimage.gaussian_filter1d(np.array(NQ), 1.5, axis=0, mode='nearest'); T = np.gradient(Q, axis=0); ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); B0 = len(PP)
    for i in range(len(Q)):
        b_ = np.cross(T[i], NQ[i]); b_ /= np.linalg.norm(b_); n_ = NQ[i] / np.linalg.norm(NQ[i])
        for e, h, u in ((-.24, -.05, 0), (-.22, .05, .12), (0, .075, .5), (.22, .05, .88), (.24, -.05, 1)): PP.append(Q[i] + b_ * e + n_ * h); UU.append((u, ln[i] * .6)); WW.append([1.0 if n == 'spine01' else 0 for n in KN])
        if i: FF += [([B0 + (i - 1) * 5 + j, B0 + (i - 1) * 5 + j + 1, B0 + i * 5 + j + 1, B0 + i * 5 + j],) * 2 + (0,) for j in range(4)]
o = mesh('Correas', np.array(PP), FF, np.array(UU), np.array(WW), CORREA); CORREA.use_backface_culling = False
back = bvh.ray_cast(Vector((0, sh_y - 1.4, -4)), Vector((0, 0, 1)))[0]; print('espalda y mochila', [round(v, 3) for v in to(back)], 'hombro', round((sh_y - floor) * S, 3))

for o in list(bpy.data.objects):
    if o.type == 'MESH': print(o.name, len(o.data.vertices), 'v', sum(len(q.vertices) - 2 for q in o.data.polygons), 't')

# ---------- Exportar ----------
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=86, export_yup=True, export_animations=False, export_skins=True, export_tangents=False, export_all_influences=False)
print('glb', os.path.getsize(OUT) // 1024, 'KB')

# ---------- Vista previa ----------
if VIEW:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 28; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .3
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .52, .42, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    su = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); su.data.energy = 4; su.data.angle = .05; su.rotation_euler = (.9, .15, .75); bpy.context.collection.objects.link(su)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; sc.cycles.transparent_max_bounces = 24
    for i, (loc, tg, le, rs) in enumerate((((.12, -1.1, 1.68), (0, 0, 1.645), 62, (560, 640)), ((.95, -.62, 1.66), (0, -.02, 1.64), 62, (560, 640)), ((.9, -2.6, 1.35), (0, 0, 1.2), 62, (420, 640)))):
        cam.location = loc; cam.data.lens = le; cam.rotation_euler = (Vector(tg) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = rs; sc.render.filepath = f'{VIEW}_{i}.png'; bpy.ops.render.render(write_still=True)
