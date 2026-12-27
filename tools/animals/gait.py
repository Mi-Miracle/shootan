"""Ходи й рухи чотириногих, складені на скелеті самого звіра: стопа, що стоїть, не ковзає, коліна рахує зворотна кінематика.
Усе у площині (z уперед відʼємне, y угору); кут додатний піднімає ніс."""
import numpy as np
FPS=24; TAU=2*np.pi; LEGS=('fl','fr','bl','br')
sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
def turn(p,a): c,s=np.cos(a),np.sin(a); y,z=p; return np.array([y*c-z*s,y*s+z*c])      # поворот довкола x у (y,z)
ang=lambda a,b:np.arctan2(a[0]*b[1]-a[1]*b[0],a@b)
class Beast:
    """J: кістка -> точка (x,y,z); up: батько; chain: нога -> кістки згори вниз; tip: кінчики."""
    def __init__(s,J,up,order,chain,tip,style):
        s.J={k:np.array(v,float) for k,v in J.items()}; s.up=up; s.order=order; s.chain=chain; s.tip=tip; s.q=style
        s.H=s.J[chain['fl'][0]][1]; s.neck=[b for b in('neck1','neck2') if b in J]; s.tail=[b for b in('tail1','tail2','tail3') if b in J]
    yz=lambda s,p:np.asarray(p)[1:]
    def body(s,lift,fwd,A):
        """Положення кісток тулуба за кутами A (світові нахили)."""
        P={}; T={}
        for b in s.order:
            u=s.up[b]; T[b]=A.get(b[:-2] if b.endswith('_b') else b,T[u] if u else 0.); P[b]=s.yz(s.J[b])+np.array([lift,fwd]) if not u else P[u]+turn(s.yz(s.J[b])-s.yz(s.J[u]),T[u])
        return P,T
    def leg(s,l,P,T,foot,bend,toe,A):
        """Ставить бабку в точку foot (y,z): bend нахил пʼясті, toe нахил копита."""
        c=s.chain[l]; j=[s.yz(s.J[b]) for b in c]+[s.yz(s.tip[l])]; hip=P[c[0]]; ank=np.array(foot,float)
        if len(c)==4: A[c[3]]=toe; A[c[2]]=bend; knee=ank-turn(j[3]-j[2],bend)
        else: A[c[2]]=toe; knee=ank
        a,b=np.linalg.norm(j[1]-j[0]),np.linalg.norm(j[2]-j[1]); d=knee-hip; D=np.clip(np.linalg.norm(d),abs(a-b)*1.05,(a+b)*.9995); d/=np.linalg.norm(d)
        side=np.sign(ang(j[1]-j[0],j[2]-j[0])) or 1; k=np.arccos(np.clip((a*a+D*D-b*b)/(2*a*D),-1,1)); u=turn(d,-side*k)*a; w=d*D-u
        A[c[0]]=ang(j[1]-j[0],u); A[c[1]]=ang(j[2]-j[1],w)
    def frame(s,A,lift=0,fwd=0,yaw=None,roll=0,feet=None):
        """Кадр: A нахили тулуба, feet: нога -> (зсув z, підйом, нахил пʼясті, нахил копита). Повертає зсув кореня й локальні обертання."""
        P,T=s.body(lift,fwd,A); A=dict(A)
        for l in LEGS:
            c=s.chain[l]; base=s.yz(s.J[c[-1]])
            if feet and l in feet:
                z,h,b,t=feet[l]; s.leg(l,P,T,base+np.array([h,z]),b,t,A)
        _,T=s.body(lift,fwd,A); R=[]
        for b in s.order:
            u=s.up[b]; a=(T[b]-(T[u] if u else 0))/2; q=np.array([np.sin(a),0,0,np.cos(a)]); y=(yaw or {}).get(b,0)/2
            if y: Y=np.array([0,np.sin(y),0,np.cos(y)]); q=np.array([Y[3]*q[0],Y[1]*q[3],-Y[1]*q[0],Y[3]*q[3]])
            if roll and not u: r=np.array([0,0,np.sin(roll/2),np.cos(roll/2)]); q=np.array([r[3]*q[0]-r[2]*q[1],r[3]*q[1]+r[2]*q[0],r[3]*q[2]+r[2]*q[3],r[3]*q[3]-r[2]*q[2]])
            R.append(q)
        return np.array([0,lift,fwd]),np.array(R)
    def under(s,l):
        """На скільки посунути стопу, щоб у спокої стояла під плечем чи стегном."""
        c=s.chain[l]; j=s.J[c[0]][2]; f=s.J[c[-1]][2]; return (j-f)*(.55 if l[0]=='f' else .25)+(.06*s.H if l[0]=='b' else 0)
    def gait(s,T,duty,sweep,ph,lift,bob,pitch,flex,nod,neck,tail,beats):
        H=s.H; n=max(9,int(round(T*FPS))+1); out=[]
        for i in range(n):
            t=i/(n-1); feet={}
            up=bob*H*np.cos(TAU*(beats*t+s.q.get('bobph',.12))); pt=pitch*np.sin(TAU*(t+.05)); fx=flex*np.sin(TAU*(t+.3))
            A=dict(pelvis=pt-fx,spine=pt,chest=pt+fx); nk=neck+nod*np.sin(TAU*(beats*t+.3))-pt*.5
            for k,b in enumerate(s.neck): A[b]=nk*(.6+.4*k)
            A['head']=nk*.35-pt*.3
            for k,b in enumerate(s.tail): A[b]=tail*(1-.25*k)+pt*.6+.05*np.sin(TAU*(beats*t-.15*k))
            drop=-(.035 if duty>.5 else .06)*H
            for l in LEGS:
                q=(t-ph[l])%1; half=sweep*H/2; hind=l[0]=='b'; w=s.under(l); L=.85*H
                if q<duty: k=q/duty; z=-half+2*half*k; h=0; lean=-np.arctan(z/L); b=lean*(.9 if hind else 1.); roll_=sm((k-.72)/.28); toe=-.75*roll_; h=.045*H*roll_*(1 if len(s.chain[l])==4 else .7)
                else:
                    k=(q-duty)/(1-duty); e=k-np.sin(TAU*k)/TAU*.8; z=half-2*half*e; f=np.sin(np.pi*k)**1.2; h=lift*H*f+.045*H*(1-sm(k/.3)); fold=(1.05 if not hind else .75)*min(1,lift*7)*np.sin(np.pi*min(1,k*1.15)); b=-np.arctan(z/L)-fold; toe=-(.75*(1-sm(k/.6))+fold*.9)*(1 if k<.95 else .5)
                feet[l]=(z+w,h,b*s.q.get('lean',1),toe)
            out.append(s.frame(A,drop+up,0,feet=feet))
        return out,sweep*H/(duty*T)
    def still(s,A,lift=0,fwd=0,yaw=None,roll=0,mv=None):
        f={l:(s.under(l)*.6,0,0,0) for l in LEGS}
        if mv: f.update(mv(f))
        return s.frame(A,lift,fwd,yaw,roll,f)
    def reach(s):
        """Як нахилити шию й тулуб, щоб морда торкнулася землі."""
        best=None
        for p in np.radians([0,3,6,9,12,16,20]):
            for a in np.radians(np.arange(0,125,3)):
                for hd in np.radians([-25,-45,-60,-75]):
                    A={'pelvis':-p*.4,'spine':-p*.7,'chest':-p}
                    for k,b in enumerate(s.neck): A[b]=-a*(.75+.25*k)
                    A['head']=hd-.0; low=-p*s.H*.5; P,T=s.body(low,0,A); nose=P['head']+turn(s.yz(s.tip['nose'])-s.yz(s.J['head']),T['head']); y=nose[0]
                    c=abs(y-.025*s.H)*8/s.H+p*1.2+abs(a)*.15+abs(hd+1.0)*.12+(5 if y<0 else 0)
                    if best is None or c<best[0]: best=(c,A,low)
        return best[1],best[2]
    def clips(s):
        q=s.q; H=s.H; r=np.sqrt(H); out={}; walk=dict(bl=0,fl=.25,br=.5,fr=.75); trot=dict(bl=0,fr=.02,br=.5,fl=.52); run=dict(bl=0,br=.1,fl=.44,fr=.57); tl=q.get('tail',0.)
        out['walk']=s.gait(1.0*r,.63,.68,walk,.09,.008,.008,.012,.035,q.get('carry',0),0,2)
        out['trot']=s.gait(.62*r,.44,.78,trot,.15,.028,.012,.02,.02,q.get('carry',0)*.7,tl*.5,2)
        out['run']=s.gait(.47*r,.25,1.12,run,.22,.055,.10,q.get('flex',.12),.05,q.get('stretch',-.3),tl,1)
        n=int(4*FPS)+1; F=[]
        for i in range(n):
            t=i/(n-1); br=np.sin(TAU*2*t); A=dict(pelvis=.004*br,chest=.008*br); 
            for b in s.neck: A[b]=.02*br+.05*np.sin(TAU*t)
            A['head']=.03*np.sin(TAU*t+1); yaw={b:.09*np.sin(TAU*t+.6*k) for k,b in enumerate(s.tail)}
            F.append(s.still(A,.003*H*br,0,yaw))
        out['idle']=(F,0); E,low=s.reach(); n=int(3*FPS)+1; F=[]
        for i in range(n):
            t=i/(n-1); A=dict(E); m=np.sin(TAU*6*t); A['head']=E['head']+.035*m+.05*np.sin(TAU*t); A[s.neck[-1]]=E[s.neck[-1]]+.03*np.sin(TAU*t)
            if 'jaw' in s.J: A['jaw']=A['head']-.09*(1+m)
            F.append(s.still(A,low,0,{**{b:.16*np.sin(TAU*2*t+.7*k) for k,b in enumerate(s.tail)},'neck1':.12*np.sin(TAU*t)}))
        out['eat']=(F,0); out['attack']=(s.strike(q.get('strike','snap')),0); out['die']=(s.sink() if 'sink' in q else s.fall(),0); return out
    def strike(s,kind):
        n=int(.7*FPS)+1; F=[]; H=s.H
        for i in range(n):
            t=i/(n-1); w=sm(t/.3)*(1-sm((t-.3)/.2)); h=sm((t-.3)/.18)*(1-sm((t-.62)/.38)); A={}
            if kind=='swipe':
                A=dict(pelvis=.28*h+.06*w,spine=.34*h,chest=.42*h); 
                for b in s.neck: A[b]=.15*h-.1*w
                A['head']=.05*h; A['jaw']=A['head']-.4*h
                F.append(s.still(A,.02*H*h,-.12*H*h,{'chest':.12*h,'fr1':.5*h},0,lambda f:{'fr':(f['fr'][0]-.55*H*h,.62*H*h+.2*H*w,-.5*h,-.7*h),'fl':(f['fl'][0]-.12*H*h,.22*H*h,-.6*h,-.5*h)})); continue
            if kind=='gore':
                A=dict(chest=-.10*w+.07*h,spine=-.05*w)
                for b in s.neck: A[b]=-.6*w+.35*h
                A['head']=-.55*w+.45*h
            else:
                A=dict(pelvis=-.05*w,chest=-.1*w+.06*h)
                for b in s.neck: A[b]=.12*w-.35*h
                A['head']=.2*w-.12*h; A['jaw']=A['head']-(.55*sm(t/.28)*(1-sm((t-.42)/.08)))
            F.append(s.still({k:v for k,v in A.items() if k in s.J},-.07*H*w,(.07*w-.24*h)*H))
        return F
    def sink(s):
        """Довгоногий не лягає на бік: ноги підламуються, тулуб осідає на землю і хилиться."""
        n=int(1.1*FPS)+1; F=[]; H=s.H
        for i in range(n):
            t=i/(n-1); k=sm(t/.55)**1.4; e=sm((t-.4)/.6); A=dict(pelvis=.1*k,chest=-.12*k,spine=0.)
            for b in s.neck: A[b]=.15*k+.35*e
            A['head']=.3*k+.8*e; A['jaw']=.3*k+.45*e
            for j,b in enumerate(s.tail): A[b]=.12*e*(j+1)
            F.append(s.frame(A,-s.q['sink']*k+.02*np.exp(-((t-.6)/.05)**2),0,{'neck1':.35*e},.2*e,{l:((-.12 if l[0]=='f' else .16)*k,0,0,0) for l in LEGS}))
        return F
    def fall(s):
        n=int(1.1*FPS)+1; F=[]; H=s.H; half=s.q['half']; G=s.J['pelvis'][1]
        for i in range(n):
            t=i/(n-1); b=sm(t/.45); r=sm((t-.2)/.6)**1.3; e=sm((t-.3)/.7); hit=np.exp(-((t-.86)/.06)**2)*.02*H; A=dict(pelvis=.03*b*(1-r),chest=-.16*b*(1-r))
            for k,q in enumerate(s.neck): A[q]=-.32*b*(1-e)-.12*e
            A['head']=-.3*b*(1-e)-.18*e
            if 'jaw' in s.J: A['jaw']=A['head']-.16*e
            low=-.3*H*b*(1-r); f0={l:(s.under(l),0,0,0) for l in LEGS}
            g=s.frame(A,low,0,None,0,f0)
            slack=dict(A); 
            for l,(a1,a2,a3,a4) in dict(fl=(.3,-.15,-.55,-.8),fr=(.12,-.35,-.8,-1.1),bl=(-.2,.25,-.1,-.5),br=(-.05,.4,.1,-.4)).items():
                for bn,a in zip(s.chain[l],(a1,a2,a3,a4) if len(s.chain[l])==4 else (a1,a2,a4)): slack[bn]=a
            h=s.frame(slack,0,0); q=g[1]*(1-e)+h[1]*np.sign((g[1]*h[1]).sum(1,keepdims=True)+1e-9)*e; q/=np.linalg.norm(q,axis=1,keepdims=True)
            a=1.5*r; root=q[0]; z=np.array([0,0,np.sin(a/2),np.cos(a/2)]); q[0]=np.array([z[3]*root[0]-z[2]*root[1],z[3]*root[1]+z[2]*root[0],z[3]*root[2]+z[2]*root[3],z[3]*root[3]-z[2]*root[2]])
            for k,b in enumerate(s.neck): # важкі роги не дають голові лягти рівно
                w=-s.q.get('rest',0)*r*(.6-.2*k)/2; q[s.order.index(b)]=qmul(np.array([0,np.sin(w),0,np.cos(w)]),q[s.order.index(b)])
            y=(G+low)*np.cos(a)**.8+half*np.sin(a)+hit if a<np.pi/2 else half; F.append((np.array([0,y-G,0]),q))
        return F
def qrot(q,v): u=q[:3]; t=2*np.cross(u,v); return v+q[3]*t+np.cross(u,t)
def qmul(a,b): return np.r_[a[3]*b[:3]+b[3]*a[:3]+np.cross(a[:3],b[:3]),a[3]*b[3]-a[:3]@b[:3]]
def ground(F,P,w,i,J,up,order,H):
    """Піднімає кадри, де шкура провалилася під землю."""
    s=slice(None,None,max(1,len(P)//4000)); P,w,i=P[s],w[s],i[s]; k={b:n for n,b in enumerate(order)}; out=[]
    for off,q in F:
        X={}; R={}; V=np.zeros_like(P)
        for b in order: u=up[b]; R[b]=q[k[b]] if not u else qmul(R[u],q[k[b]]); X[b]=J[b]+off if not u else X[u]+qrot(R[u],J[b]-J[u])
        for b in order:
            m=np.where(i==k[b],w,0).sum(1); z=m>0
            if z.any(): V[z]+=m[z,None]*(X[b]+qrot(R[b],P[z]-J[b]))
        out.append((off+np.array([0,max(0,-.012*H-V[:,1].min()),0]),q))
    return out
