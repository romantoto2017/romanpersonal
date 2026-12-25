import numpy as np
from PIL import Image
def load(n):
    r=dict(np.load(f'rec/{n}/r.npz')); E=r['ext']; 
    if E.shape[1]==3: E=np.concatenate([E,np.tile([[[0,0,0,1.]]],(len(E),1,1))],1)
    r['w2c']=E.astype(np.float64); r['c2w']=np.linalg.inv(r['w2c']); r['ids']=[str(i) for i in r['ids']];return r
def img(n,i,W,H): return np.asarray(Image.open(f'rec/{n}/{i}.png').resize((W,H),Image.LANCZOS))
def world(r,k,step=1):
    H,W=r['depth'][k].shape;v,u=np.mgrid[0:H:step,0:W:step];z=r['depth'][k][::step,::step];K=r['K'][k]
    P=np.stack([(u+.5-K[0,2])/K[0,0]*z,(v+.5-K[1,2])/K[1,1]*z,z],-1)
    return P@r['c2w'][k][:3,:3].T+r['c2w'][k][:3,3]
