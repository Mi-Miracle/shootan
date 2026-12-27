"""Збирає готових звірів для гри: public/animals/animals.bin і атласи .webp. Звідки що взято: public/animals/LICENSE.txt.
Запуск (модуль bpy, numpy, Pillow): python bake.py <тека з .blend> <public/animals> [назви...]
Моделі зі своїми рухами (rec) лишають свій скелет, решта дістає спільний: ваги рахує Blender, ходу складає gait.py."""
import bpy,sys,os,json,struct,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from gait import Beast,FPS,ground
SRC,OUT=sys.argv[1:3]; ONLY=sys.argv[3:]
def noise(p,seed=0):
    """Плавний шум 0..1 у точках p (n,3)."""
    i=np.floor(p).astype(np.int64); f=p-i; f=f*f*(3-2*f); r=0
    for a in range(8):
        o=np.array([a&1,a>>1&1,a>>2]); q=i+o; h=(q[:,0]*73856093^q[:,1]*19349663^q[:,2]*83492791^(seed*2654435))&0xffffffff; h=(h^h>>13)*1274126177&0xffffffff; r=r+((h^h>>16)&0xffff)/65535*np.prod(np.where(o,f,1-f),1)
    return r
hexc=lambda h:(np.array([int(h[i:i+2],16) for i in(1,3,5)])/255)**2.2
lerp=lambda a,b,k:a+(b-a)*np.clip(k,0,1)[:,None]
UP=dict(pelvis=None,spine='pelvis',chest='spine',neck1='chest',neck2='neck1',head='neck2',jaw='head',earL='head',earR='head',tail1='pelvis',tail2='tail1',tail3='tail2',**{f'{l}{k}':('chest' if l[0]=='f' else 'pelvis') if k==1 else f'{l}{k-1}' for l in('fl','fr','bl','br') for k in(1,2,3,4)})
ORDER=list(UP); CHAIN={l:[f'{l}{k}' for k in(1,2,3,4)] for l in('fl','fr','bl','br')}

# Скелети: точки у мірках файла (x убік, y уздовж, z угору); ноги лівої сторони, права дзеркальна
WOLF=dict(face=-1,pelvis=(0,2.0,2.95),spine=(0,1.1,2.75),chest=(0,.1,2.75),neck1=(0,-.75,2.9),neck2=(0,-1.2,3.15),head=(0,-1.6,3.2),nose=(0,-2.52,2.74),jaw=(0,-1.72,2.86),chin=(0,-2.3,2.56),ear=((.24,-1.68,3.42),(.33,-1.62,3.82)),tail=((0,2.55,2.95),(0,2.85,2.3),(0,3.0,1.6),(0,3.05,.98)),f=((.42,-.95,2.35),(.42,-.42,1.6),(.32,-.86,.5),(.33,-1.0,.14),(.35,-1.42,.03)),b=((.36,1.95,2.6),(.42,1.5,1.72),(.33,2.32,.86),(.33,2.05,.14),(.35,1.68,.03)))
COW=dict(face=-1,pelvis=(0,2.3,3.45),spine=(0,1.2,3.2),chest=(0,-.1,3.2),neck1=(0,-1.2,3.25),neck2=(0,-1.9,3.3),head=(0,-2.6,3.3),nose=(0,-3.8,2.3),ear=((.5,-2.65,3.5),(.95,-2.5,3.6)),tail=((0,2.7,3.85),(0,3.05,3.4),(0,3.12,2.5),(0,3.12,1.25)),f=((.52,-1.15,2.75),(.46,-.6,2.05),(.42,-.62,.98),(.42,-.5,.3),(.42,-.78,.02)),b=((.42,2.15,3.2),(.55,1.8,2.15),(.43,2.66,1.4),(.43,2.6,.32),(.42,2.32,.02)))
HORSE=dict(face=-1,pelvis=(0,3.2,2.2),spine=(0,1.7,1.5),chest=(0,-.5,1.4),neck1=(0,-2.7,1.7),neck2=(0,-4.3,2.6),head=(0,-6.0,3.5),nose=(0,-7.95,1.2),ear=((.35,-6.45,3.75),(.75,-7.0,4.5)),tail=((0,4.6,2.5),(0,5.1,1.3),(0,5.2,-.3),(0,5.1,-2.4)),f=((1.05,-3.0,.5),(1.15,-2.5,-.5),(1.3,-2.15,-2.3),(1.35,-1.9,-4.15),(1.4,-2.45,-4.9)),b=((.85,3.2,1.1),(1.1,2.55,-.35),(1.05,3.45,-2.1),(1.15,2.35,-4.15),(1.2,1.75,-4.85)))
BEAR=dict(face=1,pelvis=(0,-.95,1.65),spine=(0,-.4,1.5),chest=(0,.2,1.5),neck1=(0,.8,1.5),neck2=(0,1.2,1.38),head=(0,1.55,1.28),nose=(0,2.36,.86),jaw=(0,1.7,1.0),chin=(0,2.2,.76),ear=((.22,1.72,1.42),(.3,1.75,1.55)),tail=((0,-1.38,1.6),(0,-1.45,1.45),(0,-1.5,1.3),(0,-1.52,1.2)),f=((.48,.88,1.38),(.52,.62,.88),(.52,.82,.32),(.52,.95,.1),(.52,1.25,.04)),b=((.44,-.95,1.35),(.55,-.72,.86),(.52,-1.16,.28),(.52,-.92,.09),(.52,-.56,.04)))
BOAR=dict(axes=[[1,0,0],[0,1,0],[0,0,1]],pelvis=(0,.62,.36),spine=(0,.62,.08),chest=(0,.62,-.16),neck1=(0,.64,-.36),neck2=(0,.63,-.5),head=(0,.62,-.6),nose=(0,.43,-1.03),ear=((.078,.69,-.62),(.125,.845,-.575)),tail=((0,.62,.52),(0,.54,.55),(0,.46,.575),(0,.33,.59)),f=((.1,.5,-.27),(.108,.3,-.265),(.108,.105,-.285),(.108,.052,-.305),(.108,.01,-.345)),b=((.095,.52,.32),(.112,.33,.27),(.106,.235,.4),(.106,.09,.372),(.106,.01,.32)))
DOE=dict(face=-1,pelvis=(0,1.0,.75),spine=(0,-.1,.8),chest=(0,-1.1,.7),neck1=(0,-1.95,.6),neck2=(0,-2.6,1.2),head=(0,-3.35,1.95),nose=(0,-4.62,1.62),ear=((.3,-3.4,2.2),(.5,-3.55,2.75)),tail=((0,1.3,1.0),(0,1.42,.7),(0,1.45,.45),(0,1.46,.25)),f=((.46,-2.15,.25),(.42,-1.72,-.45),(.34,-1.86,-1.4),(.34,-1.82,-2.42),(.33,-2.12,-2.83)),b=((.42,.75,.5),(.55,.25,-.35),(.53,1.05,-1.25),(.51,.78,-2.42),(.53,.48,-2.83)))
DOE={k:(tuple(v[:1])+(v[1]+.65,v[2]+2.84) if isinstance(v,tuple) and not isinstance(v[0],tuple) else tuple((p[0],p[1]+.65,p[2]+2.84) for p in v) if isinstance(v,tuple) else v) for k,v in DOE.items()} # точки скелета файла, посунуті на місце сітки

HOUND=dict(axes=[[-1,0,0],[0,1,0],[0,0,-1]],pelvis=(0,31,-36),spine=(0,57,17),chest=(0,63,70),neck1=(0,84,112),neck2=(0,100,139),head=(0,105,160),nose=(0,89,256),jaw=(0,41,150),chin=(0,-17,224),tail=((0,47,-57),(0,36,-121),(0,52,-185),(0,25,-259)),f=((62,36,100),(76,-33,80),(88,-81,132),(92,-116,123),(98,-129,192)),b=((60,0,-6),(82,-66,54),(82,-72,-36),(88,-116,-31),(98,-134,59)))
SHELL=dict(face=-1,pelvis=(0,.86,1.36),spine=(0,.2,1.29),chest=(0,-.46,1.29),neck1=(0,-.9,1.14),neck2=(0,-1.19,.92),head=(0,-1.41,.63),nose=(0,-2.07,-.47),jaw=(0,-1.27,.04),chin=(0,-1.85,-.76),tail=((0,1.23,1.29),(0,2.11,.97),(0,3.14,.59),(0,4.09,.32)),f=((.8,-.53,.63),(1.75,-1.05,-1.2),(1.5,-2.59,-.94),(2.2,-2.92,-1.95),(2.55,-2.76,-2.57)),b=((.7,.52,1.14),(1.7,.57,-1.05),(1.5,2.14,-.69),(1.95,2.22,-1.95),(2.2,1.89,-2.57)))

def fur(c,S,top,side,under,legs=None,muzzle=None,mask=None):
    """Загальне забарвлення: спина, боки, черево, ноги, морда."""
    p,n,H=c['p'],c['n'],c['H']; big=noise(p*np.array([7,7,4])/H,3); y=p[:,1]/H; C=lerp(np.tile(hexc(side),(len(p),1)),hexc(top),n[:,1]*1.1+(y-1.02)*5+(big-.5)*.9)
    belly=c['w']('spine','chest','pelvis','neck1','neck2'); C=lerp(C,hexc(under),(-n[:,1]*1.5-.15+(big-.5)*.4)*belly)
    if legs: C=lerp(C,hexc(legs),(.78-y)*2.6*(1-c['w']('head','jaw','neck1','neck2','tail1','tail2','tail3','earL','earR')))
    return C
def nose_(c,C,col,r):
    d=np.linalg.norm(c['p']-c['nose'],axis=1)/c['H']; return lerp(C,hexc(col),(r-d)/(r*.35))
def paint_wolf(c):
    C=fur(c,0,'#4a4641','#8d8373','#d8cfbd','#b3a48c'); p=c['p']; H=c['H']; big=noise(p*22/H,5); C=lerp(C,hexc('#3d3935'),(c['w']('tail3')*1.6-.5)); hd=c['w']('head','jaw'); C=lerp(C,hexc('#cfc4ae'),hd*np.clip(-c['n'][:,1]*1.2+.35,0,1)); C=lerp(C,hexc('#8a6f50'),c['w']('earL','earR')*.7); C*=(.8+.45*big)[:,None]; return nose_(c,C,'#15110f',.055)
def paint_dog(c):
    C=fur(c,0,'#1f1a17','#7a5533','#b08a5c','#9a6d40'); p=c['p']; H=c['H']; b=noise(p*8/H,8); sad=c['w']('spine','chest','pelvis','neck1','neck2')*np.clip(c['n'][:,1]*1.4+(b-.35)*1.4+.15,0,1); C=lerp(C,hexc('#1d1815'),sad); hd=c['w']('head','jaw'); d=np.linalg.norm(p-c['nose'],axis=1)/H; C=lerp(C,hexc('#201915'),hd*np.clip((.42-d)*5,0,.85)); C=lerp(C,hexc('#2a201a'),c['w']('earL','earR')*.8); C*=(.85+.3*noise(p*22/H,5))[:,None]; return nose_(c,C,'#0f0c0b',.06)
def paint_fox(c):
    C=fur(c,0,'#a14a1a','#b9622a','#e6dccb'); p=c['p']; H=c['H']; y=p[:,1]/H; hd=c['w']('head','jaw'); C=lerp(C,hexc('#ece3d3'),hd*np.clip((-c['n'][:,1]+.1)*2,0,1)); C=lerp(C,hexc('#ece3d3'),c['w']('neck1','neck2','chest')*np.clip((-c['n'][:,2]-.25)*2,0,1)*(y<1.1)); leg=c['w'](*[f'{l}{k}' for l in CHAIN for k in(3,4)])+.8*c['w'](*[f'{l}2' for l in CHAIN]); C=lerp(C,hexc('#1c1512'),(leg-.35)*1.6); C=lerp(C,hexc('#1e1613'),c['w']('earL','earR')*np.clip(c['n'][:,2]*2+.4,0,.9)); C=lerp(C,hexc('#f0eadf'),c['w']('tail3')*2-.75); C*=(.82+.36*noise(p*26/H,5))[:,None]; return nose_(c,C,'#120e0d',.05)
def paint_cow(c):
    p=c['p']; H=c['H']; q=p*np.array([2.3,2.3,1.9])/H; b=noise(q+3.3,11)+.35*(noise(q*2.7,12)-.5); C=np.tile(hexc('#ddd8cc'),(len(p),1)); C=lerp(C,hexc('#241b17'),(b-.53)*28); hd=c['w']('head'); d=np.linalg.norm(p-c['nose'],axis=1)/H; C=lerp(C,hexc('#ddd8cc'),hd*np.clip((.09-np.abs(p[:,0])/H)*30,0,1)*(d>.1)); y=p[:,1]/H; C=lerp(C,hexc('#d6cfc0'),(.42-y)*9*(1-hd)); C=lerp(C,hexc('#2a221d'),(.075-y)*60); C=lerp(C,hexc('#241b17'),c['w']('tail3')*1.5-.6); hn=hd*(np.abs(p[:,0])/H>.145)*(p[:,1]>c['ear']+.02*H); C=lerp(C,hexc('#b8a987'),hn*3); C=nose_(c,C,'#b48e80',.13); C*=(.86+.24*noise(p*24/H,5))[:,None]; return C
def paint_moose(c):
    C=fur(c,0,'#2a1e17','#3d2c20','#33261d','#8d8069'); p=c['p']; H=c['H']; hd=c['w']('head'); d=np.linalg.norm(p-c['nose'],axis=1)/H; C=lerp(C,hexc('#5b4936'),hd*np.clip((.3-d)*5,0,.8)); y=p[:,1]/H; C=lerp(C,hexc('#17120f'),(.05-y)*80); C*=(.78+.42*noise(p*30/H,5))[:,None]; return nose_(c,C,'#231b17',.045)
def paint_bear(c):
    C=fur(c,0,'#5a3d27','#472e1d','#2c1d14','#2b1c14'); p=c['p']; H=c['H']; hd=c['w']('head','jaw'); d=np.linalg.norm(p-c['nose'],axis=1)/H; C=lerp(C,hexc('#80603f'),hd*np.clip((.36-d)*5,0,.8)); C*=(.72+.55*noise(p*20/H,5))[:,None]; return nose_(c,C,'#14100e',.065)
def sores(c,C,k,seed=31):
    """Облізла шкіра й виразки: k яку частку тіла займають."""
    p=c['p']; H=c['H']; q=noise(p*6.5/H,seed)*.7+noise(p*17/H,seed+1)*.3-.16*c['w']('head','jaw','neck2'); T=.74-k*.28; C=lerp(C,hexc('#8b7566'),(q-T)*14); C=lerp(C,hexc('#6e3b34'),(q-T-.05)*16); C=lerp(C,hexc('#3d1512'),(q-T-.12)*18); return C
def paint_twinwolf(c):
    C=paint_wolf(c)*np.array([.4,.37,.36]); C=lerp(C,hexc('#1f1b19'),(c['n'][:,1]-.2)*.8); return nose_(c,sores(c,C,.42),'#15110f',.055)
def paint_humpbear(c):
    C=paint_bear(c)*.62; p=c['p']; H=c['H']; z=(p[:,2]-c['hump'])/H; bare=np.exp(-(z/.2)**2)*np.clip((p[:,1]/H-.86)*5,0,1); C=lerp(C,hexc('#7c6153'),bare*(.45+.8*noise(p*9/H,41))); return nose_(c,sores(c,C,.5),'#14100e',.065)
def cut_humpbear(P,W,names,J,tip,H):
    """Горб над лопатками, перекошений праворуч, і гулі на боках."""
    P=P.copy(); z=(P[:,2]-J['fl1'][2])/H; x=P[:,0]/H; up=np.clip((P[:,1]/H-.62)/.3,0,1); g=np.exp(-((z-.06)/.26)**2-((x-.05)/.3)**2)*up; P[:,1]+=.33*H*g; P[:,0]+=.07*H*g; keep=np.clip(1-W[:,[names.index(b) for b in('head','neck2','jaw') if b in names]].sum(1),0,1)
    N=noise(P*7/H,17); P[:,1]+=.075*H*np.clip(N-.45,0,1)*up*keep; P[:,0]+=np.sign(P[:,0])*.16*H*np.clip(N-.5,0,1)*keep*(P[:,1]>.35*H); return P
def spines(P,T,c,n,z0,z1,arc,size,colors,lean,seed=0,wide=.5):
    """Голки чи кістяні шпичаки, що стирчать зі спини: n штук від z0 до z1, arc: як далеко на боки (рад)."""
    bv=BVHTree.FromPolygons(P.tolist(),T.tolist()); out=[]; u=lambda i,k:((i+seed)*k)%1
    for i in range(n):
        z=z0+(z1-z0)*u(i,.618034); a=(u(i,.377)-.5)*2*arc; d=np.array([np.sin(a),np.cos(a),0.]); h=bv.ray_cast(Vector(c+d*3+np.array([0,0,z])),Vector(-d))[0]
        if h is None: continue
        h=np.array(h); L=size*(.7+.6*u(i,.271))*(1-.25*abs(a)/max(arc,.01)); v=d*np.array([.8,.8,0])+np.array([0,0,lean]); v/=np.linalg.norm(v); r=size*wide*.07
        if len(colors)==1: out.append(tube([h-v*L*.12,h+v*L*.4+np.array([0,-L*.02,0]),h+v*L+np.array([0,-L*.14,0])],[r,r*.8,r*.08],colors[0],'chest',4)); continue
        out.append(tube([h-v*L*.12,h+v*L*.3,h+v*L*.62+np.array([0,-L*.02,0])],[r,r*.85,r*.6],colors[0],'chest',5)); out.append(tube([h+v*L*.6+np.array([0,-L*.02,0]),h+v*L*.8+np.array([0,-L*.04,0]),h+v*L+np.array([0,-L*.08,0])],[r*.62,r*.36,r*.05],colors[1],'chest',5))
    return out
TWIN=('neck2','head','jaw','earL','earR')
def twin(P,C,W,T,names,J,ends,tip,a,dx,cell):
    """Друга голова: дві копії тіла розведено від основи шиї й зрощено в одну шкуру; кістки другої голови мають хвіст _b."""
    o=J['neck1'].copy(); k=W[:,[names.index(b) for b in TWIN if b in names]].sum(1)+.45*W[:,names.index('neck1')]; k=k*k*(3-2*k)
    def bend(p,k,s): t=-s*a*k; c,q=np.cos(t),np.sin(t); d=p-o; return np.stack([o[0]+d[...,0]*c+d[...,2]*q+s*dx*k,p[...,1],o[2]-d[...,0]*q+d[...,2]*c],-1)
    A,B=bend(P,k,-1),bend(P,k,1); two=[b for b in TWIN if b in names]; nm=names+[b+'_b' for b in two]; WA=np.concatenate([W,np.zeros((len(P),len(two)))],1); WB=WA.copy()
    for i,b in enumerate(two): WB[:,len(names)+i]=W[:,names.index(b)]; WB[:,names.index(b)]=0
    Q,R=fuse(np.concatenate([A,B]),np.concatenate([T,T+len(P)]),cell,.45,2); from mathutils.kdtree import KDTree; kd=KDTree(2*len(P)); src=np.concatenate([A,B])
    for i,p in enumerate(src): kd.insert(p,i)
    kd.balance(); near=[kd.find_n(q,3) for q in Q]; cc=np.concatenate([C,C]); ww=np.concatenate([WA,WB]); w=np.array([[1/(d+1e-4) for _,_,d in n] for n in near]); w/=w.sum(1,keepdims=True); I=np.array([[i for _,i,_ in n] for n in near]); C2=(cc[I]*w[...,None]).sum(1); W2=(ww[I]*w[...,None]).sum(1)
    J2=dict(J); E2=dict(ends)
    for b in two: J2[b],J2[b+'_b']=bend(J[b],1,-1),bend(J[b],1,1); E2[b],E2[b+'_b']=bend(ends[b],1,-1),bend(ends[b],1,1)
    return Q,R,C2,smooth(Q,R,W2,1),nm,J2,E2,bend
def cut_cow(P,W,names,J,tip,H):
    """З тура робить корову: коротші роги, ширша морда."""
    h=W[:,names.index('head')]; x=np.abs(P[:,0])/H; b=J['head']; tipy=(P[:,1]-b[1])/H; k=(h*np.clip((x-.12)/.05,0,1)*(tipy>.0))[:,None]; base=np.stack([np.sign(P[:,0])*.13*H,np.full(len(P),b[1]+.075*H),np.full(len(P),b[2]-.03*H)],1); return P*(1-k)+(base+(P-base)*np.array([.42,.42,.35]))*k
def cut_moose(P,W,names,J,tip,H):
    """З лані робить лося: горб над лопатками, важка морда з навислою губою, борідка."""
    P=P.copy(); z=(P[:,2]-J['fl1'][2])/H; up=np.clip((P[:,1]/H-.62)/.35,0,1); P[:,1]+=.075*H*np.exp(-((z-.02)/.17)**2)*up; h=W[:,names.index('head')]; d=(P[:,2]-tip['nose'][2])/H; m=h*np.exp(-(d/.13)**2); P[:,0]*=1+.45*m; P[:,1]-=.045*H*m; P[:,1]+=(P[:,1]-tip['nose'][1])*.35*m
    t=h*0+np.exp(-((P[:,2]-(J['head'][2]*.72+tip['nose'][2]*.28))/(.05*H))**2)*np.clip((J['head'][1]-.03*H-P[:,1])/(.06*H),0,1)*np.exp(-(P[:,0]/(.035*H))**2)*(P[:,1]>J['fl1'][1]); P[:,1]-=.15*H*t; return P
SPEC=dict(
 deer=dict(file='stag/deer1.blend',rec=True,mesh=['Body','Head','Horns'],eyes='Eyes',height=1.22,atlas=['body','head','deer-antlers.png']),
 doe=dict(file='doe/doe.blend',rec=True,mesh=['Body','Head'],eyes='Eyes',height=1.12,atlas=['doe-body','doe-head']),
 hare=dict(file='rabbit/rabbit.blend',rec=True),chicken=dict(file='hen/x/chickenV2.blend',rec=True),rooster=dict(file='rooster/x/rooster.blend',rec=True),
 wolf=dict(file='wolf/x/wolf.blend',mesh=['Wolf'],J=WOLF,sub=2,height=.80,paint=paint_wolf,eye=(-2.03,3.2,.044,'#b98a2c'),style=dict(tail=.75,strike='snap')),
 dog=dict(file='wolf/x/wolf.blend',mesh=['Wolf'],J=WOLF,sub=2,height=.66,paint=paint_dog,eye=(-2.03,3.2,.044,'#4a2c14'),style=dict(tail=.95,strike='snap'),mold=dict(tail1=(.62,.9),tail2=(.5,.85),tail3=(.42,.8),neck1=(.86,1),neck2=(.86,1),chest=(.94,1),earL=(1.05,.8),earR=(1.05,.8)),bend=dict(earL=-.9,earR=-.9,tail1=.8,tail2=.45,tail3=.4)),
 fox=dict(file='wolf/x/wolf.blend',mesh=['Wolf'],J=WOLF,sub=2,height=.40,paint=paint_fox,eye=(-2.03,3.2,.042,'#a8691f'),style=dict(tail=.55,strike='snap'),mold=dict(tail1=(1.35,1.15),tail2=(1.75,1.2),tail3=(1.6,1.2),earL=(1.35,1.35),earR=(1.35,1.35),head=(.95,1.02),jaw=(.85,1),neck1=(.92,1),**{f'{l}{k}':(.82,1) for l in CHAIN for k in(2,3,4)}),bend=dict(tail1=.35)),
 cow=dict(file='auroch/x/auroch_cow.blend',mesh=['Auroch'],J=COW,sub=2,height=1.38,paint=paint_cow,sculpt=cut_cow,eye=(-3.0,3.12,.085,'#1a100a'),style=dict(strike='gore',flex=.06),horn='cow'),
 moose=dict(file='doe/doe.blend',mesh=['Body','Head'],J=DOE,sub=1,height=1.82,paint=paint_moose,sculpt=cut_moose,eyes='Eyes',style=dict(strike='gore',flex=.05,carry=-.12,rest=.62),mold=dict(head=(1.18,1.3),neck1=(1.12,.95),neck2=(1.05,.85),chest=(1.12,1.0),earL=(1.1,1),earR=(1.1,1)),bend=dict(head=-.32,neck1=-.3),horn='moose'),
 horse=dict(file='horse/riggedHorse.blend',mesh=['Plane'],J=HORSE,sub=0,height=1.34,atlas=['HorseMain4k00.png'],hair=dict(mesh=['BezierCurve','BezierCurve.005'],atlas=['Hair12Main2k.png']),eyes=['Sphere','Sphere.002'],style=dict(tail=.45,strike='gore',flex=.06)),
 bear=dict(file='bear/x/Bear.blend',mesh=['Plane'],J=BEAR,sub=2,fuse=.06,height=1.18,paint=paint_bear,eye=(1.98,1.2,.028,'#1c120b'),style=dict(strike='swipe',flex=.16)),
 # наш кабан: форма з ours.mjs, тут лише кістки, щетина й ікла
 boar=dict(file='ours/boar.json',J=BOAR,thin=.36,height=.95,eye=(.628,-.79,.0145,'#1a100a'),style=dict(strike='gore',flex=.08),tusks=[((.047,.425,-.905),(.07,.445,-.915),(.09,.485,-.912),(.094,.525,-.89)),((.05,.45,-.925),(.072,.462,-.94),(.084,.485,-.942))],spines=dict(n=330,z=(-.5,.34),arc=.42,size=.115,colors=('#17120e',),lean=1.15,wide=.36)),
 # мутовані звірі
 blindboar=dict(file='ours/blindboar.json',J=BOAR,thin=.36,height=1.2,style=dict(strike='gore',flex=.08),tusks=[((.047,.425,-.905),(.07,.445,-.915),(.09,.485,-.912),(.094,.525,-.89)),((.05,.45,-.925),(.072,.462,-.94),(.084,.485,-.942)),((.043,.44,-.86),(.075,.45,-.87),(.112,.475,-.885),(.126,.52,-.9))],spines=dict(n=120,z=(-.55,.42),arc=.5,size=.15,colors=('#3a2d22','#9b8a6c'),lean=.8,wide=.9)),
 ratwolf=dict(file='rat/rat_2.blend',rec=True,atlas=['rat-body','rat-head'],normal=['rat-body-Normalmap.png','rat-head-Normalmap.png']),
 twinwolf=dict(file='wolf/x/wolf.blend',mesh=['Wolf'],J=WOLF,sub=2,height=.90,paint=paint_twinwolf,eye=(-2.03,3.2,.046,'#c9a23a'),style=dict(tail=.6,strike='snap'),mold=dict(chest=(1.12,1),neck1=(1.05,.95)),twin=(.40,.085,.0125)),
 humpbear=dict(file='bear/x/Bear.blend',mesh=['Plane'],J=BEAR,sub=2,fuse=.06,height=1.32,paint=paint_humpbear,sculpt=cut_humpbear,eye=(1.98,1.2,.03,'#c9a23a'),style=dict(strike='swipe',flex=.16),spines=dict(n=26,z=(-.75,.25),arc=.75,size=.17,colors=('#5d4c3a','#a8977a'),lean=.35,wide=1.7)),
 quilldog=dict(file='hound/final.blend',mesh=['hound.002'],J=HOUND,sub=0,height=.70,atlas=['retopo high_defaultMat_color.png'],normal=['retopo high_defaultMat_nmap.png'],style=dict(strike='snap',tail=.15),spines=dict(n=96,z=(-.42,.34),arc=1.25,size=.24,colors=('#1f1a16','#d9cfb2'),lean=.75,wide=.42)),
 shellback=dict(file='beast2/x/beast02/chitinous_beast.obj',mesh=['Cube_Beast'],J=SHELL,sub=1,height=1.5,atlas=['chiting_beast_diffuse copy.png'],normal=['chiting_beast_diffuse_NRM.png'],style=dict(strike='gore',flex=.05,tail=.1,sink=.72)))

def grab(o,sub,mir=True):
    """Сітка об'єкта: точки, трикутники, розгортка кута, матеріал трикутника (дзеркало й згладжування застосовано)."""
    for q in list(o.modifiers):
        if q.type not in('MIRROR',) or not mir: o.modifiers.remove(q)
    def ev():
        m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); return m
    if sub:
        dg=ev(); base=np.array([v.co for v in dg.vertices]); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data=me
        q=o.modifiers.new('s','SUBSURF'); q.levels=sub; q.render_levels=sub; bpy.context.view_layer.update(); s=np.array([v.co for v in ev().vertices[:len(base)]]); fix=base+(base-s)*.65
        for v,c in zip(me.vertices,fix): v.co=c
        me.update(); bpy.context.view_layer.update()
    m=ev(); M=np.array(o.matrix_world); P=np.array([v.co for v in m.vertices]); P=P@M[:3,:3].T+M[:3,3]; T=np.array([t.vertices for t in m.loop_triangles]); L=np.array([t.loops for t in m.loop_triangles]); K=np.array([t.material_index for t in m.loop_triangles])
    u=m.uv_layers.get('UVMap') or m.uv_layers.get('UVTex') or (m.uv_layers[0] if m.uv_layers else None); U=np.array([d.uv for d in u.data])[L] if u else np.zeros((len(T),3,2)); names=[q.name if q else '' for q in o.data.materials]
    return P,T,U,[names[k] if k<len(names) else '' for k in K]
def weld(P,T,eps):
    k=np.round(P/eps).astype(np.int64); _,f,i=np.unique(k,axis=0,return_index=True,return_inverse=True); T=i.reshape(-1)[T]; ok=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]); return P[f],T[ok],ok
def normals(P,T):
    N=np.zeros_like(P); f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for k in range(3): np.add.at(N,T[:,k],f)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def split(P,N,C,W,I,T,U):
    """Розділяє точки там, де розгортка має шов."""
    key=np.concatenate([T.reshape(-1,1),np.round(U.reshape(-1,2)*65535).astype(np.int64)],1); q,f,i=np.unique(key,axis=0,return_index=True,return_inverse=True); v=q[:,0]; return P[v],N[v],C[v],W[v],I[v],i.reshape(-1,3),q[:,1:]
def segdist(P,a,b): d=b-a; t=np.clip(((P-a)@d)/(d@d+1e-9),0,1); return np.linalg.norm(P-a-t[:,None]*d,axis=1)
def heat(P,T,J,ends):
    """Ваги кісток від Blender (тепло); куди воно не дійшло, бере найближчу кістку."""
    me=bpy.data.meshes.new('h'); me.from_pydata(P.tolist(),[],T.tolist()); me.update(); o=bpy.data.objects.new('h',me); A=bpy.data.objects.new('a',bpy.data.armatures.new('a')); S=bpy.context.scene.collection.objects; S.link(o); S.link(A); V=bpy.context.view_layer
    for q in list(V.objects):
        if q: q.select_set(False)
    A.select_set(True); V.objects.active=A; bpy.ops.object.mode_set(mode='EDIT')
    for b in J: e=A.data.edit_bones.new(b); e.head=J[b]; e.tail=ends[b]
    bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(True); A.select_set(True); V.objects.active=A; bpy.ops.object.parent_set(type='ARMATURE_AUTO'); names=list(J); W=np.zeros((len(P),len(names))); g=[names.index(q.name) if q.name in names else -1 for q in o.vertex_groups]
    for v in me.vertices:
        for q in v.groups:
            if g[q.group]>=0: W[v.index,g[q.group]]=q.weight
    bad=W.sum(1)<.02
    if bad.any(): D=np.stack([segdist(P[bad],J[b],ends[b]) for b in names],1); k=1/(D+1e-3)**4; W[bad]=k/k.sum(1,keepdims=True)
    print('   без тепла',int(bad.sum()),'з',len(P)); bpy.data.objects.remove(o); bpy.data.objects.remove(A); return W/W.sum(1,keepdims=True)
def smooth(P,T,W,k=2):
    E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]])
    for _ in range(k): S=W.copy(); n=np.ones(len(P)); np.add.at(S,E[:,0],W[E[:,1]]); np.add.at(S,E[:,1],W[E[:,0]]); np.add.at(n,E[:,0],1); np.add.at(n,E[:,1],1); W=S/n[:,None]
    return W
def top4(W): I=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,I,1); return w/w.sum(1,keepdims=True),I
def ball(c,r,col,bone,n=10):
    P=[];T=[]
    for i in range(n+1):
        for j in range(n*2): a=np.pi*i/n; b=np.pi*j/n; P.append(c+r*np.array([np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)]))
    for i in range(n):
        for j in range(n*2): a=i*n*2+j; b=i*n*2+(j+1)%(n*2); T+=[[a,b,a+n*2],[b,b+n*2,a+n*2]]
    return np.array(P),np.array(T),col,bone
def tube(pts,rad,col,bone,n=9):
    """Ріг: трубка вздовж точок із товщинами."""
    pts=np.array(pts,float); P=[];T=[]
    for i,p in enumerate(pts):
        d=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]; d/=np.linalg.norm(d); a=np.cross(d,[.13,.2,.97]); a/=np.linalg.norm(a); b=np.cross(d,a); P+=[p+rad[i]*(np.cos(q)*a+np.sin(q)*b) for q in np.arange(n)*2*np.pi/n]
    for i in range(len(pts)-1):
        for j in range(n): a=i*n+j; b=i*n+(j+1)%n; T+=[[a,b,a+n],[b,b+n,a+n]]
    P.append(pts[-1]); e=len(P)-1; T+=[[(len(pts)-1)*n+j,(len(pts)-1)*n+(j+1)%n,e] for j in range(n)]; return np.array(P),np.array(T),col,bone
def fuse(P,T,cell,thin=1,it=5):
    """Зрощує окремі шматки (ноги, тулуб) в одну шкуру."""
    me=bpy.data.meshes.new('f'); me.from_pydata(P.tolist(),[],T.tolist()); me.update(); o=bpy.data.objects.new('f',me); bpy.context.scene.collection.objects.link(o); q=o.modifiers.new('r','REMESH'); q.mode='VOXEL'; q.voxel_size=cell; q.adaptivity=0; q=o.modifiers.new('s','SMOOTH'); q.factor=.5; q.iterations=it; q=o.modifiers.new('d','DECIMATE'); q.ratio=thin; bpy.context.view_layer.update()
    m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); r=np.array([v.co for v in m.vertices]),np.array([t.vertices for t in m.loop_triangles]); bpy.data.objects.remove(o); return r
def horns(kind,H,head):
    out=[]
    for s in(-1,1):
        at=lambda x,y,z:head+np.array([s*x,y,z])*H; col='#b9ab8c'
        if kind=='moose':
            col='#8c7552'; out.append(tube([at(.05,.10,-.02),at(.13,.135,-.0),at(.22,.16,.02)],[.02*H,.018*H,.03*H],col,'head'))
            c=at(.33,.215,.03); e1=np.array([s*.8,.55,.1]); e1/=np.linalg.norm(e1); e2=np.array([0,-.12,1.]); e2-=e1*(e2@e1); e2/=np.linalg.norm(e2); up=np.cross(e1,e2)*s; up*=np.sign(up[1]); n=54
            rim=[]; 
            for i in range(n):
                a=2*np.pi*i/n; o=np.clip(np.cos(a)+.35,0,1); r=.13+.085*o*max(0,np.cos(a*7))**1.6; rim.append((r*np.cos(a)*1.0,r*np.sin(a)*1.35))
            P=[];T=[]
            for k,(q,t) in enumerate(((1,0),(.86,.011),(.45,.012),(.86,-.011),(.45,-.012))):
                for u,v in rim: f=q if k else 1; P.append(c+H*(e1*u*f+e2*v*f+up*(t+.55*((u*f)**2+(v*f)**2)*1.6)))
            for a,b in((0,1),(1,2),(3,0),(4,3)):
                for i in range(n): j=(i+1)%n; T+=[[a*n+i,a*n+j,b*n+i],[a*n+j,b*n+j,b*n+i]]
            for a in(2,4): P.append(np.mean(P[a*n:(a+1)*n],0)); e=len(P)-1; T+=[[a*n+i,a*n+(i+1)%n,e][::1 if a==2 else -1] for i in range(n)]
            out.append((np.array(P),np.array(T),col,'head'))
    return out
def rest_dict(s):
    J={k:s[k] for k in('pelvis','spine','chest','neck1','neck2','head') }; tip={'nose':s['nose']}; ends={}
    if 'jaw' in s: J['jaw']=s['jaw']; ends['jaw']=s['chin']
    for k,x in(('L',1),('R',-1)) if 'ear' in s else (): m=lambda p:(p[0]*x,p[1],p[2]); J['ear'+k]=m(s['ear'][0]); ends['ear'+k]=m(s['ear'][1])
    for i in range(3): J[f'tail{i+1}']=s['tail'][i]; ends[f'tail{i+1}']=s['tail'][i+1]
    for l in('f','b'):
        for k,x in(('l',1),('r',-1)):
            for i in range(4): J[f'{l}{k}{i+1}']=(s[l][i][0]*x,*s[l][i][1:]); ends[f'{l}{k}{i+1}']=(s[l][i+1][0]*x,*s[l][i+1][1:])
            tip[l+k]=(s[l][4][0]*x,*s[l][4][1:])
    ends.update(pelvis=J['spine'],spine=J['chest'],chest=J['neck1'],neck1=J['neck2'],neck2=J['head'],head=s['nose']); return J,ends,tip
def bends(P,W,names,J,up,ends,tip,mold,bend):
    """Перекроює тіло: mold кістка -> (товщина, довжина), bend кістка -> поворот угору. Рухає і сітку, і суглоби."""
    X={}; R={}; S={}
    def fit(b,p,mine=True):
        d=np.asarray(p)-J[b]; a=ends[b]-J[b]; a=a/np.linalg.norm(a); r,l=mold.get(b,(1,1)); al=(d@a)[...,None]*a if d.ndim>1 else (d@a)*a; q=(d-al)*r+al*l; return X[b]+q@R[b].T
    for b in names:
        u=up[b]; t=bend.get(b,0); c,s=np.cos(t),np.sin(t); r=np.array([[1,0,0],[0,c,-s],[0,s,c]]); X[b]=J[b].copy() if not u else fit(u,J[b]); R[b]=r if not u else r@R[u]
    Q=sum(W[:,[i]]*fit(b,P) for i,b in enumerate(names)); par=lambda k:'head' if k=='nose' else f'{k}4'
    return Q,dict(X),{b:fit(b,ends[b]) for b in names},{k:fit(par(k),v) for k,v in tip.items()}

def bleed(a):
    """Під прозорим розтягує сусідній колір, щоб здалеку краї розгортки не темніли."""
    m=Image.fromarray(a,'RGBA'); al=a[...,3]
    blue=(a[...,2].astype(int)>a[...,0]*1.25+18)&(a[...,2]>a[...,1]*1.1) # синя канва довкола клаптів
    if (al<250).mean()<.02: return m
    al=np.where(blue,0,al).astype(np.uint8)
    c=np.where(al[...,None]>200,a[...,:3],0).astype(np.float32); w=(al>200).astype(np.float32); acc=c.copy(); have=w.copy()
    for k in range(1,8):
        z=2**k; n=max(1,a.shape[0]//z); f=lambda x:np.asarray(Image.fromarray(x).resize((n,n),Image.BOX).resize(al.shape[::-1],Image.BILINEAR)); W=f(w); C=np.stack([f(c[...,i]) for i in range(3)],-1); q=(have<.5)&(W>.02); acc[q]=(C/np.maximum(W,1e-4)[...,None])[q]; have[q]=1
    return Image.fromarray(np.dstack([acc.clip(0,255).astype(np.uint8),al]),'RGBA')
TONE=dict(deer=(.80,.92,.78),doe=(.82,1.0,.84),quilldog=(1.2,1.1,1.0,.36),ratwolf=(.95,.9,.85),shellback=(.78,.62,.48,.3)) # підправити барву атласу: множники й насиченість
def atlas(name,imgs,size):
    L=[]
    for i in imgs:
        m=bpy.data.images[i]; w,h=m.size; a=np.array(m.pixels[:],np.float32).reshape(h,w,-1)[::-1]; a=(np.clip(a,0,1)*255).astype(np.uint8); L.append(bleed(a[...,:4]).resize((size,size),Image.LANCZOS))
    S=Image.new('RGBA',(size*len(L),size)); [S.paste(m,(size*i,0)) for i,m in enumerate(L)]; al=np.array(S)[...,3]; S=S if name not in TONE else Image.fromarray(np.dstack([((lambda a:(lambda g:g+(a-g)*(TONE[name]+(1,))[3])(a.mean(-1,keepdims=True))*np.array(TONE[name][:3]))(np.asarray(S)[...,:3].astype(float))).clip(0,255).astype(np.uint8),al]),'RGBA'); S=S if (al<250).mean()>.02 and 'hair' in name else S.convert('RGB'); S.save(f'{OUT}/{name}.webp',quality=84,method=6,alpha_quality=80); return f'{name}.webp'

def norm(name,S,part):
    if S.get('normal'): part['nor']=atlas(f'{name}_n',S['normal'],1024)
class Pack:
    def __init__(s): s.b=b''; s.m={}
    def add(s,a): at=len(s.b); s.b+=a.tobytes(); s.b+=b'\0'*(-len(s.b)%4); return at
    def part(s,P,N,C,W,I,T,U,mat,tex=None):
        at=s.add(np.round(P*8000).astype('<i2')); s.add(np.round(N*127).astype('i1')); s.add(np.clip(np.round(C*255),0,255).astype('u1')); s.add(np.round(W*255).astype('u1')); s.add(I.astype('u1'))
        if U is not None: s.add(U.astype('<u2'))
        s.add(T.astype('<u2')); assert len(P)<65536; return dict(at=at,v=len(P),t=len(T),mat=mat,tex=tex,uv=U is not None)
    def clip(s,F,speed):
        n=len(F); p=np.array([f[0] for f in F]); q=np.array([f[1] for f in F])
        for i in range(1,n): q[i]*=np.where((q[i]*q[i-1]).sum(1,keepdims=True)<0,-1,1)
        at=s.add(np.round(p*8000).astype('<i2')); s.add(np.round(q*32767).astype('<i2')); return dict(at=at,n=n,len=round((n-1)/FPS,4),speed=round(float(speed),3))
K=Pack(); FILE=f'{OUT}/animals.bin'
def keep_old():
    """Коли перезбирають лише названих, решта переноситься зі старого файла без змін."""
    raw=open(FILE,'rb').read(); n=struct.unpack('<I',raw[:4])[0]; old=json.loads(raw[4:4+n])['models']; B=raw[4+n:]; pad=lambda x:x+(-x%4)
    for k,m in old.items():
        if k in ONLY or k not in SPEC: continue
        for p in m['parts']: z=pad(p['v']*6)+pad(p['v']*3)*2+p['v']*8+(pad(p['v']*4) if p['uv'] else 0)+pad(p['t']*6); p['at']=K.add(np.frombuffer(B[p['at']:p['at']+z],'u1'))
        for c in m['clips'].values(): z=pad(c['n']*6)+c['n']*len(m['bones'])*8; c['at']=K.add(np.frombuffer(B[c['at']:c['at']+z],'u1'))
        K.m[k]=m
if ONLY and os.path.exists(FILE): keep_old()
from recorded import bake_recorded
for name,S in SPEC.items():
    if ONLY and name not in ONLY: continue
    if S['file'].endswith('.obj'):
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.obj_import(filepath=f'{SRC}/{S["file"]}')
        for q in S['atlas']+S.get('normal',[]): bpy.data.images.load(f'{SRC}/{os.path.dirname(S["file"])}/{q}').name=q
    elif S['file'].endswith('.json'): bpy.ops.wm.read_factory_settings(use_empty=True)
    else: bpy.ops.wm.open_mainfile(filepath=f'{SRC}/{S["file"]}',use_scripts=False)
    if bpy.context.mode!='OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    if S.get('rec'): K.m[name]=bake_recorded(name,S,K,globals()); continue
    s=S['J']; f=s.get('face',1); G=np.array([[f,0,0],[0,0,1],[0,f,0]],float) if f>0 else np.array([[-1,0,0],[0,0,1],[0,1,0]],float); G=np.array([[1,0,0],[0,0,1],[0,-1,0]],float) if f>0 else G; G=np.array(s['axes'],float) if 'axes' in s else G
    Ps,Ts,Us,Ms=[],[],[],[]; n=0
    if 'thin' in S: # сітка з ours.mjs: проріджуємо, барви беремо з найближчих точок
        from mathutils.kdtree import KDTree
        q=json.load(open(f'{SRC}/{S["file"]}')); P0=np.array(q['P']).reshape(-1,3); C0=np.array(q['C']).reshape(-1,3); me=bpy.data.meshes.new('o'); me.from_pydata(P0.tolist(),[],np.array(q['T']).reshape(-1,3).tolist()); o=bpy.data.objects.new('o',me); bpy.context.scene.collection.objects.link(o); d=o.modifiers.new('d','DECIMATE'); d.ratio=S['thin']; bpy.context.view_layer.update()
        e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); P=np.array([v.co for v in e.vertices]); T=np.array([t.vertices for t in e.loop_triangles]); Ps.append(P); Ts.append(T); Us.append(np.zeros((len(T),3,2))); Ms+=['']*len(T); kd=KDTree(len(P0)); [kd.insert(p,i) for i,p in enumerate(P0)]; kd.balance(); S['paint']=lambda c,kd=kd,C0=C0:C0[[kd.find(p/c['k']+c['o'])[1] for p in c['p']]]
    for m in S.get('mesh',[]): o=bpy.data.objects[m]; P,T,U,M=grab(o,S['sub']); Ps.append(P@G.T); Ts.append(T+n); Us.append(U); Ms+=M; n+=len(P)
    if S.get('fuse'): Ps[0],Ts[0]=fuse(Ps[0],Ts[0],S['fuse']); Us[0]=np.zeros((len(Ts[0]),3,2)); Ms=['']*len(Ts[0])
    P,T,U=np.concatenate(Ps),np.concatenate(Ts),np.concatenate(Us); J,ends,tip=rest_dict(s); g=lambda d:{k:G@np.array(v,float) for k,v in d.items()}; J,ends,tip=g(J),g(ends),g(tip)
    if np.sign(J['fl1'][0])>0: # ліва нога в грі на -x
        sw=lambda k:k.replace('fl','f?').replace('fr','fl').replace('f?','fr').replace('bl','b?').replace('br','bl').replace('b?','br').replace('earL','ear?').replace('earR','earL').replace('ear?','earR'); J,ends,tip=[{sw(k):v for k,v in d.items()} for d in(J,ends,tip)]
    low=P[:,1].min(); back=P[(np.abs(P[:,2]-J['chest'][2])<.12*abs(J['pelvis'][2]-J['chest'][2])+.05)][:,1].max(); k=S['height']/(back-low); mid=(J['fl4'][2]+J['bl4'][2])/2; fit=lambda v:(v-np.array([0,low,mid]))*k; P=fit(P); J,ends,tip=[{q:fit(v) for q,v in d.items()} for d in(J,ends,tip)]
    P,T,ok=weld(P,T,2e-4); U=U[ok]; Ms=[m for m,o in zip(Ms,ok) if o]; names=[b for b in ORDER if b in J]; W=smooth(P,T,heat(P,T,J,ends)); H=S['height']
    eyeP=None
    if S.get('eyes'):
        E=[grab(bpy.data.objects[e],0)[:2] for e in([S['eyes']] if isinstance(S['eyes'],str) else S['eyes'])]; q=np.concatenate([fit(e[0]@G.T) for e in E]); eyeP=[]
        for sd in(-1,1): z=q[q[:,0]*sd>0]; c=(z.max(0)+z.min(0))/2; eyeP.append((c,np.linalg.norm(z-c,axis=1).max(),'#1a100a'))
    if S.get('eye'):
        y,z,r,col=S['eye']; bv=BVHTree.FromPolygons(P.tolist(),T.tolist()); eyeP=[]
        for sd in(-1,1): c=fit(G@np.array([0,y,z]));  h=bv.ray_cast(Vector((sd*2,c[1],c[2])),Vector((-sd,0,0)))[0]; eyeP.append((np.array(h)-np.array([sd*r*k*.78,0,0]),r*k,col))
    eb=[e[0] for e in eyeP or []]
    if S.get('mold') or S.get('bend'):
        nE=len(eb); Q=np.concatenate([P,np.array(eb)]) if nE else P; WQ=np.concatenate([W,np.eye(len(names))[[names.index('head')]*nE]]) if nE else W; Q,J,ends,tip=bends(Q,WQ,names,J,{b:UP[b] for b in names},ends,tip,S.get('mold',{}),S.get('bend',{})); P=Q[:len(P)]; eb=list(Q[len(P):])
        dz=min(tip[l][1] for l in CHAIN)-.004; 
    if S.get('sculpt'): P=S['sculpt'](P,W,names,J,tip,H)
    N=normals(P,T); ctx=dict(p=P,n=N,H=H,nose=tip['nose'],hump=J['fl1'][2],k=k,o=np.array([0,low,mid]),ear=J['head'][1],w=lambda *b:W[:,[names.index(x) for x in b if x in names]].sum(1)); w4,i4=top4(W); parts=[]
    if S.get('paint'):
        C=S['paint'](ctx); 
        for c in eb: C=lerp(C,hexc('#120d0a'),(eyeP[0][1]*1.75-np.linalg.norm(P-c,axis=1))/(eyeP[0][1]*.7))
        if S.get('twin'):
            P,T,C,W,names,J,ends,bd=twin(P,C,W,T,names,J,ends,tip,*S['twin']); N=normals(P,T); w4,i4=top4(W); eb=[bd(c,1,q) for q in(-1,1) for c in eb]; eyeP=eyeP*2
        parts.append(K.part(P,N,C**(1/2.2),w4,i4,T,None,'fur'))
    else:
        tex=atlas(name,S['atlas'],1024); parts.append(K.part(*(lambda q:(q[0],q[1],q[2],q[3],q[4],q[5],q[6]))(split(P,N,np.ones_like(P),w4,i4,T,np.stack([U[...,0]%1.0001,1-U[...,1]%1.0001],-1))),'tex',tex)); norm(name,S,parts[-1])
    if S.get('hair'):
        L=[]; n=0
        for m in S['hair']['mesh']: p,t,u,_=grab(bpy.data.objects[m],0); L.append((fit(p@G.T),t+n,u)); n+=len(p)
        p,t,u=[np.concatenate(x) for x in zip(*L)]; bv=BVHTree.FromPolygons(P.tolist(),T.tolist()); wh=np.zeros((len(p),len(names))); tl=p[:,2]>J['tail1'][2]-.02; wt=np.stack([segdist(p,J[f'tail{i}'],ends[f'tail{i}']) for i in(1,2,3)],1); wt=1/(wt+.01)**3; wt/=wt.sum(1,keepdims=True)
        for i,q in enumerate(p):
            if tl[i]: wh[i,[names.index(f'tail{x}') for x in(1,2,3)]]=wt[i]
            else: wh[i]=W[T[bv.find_nearest(Vector(q))[2]][0]]
        w5,i5=top4(smooth(p,t,wh,4)); parts.append(K.part(*split(p,normals(p,t),np.ones_like(p),w5,i5,t,np.stack([u[...,0]%1.0001,1-u[...,1]%1.0001],-1)),'hair',atlas(name+'-hair',S['hair']['atlas'],1024)))
    ex=[ball(c,e[1],e[2],'head') for c,e in zip(eb,eyeP or [])]+[ball(c+np.array([np.sign(c[0])*e[1]*.55,0,-e[1]*.12]),e[1]*.55,'#050403','head',8) for c,e in zip(eb,eyeP or []) if e[2]!='#1a100a']
    def lump(L,mat):
        p=np.concatenate([x[0] for x in L]); off=np.cumsum([0]+[len(x[0]) for x in L]); t=np.concatenate([x[1]+o for x,o in zip(L,off)]); c=np.concatenate([np.tile(hexc(x[2])**(1/2.2),(len(x[0]),1)) for x in L]); i=np.concatenate([np.tile([names.index(x[3]),0,0,0],(len(x[0]),1)) for x in L]); w=np.tile([1.,0,0,0],(len(p),1)); N=normals(p,t); 
        for x,o in zip(L,off):
            q=slice(o,o+len(x[0])); m=x[0].mean(0)
            if (N[q]*(x[0]-m)).sum()<0: N[q]*=-1; z=(t[:,0]>=o)&(t[:,0]<o+len(x[0])); t[z]=t[z][:,::-1]
        parts.append(K.part(p,N,c,w,i,t,None,mat))
    if ex:
        if S.get('twin'):
            for q,x in enumerate(ex): ex[q]=(*x[:3],'head' if x[0].mean(0)[0]<0 else 'head_b')
        lump(ex,'eye')
    if S.get('tusks'): lump([tube([fit(np.array([x*sd,y,z])) for x,y,z in t],[.0105*k,.0095*k,.0065*k,.0015*k][-len(t):] if len(t)==4 else [.008*k,.0065*k,.0015*k],'#d6ccb0','head',8) for t in S['tusks'] for sd in(-1,1)],'horn')
    if S.get('spines'):
        q=S['spines']; L=spines(P,T,np.array([0,J['spine'][1],0]),q['n'],q['z'][0],q['z'][1],q['arc'],q['size'],q['colors'],q['lean'],wide=q['wide']); kd=BVHTree.FromPolygons(P.tolist(),T.tolist()); body=[names.index(b) for b in('pelvis','spine','chest')]
        L=[(*x[:3],names[body[int(np.argmax(W[T[kd.find_nearest(Vector(L[i-i%2][0][:5].mean(0)))[2]][0]][body]))]]) for i,x in enumerate(L)]; lump(L,'horn')
    if name=='cow':
        c=np.array([0,P[(np.abs(P[:,2]-J['bl2'][2]+.1*H)<.05*H)&(np.abs(P[:,0])<.06*H)][:,1].min()+.03*H,J['bl2'][2]-.06*H]); u=ball(c,.095*H,'#cdb0a2','pelvis',12); u[0][:]=c+(u[0]-c)*np.array([1,.8,1.15]); lump([u]+[ball(c+np.array([a*.04,-.075,b*.045])*H,.017*H,'#b07f72','pelvis',6) for a in(-1,1) for b in(-1,1)],'horn')
    if S.get('horn')=='moose': lump(horns('moose',H,(eb[0]+eb[1])/2),'horn')
    w=W[:,[names.index('spine')]].sum(1)>.5; half=float(np.abs(P[w][:,0]).max()) if w.any() else .2*H; up2={x:UP[x] if x in UP else (UP[x[:-2]]+('_b' if UP[x[:-2]] in TWIN else '')) for x in names}; b=Beast(J,up2,names,CHAIN,tip,dict(S.get('style',{}),half=half*.92))
    soft=W[:,[names.index(q) for q in('head','jaw') if q in names]].sum(1)<.3; still_of=lambda c:(P[soft],w4[soft],i4[soft]) if c=='die' and 'sink' in S['style'] else (P,w4,i4)
    K.m[name]=dict(bones=[dict(n=x,up=up2[x],at=[round(float(v),4) for v in J[x]]) for x in names],parts=parts,clips={c:K.clip(ground(v[0],*still_of(c),J,up2,names,H),v[1]) for c,v in b.clips().items()})
    print(name,'точок',sum(p['v'] for p in parts),{c:(round(v['len'],2),v['speed']) for c,v in K.m[name]['clips'].items()})
h=json.dumps(dict(models=K.m)).encode(); h+=b' '*(-len(h)%4); open(FILE,'wb').write(struct.pack('<I',len(h))+h+K.b); print(len(K.b)//1024,'КБ')
