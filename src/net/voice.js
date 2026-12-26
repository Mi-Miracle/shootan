/*
 * Голос між гравцями: мова й маршрути. Без браузера й без Node: клієнт записує і грає (src/client/voice.js), сервер вирішує, хто кого чує.
 * Звук 16 кГц, шматки по 40 мс, стиснуті вчетверо (IMA ADPCM), десь 8 КБ/с на того, хто говорить. Кожен шматок самостійний: загублений нічого не псує.
 * До сервера: [86, прапорці, номер ×2, звук]. Від сервера: [86, звідки, номер ×2, хто ×2, чистота 0..255, чия рація ×2, 0, звук].
 */
import { VOICE } from '../sim/config.js';
import { allItems } from '../sim/inventory.js';
import { freqOf } from '../sim/radio.js';
import { wornStats } from '../sim/wear.js';

export const RATE = 16000, FRAME = 640, MARK = 86, BYTES = 4 + FRAME / 2, UP = 4, DOWN = 10, NEAR = 1, RADIO = 2, OVER = 4;
const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], TURN = [-1, -1, -1, -1, 2, 4, 6, 8];
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Один крок розгортання: спільний для обох боків, інакше вони розійдуться. */
function grow(s, code) { const step = STEPS[s.i]; let d = step >> 3; if (code & 1) d += step >> 2; if (code & 2) d += step >> 1; if (code & 4) d += step; s.v = lim(s.v + (code & 8 ? -d : d), -32768, 32767); s.i = lim(s.i + TURN[code & 7], 0, 88); return s.v; }
/** Стискає FRAME значень -1..1 у bytes з місця at. s: { v, i } стан між шматками. */
export function squeeze(pcm, s, bytes, at) {
  s.v |= 0; s.i |= 0; bytes[at] = s.v & 255; bytes[at + 1] = s.v >> 8 & 255; bytes[at + 2] = s.i; bytes[at + 3] = 0;
  for (let n = 0; n < FRAME; n++) { const x = Math.round(lim(pcm[n] || 0, -1, 1) * 32767), step = STEPS[s.i]; let d = x - s.v, code = 0; if (d < 0) { code = 8; d = -d; } if (d >= step) { code |= 4; d -= step; } if (d >= step >> 1) { code |= 2; d -= step >> 1; } if (d >= step >> 2) code |= 1; grow(s, code); const b = at + 4 + (n >> 1); if (n & 1) bytes[b] |= code << 4; else bytes[b] = code; }
}
export function unfold(bytes, at) { const o = new Float32Array(FRAME), v = bytes[at] | bytes[at + 1] << 8, s = { v: v > 32767 ? v - 65536 : v, i: lim(bytes[at + 2], 0, 88) }; for (let n = 0; n < FRAME; n++) o[n] = grow(s, n & 1 ? bytes[at + 4 + (n >> 1)] >> 4 : bytes[at + 4 + (n >> 1)] & 15) / 32768; return o; }

/** Увімкнена рація з речей: { f, vol, quiet } або null. */
export function radioOn(p) { let r = null; for (const i of allItems(p)) if (i.item === 'radio' && i.on) r = i; return r && { f: freqOf(r), vol: r.vol, quiet: !!wornStats(p).hear }; }
const deep = (world, p) => p.y < world.map.terrain.height(p.x, p.z) - 1.5;
/** Рації чують одна одну лише на тій самій частоті: сусідня не підслухає. */
/** Наскільки чисто одну рацію чути в другій: 0..1. Частота та сама, відстань у межах, земля й заграва глушать. */
export function reach(world, a, fa, b, fb) {
  const d = Math.hypot(a.x - b.x, a.z - b.z); if (Math.abs(fa - fb) > 0.01 || d > VOICE.radio[1]) return 0;
  const k = Math.min(1, (VOICE.radio[1] - d) / (VOICE.radio[1] - VOICE.radio[0])) * (deep(world, a) ? 0.45 : 1) * (deep(world, b) ? 0.45 : 1) * (world.storm?.phase === 'peak' ? 0.3 : 1) * (1 - (world.weather?.rain ?? 0) * 0.1); return k < 0.08 ? 0 : k;
}
/** Кому й як іде голос гравця a: [{ p, how, k, via }]. Поруч чути просто так; далі рацією; а чужу рацію без гарнітури чує й той, хто стоїть біля її власника. */
export function routes(world, a, talk) {
  const out = [], all = [...world.players.values()].filter((q) => q !== a && q.alive), mine = talk ? radioOn(a) : null, sets = mine ? all.map((q) => { const r = radioOn(q); return r && { q, r, k: reach(world, a, mine.f, q, r.f) }; }).filter((s) => s?.k) : [];
  for (const p of all) {
    const d = Math.hypot(p.x - a.x, p.z - a.z), own = sets.find((s) => s.q === p); if (d < (own ? VOICE.near * 0.5 : VOICE.near)) { out.push({ p, how: NEAR, k: 1, via: p }); continue; } if (own) { out.push({ p, how: RADIO, k: own.k, via: p }); continue; }
    const s = sets.filter((q) => !q.r.quiet && Math.hypot(q.q.x - p.x, q.q.z - p.z) < VOICE.over * q.r.vol / 3).sort((x, y) => y.k - x.k)[0]; if (s) out.push({ p, how: OVER, k: s.k, via: s.q });
  } return out;
}
/** Наскільки гучно в шматку говорять, 0..1. */
export function loudness(pcm) { let s = 0; for (let i = 0; i < pcm.length; i += 2) s += pcm[i] * pcm[i]; return Math.min(1, Math.sqrt(s / (pcm.length / 2)) * 5); }
export const numOf = (id) => Number(String(id).replace(/\D/g, '')) || 0;
