"""python armar.py <carpeta de salida> [especie ...]: esculpe y pinta las especies (4 a la vez) y arma animales.bin + piel/*.webp"""
import json, struct, sys, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path


def una(a):
    import numpy as np
    from PIL import Image
    import especies, escultor as E
    dest, n = a; t = time.time(); s = especies.TODAS[n]().malla(); I = s.pintar(); (dest / 'piel').mkdir(parents=True, exist_ok=True)
    Image.fromarray((E.SRGB(I)[::1] * 255 + .5).astype(np.uint8)).save(dest / 'piel' / f'{n}.webp', quality=82, method=6); c, b = E.empacar(s); (dest / '_partes').mkdir(exist_ok=True); (dest / '_partes' / f'{n}.json').write_text(json.dumps(c)); (dest / '_partes' / f'{n}.bin').write_bytes(b)
    return f'{n}: {len(s.V)} vértices, {len(s.F)} triángulos, {len(s.HN)} huesos, trozos {s.trozos}, {len(b) // 1024} KB, {time.time() - t:.0f} s'


if __name__ == '__main__':
    import especies
    dest = Path(sys.argv[1]).resolve(); L = sys.argv[2:] or list(especies.TODAS)
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(una, [(dest, n) for n in L]): print(r, flush=True)
    cab, B = [], b''
    for n in especies.TODAS:
        f = dest / '_partes' / f'{n}.json'
        if f.exists(): c = json.loads(f.read_text()); c['o'] = len(B); B += (dest / '_partes' / f'{n}.bin').read_bytes(); cab.append(c)
    j = json.dumps(cab, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); (dest / 'animales.bin').write_bytes(struct.pack('<I', len(j)) + j + B); print(f'animales.bin {(len(B) + len(j)) // 1024} KB, {len(cab)} especies')
