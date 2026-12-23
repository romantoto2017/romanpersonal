# Amazonical

Juego de supervivencia en primera persona para el celular, hecho en three.js sobre el motor de [`selva-amazonas`](../selva-amazonas).

## Instalar en Android

1. Abrí en el celular `descarga/Amazonical.apk` y tocá **Descargar**.
2. Android avisa que la app no viene de Play Store. Dale permiso al navegador para instalar apps.
3. Abrila y jugá con el celular acostado.

Pide Android 7 o más nuevo, con Android System WebView al día. No pide permisos ni usa internet. La versión 3 se instala encima de las anteriores sin borrar las partidas.

## Jugar en iPhone

Una APK no se instala en iPhone, pero el juego anda en Safari. Con la carpeta publicada en una dirección `https`: abrila en Safari, tocá **Compartir** y después **Agregar a inicio**. Queda con su ícono, a pantalla completa y, después de la primera carga, sin necesidad de internet (`sw.js`).

## Controles

| | Celular | Teclado y mouse |
|---|---|---|
| Caminar / correr | palanca izquierda / empujarla más allá del borde | WASD / Shift |
| Mirar | arrastrar del lado derecho | mouse |
| Saltar, trepar, soltarse | botón de flecha arriba | Espacio |
| Agacharse, bucear | botón de flecha abajo | C |
| Golpear, tensar y soltar, motosierra | botón del arma (mantenerlo apretado para tensar o acelerar) | clic o F |
| Cambiar de arma | botón de las flechas | rueda o X |
| Agarrar, construir, cocinar, remar… | carteles que aparecen, hasta tres | E, R, T |
| Libro de construcción | botón del libro | B |
| Revisarse las heridas | lupa; arrastrar gira el brazo | Q |
| Dormir | botón de la luna, cuando se puede | |
| Mochila / pausa | botones de arriba | Tab / Esc |

Trepar: acercate al acantilado mirándolo y saltá. Gasta energía, y en las repisas se descansa.

## Probar y armar

```bash
node amazonical/pruebas.mjs
```

```bash
python3 -m http.server
```

y abrir `http://localhost:8000/amazonical/`.

```bash
amazonical/herramientas/armar.sh
```

arma `descarga/Amazonical.apk`. La primera vez crea la llave de firma en `android/llave.p12`, que no se sube al repo. Android solo actualiza una app encima de otra si las dos tienen la misma firma: sin esa llave hay que desinstalar la versión vieja y se pierde la partida.

Los modelos, las texturas y los carteles salen de los programas de `herramientas/` (Blender y Python).

## Qué hay adentro

| Archivo de `js/` | Qué hace |
|---|---|
| `datos.js` | objetos, recetas, armaduras y botines |
| `planos.js` | las 59 construcciones del libro, pieza por pieza, y su costo |
| `obras.js` | plano fantasma, construir de a un material, y el uso de cada cosa |
| `libro.js` | el libro en 3D, con los dibujos hechos a partir de los planos |
| `tala.js` | corte, caída y tocón de árboles y arbolitos; maleza |
| `fuego.js` | llamas, brasas, humo y luz |
| `armas.js` | flechas, piedras, lanzas, molotov y plumas |
| `tribu.js` | la tribu: ánimo, manadas, pelea y campamentos |
| `mapa.js` | dónde están las aldeas, los campamentos abandonados y las valijas |

La tribu es inventada: no representa a ningún pueblo real.

## Límites de esta versión

- Toñito todavía no se puede encontrar: falta el final.
- Las heridas se curan solo con medicamentos. Faltan las vendas.
- Falta la parte delantera del avión y la cabaña del valle no se puede abrir.
- No se probó en un celular real, solo en un Chrome de escritorio con pantalla y dedos simulados.

## Licencias

- three.js: MIT (`lib/LICENSE`).
- Tipografías Saira Condensed y Saira Stencil One: SIL OFL 1.1 (`fuentes/`).
- Cuerpo base, piel, ojos y ropa del hombre: recursos centrales de MakeHuman, [CC0 desde 2020](https://static.makehumancommunity.org/about/license.html). El paquete de npm del que salieron (`makehuman-data` 0.0.2) todavía trae el aviso AGPL3 anterior a ese cambio.
- Mochila, hacha, objetos, lona, íconos y logo: hechos para este juego.
- Sonidos: generados con ElevenLabs para este juego.
- Animales, avión, heridas, tribu, armas y construcciones: hechos para este juego. Los cuerpos de la tribu salen de los mismos recursos CC0 de MakeHuman.
