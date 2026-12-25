# escribe esp.js: espacios en orden de visita, con los bytes que baja cada uno
import sys,os,json
D=sys.argv[1];L=[('lobby','Lobby'),('reuniones','Reuniones'),('pasillo','Pasillo'),('piscina','Piletas'),('spa','Spa'),('masajes','Masajes'),('gimnasio','Gimnasio'),('juegos','Juegos'),('cine','Cine'),('parrillero','Parrillero'),('lavadero','Lavadero')]
o=[];z=os.path.getsize
def peso(d):
    J=json.load(open(f'{D}/{d}casa.json'));t={m.get(k) for m in J['mats'].values() for k in('map','nrm')}-{None};return sum(z(f'{D}/tex/{x}') for x in t)+sum(z(f'{D}/{d}{f}') for f in os.listdir(f'{D}/{d}' or '.') if f.startswith(('luz','geom','casa.json')))
o=[['','Departamento',peso('')]]+[[a+'/',n,peso(a+'/')] for a,n in L if os.path.exists(f'{D}/{a}/casa.json')]
open(D+'/esp.js','w').write('// carpeta, nombre, bytes que baja\nexport default '+json.dumps(o,ensure_ascii=False)+';\n');print([(a[1],a[2]//1024) for a in o])
