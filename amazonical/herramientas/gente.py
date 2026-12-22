"""Los que iban en el avión: el nene, la azafata y cuatro pasajeros, con esqueleto, listos para sentar.

Uso: python gente.py <carpeta public/data de makehuman-data> <salida.glb> [vista.png]
El alfa de cada textura guarda la sangre (1 = limpio): el juego la muestra solo después del accidente.
"""
import math, os, sys
import bpy, numpy as np
from mathutils import Vector
from humano import Humano, KI, material, pack, noise, normal_from, sm
from scipy import ndimage

DATA, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
VIEW = sys.argv[3] if len(sys.argv) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
M = 'macrodetails/'


def tono(c, rgb, g=1.0, ref=None):
    """Tiñe una tela conservando sus pliegues."""
    l = c[..., :3].mean(2, keepdims=True); return np.array(rgb) * (l / (ref or np.median(l[l > .05]))) ** g


def salpica(pos, focos, seed):
    """Sangre alrededor de puntos del cuerpo (m): mancha con borde irregular y chorreo hacia abajo."""
    n = noise(pos.shape[0], 9, seed) * .6 + noise(pos.shape[0], 3, seed + 1) * .4; b = np.zeros(pos.shape[:2])
    for (x, y, z), r, ch in focos:
        d = pos - np.array([x, y, z]); a = np.linalg.norm(d, axis=2); b = np.maximum(b, sm(1.25, .75, a / r + (n - .5) * .9))
        if ch: b = np.maximum(b, sm(1.2, .8, np.hypot(d[..., 0], d[..., 2] * .7) / (r * .55) + (n - .5) * 1.1) * (d[..., 1] < 0) * sm(-ch, -ch * .6, d[..., 1]))
        b = np.maximum(b, sm(.86, .90, noise(pos.shape[0], 3, seed + 3)) * sm(r * 2.4, r, a))
    return b


def persona(id, targets, alto, piel, ropa, zapatos, pelo, tela, cabello, sangre=(), ojos='brownlight_eye', tez=(1, 1, 1), gestos=None, N=512, ratio=.36, zap=(1, 1, 1)):
    h = Humano(id, DATA, targets, alto); body, UV = Humano.body, Humano.UV; cP, cF, cU, cW, cD = h.proxy(f'clothes/{ropa}/{ropa}'); sP, sF, sU, sW, sD = h.proxy(f'clothes/{zapatos}/{zapatos}')
    hide = np.array(cD, bool) | np.array(sD, bool) if len(cD) and len(sD) else np.array(cD if len(cD) else sD, bool); skin = [f for f in body if not all(hide[i] for i in f[0])]
    metros = lambda P: (P - [0, h.floor, 0]) * h.S; focos = [(p, r, c) for p, r, c in sangre]
    al = h.load(f'skins/{piel}/textures/' + sorted(f for f in os.listdir(f'{DATA}skins/{piel}/textures') if 'diffuse' in f and f.endswith('.png'))[0], N)[..., :3] * np.array(tez) * (.94 + .12 * noise(N, 3, 1)[..., None])
    pos, hit = h.raster(skin, metros(h.V), N); bl = salpica(pos, focos, 3) * hit; cab = hit & (pos[..., 1] > alto * .86)
    al = np.where(cab[..., None], al * (1 - .05 * np.array([0, 1, 1]) * sm(.2, .8, noise(N, 24, 7))[..., None]), al)
    PIEL = material(id + '_piel', pack(id + 'P', np.dstack([al, 1 - .7 * bl])), None, .55, spec=.4)
    c = h.load(f'proxies/clothes/{ropa}/textures/' + next(f for f in sorted(os.listdir(f'{DATA}proxies/clothes/{ropa}/textures')) if 'diffuse' in f and f.endswith('.png')), N)
    pr, hr = h.raster(cF, metros(cP), N, cU); br = salpica(pr, focos, 5) * hr; col = tela(c, pr, hr) if tela else c[..., :3]; col = np.clip(col * (.90 + .16 * noise(N, 2, 9)[..., None]) * (.9 + .15 * noise(N, 30, 4)[..., None]), 0, 1)
    ROPA = material(id + '_ropa', pack(id + 'R', np.dstack([col, 1 - .7 * br])), None, .9, spec=.2)
    z = h.load(f'proxies/clothes/{zapatos}/textures/' + next(f for f in sorted(os.listdir(f'{DATA}proxies/clothes/{zapatos}/textures')) if 'diffuse' in f and f.endswith('.png')), 128)[..., :3] * np.array(zap); ZAP = material(id + '_zapatos', pack(id + 'Z', z), None, .6)
    hP, hF, hU, hW, _ = h.proxy(f'hair/{pelo}/{pelo}'); hc = h.load(f'proxies/hair/{pelo}/textures/' + next(f for f in sorted(os.listdir(f'{DATA}proxies/hair/{pelo}/textures')) if 'diff' in f and f.endswith('.png')), N)
    l = hc[..., :3].mean(2, keepdims=True); hc[..., :3] = np.array(cabello) * (l / max(.05, np.median(l[hc[..., 3] > .5]))) ** .8; PELO = material(id + '_pelo', pack(id + 'H', hc), None, .5, True, .35)
    eP, eF, eU, eW, _ = h.proxy('eyes/HighPolyEyes/HighPolyEyes'); eF = [f for f in eF if not (eU[f[1], 0].mean() > .86 and eU[f[1], 1].mean() < .16)]; OJO = material(id + '_ojos', pack(id + 'O', h.load(f'proxies/eyes/HighPolyEyes/textures/{ojos}.png', 128) * np.array([.92, .90, .88, 1])), None, .1)
    bP, bF, bU, bW, _ = h.proxy('eyebrows/eyebrow001/eyebrow001'); q = h.load('proxies/eyebrows/eyebrow001/textures/eyebrow001.png', 128); q[..., :3] = np.array(cabello) * .8; CEJ = material(id + '_cejas', pack(id + 'C', q), None, .8, True, .2)
    clv = lambda f: {n: f(h.V + sum(h.target(t) * w for t, w in ts)) for n, ts in (gestos or {}).items()}
    mesh = lambda n, P, F, U, W, m, r=ratio, k=None: h.mesh(id + '_' + n, P, F, U, W, m, claves=k, ratio=r)
    cara = [f for f in skin if Humano.WB[f[0], KI['head']].mean() > .3] if gestos else []; resto = [f for f in skin if f not in cara] if gestos else skin
    if gestos: mesh('cara', h.V, cara, UV, Humano.WB, PIEL, 1, clv(lambda V: V))
    mesh('cuerpo', h.V, resto, UV, Humano.WB, PIEL); mesh('ropa', cP, cF, cU, cW, ROPA, ratio * .7); mesh('zapatos', sP, sF, sU, sW, ZAP, .3); mesh('ojos', eP, eF, eU, eW, OJO, .4); mesh('pelo', hP, hF, hU, hW, PELO, 1 if len(hF) < 1500 else .6)
    mesh('cejas', bP, bF, bU, bW, CEJ, 1, clv(lambda V: h.proxy('eyebrows/eyebrow001/eyebrow001', V)[0]))
    if gestos: lP, lF, lU, lW, _ = h.proxy('eyelashes/Eyelashes01/Eyelashes01'); mesh('pest', lP, lF, lU, lW, material(id + '_pest', pack(id + 'L', h.load('proxies/eyelashes/Eyelashes01/textures/eyelashes01.png', 128) * np.array([.4, .35, .3, 1])), None, .8, True, .2), 1, clv(lambda V: h.proxy('eyelashes/Eyelashes01/Eyelashes01', V)[0]))
    T = [o for o in bpy.data.objects if o.parent is h.arm]; print(id, 'alto cabeza', round((h.joint('head____head')[1] - h.floor) * h.S, 3), 'cadera', round((h.joint('upperleg01.L____head')[1] - h.floor) * h.S, 3), sum(len(p.vertices) - 2 for o in T for p in o.data.polygons), 'tri'); return h


E_ = 'expression/units/caucasian/'
cierra = lambda k=1.0, et='caucasian': [(f'expression/units/{et}/eye-left-closure', k), (f'expression/units/{et}/eye-right-closure', k)]
franja = lambda P, f: (np.sin(P[..., 1] * f) > 0)[..., None]




def dos(arriba, abajo, corte, borra=True, pecho=1.22, radio=.13):
    """Remera o camisa de un color y pantalón de otro, separados a la altura de la cadera."""
    def f(c, pos, hit):
        N_ = c.shape[0]; l = c[..., :3].mean(2, keepdims=True)
        if borra:  # el estampado naranja de la remera original se tapa con la tela de alrededor
            r = c[..., :3]; m = ndimage.binary_dilation((r[..., 0] > r[..., 2] * 1.05) & (pos[..., 1] > corte) & hit, iterations=3)[..., None]; m = m | ((np.hypot(pos[..., 0], (pos[..., 1] - pecho) * .95) < radio) & (pos[..., 2] > .02) & hit)[..., None]; l = np.where(m, np.median(l[hit & (pos[..., 1] > corte)]) * .5 + .5 * ndimage.gaussian_filter(l, (N_ / 60, N_ / 60, 0)), l)
        up = (pos[..., 1] > corte)[..., None]; A = arriba(pos) if callable(arriba) else np.array(arriba); return np.where(up, A * (l / np.median(l[hit & (pos[..., 1] > corte)])) ** .8, np.array(abajo) * (l / np.median(l[hit & (pos[..., 1] <= corte)])) ** .9)
    return f


CAST = {
    # ---- tu hijo: unos cinco años ----
    'nene': lambda: persona('nene', [(M + 'caucasian-male-child', .62), (M + 'caucasian-male-baby', .38), (M + 'universal-male-child-averagemuscle-averageweight', .62), (M + 'universal-male-baby-averagemuscle-averageweight', .38), ('eyes/l-eye-size-big', .35), ('eyes/r-eye-size-big', .35)], 1.08, 'young_caucasian_male', 'male_casualsuit04', 'shoes01', 'short02',
        dos(lambda p: np.where(franja(p, 150), np.array([.80, .70, .52]), np.array([.62, .16, .08])), (.13, .20, .34), .50, pecho=.75, radio=.09), (.16, .09, .05), ojos='brownlight_eye', tez=(1.04, .96, .90), N=1024, ratio=.7, zap=(1.2, 1.2, 1.2),
        gestos={'parpadeo': cierra(), 'sonrisa': [(E_ + 'mouth-corner-puller', .9), (E_ + 'mouth-elevation', .25), (E_ + 'eye-left-slit', .3), (E_ + 'eye-right-slit', .3)], 'miedo': [(E_ + 'eyebrows-left-inner-up', 1), (E_ + 'eyebrows-right-inner-up', 1), (E_ + 'eye-left-opened-up', .9), (E_ + 'eye-right-opened-up', .9), (E_ + 'mouth-open', .75)]}),
    'azafata': lambda: persona('azafata', [(M + 'caucasian-female-young', 1), (M + 'universal-female-young-averagemuscle-averageweight', .8), (M + 'universal-female-young-averagemuscle-minweight', .2)] + cierra(.55), 1.68, 'young_caucasian_female', 'female_elegantsuit01', 'shoes04', 'Wig_bun_blonde',
        lambda c, p, hit: np.where((p[..., 1] > 1.36)[..., None] & (np.abs(p[..., :1]) < .06), np.array([.55, .07, .06]), tono(c, (.055, .085, .16), .7)), (.10, .055, .032), sangre=[((-.03, 1.22, .12), .10, .42), ((.05, 1.56, .10), .03, .10)], tez=(.97, .92, .90), N=768, ratio=.6, zap=(.15, .15, .15)),
    'viejo': lambda: persona('viejo', [(M + 'caucasian-male-old', 1), (M + 'universal-male-old-averagemuscle-averageweight', 1)] + cierra(.8), 1.74, 'old_caucasian_male', 'male_elegantsuit01', 'shoes02', 'short01', lambda c, p, hit: c[..., :3] * np.array([1.15, 1.1, 1.05]) + .012, (.42, .41, .39), sangre=[((.0, 1.18, .15), .12, .45)], tez=(.95, .90, .87)),
    'asiatica': lambda: persona('asiatica', [(M + 'asian-female-young', 1), (M + 'universal-female-young-averagemuscle-averageweight', 1)] + cierra(1, 'asian'), 1.62, 'young_asian_female', 'female_casualsuit01', 'shoes01', 'bob01', dos((.34, .36, .22), (.10, .13, .20), .93), (.018, .015, .014), sangre=[((.06, 1.50, .06), .06, .22), ((.10, 1.30, .08), .05, 0)], tez=(.97, .93, .9)),
    'moreno': lambda: persona('moreno', [(M + 'african-male-young', .7), (M + 'african-male-old', .3), (M + 'universal-male-young-averagemuscle-maxweight', .5), (M + 'universal-male-young-averagemuscle-averageweight', .5)] + cierra(1, 'african'), 1.80, 'middleage_african_male', 'male_casualsuit05', 'shoes02', 'short04', lambda c, p, hit: c[..., :3] * np.array([1.1, 1.0, .9]), (.012, .011, .010), sangre=[((-.10, 1.05, .16), .13, .30)], tez=(.9, .88, .86)),
    'rubia': lambda: persona('rubia', [(M + 'caucasian-female-young', .4), (M + 'caucasian-female-old', .6), (M + 'universal-female-young-averagemuscle-maxweight', .5), (M + 'universal-female-young-averagemuscle-averageweight', .5)] + cierra(.7), 1.66, 'middleage_caucasian_female', 'female_casualsuit01', 'shoes01', 'long01', dos((.36, .10, .13), (.20, .19, .17), .95), (.40, .29, .16), sangre=[((-.02, 1.52, .10), .05, .30)], tez=(.97, .93, .90)),
}
for id in (os.environ.get('SOLO') or ' '.join(CAST)).split(): CAST[id]()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=84, export_yup=True, export_animations=False, export_skins=True, export_morph=True, export_morph_normal=False, export_tangents=False, export_all_influences=False)
print('glb', os.path.getsize(OUT) // 1024, 'KB')
if VIEW:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 14; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .5
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .52, .5, 1); su = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); su.data.energy = 3; su.rotation_euler = (.9, .15, .75); bpy.context.collection.objects.link(su)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = 420, 420; sc.cycles.transparent_max_bounces = 16; A = [o for o in bpy.data.objects if o.type == 'ARMATURE']
    for a in A:
        for o in bpy.data.objects:
            if o.type == 'MESH': o.hide_render = o.parent is not a
        H = a.data.bones['head'].tail_local.z
        for i, (d, z) in enumerate(((2.4, H * .52), (.62 if H < 1.3 else .72, H - .06))): cam.data.lens = 40 if i == 0 else 50; cam.location = (d * .35, -d, z + .05); cam.rotation_euler = (Vector((0, 0, z)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{VIEW}_{a.name}_{i}.png'; bpy.ops.render.render(write_still=True)
