# Amazonical

Juego de supervivencia en primera persona para el celular, hecho en three.js sobre el motor de [`selva-amazonas`](../selva-amazonas).

## Instalar en Android

1. Abrí en el celular `descarga/Amazonical.apk` y tocá **Descargar**.
2. Android avisa que la app no viene de Play Store. Dale permiso al navegador para instalar apps.
3. Abrila y jugá con el celular acostado.

Pide Android 7 o más nuevo, con Android System WebView al día. No pide permisos ni usa internet. La versión 2 se instala encima de la 1 sin borrar nada.

## Jugar en iPhone

Una APK no se instala en iPhone, pero el juego anda en Safari. Con la carpeta publicada en una dirección `https`: abrila en Safari, tocá **Compartir** y después **Agregar a inicio**. Queda con su ícono, a pantalla completa y, después de la primera carga, sin necesidad de internet (`sw.js`).

## Controles

| | Celular | Teclado y mouse |
|---|---|---|
| Caminar / correr | palanca izquierda / empujarla más allá del borde | WASD / Shift |
| Mirar | arrastrar del lado derecho | mouse |
| Saltar, trepar, soltarse | botón de flecha arriba | Espacio |
| Agacharse, bucear | botón de flecha abajo | C |
| Hachazo | botón del hacha | clic o F |
| Agarrar, comer, beber, despellejar | cartel que aparece | E |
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

## Límites de esta versión

- La barra de armadura está dibujada y vacía: todavía no hay armadura.
- Todavía no se puede cocinar: la carne y el pescado se juntan y se pudren al rato, pero no se comen crudos.
- Las heridas se curan solo con medicamentos. Faltan las vendas.
- Falta la parte delantera del avión y la cabaña no se puede abrir.

## Licencias

- three.js: MIT (`lib/LICENSE`).
- Tipografías Saira Condensed y Saira Stencil One: SIL OFL 1.1 (`fuentes/`).
- Cuerpo base, piel, ojos y ropa del hombre: recursos centrales de MakeHuman, [CC0 desde 2020](https://static.makehumancommunity.org/about/license.html). El paquete de npm del que salieron (`makehuman-data` 0.0.2) todavía trae el aviso AGPL3 anterior a ese cambio.
- Mochila, hacha, objetos, lona, íconos y logo: hechos para este juego.
- Sonidos: generados con ElevenLabs para este juego.
- Animales, avión y heridas: hechos para este juego.
