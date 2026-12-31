"""Перезбирає готові моделі зброї з .glb у public/guns/ (guns.bin і по три фактури .webp на кожну).

    python3 -I tools/guns/bake.py <тека з .glb> [назва ...]

Файли: <назва>.glb (назви в SPEC). Шматки (islands) кожної моделі пронумеровані; картинку з номерами малює  --look <назва>.
Осі гри: дуло до -z, y вгору, x праворуч, нуль z на гачку; y ствола задано в SPEC. Модулі лежать окремими частинами:
приціл стоїть на y = 0, насадка починається з z = 0, вісь ствола y = 0, підствольник і ручка висять під y = 0.
"""
import json, os, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from glb import Glb, islands

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'guns')
R = range
# fwd куди дивиться дуло; axis номер шматка, за яким вирівняти нахил; mid шматок, чия середина це x = 0 і вісь ствола; len метрів у всій моделі; bar висота осі ствола; trig номер гачка
# parts: назва -> номери шматків, решта це body; drop зайве; mods: модуль -> (номери, [x, y, z] точки кріплення в осях зброї або None: сама знайдеться)
SPEC = {
    'vss': dict(fwd=[0, 0, 1], mid=4, len=0.894, bar=0.034, trig=29, parts=dict(mag=[13, 14], bolt=[5], stock=[7, 8, 6, 45, 50, 55, 27]), mods=dict(scope=[1, 2, 12, 16, 17, 26, 31, 38, 43, 44, 47, 56, 57, 58]), at=dict(scope=[0, 0.064, -0.014])),
    'rifle': dict(fwd=[0, 0, 1], mid=12, len=1.235, bar=0.044, trig=31, parts=dict(bolt=[0, 21, 26]), drop=[17, 18, 29], mods={}),
    'ak47': dict(fwd=[-1, 0, 0], axis=0, mid=0, len=1.005, bar=0.026, trig=34, parts=dict(mag=[19], bolt=[24], stock=[42]), at=dict(ubgl=[0, -0.004, -0.29]), mods=dict(silencer=[0], ubgl=[3, 10, 11, 12, 15, 16, 17, 18]), lift={6: [0.028, 0.026, 0.024]}),
    'ak12': dict(fwd=[1, 0, 0], axis=160, mid=160, len=0.94, bar=0.026, trig=32, parts=dict(mag=[59], stock=[0, 1, 2, 3]), open=dict(reddot=[0.034, 0.0095]), mods=dict(reddot=[33, 36, 37, 38], grip=[117, 142], comp=[166])),
    'm4': dict(fwd=[0, 0, 1], mid=23, len=0.84, bar=0.034, trig=29, parts=dict(mag=[18], bolt=[9], stock=[6, 8, 26, 27]), drop=[0, 1, 2, 3, 22], mods=dict(holo=[12, 17, 38])),
    'scar': dict(fwd=[1, 0, 0], mid=73, len=0.95, bar=0.034, trig=24, parts=dict(mag=[46, 47, 48, 49], bolt=[29, 32], stock=[0, 1, 2, 3, 4, 5, 6], irons=[15, 16, 17, 77, 80, 81]), drop=[33, 36, 39, 40], sand={0: [0.28, 0.21, 0.125], 1: [0.27, 0.2, 0.12], 3: [0.3, 0.225, 0.135]}, mods={}),
    'vector': dict(fwd=[-1, 0, 0], mid=0, len=0.876, bar=0.018, trig=57, parts=dict(mag=[21], stock=[66, 69, 70, 71, 72]), mods=dict(tacsil=[0], reflex=[32, 33, 34, 39, 42, 43, *R(46, 55)])),
    'mg4': dict(fwd=[-1, 0, 0], axis=1, mid=1, len=1.03, bar=0.034, trig=52, parts=dict(mag=[25, 26, 42, 43], bolt=[47, 48], stock=[62]), fold=([2, 3, 4, 5], 0.235, 0.2835, 0.45), mods={}),
    'deagle': dict(fwd=[0, 0, 1], mid=4, len=0.273, bar=0.0287, trig=20, parts=dict(mag=[8, 12, 13]), drop=[15, 17], mods={}),
    'm14': dict(fwd=[0, 0, -1], mid=43, len=1.12, bar=0.046, trig=47, parts=dict(mag=[33], bolt=[31, 26]), drop=[8, 17, 36, 42, 49, 50], mods=dict(longscope=[0, 7, 10, 11, 12, 16, 18, 21, 22, 23, 24, 25, 27, 32, 52])),
}
# скільки точок має сторона фактури кожного матеріалу (решта SIDE)
SIDE = {'ak47': {0: 1024, 6: 512, 1: 256, 4: 256, 2: 512, 3: 512, 5: 512}, 'm14': {6: 512, 7: 128, 8: 256}, 'mg4': {0: 128}, 'ak12': {0: 128}, 'm4': {1: 256, 2: 256, 3: 128}, 'deagle': {2: 512, 3: 128}, 'rifle': {0: 768, 1: 1024}}


def load(path, s):
    g = Glb(path); P, N, U, M, K = g.soup(); I = islands(P); f = np.array(s['fwd'], float)
    if 'axis' in s:
        q = P[I == s['axis']].reshape(-1, 3); a = np.linalg.svd(q - q.mean(0), full_matrices=False)[2][0]; f = a * np.sign(a @ f)
    x = np.cross(f, [0, 1, 0]); x /= np.linalg.norm(x); T = np.stack([x, np.cross(x, f), -f]); P = P @ T.T; N = N @ T.T
    q = P.reshape(-1, 3); k = 1 / np.ptp(q[:, 2]); P = (P - [0, q[:, 1].min(), q[:, 2].min()]) * k # мірки SPEC: довжина 1
    return g, P, N, U, M, I


def pack(sides):
    """Клітинки поруч на аркуші: { матеріал: (x, y, сторона) }, ширина, висота."""
    W = max(1024 if sum(v * v for v in sides.values()) <= 1024 * 1024 else 1536 if max(sides.values()) <= 1024 and sum(v * v for v in sides.values()) <= 1536 * 1024 else 2048, max(sides.values())); at, x, y, h, col = {}, 0, 0, 0, None
    free = [(0, 0, W, 4096)]
    for m, v in sorted(sides.items(), key=lambda o: -o[1]): # гільйотина: найвище вільне місце
        i = min((i for i, r in enumerate(free) if r[2] >= v and r[3] >= v), key=lambda i: (free[i][1] + v, free[i][0])); a, b, w, hh = free.pop(i); at[m] = (a, b, v)
        free += [r for r in [(a + v, b, w - v, v), (a, b + v, w, hh - v)] if r[2] > 0 and r[3] > 0]
    H = max(b + v for _, b, v in at.values()); return at, W, (H + 127) // 128 * 128


def sheet(g, name, used):
    sides = {m: SIDE.get(name, {}).get(m, 1024) for m in used}; at, W, H = pack(sides); col = Image.new('RGB', (W, H), (90, 90, 90)); nor = Image.new('RGB', (W, H), (128, 128, 255)); orm = Image.new('RGB', (W, H), (255, 150, 60))
    for m, (x, y, v) in at.items():
        o = g.j['materials'][m]; p = o.get('pbrMetallicRoughness', {}); fac = np.array(p.get('baseColorFactor', [1, 1, 1, 1])[:3], float); lift = SPEC[name].get('lift', {}).get(m)
        c = g.image(p.get('baseColorTexture')); c = np.asarray(c.convert('RGB').resize((v, v), Image.LANCZOS), float) / 255 if c else np.ones((v, v, 3))
        lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4) * (np.array(lift) if lift else fac); c = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055); col.paste(Image.fromarray((c.clip(0, 1) * 255).round().astype(np.uint8)), (x, y))
        n = g.image(o.get('normalTexture')); n and nor.paste(n.convert('RGB').resize((v, v), Image.LANCZOS), (x, y))
        r = g.image(p.get('metallicRoughnessTexture')); r = np.asarray(r.convert('RGB').resize((v, v)), float) if r else np.full((v, v, 3), 255.0); r = r * [1, p.get('roughnessFactor', 1), p.get('metallicFactor', 1)]
        a = g.image(o.get('occlusionTexture')); r[..., 0] = np.asarray(a.convert('RGB').resize((v, v)), float)[..., 0] if a else 255
        if not p.get('metallicRoughnessTexture') and p.get('metallicFactor') == 0: r[..., 1] = 255 * max(0.48, p.get('roughnessFactor', 0.55)) if m != 6 else 120; r[..., 2] = 90 # плоскі фактури без металу: хай хоч трохи блищать
        orm.paste(Image.fromarray(r.clip(0, 255).astype(np.uint8)), (x, y))
    half = (W // 2, H // 2); col.save(f'{OUT}/{name}.webp', quality=84, method=6); nor.resize(half, Image.LANCZOS).save(f'{OUT}/{name}_n.webp', quality=86, method=6); orm.resize(half, Image.LANCZOS).save(f'{OUT}/{name}_r.webp', quality=78, method=6)
    return at, W, H


def bake(name, path):
    s = SPEC[name]; g, P, N, U, M, I = load(path, s); size = s['len']; own = np.full(len(P), '', object)
    for part, l in s['parts'].items(): own[np.isin(I, list(l))] = part
    for m, l in s['mods'].items(): own[np.isin(I, list(l))] = 'mod.' + m
    own[own == ''] = 'body'; own[np.isin(I, s.get('drop', []))] = 'drop'
    if 'fold' in s: # сошки складаємо вперед під ствол
        l, y, z, sq = s['fold']; k = np.isin(I, l); q = P[k]; mx = P[I == s['mid']][..., 0].mean(); dy, dz = q[..., 1] - y, q[..., 2] - z; P[k] = np.stack([mx + (q[..., 0] - mx) * sq, y - dz, z + dy], -1); n = N[k]; N[k] = np.stack([n[..., 0], -n[..., 2], n[..., 1]], -1)
    b = P[I == s['mid']].reshape(-1, 3); t = P[I == s['trig']].reshape(-1, 3); near = b[b[:, 2] <= np.quantile(b[:, 2], 0.3)]; mid = (near.min(0) + near.max(0)) / 2
    P = (P - [mid[0], mid[1], (t[:, 2].min() + t[:, 2].max()) / 2]) * size; P[..., 1] += s['bar']
    tex = any('baseColorTexture' in m.get('pbrMetallicRoughness', {}) for m in g.j['materials']); keep = own != 'drop'; out = {}
    if tex:
        at, W, H = sheet(g, name, sorted(set(M[keep].tolist()))); V = U - np.floor(U.min(1, keepdims=True) + 1e-6)
        for m, (x, y, v) in at.items(): k = M == m; V[k] = (V[k].clip(0, 1) * (v - 2) + 1 + [x, y]) / [W, H]
        kind, C = np.full(len(P), 0), None
    else: # без фактур: колір по вершинах і звичні матеріали гри
        V = np.zeros_like(U); C = np.array([m.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1])[:3] for m in g.j['materials']])[M]; sand = s.get('sand', {})
        for m, c in sand.items(): C[M == m] = c
        own[(own == 'body') & ~np.isin(M, list(sand))] = 'steel' # пластик матовий, решта метал
    for part in sorted(set(own[keep])):
        k = own == part; p, n, v = P[k].copy(), N[k], V[k]; q = p.reshape(-1, 3); box = [q.min(0), q.max(0)]
        if part.startswith('mod.'):
            m = part[4:]; at0 = s.get('at', {}).get(m) or ([0, s['bar'], box[1][2]] if m in ('silencer', 'tacsil', 'comp') else [0, box[1][1], (box[0][2] + box[1][2]) / 2] if m in ('ubgl', 'grip') else [0, box[0][1], (box[0][2] + box[1][2]) / 2]); p -= at0
            if m in s.get('open', {}): # глухі скельця геть: крізь коліматор дивляться
                y, r = s['open'][m]; c = p.mean(1); ok = ~((np.hypot(c[:, 0], c[:, 1] - y) < r)); p, n, v = p[ok], n[ok], v[ok]
            print('  ', part, 'стояв на', np.round(at0, 3).tolist())
        q = p.reshape(-1, 3); a = [np.round(q * 20000).clip(-32767, 32767).astype(np.int16), np.round(n.reshape(-1, 3) * 127).astype(np.int8), np.round(v.reshape(-1, 2) * 65535).astype(np.uint16)]
        if not tex: a.append(np.round((C[k][:, None].repeat(3, 1).reshape(-1, 3)) * 65535).astype(np.uint16))
        key = np.concatenate([x.astype(np.int64) for x in a], 1); _, first, idx = np.unique(key, axis=0, return_index=True, return_inverse=True); idx = idx.reshape(-1, 3); ok = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2]); idx = idx[ok]
        if len(first) > 65535: raise SystemExit('забагато точок')
        full = part if part.startswith('mod.') else f'{name}.{part}'; out[full] = (dict(gun=name, v=len(first), t=len(idx), tex=bool(tex)), [x[first] for x in a] + [idx.astype(np.uint16)]); print('  ', full, len(idx), 'т', np.round(q.min(0), 3).tolist(), np.round(q.max(0), 3).tolist())
    return out


def write(parts, path):
    head, blob = {}, b''
    for k, (m, arr) in parts.items():
        m['at'] = len(blob); head[k] = m
        for a in arr: r = a.tobytes(); blob += r + b'\0' * (-len(r) % 4)
    h = json.dumps(dict(scale=20000, parts=head), separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(path, 'wb').write(struct.pack('<I', len(h)) + h + blob)


if __name__ == '__main__':
    src, only = sys.argv[1], sys.argv[2:]; os.makedirs(OUT, exist_ok=True); path = f'{OUT}/guns.bin'; old = {}
    if os.path.exists(path): # чого не названо, те лишається з готового файла
        raw = open(path, 'rb').read(); n = struct.unpack_from('<I', raw)[0]; J = json.loads(raw[4:4 + n])
        for k, m in J['parts'].items():
            o, l = 4 + n + m['at'], []
            for T, c in [(np.int16, m['v'] * 3), (np.int8, m['v'] * 3), (np.uint16, m['v'] * 2)] + ([] if m['tex'] else [(np.uint16, m['v'] * 3)]) + [(np.uint16, m['t'] * 3)]: a = np.frombuffer(raw, T, c, o); l.append(a); o += (a.nbytes + 3) // 4 * 4
            old[k] = (m, l)
    for name in only or SPEC:
        if not os.path.exists(f'{src}/{name}.glb'): print('немає', name); continue
        print(name); old = {k: v for k, v in old.items() if v[0]['gun'] != name}; old.update(bake(name, f'{src}/{name}.glb'))
    write(old, path); print('разом', os.path.getsize(path) // 1024, 'КБ')
