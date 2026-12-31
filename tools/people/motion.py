"""Перекладає записані рухи Quaternius (Universal Animation Library 1 і 2, CC0) на скелет гри.
Запуск: python3 motion.py <куди/motion.bin> <AnimationLibrary_Godot_Standard.glb> <UAL2_Standard.glb>"""
import sys,json,struct,numpy as np
OUT,F1,F2=sys.argv[1:4]; FPS=20
G=dict(hips=(0,.93,0),spine=(0,1.08,0),chest=(0,1.24,0),neck=(0,1.49,.01),head=(0,1.57,0))
for s,k in(('L',-1),('R',1)):
    for n,(x,y,z) in dict(arm=(.175,1.44,.01),fore=(.285,1.17,.03),hand=(.36,.92,0),leg=(.095,.9,0),shin=(.1,.5,-.01),foot=(.105,.085,.025)).items(): G[n+s]=(x*k,y,z)
BONES=['hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','legL','shinL','footL','legR','shinR','footR']
UP=dict(spine='hips',chest='spine',neck='chest',head='neck',**{a+s:(b if b in('hips','chest') else b+s) for s in 'LR' for a,b in(('arm','chest'),('fore','arm'),('hand','fore'),('leg','hips'),('shin','leg'),('foot','shin'))})
SRC1=dict(hips='DEF-hips',spine='DEF-spine.002',chest='DEF-spine.003',neck='DEF-neck',head='DEF-head',**{a+s:f'DEF-{b}.{s}' for s in 'LR' for a,b in(('arm','upper_arm'),('fore','forearm'),('hand','hand'),('leg','thigh'),('shin','shin'),('foot','foot'))})
SRC2=dict(hips='pelvis',spine='spine_02',chest='spine_03',neck='neck_01',head='Head',**{a+s:f'{b}_{s.lower()}' for s in 'LR' for a,b in(('arm','upperarm'),('fore','lowerarm'),('hand','hand'),('leg','thigh'),('shin','calf'),('foot','foot'))})
# назва в грі: [бібліотека, кліп]
CLIPS=dict(idle=(1,'Idle_Loop'),talk=(1,'Idle_Talking_Loop'),walk=(1,'Walk_Loop'),jog=(1,'Jog_Fwd_Loop'),sprint=(1,'Sprint_Loop'),crouch=(1,'Crouch_Fwd_Loop'),low=(1,'Crouch_Idle_Loop'),death=(1,'Death01'),hit=(1,'Hit_Chest'),struck=(1,'Hit_Head'),dance=(1,'Dance_Loop'),kneel=(1,'Fixing_Kneeling'),fold=(2,'Idle_FoldArms_Loop'),phone=(2,'Idle_TalkingPhone_Loop'),zidle=(2,'Zombie_Idle_Loop'),zwalk=(2,'Zombie_Walk_Fwd_Loop'),scratch=(2,'Zombie_Scratch'),knock=(2,'Hit_Knockback'),carry=(2,'Walk_Carry_Loop'),
  leap=(1,'Jump_Start'),land=(1,'Jump_Land'),swim=(1,'Swim_Fwd_Loop'),tread=(1,'Swim_Idle_Loop'),chat=(1,'Sitting_Talking_Loop'),torch=(1,'Idle_Torch_Loop'),high=(1,'Interact'),jab=(1,'Punch_Jab'),cross=(1,'Punch_Cross'),heavy=(1,'Sword_Attack'),push=(1,'Push_Loop'),
  open=(2,'Chest_Open'),climb=(2,'ClimbUp_1m_RM'),reap=(2,'Farm_Harvest'),sow=(2,'Farm_PlantSeed'),pour=(2,'Farm_Watering'),nope=(2,'Idle_No_Loop'),yes=(2,'Yes'),rise=(2,'LayToIdle'),hook=(2,'Melee_Hook'),throw=(2,'OverhandThrow'),slash=(2,'Sword_Regular_A'),sweep=(2,'Sword_Regular_B'),chop=(2,'TreeChopping_Loop'))
# природна хода, м/с: як швидко їде назад стопа, що стоїть на землі (виміряно з кліпів)
SPEED=dict(walk=1.09,jog=5.3,sprint=6.5,crouch=.72,zwalk=1.01,carry=.66,push=.25)
def mul(a,b): w,x,y,z=np.moveaxis(a,-1,0); W,X,Y,Z=np.moveaxis(b,-1,0); return np.stack([w*W-x*X-y*Y-z*Z,w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W],-1)
inv=lambda q:q*np.array([1,-1,-1,-1.])
def rot(q,v): return mul(mul(q,np.concatenate([np.zeros(v.shape[:-1]+(1,)),v],-1)),inv(q))[...,1:]
def swing(a,b): a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); q=np.r_[1+a@b,np.cross(a,b)]; return q/np.linalg.norm(q)
class Lib:
    def __init__(s,f):
        b=open(f,'rb').read(); n=struct.unpack_from('<I',b,12)[0]; s.j=json.loads(b[20:20+n]); s.b=b[28+n:]; s.N=s.j['nodes']; s.up={c:i for i,q in enumerate(s.N) for c in q.get('children',[])}; s.id={q.get('name'):i for i,q in enumerate(s.N)}; s.A={a['name']:a for a in s.j['animations']}
    def acc(s,i):
        a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; k=dict(SCALAR=1,VEC3=3,VEC4=4)[a['type']]; assert a['componentType']==5126; return np.frombuffer(s.b,'<f4',a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k).astype(float)
    def world(s,clip,times):
        T=len(times); L={}
        for i,q in enumerate(s.N): r=np.array(q.get('rotation',[0,0,0,1.]))[[3,0,1,2]]; L[i]=[np.tile(np.array(q.get('translation',[0,0,0.])),(T,1)),np.tile(r,(T,1)),np.array(q.get('scale',[1,1,1.]))]
        a=s.A[clip]
        for c in a['channels']:
            S=a['samplers'][c['sampler']]; t=s.acc(S['input'])[:,0]; v=s.acc(S['output']); n=c['target']['node']; p=c['target']['path']
            if p=='scale': continue
            if p=='rotation':
                for k in range(1,len(v)):
                    if v[k]@v[k-1]<0: v[k]=-v[k]
            o=np.stack([np.interp(times,t,v[:,k]) for k in range(v.shape[1])],1)
            if p=='rotation': o/=np.linalg.norm(o,axis=1,keepdims=True); L[n][1]=o[:,[3,0,1,2]]
            else: L[n][0]=o
        W={}
        def w(i):
            if i not in W:
                p,r,k=L[i]
                if i in s.up: P,R,K=w(s.up[i]); W[i]=(P+rot(R,p*K),mul(R,r),K*k)
                else: W[i]=(p,r,k)
            return W[i]
        for i in range(len(s.N)): w(i)
        return W
    def length(s,c): a=s.A[c]; return max(s.j['accessors'][q['input']]['max'][0] for q in a['samplers'])
YAW=np.array([0,0,1,0.])                              # на 180° довкола y: там дивляться в +z, у грі в -z
libs={1:(Lib(F1),SRC1),2:(Lib(F2),SRC2)}; META={}; BLOB=b''
for name,(l,c) in CLIPS.items():
    lib,SRC=libs[l]; D=lib.length(c); n=max(2,int(round(D*FPS))+1); W=lib.world(c,np.linspace(0,D,n)); R=lib.world('A_TPose',np.array([0.]))
    at=lambda W,b:W[lib.id[SRC[b]]][0]*np.array([-1,1,-1]); turnq=lambda W,b:mul(mul(YAW,W[lib.id[SRC[b]]][1]),inv(YAW)); g={}
    for b in BONES:
        d=mul(turnq(W,b),inv(turnq(R,b)))
        nxt={'arm':'fore','fore':'hand','leg':'shin','shin':'foot'}.get(b[:-1])
        if nxt: a=swing(np.subtract(G[nxt+b[-1]],G[b]),(at(R,nxt+b[-1])-at(R,b))[0]); A=a
        elif b[:-1]=='hand': A=swing(np.array([0,-1,0.]),(at(R,b)-at(R,'fore'+b[-1]))[0])
        else: A=np.array([1,0,0,0.])
        g[b]=mul(d,np.tile(A,(n,1)))
    k=G['hips'][1]/at(R,'hips')[0,1]; step=(W[lib.id['root']][0]-R[lib.id['root']][0])*np.array([-1,1,-1]); hp=(at(W,'hips')-at(R,'hips')-step)*k; # тіло пересуває гра, тож власний хід кліпу віднімаємо
    loc=np.stack([g[b] if b=='hips' else mul(inv(g[UP[b]]),g[b]) for b in BONES],1)
    for f in range(1,n): s=np.sign((loc[f]*loc[f-1]).sum(-1,keepdims=True)); loc[f]*=np.where(s==0,1,s)
    META[name]=dict(at=len(BLOB),n=n,len=round(D,3),speed=SPEED.get(name,0)); BLOB+=np.round(hp*8000).astype('<i2').tobytes()+np.round(loc[:,:,[1,2,3,0]]*32767).astype('<i2').tobytes(); BLOB+=b'\0'*(-len(BLOB)%4)
    print(name,META[name],'стегна',(hp.min(0)).round(2),hp.max(0).round(2))
h=json.dumps(dict(bones=BONES,clips=META)).encode(); h+=b' '*(-len(h)%4); open(OUT,'wb').write(struct.pack('<I',len(h))+h+BLOB); print(len(BLOB)//1024,'КБ')
