"""Збирає людиноподібних мутантів: public/mutants/mutants.bin і фактури .webp. Звідки що взято: public/mutants/LICENSE.txt.
Запуск (модуль bpy, numpy, Pillow): python bake.py <тека з джерелами> <public/mutants> [назви...]
Чужий скелет зводиться до 17 кісток Human, руки й ноги стають у його позу спокою, тож мутант ходить тими самими записаними рухами, що й люди (moves.js)."""
import bpy,sys,os,re,json,struct,numpy as np
from PIL import Image
SRC,OUT=sys.argv[1:3]; ONLY=sys.argv[3:]
BONES=['hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','legL','shinL','footL','legR','shinR','footR']
UP=dict(hips=None,spine='hips',chest='spine',neck='chest',head='neck',**{f'{b}{s}':u if u in('chest','hips') else u+s for s in'LR' for b,u in(('arm','chest'),('fore','arm'),('hand','fore'),('leg','hips'),('shin','leg'),('foot','shin'))})
v=lambda *a:np.array(a,float)
REST=dict(arm=v(-.11,-.27,.02),fore=v(-.075,-.25,-.03),leg=v(-.005,-.4,-.01),shin=v(-.005,-.415,.035)) # напрямки кінцівок Human (лівий бік)
RIG=[(r'^(hips|pelvis|back lower)$','hips'),(r'^(spine|spine1)$','spine'),(r'^(ribs|chest|spine2|back upper|shoulder|leftshoulder|rightshoulder)$','chest'),(r'^neck$','neck'),(r'^(head|headtop_end|left eye|right eye|lip top|lip bottom)$','head'),(r'^(upper_arm|leftarm|rightarm|hand upper)$','arm'),(r'^(forearm|leftforearm|rightforearm|hand lower)$','fore'),(r'^(hand|palm|f_|thumb|finger|lefthand|righthand)','hand'),(r'^(thigh|leftupleg|rightupleg|leg upper)$','leg'),(r'^(shin|leftleg|rightleg|leg lower)$','shin'),(r'^(foot|toe|heel|lk_foot|leftfoot|rightfoot|lefttoe|righttoe)','foot')]
def owner(name):
    n=name.split(':')[-1]; n=re.sub(r'^(DEF|ORG)-','',n); s='L' if re.search(r'\.L\b|^Left|_L$',n) else 'R' if re.search(r'\.R\b|^Right|_R$',n) else ''; n=re.sub(r'\.[LR](\.\d+)?$','',n).lower(); n=re.sub(r'\.\d+$','',n)
    for r,b in RIG:
        if re.match(r,n): return b+(s if b not in('hips','spine','chest','neck','head') else '')
SPEC=dict(
 shade=dict(file='night/demon-RIG.blend',mesh='Low Poly',rig='Armature.001',face=-1,height=1.98,color='night/colorMap.png',normal='night/normalMap.png',sub=1,grey=.25),
 leaper=dict(file='thin/x/new_thin_zombie.blend',mesh='new_thin_zombie',rig='Armature',face=-1,height=1.86,color='thin/x/new_thin_zombie.png',sub=1),
 whisper=dict(file='horror/x/Monster_Rigged_2chainFingers.fbx',mesh='Male',rig='Armature',face=-1,height=1.9,color='horror/x/Monster_baseMap.png',normal='horror/x/Monster_normal.png',tris=15000),
 bloat=dict(file='fatty/x/fatty.blend',mesh='fat man',rig='armature',face=1,height=1.72,color='fatty/x/fat_diffuse.png',ao='fatty/x/fat_ao.png',sub=1,arm=(-.62,-.72,0),fore=(-.4,-.9,-.14)),
 hurler=dict(file='big/x/game muscle guy.blend',mesh='game character',rig='metarig',face=-1,height=2.02,color='big/x/final texture.png',normal='big/x/final normal.png',sub=1,arm=(-.78,-.62,.05),fore=(.02,-.98,-.2),long=.84))
def turn(a,b):
    """Найкоротший поворот напрямку a в b."""
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); d=a@b; K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); return np.eye(3)+K+K@K/(1+d)
def normals(P,T,key):
    f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); n=np.zeros((key.max()+1,3))
    for k in range(3): np.add.at(n,key[T[:,k]],f)
    n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12; return n[key]
blob=b''; models={}; hold=f'{OUT}/mutants.bin'
def add(a):
    global blob; at=len(blob); blob+=a.tobytes(); blob+=b'\0'*(-len(blob)%4); return at
for name,S in SPEC.items():
    if ONLY and name not in ONLY: continue
    f=f'{SRC}/{S["file"]}'
    if f.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=f,use_scripts=False)
    else: bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f)
    o=bpy.data.objects[S['mesh']]; A=bpy.data.objects[S['rig']]
    if bpy.context.mode!='OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    for q in list(o.modifiers):
        if q.type!='MIRROR': o.modifiers.remove(q)
    o.data.shape_keys and o.shape_key_clear()
    if S.get('sub'): q=o.modifiers.new('s','SUBSURF'); q.levels=S['sub']; q.uv_smooth='PRESERVE_BOUNDARIES'
    if S.get('tris'): q=o.modifiers.new('d','DECIMATE'); q.ratio=S['tris']/sum(len(p.vertices)-2 for p in o.data.polygons)
    m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(preserve_all_data_layers=True,depsgraph=bpy.context.evaluated_depsgraph_get()); m.calc_loop_triangles()
    X=np.array([[-1,0,0],[0,0,1],[0,1,0]],float) if S['face']<0 else np.array([[1,0,0],[0,0,1],[0,-1,0]],float); M=np.array(o.matrix_world); MA=np.array(A.matrix_world); P=(np.array([q.co for q in m.vertices])@M[:3,:3].T+M[:3,3])@X.T
    if np.linalg.det(M[:3,:3])<0: print('дзеркальна матриця',name)
    T=np.array([t.vertices for t in m.loop_triangles]); L=np.array([t.loops for t in m.loop_triangles]); U=np.array([d.uv for d in m.uv_layers[0].data])[L]
    names=[g.name for g in o.vertex_groups]; own=[owner(n) for n in names]; miss={n for n,b in zip(names,own) if not b}; W=np.zeros((len(P),17))
    for i,q in enumerate(m.vertices):
        for g in q.groups:
            if g.group<len(own) and own[g.group]: W[i,BONES.index(own[g.group])]+=g.weight
    J={}
    for b in A.data.bones:
        k=owner(b.name)
        if k and k not in J and (k!='chest' or 'houlder' not in b.name) : J[k]=(MA[:3,:3]@np.array(b.head_local)+MA[:3,3])@X.T
    if 'neck' not in J: J['neck']=J['head']*.6+J['chest']*.4
    if name=='bloat': J['spine'],J['chest']=J['hips']*.6+J['chest']*.4,J['hips']*.05+J['chest']*.95
    bad=W.sum(1)<.01
    if bad.any(): D=np.stack([np.linalg.norm(P[bad]-J[b],axis=1) for b in BONES],1); W[bad]=np.eye(17)[D.argmin(1)]
    W/=W.sum(1,keepdims=True); low,top=P[:,1].min(),P[:,1].max(); k=S['height']/(top-low); mid=(J['footL'][2]+J['footR'][2])/2; fit=lambda a:(a-v(0,low,mid))*k; P=fit(P); J={b:fit(p) for b,p in J.items()}
    # Поза спокою: кінцівки вздовж напрямків Human, тулуб лишається згорбленим, яким був
    R={b:np.eye(3) for b in BONES}; Q={}; tone=S.get('long',1)
    for s,x in(('L',1),('R',-1)):
        for a,c in(('arm','fore'),('fore','hand'),('leg','shin'),('shin','foot')): d=np.array(S.get(a,REST[a]),float)*v(x,1,1); R[a+s]=turn(J[c+s]-J[a+s],d)
        R['hand'+s]=R['fore'+s]
    Z={b:tone if b[:-1] in('arm','fore','hand') else 1 for b in BONES}
    for b in BONES: u=UP[b]; Q[b]=J[b] if not u else Q[u]+R[u]@(J[b]-J[u])*Z[u]
    P=sum(W[:,[i]]*((P-J[b])@R[b].T*Z[b]+Q[b]) for i,b in enumerate(BONES)); dy=P[W[:,[13,16]].sum(1)>.5][:,1].min(); P[:,1]-=dy
    for b in Q: Q[b]=Q[b]-v(0,dy,0)
    key=np.unique(np.round(P/1e-4).astype(int),axis=0,return_inverse=True)[1].reshape(-1); N=normals(P,T,key)
    uv=np.stack([U[...,0]%1.00001,1-U[...,1]%1.00001],-1); q=np.concatenate([T.reshape(-1,1),np.round(uv.reshape(-1,2)*65535).astype(int)],1); q,first,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); vi=q[:,0]; T=inv.reshape(-1,3); I=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,I,1); w/=w.sum(1,keepdims=True); assert len(q)<65536
    at=add(np.round(P[vi]*8000).astype('<i2')); add(np.round(N[vi]*127).astype('i1')); add(np.round(w[vi]*255).astype('u1')); add(I[vi].astype('u1')); add(q[:,1:].astype('<u2')); add(T.astype('<u2'))
    im=Image.open(f'{SRC}/{S["color"]}').convert('RGB').resize((1024,1024),Image.LANCZOS)
    if S.get('ao'): a=np.asarray(im).astype(float)*(np.asarray(Image.open(f'{SRC}/{S["ao"]}').convert('L').resize((1024,1024))).astype(float)/255)[...,None]**.7; im=Image.fromarray(a.clip(0,255).astype(np.uint8))
    im.save(f'{OUT}/{name}.webp',quality=86,method=6)
    if S.get('normal'): Image.open(f'{SRC}/{S["normal"]}').convert('RGB').resize((1024,1024),Image.LANCZOS).save(f'{OUT}/{name}_n.webp',quality=88,method=6)
    models[name]=dict(at=at,v=len(q),t=len(T),normal=bool(S.get('normal')),joints={b:[round(float(c),4) for c in Q[b]] for b in BONES}); print(name,'точок',len(q),'трикутників',len(T),'без кістки',miss,'стегна',np.round(Q['hips'],2),'кисть',np.round(Q['handL'],2),'x',np.round([P[:,0].min(),P[:,0].max()],2))
h=json.dumps(dict(models=models)).encode(); h+=b' '*(-len(h)%4); open(hold,'wb').write(struct.pack('<I',len(h))+h+blob); print(len(blob)//1024,'КБ')
