import sys;sys.path.insert(0,'tools')
from lib import *
import cv2,torch,itertools
torch.set_num_threads(1)
def matches(n,ids):
    sift=cv2.SIFT_create(9000,contrastThreshold=.012);F=[]
    for i in ids:
        g=cv2.imread(f'rec/{n}/{i}.png',0);s=1500/max(g.shape);g=cv2.resize(g,None,fx=s,fy=s,interpolation=cv2.INTER_AREA);g=cv2.createCLAHE(3,(8,8)).apply(g)
        k,d=sift.detectAndCompute(g,None);d=np.sqrt(d/(d.sum(1,keepdims=True)+1e-9));F.append((np.array([q.pt for q in k])/[g.shape[1],g.shape[0]],d.astype(np.float32)))
    out=[];bf=cv2.BFMatcher()
    for a,b in itertools.combinations(range(len(ids)),2):
        m=bf.knnMatch(F[a][1],F[b][1],k=2);m=[x for x,y in m if x.distance<.82*y.distance]
        if len(m)<12:continue
        pa=F[a][0][[x.queryIdx for x in m]];pb=F[b][0][[x.trainIdx for x in m]]
        _,k=cv2.findFundamentalMat((pa*1500).astype(np.float32),(pb*1500).astype(np.float32),cv2.USAC_MAGSAC,3.,.999,5000)
        if k is None:continue
        k=k.ravel()>0
        if k.sum()>=60: out.append((a,b,pa[k],pb[k]))
    return out
def so3(w):
    t=(w*w).sum(-1).add(1e-12).sqrt()[...,None,None];z=torch.zeros_like(w[...,0]);K=torch.stack([z,-w[...,2],w[...,1],w[...,2],z,-w[...,0],-w[...,1],w[...,0],z],-1).reshape(*w.shape[:-1],3,3)
    return torch.eye(3,dtype=w.dtype)+torch.sin(t)/t*K+(1-torch.cos(t))/t**2*K@K
def run(n,src=None):
    r=load(n);ids=r['ids'];N=len(ids);H,W=r['depth'][0].shape
    if N<2:return
    mt=matches(n,ids)
    grp=list(range(N))
    for a,b,p,q in mt:
        x,y=grp[a],grp[b];grp=[x if v==y else v for v in grp]
    print(n,'pares ok',[(ids[a],ids[b],len(p)) for a,b,p,q in mt][:12],'grupos',grp,flush=True)
    A=[];B=[];pA=[];pB=[]
    for a,b,p,q in mt:
        A+= [a]*len(p);B+=[b]*len(p);pA.append(p);pB.append(q)
    if not A:
        o=dict(np.load(f'rec/{n}/r.npz'));o['grp']=np.array(grp);np.savez(f'rec/{n}/r.npz',**o);import shutil;shutil.rmtree(f'rec/{n}_ba',ignore_errors=True);return
    A=torch.tensor(A);B=torch.tensor(B);pA=torch.tensor(np.concatenate(pA));pB=torch.tensor(np.concatenate(pB))
    D=torch.tensor(r['depth'],dtype=torch.float64);R0=torch.tensor(r['c2w'][:,:3,:3]);C0=torch.tensor(r['c2w'][:,:3,3]);K=torch.tensor(r['K'],dtype=torch.float64)
    f0=torch.stack([K[:,0,0]/W,K[:,1,1]/H],-1);med=float(D.median())
    samp=lambda g,i,p:torch.nn.functional.grid_sample(g[:,None],(p*2-1)[:,None,None],align_corners=False,padding_mode='border')[:,0,0,0] if False else None
    def bil(G,i,p):   # G N,h,w
        h,w=G.shape[1:];x=(p[:,0]*w-.5).clamp(0,w-1.001);y=(p[:,1]*h-.5).clamp(0,h-1.001);x0=x.long();y0=y.long();u=x-x0;v=y-y0
        return G[i,y0,x0]*(1-u)*(1-v)+G[i,y0,x0+1]*u*(1-v)+G[i,y0+1,x0]*(1-u)*v+G[i,y0+1,x0+1]*u*v
    dA=bil(D,A,pA);dB=bil(D,B,pB)
    om=torch.zeros(N,3,dtype=torch.float64,requires_grad=True);dc=torch.zeros(N,3,dtype=torch.float64,requires_grad=True);lf=torch.zeros(N,dtype=torch.float64,requires_grad=True);g0=torch.zeros(N,dtype=torch.float64,requires_grad=True);g=torch.zeros(N,7,9,dtype=torch.float64,requires_grad=True)
    def pts(i,p,d,R,C):
        f=f0[i]*lf[i].exp()[:,None];z=d*(g0[i]+bil(g,i,p)).exp();q=torch.cat([(p-.5)/f*z[:,None],z[:,None]],-1);return (R[i]@q[...,None])[...,0]+C[i],z
    def proj(i,P,R,C):
        q=(R[i].transpose(1,2)@(P-C[i])[...,None])[...,0];z=q[:,2].clamp(min=.02);return q[:,:2]/z[:,None]*f0[i]*lf[i].exp()[:,None]+.5,q[:,2]
    opt=torch.optim.Adam([dict(params=[om],lr=2e-3),dict(params=[dc],lr=2e-3*med),dict(params=[lf,g0],lr=2e-3),dict(params=[g],lr=3e-3)])
    asp=torch.tensor([1.,H/W],dtype=torch.float64);IT=700
    for it in range(IT):
        R=so3(om)@R0;C=C0+dc;Pa,za=pts(A,pA,dA,R,C);Pb,zb=pts(B,pB,dB,R,C)
        ub,zab=proj(B,Pa,R,C);ua,zba=proj(A,Pb,R,C)
        e1=((ub-pB)*asp).norm(dim=-1);e2=((ua-pA)*asp).norm(dim=-1);e3=((Pa-Pb).norm(dim=-1)/torch.minimum(za,zb))
        s=max(.006,.05*(1-it/300));rho=lambda e,s:(e*e/(e*e+s*s))*s*s
        L=(rho(e1,s)+rho(e2,s)).mean()/s**2+.5*rho(e3,3*s).mean()/(3*s)**2
        L=L+2*(g**2).mean()+10*((g[:,1:]-g[:,:-1])**2).mean()+10*((g[:,:,1:]-g[:,:,:-1])**2).mean()+.3*(lf**2).mean()+.05*(om**2).mean()+.05*(dc/med).pow(2).mean()+.1*g0.mean()**2
        if it==0: e0=(e1.detach()*W).median().item()
        opt.zero_grad();L.backward();opt.step()
        if it==450:
            for q in opt.param_groups:q['lr']*=.2
    e=(e1.detach()*1920);print(n,'pares',len(mt),'matches',len(A),f'| mediana px@1920: {e0*1920/W:.1f} -> {e.median():.1f}, inliers<10px {(e<10).float().mean():.0%} | f',(lf.exp()).detach().numpy().round(2),flush=True)
    if e.median()>4 or (e<10).double().mean()<.85:
        o=dict(np.load(f'rec/{n}/r.npz'));o['grp']=np.arange(N);np.savez(f'rec/{n}/r.npz',**o);print(n,'RECHAZADO: vistas separadas');return
    with torch.no_grad():
        up=torch.nn.functional.interpolate(g[:,None],(H,W),mode='bicubic',align_corners=False)[:,0];D2=D*(up+g0[:,None,None]).exp()
        w2c=torch.eye(4,dtype=torch.float64).repeat(N,1,1);w2c[:,:3,:3]=R.transpose(1,2);w2c[:,:3,3]=-(R.transpose(1,2)@C[...,None])[...,0]
        K2=K.clone();K2[:,0,0]=f0[:,0]*lf.exp()*W;K2[:,1,1]=f0[:,1]*lf.exp()*H;K2[:,0,2]=W/2;K2[:,1,2]=H/2
    o=dict(np.load(f'rec/{n}/r.npz'));o.update(grp=np.array(grp),depth=D2.numpy().astype(np.float32),ext=w2c.numpy(),K=K2.numpy())
    import os,shutil
    os.makedirs(f'rec/{n}_ba',exist_ok=True)
    for i in ids: 
        if not os.path.exists(f'rec/{n}_ba/{i}.png'): os.link(f'rec/{n}/{i}.png',f'rec/{n}_ba/{i}.png')
    np.savez(f'rec/{n}_ba/r.npz',**o)
if __name__=='__main__':
    for n in sys.argv[1:]: run(n)
