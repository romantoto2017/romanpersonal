# Valle de los cerezos

Escena three.js en 10 etapas acumulativas (00 a 09). Sin build ni assets: geometría y texturas se generan en el navegador.

- Local: `npm run serve` en la raíz y abrir `/cherry-valley/` (los módulos no cargan con `file://`).
- Enlace directo a una etapa: `#paso-0` … `#paso-9`.

| Archivo | Qué hace |
| --- | --- |
| `js/trees.js` | 01 colonización espacial y flores |
| `js/temple.js` | 02 gramática de formas, 03 tejas, 04 papel y faroles |
| `js/textures.js` | 03 texturas PBR procedurales |
| `js/util.js` | 05 sombras PCSS, viento, translucidez |
| `js/water.js` | 06 refracción y reflejo, 07 cáusticas |
| `js/life.js` | 07 koi, 08 pétalos |
| `js/post.js` | 05 AO, 08 luz volumétrica, 09 acabado |
| `js/main.js` | qué enciende cada etapa (`apply`), cámara e interfaz |
