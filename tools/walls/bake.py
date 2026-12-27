"""Готує фактури стін і дахів: public/walls/<назва>.webp (барва) і <назва>_n.webp (рельєф, нормалі OpenGL).
Запуск: python bake.py <тека з розпакованими наборами> <public/walls> [назви...]. Звідки що взято: public/walls/LICENSE.txt
Барву тут зведено до середньої яскравості (even) і часто знебарвлено (gray): справжній колір дає вершина будинку."""
import sys,os,glob,numpy as np
from PIL import Image
SRC,OUT=sys.argv[1:3]; ONLY=sys.argv[3:]
def find(n):
    r=[f for f in glob.glob(f'{SRC}/**/*',recursive=True) if os.path.splitext(os.path.basename(f))[0].lower()==n.lower() and f.lower().endswith(('.jpg','.png'))]; assert r,n; return r[0]
S=dict(
 plaster=dict(src='217',gray=1,to=.80,k=.6,n=.8),
 brick=dict(src='154',inv=True,to=.40,sat=.9),
 wood=dict(src='240',gray=.75,to=.62,n=.8,boards=6),
 planks=dict(src='237',gray=.6,to=.60,k=.9),
 floor=dict(src='236',to=.34,sat=.8),
 concrete=dict(src='186',gray=.8,to=.58),
 panel=dict(src='229',gray=.75,to=.62,seams=True),
 ceil=dict(src='200',gray=1,to=.82,k=.6,small=True),
 dirt=dict(src='206',to=.36,small=True),
 stone=dict(src='219',gray=.5,to=.56),
 tiles=dict(src='220',gray=.15,to=.42),
 slate=dict(src='roof_asbestos',gray=.55,to=.54,make=2.4),
 sheet=dict(src='205',gray=1,to=.60),
 rust=dict(src='155',to=.34,sat=1.1),
 balcony=dict(src='222',gray=.6,to=.60),
 tar=dict(src='226',gray=.6,to=.22),
 asphalt=dict(src='168',gray=.7,to=.36),
)
def blur(a): # по колу, щоб не з'явився шов
    for ax in(0,1): a=(np.roll(a,1,ax)+2*a+np.roll(a,-1,ax))/4
    return a
def relief(h,s):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; gy=(np.roll(h,1,0)-np.roll(h,-1,0))*s; n=np.stack([-gx,-gy,np.ones_like(h)],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True)
for name,o in S.items():
    if ONLY and name not in ONLY: continue
    im=Image.open(find(o['src'])).convert('RGB'); Z=512 if o.get('small') else 1024
    a=np.asarray(im.resize((Z,Z),Image.LANCZOS)).astype(np.float32)/255; L=a@np.array([.3,.59,.11],np.float32)
    big=np.asarray(Image.fromarray((L*255).astype(np.uint8)).resize((8,8),Image.BOX).resize((Z,Z),Image.BICUBIC)).astype(np.float32)/255; ev=L.mean()/np.maximum(big,.05); a*=(1+(ev-1)*.6)[...,None] # великі плями дасть шейдер, тут вони тільки видали б повтор
    L=a@np.array([.3,.59,.11],np.float32); g=o.get('gray',0); a=a*(1-g)+L[...,None]*g
    if 'sat' in o: a=L[...,None]+(a-L[...,None])*o['sat']
    m=a@np.array([.3,.59,.11],np.float32); a=(a-m.mean())*o.get('k',1)+m.mean(); a*=o['to']/m.mean()
    if o.get('make'): N=relief(blur(L),o['make']*2)
    else:
        q=np.asarray(Image.open(find(o['src']+'_norm')).convert('RGB').resize((Z,Z),Image.LANCZOS)).astype(np.float32)/127.5-1
        if o.get('inv'): q[...,:2]*=-1
        q[...,:2]*=o.get('n',1); N=q/np.linalg.norm(q,axis=-1,keepdims=True)
    if o.get('boards'): # дошки внапуск: у кожної свій шматок візерунка й тон, під нижнім краєм тінь
        n=o['boards']; h=Z/n; y=np.arange(Z); b=(y//h).astype(int); t=(y%h)/h; sh=(b*397)%Z; a=np.stack([np.roll(a[i],sh[i],0) for i in range(Z)]); N=np.stack([np.roll(N[i],sh[i],0) for i in range(Z)]); a*=(.88+.24*((b*0.618)%1))[:,None,None]; e=np.clip((t-.93)/.05,0,1); a*=(1-.72*e)[:,None,None]; N[...,1]-=(np.clip((t-.80)/.12,0,1)*.9)[:,None]; N[...,1]+=(np.clip((.06-t)/.06,0,1)*.4)[:,None]; N/=np.linalg.norm(N,axis=-1,keepdims=True)
    if o.get('seams'): # плита 3 на 3 м: шов по краю зі смолою, фаска
        y,x=np.mgrid[0:Z,0:Z]; d=np.minimum(np.minimum(x,Z-1-x),np.minimum(y,Z-1-y)).astype(np.float32); w=5+2.5*np.sin(x*.021)*np.cos(y*.017); s=np.clip((w+2-d)/3,0,1)[...,None]; a=a*(1-s)+np.array([.16,.155,.145],np.float32)*s; e=np.clip(1-np.abs(d-w-3)/5,0,1); a*=(1+.12*e)[...,None]
        gx=np.where(x<Z/2,1,-1)*(np.minimum(x,Z-1-x)<=np.minimum(y,Z-1-y)); gy=np.where(y<Z/2,-1,1)*(np.minimum(y,Z-1-y)<np.minimum(x,Z-1-x)); N[...,0]-=gx*e*.7; N[...,1]-=gy*e*.7; N/=np.linalg.norm(N,axis=-1,keepdims=True)
    Image.fromarray((a.clip(0,1)*255).astype(np.uint8)).save(f'{OUT}/{name}.webp',quality=80,method=6); Image.fromarray(((N*.5+.5).clip(0,1)*255).astype(np.uint8)).save(f'{OUT}/{name}_n.webp',quality=82,method=6); print(name,os.path.getsize(f'{OUT}/{name}.webp')//1024,os.path.getsize(f'{OUT}/{name}_n.webp')//1024)
