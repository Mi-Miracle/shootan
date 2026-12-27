"""Перекладає тіла, одяг і волосся MakeHuman (CC0, пакет npm ara3d-data) у позу, скелет і систему координат гри.
Запуск: MH=<тека assets пакета ara3d-data> python3 bake.py <куди>. Вихід: people.bin (сітки), cloth/bump/face/hair.webp (атласи)."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from mh import *
from PIL import Image, ImageFilter
OUT=sys.argv[1]+'/'; T=D+'textures/'
# ---------- скелет гри (src/client/human.js, B) ----------
G=dict(hips=(0,.93,0),spine=(0,1.08,0),chest=(0,1.24,0),neck=(0,1.49,.01),head=(0,1.57,0))
SIDE=dict(arm=(.175,1.44,.01),fore=(.285,1.17,.03),hand=(.36,.92,0),leg=(.095,.9,0),shin=(.1,.5,-.01),foot=(.105,.085,.025))
for s,k in(('L',-1),('R',1)):
    for n,(x,y,z) in SIDE.items(): G[n+s]=(x*k,y,z)
BONES=['hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','legL','shinL','footL','legR','shinR','footR']
def owner(n):
    b,_,s=n.partition('.'); q=lambda a:a+s
    for pre,o in(('upperarm','arm'),('lowerarm','fore'),('wrist','hand'),('metacarpal','hand'),('finger','hand'),('upperleg','leg'),('lowerleg','shin'),('foot','foot'),('toe','foot')):
        if b.startswith(pre): return q(o)
    if b in('root','spine05','pelvis'): return 'hips'
    if b in('spine04','spine03'): return 'spine'
    if b in('spine02','spine01','clavicle','shoulder01','breast'): return 'chest'
    if b.startswith('neck'): return 'neck'
    return 'head'
MB=[b['name'] for b in BM['bones']]; NV=len(V0); W=np.zeros((NV,len(BONES)))
off=BA['wOff'].astype(int); vi=np.repeat(np.arange(NV),np.diff(off)); np.add.at(W,(vi,np.array([BONES.index(owner(MB[b])) for b in BA['wBone']])),BA['wVal']); W/=np.maximum(W.sum(1,keepdims=True),1e-9)
TALL=1.783
def flip(p): return p*np.array([-1,1,-1])          # MakeHuman дивиться в +z, гра в -z
def turn(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def frames(v,narrow=0):
    """Для кожної кістки гри: перетворення з MakeHuman у позу гри."""
    b_=v[body(v)[:,:,0].reshape(-1),1]; S=TALL/(b_.max()-b_.min()); J=lambda n:flip(joint(v,n))*S; g={k:np.array(p,float) for k,p in G.items()}; low=v[body(v)[:,:,0].reshape(-1),1].min()*S
    for k in g:
        if k[:-1] in('arm','fore','hand'): g[k][0]-=np.sign(g[k][0])*narrow
    A={'S':S}
    def seg(b,h0,h1,g0,g1,fat=1):
        d=h1-h0; e=g1-g0; R=turn(d,e); u=d/np.linalg.norm(d); k=np.linalg.norm(e)/np.linalg.norm(d); M=R@(np.eye(3)*fat+np.outer(u,u)*(k-fat)); A[b]=(M,g0-M@h0)
    for s in 'LR':
        a,b,c=J(f'upperarm01.{s}____head'),J(f'lowerarm01.{s}____head'),J(f'wrist.{s}____head'); seg('arm'+s,a,b,g['arm'+s],g['fore'+s]); seg('fore'+s,b,c,g['fore'+s],g['hand'+s])
        m=J(f'finger3-1.{s}____head'); seg('hand'+s,c,m,g['hand'+s],g['hand'+s]+np.array([0,-1,0])*np.linalg.norm(m-c))
        a,b,c=J(f'upperleg01.{s}____head'),J(f'lowerleg01.{s}____head'),J(f'foot.{s}____head'); seg('leg'+s,a,b,g['leg'+s],g['shin'+s]); seg('shin'+s,b,c,g['shin'+s],g['foot'+s])
        A['foot'+s]=(turn((J(f'foot.{s}____tail')-c)*[1,0,1],np.array([0,0,-1.])),None); M=A['foot'+s][0]; k=(g['foot'+s][1]-0.004)/(c[1]-low); M=M@np.diag([1,k,1]); A['foot'+s]=(M,g['foot'+s]-M@c)
    # тулуб: по висоті між стегнами й плечима, без поворотів
    y0=(J('upperleg01.L____head')[1]); y1=J('upperarm01.L____head')[1]; k=(1.44-.9)/(y1-y0); z=(J('upperarm01.L____head')[2]+J('upperleg01.L____head')[2])/2
    wide=max(.93,min(1.02,g['armR'][0]/abs(J('upperarm01.R____head')[0])))
    for b in('hips','spine','chest'): A[b]=(np.diag([1 if b=='hips' else wide if b=='chest' else (1+wide)/2,k,1]),np.array([0,.9-k*y0,.004-z]))
    e=(J('eye.L____head')+J('eye.R____head'))/2; k=.0315/abs(J('eye.L____head')[0]); k=(k+2)/3; h=np.array([0,1.57+.099,-.0735])-k*e; A['head']=(np.eye(3)*k,h); A['neck']=((A['head'][0]+A['chest'][0])/2,(A['head'][1]+A['chest'][1])/2)
    return A
def pose(p,w,A):
    p=flip(p)*A['S']; o=np.zeros_like(p)
    for i,b in enumerate(BONES): o+=w[:,i:i+1]*(p@A[b][0].T+A[b][1])
    return o
def normals(p,t):
    n=np.zeros_like(p); f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for i in range(3): np.add.at(n,t[:,i],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
P='macrodetails/'
def macro(s,age,mu,we,**more): return {P+f'caucasian-{s}-{age}':1,P+f'universal-{s}-{age}-{mu}muscle-{we}weight':1,**more}
def face(**k): return {n.replace('_','/',1).replace('_','-'):w for n,w in k.items()}  # nose_nose_scale -> nose/nose-scale
# ---------- тіла ----------
SHAPES=dict(m=({P+'caucasian-male-young':1,P+'universal-male-young-averagemuscle-averageweight':.55,P+'universal-male-young-maxmuscle-averageweight':.45},0),f=(macro('female','young','average','average'),.024),b=({P+'caucasian-male-young':1,P+'universal-male-young-averagemuscle-maxweight':1.15,'stomach/stomach-tone-decr':.8},0))
# ---------- атлас тканини й шкіри: [файл, x, y, ширина, висота, вирізка] ----------
AW,AH=2048,3072
CELL=dict(male_casualsuit01=(0,0,1024,1024),male_casualsuit05=(1024,0,1024,1024),skin=(0,1024,1024,1024),hand=(1024,1024,1024,512),male_casualsuit06=(1024,1536,512,512),male_casualsuit02=(1536,1536,512,512),male_worksuit01=(0,2048,1024,1024),male_elegantsuit01=(1024,2048,512,512),female_casualsuit02=(1536,2048,512,512),shoes01=(1024,2560,512,512),shoes04=(1536,2560,512,512))
HANDBOX=(.36,.79,.76,1.0)                          # де на шкірі кисті
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,1e-9)**(1/2.4)-.055)
def load(f,box=None,size=None):
    i=Image.open(f).convert('RGB'); w,h=i.size
    if box: i=i.crop([int(box[0]*w),int(box[1]*h),int(box[2]*w),int(box[3]*h)])
    return lin(np.asarray(i.resize(size,Image.LANCZOS),float)/255)
def used(q,uvs,size):
    from PIL import ImageDraw
    m=Image.new('L',size,0); d=ImageDraw.Draw(m)
    for t in uvs: d.polygon([(float(u*size[0]),float((1-v)*size[1])) for u,v in t],fill=255)
    return np.asarray(m)>0
def even(a,mask,to=.5): return np.clip(a*(to/np.maximum(a[mask].mean(0),1e-4)),0,1)
sheet=np.full((AH,AW,3),.5); bump=np.zeros((AH,AW,3)); bump[:]=(.5,.5,1)
def put(A,name,a): x,y,w,h=CELL[name]; A[y:y+h,x:x+w]=a
OUTF={o:Proxy('outfit_'+o) for o in CELL if 'suit' in o}; SHOE={o:Proxy('shoes_'+o) for o in('shoes01','shoes04')}
for o,q in {**OUTF,**SHOE}.items():
    x,y,w,h=CELL[o]; t=q.tris(); f=T+'outfit_'+o; a=load(f+('_dye' if o in OUTF else '')+'.jpg',None,(w,h)); g=np.repeat(a.mean(2,keepdims=True),3,2); m=used(q,q.uv[t[:,:,1]],(w,h))
    if o in('male_casualsuit02','male_casualsuit06'): lo=np.median(g[m]); up=np.arange(h)[:,None,None]<h*(.42 if o.endswith('02') else 1.1); flat=np.abs(g-lo)>lo*.28; g=np.where(up&flat,lo,g) # друкований знак і смуги прибрано
    if o=='male_casualsuit05': # сорочка під курткою була смугаста
        q5=np.asarray(Image.fromarray((srgb(g[:,:,0])*255).astype('u1')).filter(ImageFilter.GaussianBlur(9)),float)/255; X=np.arange(w)[None,:]/w; Y=np.arange(h)[:,None]/h; st=((X>.55)&(Y<.32)&(X<.71)&(X>.57))|((X>.82)&(Y>.24)&(Y<.58))|((Y<.21)&(X<.21)&(Y>.1))|((Y>.56)&(Y<.64)&(X>.6)&(X<.81)); g=np.where(st[...,None],lin(q5)[...,None],g)
    g=even(g,m); g=.5+(g-.5)*(.8 if o in OUTF else .9); put(sheet,o,np.where(m[...,None],g,np.asarray(Image.fromarray((g*255).astype('u1')).filter(ImageFilter.MaxFilter(5)),float)/255))
    if os.path.exists(f+'_normal.jpg'): n=np.asarray(Image.open(f+'_normal.jpg').convert('RGB').resize((w,h),Image.LANCZOS),float)/255; put(bump,o,n)
def skinTone(f): a=load(f,None,(512,512)); return a[300:330,60:120].mean((0,1)) if 0 else a[40:60,170:220].mean((0,1))   # груди біля шиї: спільний тон обличчя й тіла
base=T+'skin_middleage_caucasian_male.jpg'; tone=skinTone(base)
put(sheet,'skin',np.clip(load(base,None,(1024,1024))/tone*.5,0,1)); put(sheet,'hand',np.clip(load(T+'skin_young_caucasian_male.jpg',HANDBOX,(1024,512))/skinTone(T+'skin_young_caucasian_male.jpg')*.5,0,1))
sheet[:24,:24]=.5; bump[:24,:24]=(.5,.5,1)
Image.fromarray((srgb(sheet)*255+.5).astype('u1')).save(OUT+'cloth.webp',quality=86,method=6); Image.fromarray((bump*255+.5).astype('u1')).resize((AW//2,AH//2),Image.LANCZOS).save(OUT+'bump.webp',quality=82,method=6)
def cloth_uv(name,u):
    x,y,w,h=CELL[name]; u=u.copy(); v=1-u[:,1]; a=u[:,0]
    if name=='hand': a=(a-HANDBOX[0])/(HANDBOX[2]-HANDBOX[0]); v=(v-HANDBOX[1])/(HANDBOX[3]-HANDBOX[1])
    return np.stack([(x+np.clip(a,0,1)*w)/AW,(y+np.clip(v,0,1)*h)/AH],1)
# ---------- атлас облич: 3×2 лиця, знизу ряд очей ----------
FACES=['young_caucasian_male','middleage_caucasian_male','old_caucasian_male','young_caucasian_male2','young_caucasian_female','middleage_caucasian_female']
FW,FH=2048,2752; FB=(.625,.17,1.,.86); fc=np.full((FH,FW,3),.5); CW,CH=682,1248
for i,f in enumerate(FACES): x,y=(i%3)*CW,(i//3)*CH; fc[y:y+CH,x:x+CW]=np.clip(load(T+'skin_'+f+'.jpg',FB,(CW,CH))/skinTone(T+'skin_'+f+'.jpg')*.5,0,1)
EYES=['brown','blue','green','grey','ice','darkbrown']
for i,e in enumerate(EYES): im=Image.open(T+f'eyes_{e}.png').convert('RGBA').resize((256,256),Image.LANCZOS); a=lin(np.asarray(im,float)[:,:,:3]/255); fc[2496:2752,i*256:i*256+256]=a*.5
fc[2496:2752,1536:1792]=lin(np.array([.36,.13,.12]))*.5 # нутро рота
tee=lin(np.asarray(Image.open(T+'teeth_teeth_base.png').convert('RGB').resize((256,256),Image.LANCZOS),float)/255); fc[2496:2752,1792:2048]=tee*.45
fc[:16,:16]=.5
Image.fromarray((srgb(fc)*255+.5).astype('u1')).save(OUT+'face.webp',quality=88,method=6)
def face_uv(u): # у межах клітинки 0..1; клітинку вибирає гра
    a=(u[:,0]-FB[0])/(FB[2]-FB[0]); v=(1-u[:,1]-FB[1])/(FB[3]-FB[1]); return np.stack([a,v],1)
# ---------- волосся ----------
HAIR=dict(short01=0,short02=1,short03=2,short04=3,ponytail01=4,bob01=5,braid01=6,rehmanpolanski_hair_bun_brown=7,long01=8,bob02=9); hs=np.zeros((1536,2048,4),'u1')
for h,i in HAIR.items():
    im=Image.open(T+f'hair_{h}_dye.png').convert('RGBA').resize((512,512),Image.LANCZOS); a=np.asarray(im,float)/255; l=lin(a[:,:,:3]).mean(2); m=a[:,:,3]>.5; l=np.clip(l/max(l[m].mean(),1e-4)*.45,0,1); y,x=(i//4)*512,(i%4)*512; hs[y:y+512,x:x+512,:3]=(srgb(l)*255)[...,None]; hs[y:y+512,x:x+512,3]=a[:,:,3]*255
for i,f in enumerate(['eyebrows_eyebrow001','eyebrows_eyebrow010','eyelashes_eyelashes01','eyelashes_eyelashes04']): a=np.asarray(Image.open(T+f+'.png').convert('RGBA').resize((256,256),Image.LANCZOS)); y,x=1024+(i//2)*256,1024+(i%2)*256; hs[y:y+256,x:x+256,:3]=150; hs[y:y+256,x:x+256,3]=a[:,:,3]
Image.fromarray(hs).save(OUT+'hair.webp',quality=84,method=6,alpha_quality=90)
def hair_uv(u,x,y,s): return np.stack([(x+np.clip(u[:,0],0,1)*s)/2048,(y+np.clip(1-u[:,1],0,1)*s)/1536],1)
# ---------- сітки ----------
META={}; BLOB=[]; SIZE=0
def emit(name,p,n,u,w,t,**more):
    global SIZE
    k=np.argsort(-w,1)[:,:4]; q=np.take_along_axis(w,k,1); q/=np.maximum(q.sum(1,keepdims=True),1e-9); q8=np.round(q*255).astype(int); q8[:,0]+=255-q8.sum(1)
    parts=[np.round(p*16000).astype('<i2'),np.round(n*127).astype('i1'),np.round(np.clip(u,0,1)*65535).astype('<u2'),k.astype('u1'),q8.astype('u1'),t.reshape(-1).astype('<u2')]; assert len(p)<65536 and np.abs(p).max()<2.04
    b=b''.join(a.tobytes()+b'\0'*(-a.nbytes%4) for a in parts); META[name]=dict(at=SIZE,v=len(p),t=len(t),**more); BLOB.append(b); SIZE+=len(b)
def split(t,p,n,w,uv): pp,uu,tt,vi=weld(t,p,uv); return p[vi],n[vi],uu,w[vi],tt
def comps(q):
    n=q.m['vertexCount']; par=np.arange(n); E=q.tris()[:,:,0]
    while True:
        a=par[E].min(1); new=par.copy()
        for i in range(3): np.minimum.at(new,E[:,i],a)
        if (new==par).all(): return par
        par=new
BUV=BA['uvs'].reshape(-1,2)
def garment(q,v,A,keep,grow=0):
    p=q.fit(v); w=(W[q.refs]*q.w[...,None]).sum(1); w=np.maximum(w,0); w/=w.sum(1,keepdims=True); t=q.tris(); t=t[keep(q,p,t)]; o=pose(p,w,A); return o,normals(o,t[:,:,0]),w,t
def part(kind):
    def f(q,p,t):
        c=comps(q)[t[:,0,0]]; ys=p[:,1]; top=np.array([ys[comps(q)==k].max() for k in np.unique(c)]); low=np.array([ys[comps(q)==k].min() for k in np.unique(c)]); ix=np.searchsorted(np.unique(c),c); leg=low[ix]<-3
        return leg if kind=='legs' else ~leg
    return f
def jeans(yes):
    def f(q,p,t): u=q.uv[t[:,:,1]].mean(1); j=(u[:,0]>.355)&(u[:,0]<.72); return j if yes else ~j
    return f
def shorts(q,p,t): c=comps(q); hi=np.array([p[c==k][:,1].max() for k in range(len(c))]) if 0 else None; ok={k for k in np.unique(c) if p[c==k][:,1].max()<2}; return np.array([a in ok for a in c[t[:,0,0]]])
TOPS=dict(tee=('male_casualsuit06',part('top')),long=('male_casualsuit01',jeans(False)),plain=('male_casualsuit02',part('top')),heavy=('male_casualsuit05',part('top')),suit=('male_elegantsuit01',part('top')))
LOWS=dict(slim=('male_casualsuit01',jeans(True)),pants=('male_elegantsuit01',part('legs')),cargo=('male_worksuit01',lambda q,p,t:(p[t[:,:,0]][:,:,1].max(1)<1.35)&(comps(q)[t[:,0,0]]==np.bincount(comps(q)[t[:,0,0]]).argmax())),shorts=('female_casualsuit02',shorts))
HEADS=dict(m=[(0,{}, 0),(.45,face(nose_nose_scale_horiz_incr=.6,chin_chin_width_incr=.5,cheek_l_cheek_bones_incr=.6,cheek_r_cheek_bones_incr=.6),1),(.9,face(nose_nose_scale_vert_incr=.5,chin_chin_prominent_incr=.4),2),(0,face(chin_chin_width_decr=.5,nose_nose_scale_horiz_decr=.5,chin_chin_height_incr=.4),3),(.45,face(chin_chin_width_incr=.8,nose_nose_scale_depth_incr=.5),0)],
           f=[(0,{},4),(.45,face(chin_chin_width_decr=.3),5),(0,face(nose_nose_scale_horiz_decr=.4,cheek_l_cheek_bones_incr=.6,cheek_r_cheek_bones_incr=.6),5)])
def gaunt(k,**m): # мертве обличчя: запалі щоки, роззявлений рот
    e='expression/units/caucasian/'; return {e+'mouth-open':.75*k,e+'mouth-upward-retraction':.45*k,e+'eyebrows-left-down':.6,e+'eyebrows-right-down':.6,'cheek/l-cheek-volume-decr':.9*k,'cheek/r-cheek-volume-decr':.9*k,'cheek/l-cheek-inner-decr':.7,'cheek/r-cheek-inner-decr':.7,'cheek/l-cheek-bones-incr':.7,'cheek/r-cheek-bones-incr':.7,'eyes/l-eye-bag-incr':.8,'eyes/r-eye-bag-incr':.8,**face(**m)}
MANLY={'chin/chin-width-incr':.2,'chin/chin-prominent-incr':.35,'head/head-square':.1,'eyebrows/eyebrows-trans-forward':.15,'forehead/forehead-nubian-incr':.25,'mouth/mouth-upperlip-volume-decr':.6,'mouth/mouth-lowerlip-volume-decr':.6,'mouth/mouth-upperlip-height-decr':.4,'nose/nose-hump-incr':.3,'cheek/l-cheek-volume-decr':.35,'cheek/r-cheek-volume-decr':.35}
LIVE=dict(m=5,f=3,b=2)
HEADS['m']+=[(.5,gaunt(1),1),(.85,gaunt(.7,nose_nose_scale_vert_decr=.5),2),(.2,gaunt(1.2,chin_chin_height_incr=.5),0)]; HEADS['f']+=[(.5,gaunt(1),5),(.15,gaunt(1.1),4)]
HEADS['b']=[(0,{},0),(.45,face(chin_chin_width_incr=.6),1),(.4,gaunt(.7),1),(.8,gaunt(.5),2)]
bodyT=body(V0); NECK=1.50; fu_=BUV[bodyT[:,:,1]].mean(1); LOWNECK=(fu_[:,0]<.63)&(fu_[:,1]>.55) # шия на розгортці разом із тулубом
def head(name,mix,A,cell,below):
    v=shape(mix); w=W; o=pose(v,w,A); g=np.clip((below[:,1:2]-1.46)/.08,0,1); g=g*g*(3-2*g); o=below*(1-g)+o*g; r=BA['regions']; t=bodyT; hy=o[t[:,:,0]][:,:,1].min(1); hand=(W[t[:,:,0]][:,:,[5,6,7,8,9,10]].sum(2)>.02).any(1); t=t[(hy>NECK-.075)&~hand&~LOWNECK]; n=normals(o,bodyT[:,:,0]); p,nn,u,ww,tt=split(t,o,n,w,BUV)
    raw=u.copy(); inside=(raw[:,0]<.625)|((1-raw[:,1])>.86); fu=face_uv(raw); u=np.stack([(cell%3+np.clip(fu[:,0],0,1))*CW/FW,(cell//3+np.clip(fu[:,1],0,1))*CH/FH],1); u[inside]=((1536+128)/FW,(2496+128)/FH)
    # очі
    q=Proxy('eyes_low-poly'); e=q.fit(v); ew=np.zeros((len(e),len(BONES))); ew[:,4]=1; eo=pose(e,ew,A); et=q.tris(); eu_=q.uv[et[:,:,1]].mean(1); et=et[~((eu_[:,0]>.86)&(eu_[:,1]<.14))]; en=normals(eo,et[:,:,0]); ep,enn,eu,eww,ett=split(et,eo,en,ew,q.uv)
    q2=Proxy('teeth_teeth_base'); d=q2.fit(v); dw=np.zeros((len(d),len(BONES))); dw[:,4]=1; do=pose(d,dw,A); dt=q2.tris(); dn=normals(do,dt[:,:,0]); dp,dnn,du,dww,dtt=split(dt,do,dn,dw,q2.uv); du=np.stack([(1792+du[:,0]*256)/FW,(2496+(1-du[:,1])*256)/FH],1)
    emit(name,np.r_[p,dp],np.r_[nn,dnn],np.r_[u,du],np.r_[ww,dww],np.r_[tt,dtt+len(p)],skin=len(p))
    emit(name+'.eyes',ep,enn,np.stack([eu[:,0],1-eu[:,1]],1),eww,ett)
    return v
def cards(name,files,v,A):
    P_=[];N_=[];U_=[];W_=[];T_=[];k=0
    for f,(x,y,s) in files:
        q=Proxy(f); p=q.fit(v); w=(W[q.refs]*q.w[...,None]).sum(1); w=np.maximum(w,0); w/=w.sum(1,keepdims=True); o=pose(p,w,A); t=q.tris(); n=normals(o,t[:,:,0])
        if f.startswith('hair'): c=np.array([0,1.68,.01]); r=o-c; r/=np.linalg.norm(r,axis=1,keepdims=True); n=n*np.sign((n*r).sum(1,keepdims=True)+1e-9)*.4+r*.6; n/=np.linalg.norm(n,axis=1,keepdims=True)
        a,b,c,d,e=split(t,o,n,w,q.uv); P_.append(a);N_.append(b);U_.append(hair_uv(c,x,y,s));W_.append(d);T_.append(e+k);k+=len(a)
    emit(name,*map(np.concatenate,(P_,N_,U_,W_)),np.concatenate(T_))
for s,(mix,nar) in SHAPES.items():
    v=shape(mix); A=frames(v,nar); o=pose(v,W,A); n=normals(o,bodyT[:,:,0]); arms=W[bodyT[:,:,0]][:,:,[7,10]].max(2).min(1); c=o[bodyT[:,:,0]][:,:,1]
    def skin(name,mask):
        if not mask.any(): return
        p,nn,u,ww,tt=split(bodyT[mask],o,n,W,BUV); emit(name,p,nn,cloth_uv('skin',u),ww,tt)
    hi=((c.max(1)<NECK-.03)|LOWNECK)&(arms<.6)&((BA['regions'][bodyT[:,:,0]]!=0).all(1)|LOWNECK); upper=hi&(c.min(1)>.93)|hi&(W[bodyT[:,:,0]][:,:,[5,6,8,9]].sum(2).min(1)>.3); lower=hi&~upper&(c.min(1)>.075)
    skin(f'{s}.bare',upper); skin(f'{s}.legs',lower)
    for part_,L in(('top',TOPS),('low',LOWS)):
        for k,(f,keep) in L.items():
            q=OUTF[f]; p,nn,w,t=garment(q,v,A,keep); a,b,cu,d,e=split(t,p,nn,w,q.uv); emit(f'{s}.{k}',a,b,cloth_uv(f,cu),d,e)
            gone=np.zeros(NV,bool); gone[q.a['deleteVerts']]=1; g=gone[bodyT[:,:,0]].all(1); skin(f'{s}.{k}.skin',(upper if part_=='top' else lower if k=='shorts' else lower&False)&~(g&~(LOWNECK&(c.min(1)>1.45))))
    for k,q in SHOE.items():
        p,nn,w,t=garment(q,v,A,lambda q,p,t:p[t[:,0,0],0]<0); a,b,cu,d,e=split(t,p,nn,w,q.uv); emit(f'{s}.{k}',a-np.array(G['footR']),b,cloth_uv(k,cu),d,e)
    for i,(age,more,cell) in enumerate(HEADS[s]):
        g='female' if s=='f' else 'male'; full={}
        for k_,x in mix.items(): # літа: суміш молодого й старого
            for n_,q_ in ((k_,x*(1-age)),(k_.replace('-young','-old'),x*age)) if '-young' in k_ else ((k_,x),): full[n_]=full.get(n_,0)+q_
        full={k_:x for k_,x in {**full,**({} if s=='f' else {k_:x*(1 if k_ not in more else 0) for k_,x in MANLY.items()}),**more}.items() if x}
        hv=shape(full); HA=frames(hv,nar)
        # шия внизу має збігатися з тілом
        sv=head(f'{s}.head{i}',full,HA,cell,o); META[f'{s}.head{i}'].update(cell=cell,dead=i>=LIVE[s])
        if s!='b' or i==0:
            hs_=['short01','short02','short03','short04'] if s!='f' else ['ponytail01','bob01','braid01','rehmanpolanski_hair_bun_brown','long01','bob02']
            if i==0:
                for h in hs_: x=HAIR[h]; cards(f'{s}.{h.split("_")[0]}',[(f'hair_{h}',((x%4)*512,(x//4)*512,512))],sv,HA)
        cards(f'{s}.brow{i}',[('eyebrows_eyebrow010' if s=='f' else 'eyebrows_eyebrow001',(1024+(256 if s=='f' else 0),1024,256)),('eyelashes_eyelashes04' if s=='f' else 'eyelashes_eyelashes01',(1024+(256 if s=='f' else 0),1280,256))],sv,HA)
    if s=='m': # права кисть: пряма, долонею до тіла, зап'ясток у нулі, пальці в -y, вказівний спереду
        S=A['S']; J=lambda k:flip(joint(v,k))*S; a=J('wrist.R____head'); y=a-J('finger3-1.R____head'); y/=np.linalg.norm(y); z=J('finger5-1.R____head')-J('finger2-1.R____head'); z-=y*(z@y); z/=np.linalg.norm(z); x=np.cross(y,z); R=np.stack([x,y,z]); k=.0855/np.linalg.norm(J('finger3-1.R____head')-a)
        hp=((flip(v)*S)-a)@R.T*k; hw=np.zeros((NV,17)); own={}
        for i,b in enumerate(MB):
            if b.endswith('.R') and b.startswith('finger'): own[i]=1+(int(b[6])-1)*3+int(b[8])-1
        np.add.at(hw,(vi,np.array([own.get(int(b),0) for b in BA['wBone']])),BA['wVal']); hw/=np.maximum(hw.sum(1,keepdims=True),1e-9)
        wr=(W[:,[9,10]].sum(1)>.5)&(hp[:,1]<.055); t=bodyT[wr[bodyT[:,:,0]].all(1)]; hn=normals(hp,bodyT[:,:,0]); p,nn,u,ww,tt=split(t,hp,hn,hw,BUV)
        emit('hand',p,nn,cloth_uv('hand',u),ww,tt,joints=[[(((flip(joint(v,f'finger{f}-{j}.R____{e}'))*S)-a)@R.T*k).round(5).tolist() for e in('head','tail')] for f in range(1,6) for j in(1,2,3)])
head_=json.dumps(dict(bones=BONES,scale=16000,face=dict(w=FW,h=FH,eyes=EYES),parts=META)).encode(); head_+=b' '*(-len(head_)%4)
open(OUT+'people.bin','wb').write(struct.pack('<I',len(head_))+head_+b''.join(BLOB))
for k,m in META.items(): print(k,m['v'],m['t'],end=' | ')
print('\n',{f:os.path.getsize(OUT+f)//1024 for f in('people.bin','cloth.webp','bump.webp','face.webp','hair.webp')})
