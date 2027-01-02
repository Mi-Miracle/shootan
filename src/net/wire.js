/*
 * Мова між сервером і екраном гравця. Без браузера й без Node: її читають обидва боки.
 * Гравець → сервер: { hi, name, token, key } вхід; { i: [перший номер, [рух…]], a: [[номер, дія]], s: крок, який він бачив } рух і дії; { chat }.
 * Сервер → гравець: { welcome } або { no: чому }; знімок { t, ack, me, e: { вид: [[id, зміни, [зниклі поля]]] }, x: { вид: [id] }, w: зміни світу, b: [зламане], ev: [події], who }.
 */
export const PROTO = 53, NET = { every: 3, delay: 7, port: 5180, max: 8, far: 90, reach: { heli: 1400, z: 240, a: 260, v: 420, p: 320, l: 55, b: 40, f: 260, d: 220, o: 260, h: 1e9, e: 1e9, r: 300, t: 900 } };
/** Вид → де він живе у світі. list: масив, map: Map за ключем. */
export const KINDS = { z: ['zombies'], a: ['animals'], v: ['vehicles', 'uid'], f: ['fires'], d: ['beds'], o: ['forts'], h: ['homes'], l: ['loot', 'map'], b: ['boxes', 'map'], p: ['players', 'map'], e: ['happen', 'list'], r: ['rides', 'uid'], t: ['trains', 'uid'] };
export const MOVES = { z: 1, a: 1, v: 1, p: 1 };
/** Що світ шле цілим шматком, щойно воно змінилось: ключ → раз на скільки знімків перевіряти. */
export const WHOLE = { time: 10, post: 1, weather: 5, storm: 5, breach: 1, points: 2, clouds: 2, smokes: 2, blazes: 2, stones: 1, glow: 3, watch: 3, spent: 3, flares: 3, picked: 5, riftTaken: 10, trade: 10, camps: 10, yearAt: 20, labs: 6, yards: 10, wires: 4, doors: 1, mended: 1, rules: 30 };

const FLAGS = ['jump', 'sprint', 'crouch', 'fire', 'ads', 'prone', 'leanL', 'leanR', 'low', 'sink', 'bowF', 'bowB'], fine = (v) => Math.round(v * 1e4) / 1e4;
/** Шостим іде неповний крен: його дає миша в гелікоптері. */
export const packInput = (I) => [fine(I.mx), fine(I.mz), fine(I.yaw), fine(I.pitch), FLAGS.reduce((s, k, i) => s | ((k === 'leanL' ? I.lean < 0 : k === 'leanR' ? I.lean > 0 : k === 'bowF' ? I.bow > 0 : k === 'bowB' ? I.bow < 0 : I[k]) ? 1 << i : 0), 0), ...(I.lean % 1 ? [fine(I.lean)] : [])];
const num = (v, m) => (Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : 0);
export function readInput(a) { const I = { mx: num(a?.[0], 1), mz: num(a?.[1], 1), yaw: num(a?.[2], 1e4), pitch: num(a?.[3], 1.54) }; FLAGS.forEach((k, i) => { I[k] = !!((a?.[4] | 0) >> i & 1); }); I.lean = a?.[5] ? num(a[5], 1) : +I.leanR - +I.leanL; I.bow = +I.bowF - +I.bowB; for (const k of ['leanL', 'leanR', 'bowF', 'bowB']) delete I[k]; return I; }

/** Map і Set у JSON і назад. */
export const wrap = (v) => (v instanceof Map ? { $m: [...v] } : v instanceof Set ? { $s: [...v] } : v);
export const unwrap = (v) => (v?.$m ? new Map(v.$m) : v?.$s ? new Set(v.$s) : v);
