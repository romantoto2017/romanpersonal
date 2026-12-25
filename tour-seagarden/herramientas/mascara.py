# que texeles caen de verdad dentro de una cara -> rec/ms_<atlas>_<R>.npy
import bpy,os,sys,numpy as np
R=int(sys.argv[1]);bpy.ops.wm.open_mainfile(filepath=os.path.abspath('rec/bake.blend'))
for n in sys.argv[2:] or('sala','mueble','extra'):
    me=bpy.data.objects['AT_'+n].data;me.calc_loop_triangles();N=len(me.loop_triangles);L=np.empty(N*3,np.int32);me.loop_triangles.foreach_get('loops',L);u=np.empty(len(me.loops)*2,np.float32);me.uv_layers['LM'].data.foreach_get('uv',u)
    T=u.reshape(-1,2)[L].reshape(-1,3,2).astype(np.float64)*[R,-R]+[0,R]-.5;lo=np.floor(T.min(1)).astype(int);sz=(np.ceil(T.max(1))-lo).max(1).astype(int)+1;m=np.zeros((R,R),bool)
    k=2
    while k<=2*R:
        I=np.where((sz<=k)&(sz>k//2) if k>2 else sz<=2)[0];paso=max(1,int(4e6/(k*k)))
        for q in range(0,len(I),paso):
            i=I[q:q+paso];t=T[i];gy,gx=np.mgrid[0:k,0:k];P=lo[i][:,None,None,:]+np.stack([gx,gy],-1)[None];d=[]
            for a,b in((0,1),(1,2),(2,0)):
                e=(t[:,b]-t[:,a])[:,None,None];w=P-t[:,a][:,None,None];d.append(e[...,0]*w[...,1]-e[...,1]*w[...,0])
            d=np.stack(d);ok=(d>=-1e-6).all(0)|(d<=1e-6).all(0);p=P[ok];p=p[(p>=0).all(1)&(p<R).all(1)];m[p[:,1],p[:,0]]=True
        k*=2
    np.save(f'rec/ms_{n}_{R}.npy',m);print('M',n,round(m.mean(),3))
