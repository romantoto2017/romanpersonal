# Recorrido 3D del monoambiente (Sea Garden)

Visor en three.js que arma un recorrido tipo Street View solo con las fotos del anuncio.

- `engine.js`: cada foto es una malla con profundidad; por pixel se mezclan las fotos que mejor vieron ese punto.
- `app.js`: navegacion, modo cine, gestos. `places.js`: lugares y orden de las vistas.
- `herramientas/`: `infer.py` (poses y profundidad con Depth Anything 3 Large) -> `ba.py` (ajuste fino con puntos en comun; si las fotos no se superponen de verdad, quedan como vistas separadas) -> `pack.py` -> `bundle.py`.

`escenas/` (las fotos y su profundidad, 46 MB) **no se versiona**: este repo es publico y las fotos son del anfitrion.
Sin esa carpeta el visor no muestra nada.

Para correrlo: servir la carpeta con cualquier servidor estatico (`npx http-server tour-seagarden`).
