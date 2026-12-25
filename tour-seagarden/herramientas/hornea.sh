#!/bin/bash
# hornea.sh <sitio>: luz final de todos los espacios, en dos colas
f(){ for e in "$@"; do r=2048;m=24;[ $e = piscina ]&&{ r=4096;m=12;}; bv/bin/python tools/espacio.py $e $S $r $m >log_$e 2>&1||echo "FALLO $e"; grep -h LISTO log_$e; done; }
S=$1; f piscina masajes pasillo & f juegos gimnasio parrillero cine lobby reuniones spa lavadero & wait; python3 tools/indice.py $S; echo FIN
