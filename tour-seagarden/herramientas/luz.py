import sys,numpy as np,cv2,json
sys.path.insert(0,'tools');from dn import dn
R=int(sys.argv[1]);OUT=sys.argv[2];J={}
for n in('sala','mueble','extra'):
    a=dn(np.load(f'rec/lm_{n}_{R}.npy').astype(np.float32)).clip(0)*np.array({'sala':[.95,1,1.09],'mueble':[.95,1,1.09],'extra':[.98,1,1.03]}[n],np.float32);s=float(min(np.percentile(a.max(-1),99.7),12));J[n]=round(s,3);x=np.clip(a/s,0,1);y=np.where(x<=.0031308,12.92*x,1.055*x**(1/2.4)-.055)*255+np.random.default_rng(1).uniform(-.5,.5,x.shape)
    cv2.imwrite(f'{OUT}/luz_{n}.webp',np.clip(y+.5,0,255).astype(np.uint8)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,95 if R>600 else 101])
json.dump(J,open(OUT+'/luz.json','w'));print(J)
