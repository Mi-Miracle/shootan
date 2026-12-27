"""Звірі зі своїми записаними рухами: скелет лишається свій, кістки дістають назви гри, кожен кадр кліпу переводиться в обертання від спокою."""
import bpy,numpy as np
from mathutils import Matrix
from gait import Beast,FPS,ground
_l=lambda s,a,b:{f'{a}_L{x}':f'{b}l{i+1}' for i,x in enumerate(s)}|{f'{a}_R{x}':f'{b}r{i+1}' for i,x in enumerate(s)}
DEER={'Hip':'pelvis','Backbone':'spine','Backbone.001':'chest','Backbone.002':'neck1','Head':'head','Head_L.001':'earL','Head_R.001':'earR',**_l(('','.001','.002'),'Frontleg','f'),**_l(('','.001','.002'),'Backleg','b')}
HARE={'Hips':'pelvis','Spine':'spine','Spine.001':'chest','Neck':'neck1','Head':'head','Ear_L':'earL','Ear_R':'earR','Tail':'tail1'}
HEN={'Hip':'pelvis','Backbone':'chest','Bone.003':'neck1','Bone.004':'neck2','Head':'head'}
ROO={'Hip':'pelvis','Backbone':'chest','Backbone.001':'neck1','Backbone.002':'neck2','Skull':'head'}
# clips: кліп гри -> [рух у файлі, крок кадрів, стопи для виміру швидкості]
R=dict(
 deer=dict(bones=DEER,clips=dict(eat='Eat.001',idle='LookAround.000',die='Die.000')),
 doe=dict(bones=DEER,clips=dict(eat='Eat.001',idle='LookAround.000',die='Die.000')),
 hare=dict(bones=HARE,mesh=[('Rabbit','rabbot-skinn')],hair=('Fur','Fur-skin'),height=.24,back='Spine.001',clips=dict(walk='Jump',run='Running',idle='Guarding',eat='Sitting.000',die='Dying.000'),cap=240,run=(1.8,4.6)),
 chicken=dict(bones=HEN,mesh=[('Chicken','UV-Texture.png')],eyes='Eyes',height=.42,clips=dict(walk='Walk',run='Walk',idle='Idle1',eat='Eating',die='Dying'),run=(3.2,1.3)),
 rooster=dict(bones=ROO,mesh=[('Rooster','UV')],eyes=None,eyetex='Eyes',height=.5,clips=dict(walk='Walking',run='Walking',idle='Idle1',eat='Pecking.001',die='Dying'),run=(1.6,1.7)))
def bake_recorded(name,S,K,G):
    r=R[name]; grab,weld,normals,split,top4,atlas,hexc,lerp=[G[k] for k in('grab','weld','normals','split','top4','atlas','hexc','lerp')]; A=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; M=np.array(A.matrix_world); X=np.array([[-1,0,0],[0,0,1],[0,1,0]],float)
    meshes=[m if isinstance(m,tuple) else (m,None) for m in r.get('mesh',S.get('mesh'))]; objs=[bpy.data.objects[m] for m,_ in meshes]; ex=[r['hair'][0]] if r.get('hair') else []; eye=r.get('eyes',S.get('eyes')); height=r.get('height',S.get('height'))
    def raw(o):
        """Ваги вершин за назвами кісток скелета."""
        g=[v.name for v in o.vertex_groups]; return [{g[q.group]:q.weight for q in v.groups if q.group<len(g) and g[q.group] in A.data.bones and q.weight>0} for v in o.data.vertices]
    RW={o:raw(o) for o in objs+[bpy.data.objects[e] for e in ex+([eye] if eye else [])+([r['eyetex']] if r.get('eyetex') else [])]}; tot={}
    for l in RW.values():
        for d in l:
            for b,w in d.items(): tot[b]=tot.get(b,0)+w
    keep=[b.name for b in A.data.bones if (tot.get(b.name,0)>.3 and not b.name.startswith('IK')) or b.name in r['bones']]; bones=A.data.bones
    def par(b):
        p=bones[b].parent
        while p and p.name not in keep: p=p.parent
        return p.name if p else None
    roots=[b for b in keep if par(b) is None]; main=[b for b in keep if r['bones'].get(b)=='pelvis'][0]; keep.sort(key=lambda b:(b!=main,len(bones[b].parent_recursive))); nm={b:r['bones'].get(b,b.replace('.','_')) for b in keep}; up={b:None if b==main else (par(b) or main) for b in keep}; idx={b:i for i,b in enumerate(keep)}
    P=[];T=[];U=[];Mt=[];W=[];n=0
    for o in objs:
        w=np.zeros((len(o.data.vertices),len(keep)))
        for i,d in enumerate(RW[o]):
            for b,v in d.items():
                q=b if b in idx else (par(b) if b in bones else None) or main; w[i,idx[q]]+=v
        p,t,u,m=grab(o,0,False); P.append(p@X.T); T.append(t+n); U.append(u); Mt+=[(o.name,x) for x in m]; W.append(w/w.sum(1,keepdims=True)); n+=len(p)
    n0=len(P[0]); P,T,U,W=map(np.concatenate,(P,T,U,W)); rest={b:np.array(A.matrix_world@bones[b].head_local)@X.T for b in keep}; inv={v:k for k,v in nm.items()}; cz=rest[inv['chest']][2]; pz=rest[inv['pelvis']][2]; band=np.abs(P[:,2]-(cz*.6+pz*.4))<abs(cz-pz)*.5+1e-6
    low=P[:,1].min(); top=P[:,1].max() if name in('chicken','rooster') else P[:n0][band[:n0]&(np.abs(P[:n0,2]-(cz*.45+pz*.55))<abs(cz-pz)*.3)][:,1].max(); k=height/(top-low); mid=(P[P[:,1]<low+(top-low)*.06][:,2]); mid=(mid.min()+mid.max())/2; fit=lambda v:(np.asarray(v)-np.array([0,low,mid]))*k; P=fit(P); J={nm[b]:fit(rest[b]) for b in keep}
    P0=P; key=np.round(P/2e-4).astype(np.int64); _,f,ii=np.unique(key,axis=0,return_index=True,return_inverse=True); ii=ii.reshape(-1); T=ii[T]; ok=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]); P,W,T,U=P[f],W[f],T[ok],U[ok]; Mt=[m for m,o in zip(Mt,ok) if o]; N=normals(P,T); w4,i4=top4(W); parts=[]
    uv=np.stack([U[...,0],1-U[...,1]],-1)
    if S.get('atlas'):
        im=S['atlas']; pick={'body':0,'head':1} if name=='doe' else {'Body':0,'Head':1,'Antlers':2}; c=np.array([pick.get(m[1],{'Body':0,'Head':1,'Horns':2}[m[0]]) for m in Mt]); uv=uv.clip(0,1); uv[...,0]=(uv[...,0]+c[:,None])/len(im); tex=atlas(name,im,1024)
    else: tex=atlas(name,[meshes[0][1]],1024); uv=np.where((uv<0)|(uv>1),uv%1,uv)
    parts.append(K.part(*split(P,N,np.ones_like(P),w4,i4,T,uv),'tex',tex))
    if ex:
        o=bpy.data.objects[ex[0]]; p,t,u,_=grab(o,0,False); p=fit(p@X.T); w=np.zeros((len(p),len(keep)))
        for i,d in enumerate(RW[o]):
            for b,v in d.items(): w[i,idx.get(b,idx[par(b) or main] if b not in idx else 0)]+=v
        a,b=top4(w/w.sum(1,keepdims=True)); parts.append(K.part(*split(p,normals(p,t),np.ones_like(p),a,b,t,np.stack([u[...,0],1-u[...,1]],-1).clip(0,1)),'hair',atlas(name+'-hair',[r['hair'][1]],1024)))
    e=eye or r.get('eyetex')
    if e:
        o=bpy.data.objects[e]; p,t,u,_=grab(o,0,False); p=fit(p@X.T); i=np.tile([idx[inv['head']],0,0,0],(len(p),1)); w=np.tile([1.,0,0,0],(len(p),1)); N_=normals(p,t); parts.append(K.part(p,N_,np.tile(hexc('#1c110a')**(1/2.2),(len(p),1)),w,i,t,None,'eye'))
    # рухи
    A.animation_data_create(); q0={b:(A.matrix_world@bones[b].matrix_local).to_quaternion() for b in keep}; Xq=Matrix(X.tolist()).to_quaternion(); clips={}; sc=bpy.context.scene; feet=[nm[b] for b in keep if (nm[b][:2] in('fl','fr','bl','br') and nm[b][-1]=='3') or b in('FrontPaw_L','FrontPaw_R','BackPaw_L','BackPaw_R','Leg_L.002','Leg_R.002')]
    def play(act):
        a=bpy.data.actions[act]; A.animation_data.action=a
        if hasattr(A.animation_data,'action_slot') and a.slots: A.animation_data.action_slot=a.slots[0]
        lo,hi=[int(v) for v in a.frame_range]; hi=min(hi,lo+r.get('cap',400)); F=[]; H=[]
        for fr in range(lo,hi+1):
            sc.frame_set(fr); bpy.context.view_layer.update(); w={}; pos={}
            for b in keep: m=A.matrix_world@A.pose.bones[b].matrix; w[b]=(Xq@(m.to_quaternion()@q0[b].inverted())@Xq.inverted()); pos[nm[b]]=fit(np.array(m.translation)@X.T)
            L=[w[b] if up[b] is None else w[up[b]].inverted()@w[b] for b in keep]; F.append((pos['pelvis']-J['pelvis'],np.array([[q.x,q.y,q.z,q.w] for q in L]))); H.append(pos)
        return F,H
    for c,act in r['clips'].items():
        F,H=play(act); v=0
        if c in('walk','run'):
            n=len(F); dz=(F[-1][0][2]-F[0][0][2])/(n-1); F=[(p-np.array([0,0,dz*i]),q) for i,(p,q) in enumerate(F)]; vs=[]
            for ft in feet:
                y=np.array([h[ft][1] for h in H]); z=np.array([h[ft][2]-dz*i for i,h in enumerate(H)]); d=np.diff(z)*FPS; g=(y[:-1]<y.min()+.12*(y.max()-y.min())+1e-4)&(d>0); vs+=list(d[g])
            v=np.median(vs) if vs else 1; print('  ',name,c,act,'дрейф',round(dz*FPS,2),'стопи',np.round(vs,2)[:12])
        if c in('idle','eat','walk','run'): # петля має сходитися
            a,b=F[0][1],F[-1][1]; d=np.degrees(2*np.arccos(np.clip(np.abs((a*b).sum(1)),0,1))).max()
            if d>4:
                m=8 if len(F)>40 else 3
                for i in range(m): t=(i+1)/m; p,q=F[len(F)-m+i]; s=np.sign((q*a).sum(1,keepdims=True)); q=q*(1-t)+a*s*t; F[len(F)-m+i]=(p*(1-t)+F[0][0]*t,q/np.linalg.norm(q,axis=1,keepdims=True))
        F=ground(F,P,w4,i4,J,{nm[b]:nm[up[b]] if up[b] else None for b in keep},[nm[b] for b in keep],height)
        if c=='run': clips[c]=K.clip(F,r['run'][1]); clips[c]['len']/=r['run'][0]; continue # бігу немає або він надто дрібний: той самий рух швидше
        clips[c]=K.clip(F,v)
    if name in('deer','doe'):
        C={l:[f'{l}{i}' for i in(1,2,3)] for l in('fl','fr','bl','br')}; tip={l:fit(np.array(A.matrix_world@bones[inv[f'{l}3']].tail_local)@X.T) for l in C}; nose=P[np.argmin(P[:,2])]; tip['nose']=nose; order=[nm[b] for b in keep]; UPN={nm[b]:nm[up[b]] if up[b] else None for b in keep}
        b=Beast(J,UPN,order,C,tip,dict(half=.2)); g=b.clips(); clips['walk']=K.clip(*g['walk']); clips['trot']=K.clip(*g['trot']); clips['run']=K.clip(*g['run'])
    for s in('fl1','fl2'): 
        if s in J: assert J[s][0]<0,'ліва нога має бути на -x'
    print(name,'точок',sum(p['v'] for p in parts),'кісток',len(keep),{c:(round(v['len'],2),v['speed']) for c,v in clips.items()}); return dict(bones=[dict(n=nm[b],up=nm[up[b]] if up[b] else None,at=[round(float(v),4) for v in J[nm[b]]]) for b in keep],parts=parts,clips=clips)
