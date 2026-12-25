# junta cada escena (json + fotos + profundidad) en un solo archivo y arma la tira de miniaturas
import sys,json,base64,glob,os,re
from PIL import Image
S,D=sys.argv[1:3];b=lambda p:base64.b64encode(open(p,'rb').read()).decode();sz={}
for f in sorted(glob.glob(f'{S}/img/*.json')):
    m=json.load(open(f))
    for c in m['cams']: q=f"{S}/img/{m['name']}-{c['id']}";c['jpg']=b(q+'.jpg');c['prof']=b(q+'-d.png')
    o=f"{D}/escenas/{m['name']}.json";json.dump(m,open(o,'w'),separators=(',',':'));sz[m['name']]=os.path.getsize(o)
p=open(f'{S}/places.js').read();it=re.findall(r"\['[^']+', '(\w+)', '(\d+)'\]",p.split('export const STOPS')[0])
W=Image.new('RGB',(224*len(it),149))
for i,(s,c) in enumerate(it): W.paste(Image.open(f'{S}/img/{s}-{c}-t.jpg'),(224*i,0))
W.save(f'{D}/escenas/miniaturas.jpg',quality=80);print(len(it),W.size,sum(sz.values())/1e6,'MB',{k:round(v/1e6,1) for k,v in sz.items()})
open(f'{D}/places.js','w').write(re.sub(r'\n// tamaño.*','',p,flags=re.S).rstrip()+'\n// tamaño de cada escena en bytes, para la barra de carga\nexport const BYTES = '+json.dumps(sz)+';\n')
