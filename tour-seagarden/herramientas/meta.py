# meta.py <sitio> <espacio...>: vuelve a leer recorrido, lugares y zonas sin hornear de nuevo
import sys,json;sys.path[:0]=['tools','tools/esp'];n,S=sys.argv[2],sys.argv[1]
from base import *;exec(open(f'tools/esp/{sys.argv[2]}.py').read());f=f'{sys.argv[1]}/{sys.argv[2]}/casa.json';J=json.load(open(f))
for k in('libre','tapado','alt','lugares','paseo','env','lw','fondo'):J[k]=E[k]
J['emi']=E.get('emi',1);json.dump(J,open(f,'w'),separators=(',',':'))
