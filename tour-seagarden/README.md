# Sea Garden, piso 7: casa y edificio en 3D

Modelo 3D del monoambiente y de 11 espacios comunes del edificio (lobby, reuniones, pasillo, piletas, spa, masajes, gimnasio, juegos, cine, parrillero y lavadero) para caminar por dentro, en three.js. No usa fotos como escenario: cada objeto es geometría, medida a partir de las fotos del anuncio.

- `geometria.json` / `casa.json`: geometría y materiales. `luz_*.webp`: luz precalculada en Blender (Cycles). `tex/`: texturas.
- `casa.js`: carga y materiales. `plano.js`: por dónde se puede caminar. `app.js`: cámara, gestos y paseo automático.
- `herramientas/`, en este orden: `textures.py`, `pano.py`, `almohadas.py`, `build.py`, `uvlm.py`, `bake.py <atlas> 2048 <muestras>`, `publica.sh <salida>` (máscara, luz, malla y texturas). `uvlm.py mueble` rehace solo los muebles y conserva la luz ya horneada del resto (necesita `rec/bake_final.blend`). Se corren desde una carpeta de trabajo con `tools/`, `tex/` y `rec/`, con el paquete `bpy` 5.3.
- Espacios comunes: una carpeta por espacio y `esp.js` con el orden. Cada uno se modela en `herramientas/esp/<nombre>.py`; `texturas2.py` y `cielo.py` hacen sus texturas, `espacio.py <nombre> <salida> <res> <muestras>` hornea uno (crear antes `rec/cruda/`), `hornea.sh <salida>` todos, `meta.py <salida> <nombre>` rehace caminos y lugares sin hornear, `indice.py <salida>` reescribe `esp.js`. Los espacios no están unidos entre sí porque las fotos no muestran cómo se conectan.
- Pruebas: `espacios.test.mjs <salida>` (caminos de cada espacio), `plano.test.mjs` (caminos) y `uso.js` (navegador, necesita Playwright).

**Faltan archivos a propósito**: `tex/art.jpg`, `tex/tv.jpg`, `tex/pano.jpg` y todos los `tex/f_*` salen de las fotos del anfitrión y este repo es público. Sin ellos el visor no carga.

Para correrlo: `npx http-server tour-seagarden`.
