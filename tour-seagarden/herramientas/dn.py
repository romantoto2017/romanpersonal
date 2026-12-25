import sys,ctypes as C,numpy as np,time,glob
# limpia el mapa de luz con OIDN (filtro RT) usando la libreria que trae bpy
p=glob.glob('bv/lib/python3*/site-packages/bpy/lib')[0]
for l in sorted(glob.glob(p+'/libtbb.so*')): 
    try:C.CDLL(l,C.RTLD_GLOBAL)
    except OSError:pass
C.CDLL(glob.glob(p+'/libOpenImageDenoise_core.so*')[0],C.RTLD_GLOBAL);L=C.CDLL(p+'/libOpenImageDenoise.so.2')
v,s,z=C.c_void_p,C.c_char_p,C.c_size_t
for f,r,a in(('oidnNewDevice',v,[C.c_int]),('oidnCommitDevice',None,[v]),('oidnNewFilter',v,[v,s]),('oidnSetSharedFilterImage',None,[v,s,v,C.c_int,z,z,z,z,z]),('oidnSetFilterBool',None,[v,s,C.c_bool]),('oidnCommitFilter',None,[v]),('oidnExecuteFilter',None,[v]),('oidnGetDeviceError',C.c_int,[v,C.POINTER(s)])):
    g=getattr(L,f);g.restype=r;g.argtypes=a
DEV=L.oidnNewDevice(1);L.oidnCommitDevice(DEV);L.oidnReleaseFilter.argtypes=[v]
def dn(a):
    a=np.ascontiguousarray(a[...,:3],np.float32);o=np.zeros_like(a);H,W=a.shape[:2];d=DEV;f=L.oidnNewFilter(d,b'RT')
    for n,b in((b'color',a),(b'output',o)):L.oidnSetSharedFilterImage(f,n,b.ctypes.data,3,W,H,0,0,0)
    L.oidnSetFilterBool(f,b'hdr',True);L.oidnCommitFilter(f);L.oidnExecuteFilter(f);e=s();c=L.oidnGetDeviceError(d,C.byref(e));L.oidnReleaseFilter(f);assert c==0,e.value
    return o
if __name__=='__main__':
    a=np.load(sys.argv[1]).astype(np.float32);t=time.time();b=dn(a);np.save(sys.argv[1].replace('lm_','dn_'),b);print('D',b.shape,round(time.time()-t,1),a[...,:3].mean(),b.mean())
