# Selva amazónica en 11 pasos

Escena de three.js hecha solo con código: no usa modelos, fotos ni texturas externas. Va de una maqueta simple (paso 0) al render final (paso 11).

## Verla

Son módulos ES, así que hace falta un servidor local. No hay compilación ni dependencias que instalar; three.js 0.186.1 se carga desde jsDelivr.

```bash
npx serve selva-amazonas
```

Parámetros de la URL: `?q=baja|media|alta` elige la calidad y `?dpr=1` fija la resolución. Sin parámetros, el teléfono arranca en media y la computadora en alta.

## Los pasos

| Paso | Técnica | Dónde está |
| --- | --- | --- |
| 0 | Maqueta | `terrain.js`, `plants.js`, `wood.js` |
| 1 | Displacement mapping en acantilado y piedras | `bake.js` (`bakeCliff`), `materials.js` (`cliffMat`, `rockMat`) |
| 2 | Árboles fractales | `plants.js` (`growTree`) |
| 3 | Alpha masking | `leaves.js`, `materials.js` (`foliage`) |
| 4 | Texturas procedurales | `bake.js` |
| 5 | Sombras suaves (PCSS) | `materials.js` |
| 6 | Oclusión ambiental (GTAO) | `post.js` |
| 7 | Reflejo planar | `water.js` (`mirrorCamera`, `buildWater`) |
| 8 | Flow map | `terrain.js` (`FLOW`), `water.js` |
| 9 | Partículas | `water.js` (`buildParticles`) |
| 10 | Luz volumétrica | `post.js` |
| 11 | Emisivos y bloom | `wood.js`, `post.js` |

Cada técnica es un uniform de 0 a 1 en `core.js` (`U`), y por eso se puede prender o apagar por separado desde el panel.

`window.selva` expone la escena, la cámara y los uniforms para probar cosas desde la consola.
