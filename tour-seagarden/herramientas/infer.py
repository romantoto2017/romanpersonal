import sys,json,time,glob,os
sys.path.insert(0,'da3src')
import numpy as np,torch
from PIL import Image,ImageOps
from safetensors.torch import load_file
from omegaconf import OmegaConf
from depth_anything_3.cfg import create_object
torch.set_grad_enabled(False)
cfg=json.load(open('da3w/config.json'))['config']
net=create_object(OmegaConf.create(cfg)).eval()
sd={k.removeprefix('model.'):v for k,v in load_file('da3w/model.safetensors').items()}
r=net.load_state_dict(sd,strict=False);print('missing',len(r.missing_keys),r.missing_keys[:3],'unexp',len(r.unexpected_keys))
for job in sys.argv[1:]:
    name,res,ids=job.split(':');res=int(res);ids=ids.split(',')
    ims=[ImageOps.exif_transpose(Image.open(glob.glob(f'ph/{i}.*')[0])).convert('RGB') for i in ids]
    asp=np.median([i.width/i.height for i in ims])
    A=[i.width/i.height for i in ims]
    if min(A)<1<max(A): asp=1;sq=True
    else: sq=False
    if asp>=1: W=res;H=round(res/asp/14)*14
    else: H=res;W=round(res*asp/14)*14
    a=W/H;os.makedirs(f'rec/{name}',exist_ok=True);T=[]
    for k,im in zip(ids,ims):
        w,h=im.size
        if sq:
            m=max(w,h);q=Image.new('RGB',(m,m),(124,116,104));q.paste(im,((m-w)//2,(m-h)//2));im=q;w=h=m
        if w/h>a: nw=round(h*a);im=im.crop(((w-nw)//2,0,(w-nw)//2+nw,h))
        else: nh=round(w/a);im=im.crop((0,(h-nh)//2,w,(h-nh)//2+nh))
        im.save(f'rec/{name}/{k}.png',compress_level=1)
        T.append(np.asarray(im.resize((W,H),Image.LANCZOS),np.float32)/255)
    x=torch.tensor((np.stack(T)-[.485,.456,.406])/[.229,.224,.225],dtype=torch.float32).permute(0,3,1,2)[None]
    t=time.time();o=net(x)
    f=lambda v:v.float().numpy()
    d=dict(ids=ids,asp=np.array(A) if sq else np.full(len(ids),a),depth=f(o.depth)[0],conf=f(o.depth_conf)[0],ext=f(o.extrinsics)[0],K=f(o.intrinsics)[0],W=W,H=H)
    np.savez(f'rec/{name}/r.npz',**d)
    print(name,x.shape,round(time.time()-t,1),'s depth',d['depth'].min(),np.median(d['depth']),d['depth'].max(),'fx',d['K'][:,0,0].round(0),flush=True)
