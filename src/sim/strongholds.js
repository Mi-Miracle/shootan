import { ZONE_BLOCKS } from './blocks.js';
import { SQUADS } from './people.js';

/*
 * Великі бази фракцій: огорожа з брамою, штаб (корпус lodge з bases.js), подвір'я з прапором, дошкою й спільною скринею (b.vault), вежі й споруди на вдачу кожної.
 * Місце бази це x, z у SQUADS, поворот seat (куди дивиться брама: 0 південь, 1 схід, 2 північ, 3 захід); old у SQUADS: де табір був раніше, його тримаються господарства й бункер, щоб решта мапи не зсунулася.
 * Усе стоїть на одному рівному уступі: підйом рахує лише подвір'я (outpost), решта має opt.yard і бере висоту від нього. Габарити моделей у src/client/faction3d.js.
 * seats: чиї це місця (номер людини в загоні): 0 ватажок у кабінеті, 1 комірник за столом, 2 і 3 вартові біля брами. Саджає settleIn у people.js.
 */
export const FORT = { w: 25, d: 23, gate: 7, panel: 2.5 };
const TURN = [0, 1, 0, -1], SIDE = ['s', 'e', 'n', 'w'];
const HOLLOW = { slim: true };

/** Подвір'я. Локально: штаб ззаду (-z), брама спереду (+z). */
ZONE_BLOCKS.outpost = (b, rng, { side, warm = true }, g) => {
  Object.assign(b.b, { w: 9, d: 5, h: 2, ...HOLLOW }); const low = (x, z) => g(x, z) - 0.02, at = (x, z) => { const [u, v] = b.rotXZ(x, z); return { x: u, z: v }; }, G = FORT.gate / 2;
  b.prop(`fflag:${side}`, 5.2, -3.4, 0, [0.16, 6.4, 0.16], low(5.2, -3.4)); b.prop(`fboard:${side}`, 7.4, -6.3, 0, [1.9, 2, 0.14], low(7.4, -6.3)); b.prop(`fvault:${side}`, -7.4, -6.2, 0, [1.5, 0.82, 0.8], low(-7.4, -6.2));
  b.prop('bench', 7.4, -4.6, 0, [1.5, 0.45, 0.45], low(7.4, -4.6)); for (const s of [-1, 1]) { b.prop('sandbags', s * (G + 2), FORT.d + 2.2, 0, [2.6, 0.95, 0.6], low(s * (G + 2), FORT.d + 2.2)); b.prop(`fbanner:${side}`, s * (G + 0.5), FORT.d + 0.1, 0, [0.3, 4.6, 0.3], low(s * (G + 0.5), FORT.d)); }
  if (warm) { const x = -5, z = 5; b.b.home = 'camp'; b.b.hearth = at(x, z); for (const [u, v, q] of [[0, 1.9, 0], [1.9, 0, 1], [-1.9, 0.2, 1]]) b.prop('logseat', x + u, z + v, q, null, low(x + u, z + v)); }
  const yaw = (q) => { const a = (b.b.rot + q) % 4; return Math.atan2(-TURN[a], -TURN[(a + 1) % 4]); };
  b.b.vault = { side, ...at(-7.4, -6.2), y: low(-7.4, -6.2) }; b.b.seats = [2, 3].map((no) => { const x = no === 2 ? -G - 2 : G + 2, z = FORT.d + 1.1; return { no, ...at(x, z), y: g(x, z), yaw: yaw(0) }; });
};
/** Огорожа, якої немає серед парканів: частокіл (log), іржаві листи (scrap), білі щити на рамах (steel). Уздовж x, зовні +z. */
ZONE_BLOCKS.rampart = (b, rng, { len, kind }, g) => {
  Object.assign(b.b, { w: len, d: 0.5, h: 2.8, ...HOLLOW }); const n = Math.max(1, Math.round(len / FORT.panel)), w = len / n;
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * w - len / 2, y = g(x, 0) - 0.15; b.prop(`rampart:${kind}:${Math.abs(Math.round(b.b.x + b.b.z + i)) % 3}:${w.toFixed(2)}`, x, 0, 0, null, y); const o = b.box(x, y - 0.4, 0, w, 3, 0.2, 'hidden'); o.stuff = kind === 'log' ? 'wood' : 'metal'; }
};

const row = (...l) => l, HUT = { mat: 'wood', roof: 'roofR' };
/** Розкладка за ключем табору: wall огорожа, hq штаб, add решта [вид, x, z, поворот, [ширина, глибина], opt, висота], props дрібні речі [вид, x, z, поворот, радіус, висота]. */
export const FORTS = {
  atp: { wall: 'scrap', hq: { mat: 'brick', roof: 'rust', sign: 'БАР «ДРУГА СПРОБА»', front: row('bar', 'general:1', 'entry', 'office:0', 'medic'), back: row('dorm', 'mess', 'store', 'dorm', 'post') },
    add: [['containers', -17.5, 14, 0, [12.3, 9], { n: 3 }, 5.4], ['shedroof', 17, 15, 1, [12, 8], { w: 12 }, 4.4], ['watchtower', 21, -19.5, 0, [3, 3]], ['watertower', -21, -18, 0, [3.4, 3.4], {}, 14], ['buswreck', 20.5, -6, 0, [2.7, 9.2], { kind: 1 }], ['tentbig', -19.5, -6, 0, [6, 9]]], props: [['barrel', 11, 3, 0, 0.3, 0.9], ['barrel', 11.7, 3.4, 0, 0.3, 0.9], ['tyres', 11, 19, 0, 0.4, 0.9], ['crate', -10.5, 8.5, 0.3, 0.7, 1]] },
  pozh: { wall: 'concrete', hq: { mat: 'brick', roof: 'roofR', sign: 'ШТАБ ЛІКВІДАЦІЇ', front: row('medic', 'general:1', 'entry', 'office:0', 'radio'), back: row('dorm', 'dorm', 'store', 'mess', 'post') },
    add: [['hangar', -17, 9, 0, [12, 18]], ['tank', 19, 16, 0, [7.4, 7.4], { r: 3.2, h: 4 }, 5], ['tank', 19, 7.5, 0, [7.4, 7.4], { r: 3.2, h: 4 }, 5], ['mast', 20.5, -19, 0, [3, 3], {}, 30], ['watchtower', -21, -19.5, 0, [3, 3]], ['tentbig', 20, -7, 0, [6, 9]]], props: [['streetlamp', 9, 13, 0, 0.12, 6], ['barrel', 13, 2, 0, 0.3, 0.9], ['barrel', 13.7, 2.3, 0, 0.3, 0.9], ['barrel', 13.2, 2.9, 0, 0.3, 0.9], ['crate', -8, 15, 0.2, 0.7, 1]] },
  chb2: { wall: 'steel', hq: { mat: 'freshW', roof: 'tar', clean: true, sign: 'ІНСТИТУТ РОЗЛОМІВ', front: row('sci:1', 'lab', 'entry', 'office:0', 'radio'), back: row('lab', 'cage', 'medic', 'lab', 'dorm') },
    add: [['geodome', -12.5, 7, 0, [20, 26], {}, 9.4], ['module', 19, 18, 3, [7, 3.6]], ['module', 19, 9.5, 3, [7, 3.6]], ['module', 19, 1, 3, [7, 3.6]], ['mast', 21, -19, 0, [3, 3], {}, 30], ['watchtower', -21, -19.5, 0, [3, 3]]], cold: true, props: [['solar', 21, -12, 0, 0.5, 1.6], ['satdish', -20.5, -13, 0.6, 0.9, 2.6], ['streetlamp', 9.5, 12, 0, 0.12, 6], ['crate', 13.5, 14, 0.2, 0.7, 1]] },
  sklad: { wall: 'concrete', hq: { mat: 'freshG', roof: 'tar', clean: true, sign: 'КОМЕНДАТУРА', front: row('arms:1', 'post', 'entry', 'office:0', 'radio'), back: row('dorm', 'dorm', 'store', 'mess', 'medic') },
    add: [['pillbox', -11, 18.5, 0, [5, 5]], ['pillbox', 11, 18.5, 0, [5, 5]], ['watchtower', -21.5, 19.5, 0, [3, 3]], ['watchtower', 21.5, 19.5, 0, [3, 3]], ['watchtower', -21.5, -19.5, 0, [3, 3]], ['watchtower', 21.5, -19.5, 0, [3, 3]], ['hangar', -17, 4, 0, [12, 18]], ['tentbig', 19.5, 9, 0, [6, 9]], ['tentbig', 12.5, 6, 0, [6, 9]], ['mast', 20.5, -3, 0, [3, 3], {}, 30]], props: [['flagpole', 9.2, -2, 0, 0.1, 8], ['crate', -8, 12, 0, 0.7, 1], ['crate', -8.1, 13.3, 0.1, 0.7, 1]] },
  misia: { wall: 'steel', hq: { mat: 'freshW', roof: 'roofB', clean: true, sign: 'ГУМАНІТАРНА МІСІЯ', front: row('general:1', 'medic', 'entry', 'office:0', 'bar'), back: row('dorm', 'store', 'lab', 'radio', 'post') },
    add: [['containers', -17, 15, 0, [12.3, 9], { n: 3 }, 5.4], ['module', 18.5, 18.5, 2, [7, 3.6]], ['module', 18.5, 13, 2, [7, 3.6]], ['module', 18.5, 7.5, 2, [7, 3.6]], ['module', 18.5, 2, 2, [7, 3.6]], ['mast', -20.5, -19, 0, [3, 3], {}, 30], ['watchtower', 21, -19.5, 0, [3, 3]], ['tentbig', -19.5, 3, 0, [6, 9]]], cold: true, props: [['solar', 21, -12, 0, 0.5, 1.6], ['satdish', -20.5, -11, 0.6, 0.9, 2.6], ['streetlamp', -9, 10, 0, 0.12, 6], ['streetlamp', 9.5, 14, 0, 0.12, 6]] },
  cherevach: { wall: 'wood', hq: { mat: 'wood', roof: 'roofG', sign: 'ГРОМАДА', front: row('bar', 'general:1', 'entry', 'office:0', 'mess'), back: row('dorm', 'store', 'medic', 'dorm', 'store') },
    add: [['barn', -18, 12, 0, [9, 14], HUT], ['house', 18, 17, 2, [8, 6], HUT], ['house', 18, 7, 2, [8, 6], HUT], ['shed', 21, -8, 0, [3.6, 3.6], HUT], ['shed', 21, -14, 0, [3.6, 3.6], HUT], ['garden', -20, -8, 0, [6, 10]]], props: [['hayroll', -11.5, 18, 0.4, 0.8, 1.4], ['hayroll', -10, 15.8, 1.2, 0.8, 1.4], ['woodpile', 11.5, 4, 0, 0.6, 1], ['woodpile', 11.5, 19, 1.5, 0.6, 1]] },
  lisny: { wall: 'log', hq: { mat: 'wood', roof: 'roofG', sign: 'КУРІНЬ', front: row('arms:1', 'mess', 'entry', 'office:0', 'dorm'), back: row('dorm', 'store', 'post', 'medic', 'dorm') },
    add: [['watchtower', -21.5, 19.5, 0, [3, 3]], ['watchtower', 21.5, 19.5, 0, [3, 3]], ['watchtower', 21.5, -19.5, 0, [3, 3]], ['tentbig', -19.5, 9, 0, [6, 9]], ['tentbig', -19.5, -3, 0, [6, 9]], ['shedroof', 18, 7, 1, [14, 8], { w: 14 }, 4.4], ['shed', -20.5, -18.5, 0, [3.6, 3.6], HUT]], props: [['woodpile', 11, 18, 0, 0.6, 1], ['woodpile', -12, 15, 1.5, 0.6, 1], ['barrel', 11.5, -1, 0, 0.3, 0.9], ['crate', -12, 1, 0.3, 0.7, 1]] },
  darkv: { wall: 'scrap', hq: { mat: 'rust', roof: 'rust', sign: 'ГНІЗДО', front: row('bar', 'general:1', 'entry', 'office:0', 'mess'), back: row('dorm', 'store', 'dorm', 'store', 'post') },
    add: [['containers', -17, 15, 0, [12.3, 9], { n: 3 }, 5.4], ['buswreck', -20.5, 2, 0, [2.7, 9.2], { kind: 0 }], ['buswreck', 20.5, 14, 0, [2.7, 9.2], { kind: 1 }], ['truck', 16, 13, 0, [2.6, 7.2], { kind: 1 }], ['watchtower', 21, -19.5, 0, [3, 3]], ['watchtower', -21, -19.5, 0, [3, 3]], ['shedroof', 20, -1, 1, [12, 8], { w: 12 }, 4.4]], props: [['tyres', -9, 17, 0.4, 0.4, 0.9], ['tyres', 10, 18, 0, 0.4, 0.9], ['barrel', -12, 7, 0, 0.3, 0.9], ['barrel', 9, 9, 0, 0.3, 0.9], ['dumpster', 11, 19, 0, 0.8, 1.3]] },
};
/** Дід вирощує городину просто на подвір'ї: грядки без врожаю, самий вигляд. */
ZONE_BLOCKS.garden = (b, rng, opt, g) => { Object.assign(b.b, { w: 6, d: 10, h: 0.4, ...HOLLOW }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = s * 1.5, z = -3.6 + i * 2.4; b.box(x, g(x, z) - 0.2, z, 2.4, 0.38, 1.1, 'dirt'); } };

/** Ставить усі бази. Викликати після решти плану. */
export function placeStrongholds({ add, ring, prop }) {
  for (const s of SQUADS) {
    const F = FORTS[s.key]; if (!F) continue; const q = s.seat, at = (x, z) => [[x, z], [z, -x], [-x, -z], [-z, x]][q].map((v, i) => v + (i ? s.z : s.x)), more = { since: 6, yard: [s.x, s.z] }, [W, D] = q % 2 ? [FORT.d, FORT.w] : [FORT.w, FORT.d];
    const put = (type, x, z, rot, size, opt = {}, h = 4) => add(type, ...at(x, z), (rot + q) % 4, size, { ...opt, ...more }, { force: true, h });
    add('outpost', s.x, s.z, q, [FORT.w * 2 + 6, FORT.d * 2 + 6], { key: s.key, side: s.side, since: 6, warm: !F.cold }, { force: true, h: 2 });
    put('lodge', 0, -13.5, 0, [30.5, 13.2], { ...F.hq, fort: s.key }, 4); for (const [type, x, z, rot, size, opt, h] of F.add) put(type, x, z, rot, size, opt, h);
    const own = ['concrete', 'wood'].includes(F.wall); ring(s.x, s.z, W, D, [[SIDE[q], 0, FORT.gate]], F.wall === 'wood' ? 1.4 : 2.6, own ? F.wall : null);
    if (!own) for (const [x, z, rot, len] of [[0, -FORT.d, 2, FORT.w * 2], [-FORT.w, 0, 3, FORT.d * 2], [FORT.w, 0, 1, FORT.d * 2], ...[-1, 1].map((k) => [k * (FORT.w + FORT.gate / 2) / 2, FORT.d, 0, FORT.w - FORT.gate / 2])]) put('rampart', x, z, rot, [len, 0.5], { len, kind: F.wall }, 3);
    for (const [type, x, z, rot, r, h] of F.props) { const [X, Z] = at(x, z); prop(type, X, Z, rot + q * Math.PI / 2, r, h, true); }
  }
}

/** Ділянки, на яких номери речей зсунулися в збереженнях до великих баз (dug < 6): сама база, місце старого подвір'я і все, що стало туди з фракціями. */
export function fortCells(map) {
  const out = new Set(); for (const s of SQUADS) if (s.old) { for (let u = -80; u <= 80; u += 40) for (let v = -80; v <= 80; v += 40) { out.add(map.index(s.old[0] + u, s.old[1] + v)); if (Math.abs(u) < 41 && Math.abs(v) < 41) out.add(map.index(s.x + u * 0.7, s.z + v * 0.7)); } }
  for (const s of map.plan.structs) if (s.opt?.since >= 5) out.add(map.index(s.x, s.z)); return out;
}
/** Те, що в старому збереженні стояло на місці нової бази, опиняється перед її брамою. */
export function clearForts(world) {
  const l = [...world.vehicles, ...(world.rides ?? []), ...world.players.values()]; for (const s of SQUADS) { if (!s.old) continue; const [W, D] = s.seat % 2 ? [FORT.d, FORT.w] : [FORT.w, FORT.d], [u, v] = [[0, 1], [1, 0], [0, -1], [-1, 0]][s.seat]; let n = 0;
    for (const o of l) { if (Math.abs(o.x - s.x) > W + 3 || Math.abs(o.z - s.z) > D + 3) continue; const a = 34 + Math.floor(n / 5) * 7, k = (n % 5 - 2) * 5; n++; o.x = s.x + u * a + v * k; o.z = s.z + v * a + u * k; o.y = world.map.terrain.height(o.x, o.z) + 0.1; } }
}
