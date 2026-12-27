import gzip,json,struct,numpy as np
import os
D=os.environ.get('MH','/tmp/dl/ara/package/assets/')
def pack(f):
    b=gzip.open(D+f).read(); n=struct.unpack_from('<I',b,4)[0]; m=json.loads(b[8:8+n]); o=b[8+n:]
    T=dict(Float32Array='<f4',Uint32Array='<u4',Uint16Array='<u2',Int16Array='<i2',Uint8Array='u1')
    return m['meta'],{a['name']:np.frombuffer(o,T[a['type']],a['length'],a['offset']) for a in m['arrays']}
BM,BA=pack('base.pack'); TM,TA=pack('targets.pack')
V0=BA['positions'].reshape(-1,3).astype(float)
def target(name):
    s,n,k=TM['targets'][name]; d=np.zeros_like(V0); i=np.cumsum(TA['idx'][s:s+n].astype(int))
    for a,(lo,hi) in enumerate((('xlo','xhi'),('ylo','yhi'),('zlo','zhi'))):
        v=(TA[lo][s:s+n].astype(np.uint16)|(TA[hi][s:s+n].astype(np.uint16)<<8)); d[i,a]=np.cumsum(v,dtype=np.uint16).astype(np.int16)*k
    return d
def shape(mix):
    v=V0.copy()
    for k,w in mix.items(): v+=target(k)*w
    return v
def joint(v,n): return v[BM['joints'][n]].mean(0)
class Proxy:
    def __init__(s,f):
        s.m,a=pack('proxies/'+f+'.pack'); s.a=a; s.refs=a['refs'].reshape(-1,3); s.w=a['weights'].reshape(-1,3); s.o=a['offsets'].reshape(-1,3); s.uv=a['uvs'].reshape(-1,2)
        s.sizes=a['faceSizes']; s.fv=a['faceVerts']; s.fu=a['faceUVs']
    def fit(s,v):
        sc=np.array([abs(v[a][k]-v[b][k])/d for k,(a,b,d) in enumerate(s.m['scale'])]) if s.m.get('scale') else np.ones(3)
        return (v[s.refs]*s.w[...,None]).sum(1)+s.o*sc
    def tris(s): return tri(s.fv,s.fu,s.sizes)
def tri(fv,fu,sizes=None):
    # -> масив трикутників (вершина, uv)
    n=len(fv)//4 if sizes is None else len(sizes); st=len(fv)//n; q=fv.reshape(n,st); u=fu.reshape(n,st); four=np.ones(n,bool) if sizes is None else sizes==4
    f=np.stack([q,u],-1); return np.concatenate([f[:,[0,1,2]],f[four][:,[0,2,3]]])
def weld(t,pos,uv,extra=()):
    k,inv=np.unique(t.reshape(-1,2),axis=0,return_inverse=True); return pos[k[:,0]],uv[k[:,1]],inv.reshape(-1,3),k[:,0]
def glb(path,parts):
    """parts: [(ім'я, pos, uv, tris, {color|png|jpg файл, alpha, normal})]"""
    b=b''; acc=[];views=[];mats=[];imgs=[];tex=[];nodes=[];meshes=[]
    def add(a,comp,typ,target=None):
        nonlocal b; d=a.tobytes(); views.append(dict(buffer=0,byteOffset=len(b),byteLength=len(d))); b+=d+b'\0'*(-len(d)%4)
        q=dict(bufferView=len(views)-1,componentType=comp,count=len(a.reshape(-1)) if typ=='SCALAR' else len(a),type=typ)
        if typ=='VEC3': q['min']=a.min(0).tolist(); q['max']=a.max(0).tolist()
        acc.append(q); return len(acc)-1
    def img(f):
        nonlocal b; d=open(f,'rb').read(); views.append(dict(buffer=0,byteOffset=len(b),byteLength=len(d))); b+=d+b'\0'*(-len(d)%4); imgs.append(dict(bufferView=len(views)-1,mimeType='image/png' if f.endswith('png') else 'image/jpeg')); tex.append(dict(source=len(imgs)-1)); return dict(index=len(tex)-1)
    for n,p,u,t,m in parts:
        uv=u.copy(); uv[:,1]=1-uv[:,1]
        mt=dict(name=n,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=m.get('rough',.8),baseColorFactor=m.get('color',[1,1,1,1])),doubleSided=m.get('double',False),alphaMode=m.get('alpha','OPAQUE'))
        if m.get('map'): mt['pbrMetallicRoughness']['baseColorTexture']=img(m['map'])
        if m.get('normal'): mt['normalTexture']=img(m['normal'])
        mats.append(mt); at=dict(POSITION=add(p.astype('<f4'),5126,'VEC3'),TEXCOORD_0=add(uv.astype('<f4'),5126,'VEC2')); meshes.append(dict(name=n,primitives=[dict(attributes=at,indices=add(t.astype('<u4').reshape(-1),5125,'SCALAR'),material=len(mats)-1)])); nodes.append(dict(mesh=len(meshes)-1,name=n))
    j=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,materials=mats,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(b))])
    if imgs: j['images']=imgs; j['textures']=tex
    s=json.dumps(j).encode(); s+=b' '*(-len(s)%4); open(path,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(s)+len(b))+struct.pack('<II',len(s),0x4e4f534a)+s+struct.pack('<II',len(b),0x4e4942)+b)
def body(v,keep=lambda r:r==0): 
    """Саме тіло без допоміжних граней (області 0 і до них шкіра)"""
    t=tri(BA['faceVerts'],BA['faceUVs']); r=BA['regions'][t[:,:,0]]; return t[(r!=255).all(1)]
