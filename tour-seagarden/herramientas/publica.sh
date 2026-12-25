# mascara, luz, malla y texturas -> $1
S=${1:-site3}
bv/bin/python tools/mascara.py 2048 mueble | tail -1 & bv/bin/python tools/export.py $S | tail -1 &
python3 -c "
import cv2
for n in('duvet_n','funda_n','quilt_n'):cv2.imwrite('$S/tex/'+n+'.webp',cv2.imread('tex/'+n+'.png'),[64,90])
import shutil
for n in('quilt','facade','pano'):shutil.copy('tex/'+n+'.jpg','$S/tex/')" & wait
bv/bin/python tools/luz.py 2048 $S | tail -1
