"""Читає .glb: усі сітки в світових координатах, матеріали й картинки. Без сторонніх програм, лише numpy і Pillow."""
import io, json, struct
import numpy as np
from PIL import Image

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def matrix(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); m = np.eye(4)
    m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1]))
    m[:3, 3] = n.get('translation', [0, 0, 0]); return m


class Glb:
    def __init__(self, path):
        raw = open(path, 'rb').read(); n = struct.unpack_from('<I', raw, 12)[0]; self.j = json.loads(raw[20:20 + n]); self.bin = raw[28 + n:]
        self.meshes = []; [self.walk(k, np.eye(4)) for k in self.j['scenes'][self.j.get('scene', 0)]['nodes']]

    def view(self, i):
        v = self.j['bufferViews'][i]; o = v.get('byteOffset', 0); return self.bin[o:o + v['byteLength']], v.get('byteStride')

    def acc(self, i):
        a = self.j['accessors'][i]; b, stride = self.view(a['bufferView']); T = np.dtype(TYPES[a['componentType']]); w = WIDTH[a['type']]; o = a.get('byteOffset', 0); n = a['count']
        if stride and stride != T.itemsize * w: r = np.stack([np.frombuffer(b, T, w, o + k * stride) for k in range(n)])
        else: r = np.frombuffer(b, T, n * w, o).reshape(n, w)
        if a.get('normalized'): r = r / np.iinfo(T).max
        return r

    def walk(self, i, up):
        nd = self.j['nodes'][i]; m = up @ matrix(nd)
        if 'mesh' in nd:
            for q in self.j['meshes'][nd['mesh']]['primitives']:
                if q.get('mode', 4) != 4: continue
                A = q['attributes']; p = self.acc(A['POSITION']).astype(float); nm = np.linalg.inv(m[:3, :3]).T
                idx = self.acc(q['indices']).reshape(-1, 3).astype(int) if 'indices' in q else np.arange(len(p)).reshape(-1, 3)
                n = self.acc(A['NORMAL']) @ nm.T if 'NORMAL' in A else None
                if np.linalg.det(m[:3, :3]) < 0: idx = idx[:, ::-1]
                self.meshes.append(dict(name=nd.get('name', ''), mat=q.get('material', 0), p=p @ m[:3, :3].T + m[:3, 3], n=n, uv=self.acc(A['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in A else np.zeros((len(p), 2)), t=idx))
        for c in nd.get('children', []): self.walk(c, m)

    def image(self, ref):
        if ref is None: return None
        im = self.j['images'][self.j['textures'][ref['index']]['source']]; return Image.open(io.BytesIO(self.view(im['bufferView'])[0])).convert('RGBA')

    def soup(self):
        """Усе однією купою: точки трикутника p[t,3,3], нормалі, розгортка, матеріал і номер сітки."""
        P, N, U, M, K = [], [], [], [], []
        for k, m in enumerate(self.meshes):
            t = m['t']; p = m['p'][t]; P.append(p); U.append(m['uv'][t]); M.append(np.full(len(t), m['mat'])); K.append(np.full(len(t), k))
            if m['n'] is None: f = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); N.append(np.repeat(f[:, None], 3, 1))
            else: N.append(m['n'][t])
        N = np.concatenate(N); N = N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); return np.concatenate(P), N, np.concatenate(U), np.concatenate(M), np.concatenate(K)


def islands(P, tol=1e-4):
    """Номер зв'язного шматка кожного трикутника: точки, що збігаються, вважаємо спільними."""
    size = (P.reshape(-1, 3).max(0) - P.reshape(-1, 3).min(0)).max(); q = np.round(P.reshape(-1, 3) / (size * tol)).astype(np.int64); _, v = np.unique(q, axis=0, return_inverse=True); v = v.reshape(-1, 3)
    up = np.arange(v.max() + 1)
    while True: # найменший номер розходиться сусідами
        lo = up[v].min(1); new = up.copy(); np.minimum.at(new, v.ravel(), np.repeat(lo, 3)); new = new[new]
        if (new == up).all(): break
        up = new
    _, r = np.unique(up[v[:, 0]], return_inverse=True); return r
