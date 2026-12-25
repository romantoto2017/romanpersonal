# cielo.py: degrade de cielo y pinos cuyo borde de arriba se funde con el
import cv2,numpy as np
A,B=np.array([196,150,108.]),np.array([150,88,48.])   # bgr: horizonte, cenit
g=np.linspace(0,1,512)[:,None];cv2.imwrite('tex/cielo.jpg',np.repeat((B*(1-g)+A*g)[:,None],16,1).round().astype(np.uint8),[1,95])
a=cv2.imread('tex/f_pinos.jpg').astype(float);h=a.shape[0];sky=np.clip((a[...,0]-a[...,2]-38)/40,0,1)*np.clip((a[...,0]-95)/40,0,1);k=np.clip(1-np.arange(h)/(h*.22),0,1)[:,None]**1.0
m=np.maximum(cv2.GaussianBlur(sky,(0,0),1.2),k)[...,None];cv2.imwrite('tex/f_bosque.webp',np.dstack([np.clip(a*1.12,0,255),255*(1-m[...,0])]).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
