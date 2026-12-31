import { ITEMS } from '../sim/items.js';

/*
 * Записи звуків із public/sounds (звідки: LICENSE.txt там само, збирає tools/sounds/bake.py). Доки файл не завантажився або його немає, audio.js грає звук, складений кодом.
 * SHOTS: зброя → [запис, гучність, швидкість: менше 1 нижчий і довший голос]. Нова зброя без рядка бере запис за набоєм (AMMO).
 */
export const FILES = {
  ak: 3, carbine: 2, rifle: 3, sniper: 2, sks: 3, smg: 3, ppsh: 3, pistol: 3, light: 2, heavy: 2, revolver: 2, small: 2, shotgun: 2, pump: 2, sawn: 2, far_auto: 2, far_rifle: 2, far_pistol: 2, far_shotgun: 2,
  mag_out: 0, mag_in: 0, bolt: 0, slide: 0, rack: 0, door_open: 0, door_shut: 0, starter: 0, petrol: 'wav', diesel: 'wav', skid: 'wav',
}; // число: скільки варіантів, 0: один файл
export const SHOTS = {
  pistol: ['light', 0.6, 1], tt: ['ppsh', 0.66, 0.96], hawk: ['heavy', 0.95, 0.8], deagle: ['heavy', 1, 0.9], aps: ['light', 0.6, 1.08], glock: ['pistol', 0.62, 1], glock20: ['pistol', 0.68, 0.92], colt: ['revolver', 0.66, 0.92], fiveseven: ['pistol', 0.6, 1.18], tec9: ['smg', 0.58, 1.04],
  mp5: ['smg', 0.6, 1.06], integral: ['smg', 0.56, 1.14], p90: ['ppsh', 0.6, 1.12], vector: ['smg', 0.62, 0.92], mp40: ['smg', 0.6, 0.96], thompson: ['ppsh', 0.66, 0.88], mac10: ['smg', 0.62, 1.02],
  shotgun: ['shotgun', 0.95, 1], sawnoff: ['sawn', 1, 1.05], pump: ['pump', 0.95, 1], aa12: ['shotgun', 0.95, 1.08], win1200: ['pump', 0.95, 0.94], mossberg: ['pump', 0.95, 1.03], m1014: ['shotgun', 0.95, 1.04], spas: ['pump', 1, 0.9], striker: ['shotgun', 1, 0.94], saiga: ['pump', 0.95, 1.06],
  ak: ['carbine', 0.78, 1.04], aksu: ['carbine', 0.85, 1.14], ak12: ['carbine', 0.78, 0.99], akm: ['ak', 0.86, 1], ak47: ['ak', 0.88, 0.95], vss: ['sks', 0.5, 0.8], m4: ['carbine', 0.8, 1.1], hk416: ['carbine', 0.8, 1.06], mk18: ['carbine', 0.88, 1.18], m416: ['carbine', 0.84, 0.96], g36: ['carbine', 0.78, 1.08], scar: ['sks', 0.92, 0.94], fort221: ['carbine', 0.76, 1.12], aug: ['carbine', 0.77, 1.09],
  pkm: ['rifle', 0.95, 1.05], m240: ['rifle', 0.92, 1.1], browning: ['rifle', 0.95, 1.0], dp28: ['rifle', 0.92, 0.97], mg4: ['carbine', 0.84, 1.0], bren: ['sks', 0.94, 0.88],
  rifle: ['rifle', 1, 1], sks: ['sks', 0.88, 1], svd: ['sniper', 1, 1], tur: ['sniper', 0.95, 1.06], lynx: ['sniper', 0.94, 1.1], m14: ['sks', 0.94, 0.92], m700: ['sniper', 1, 0.94], step: ['ak', 0.9, 0.94], berkut: ['rifle', 1.25, 0.72], alligator: ['rifle', 1.35, 0.62], ubshot: ['pump', 0.92, 1.08],
};
const AMMO = { ammo9: ['pistol', 0.62, 1], ammo919: ['pistol', 0.62, 1], ammo45: ['revolver', 0.66, 0.92], ammo10: ['pistol', 0.68, 0.92], ammo57: ['pistol', 0.6, 1.18], ammo357: ['heavy', 0.95, 0.8], ammo50ae: ['heavy', 1, 0.9], ammo25: ['ppsh', 0.62, 1], ammo39: ['ak', 0.86, 1], ammo545: ['carbine', 0.8, 1], ammo556: ['carbine', 0.8, 1.1], ammo308: ['sniper', 0.94, 1.08], ammo762: ['rifle', 1, 1], ammo939: ['sks', 0.55, 0.84], ammo12: ['shotgun', 0.95, 1], ammo127: ['rifle', 1.25, 0.72], ammo145: ['rifle', 1.35, 0.62] };
/** Запис для зброї або null: арбалет, гранатомет і ракетниця мають свій звук у коді. */
export const shotOf = (item) => SHOTS[item] ?? AMMO[ITEMS[item]?.ammo] ?? null;
/** Здалеку чути інший запис: без тріску, з відлунням. */
export const farOf = (n) => ({ shotgun: 'far_shotgun', pump: 'far_shotgun', sawn: 'far_shotgun', rifle: 'far_rifle', sniper: 'far_rifle', ak: 'far_auto', carbine: 'far_auto', sks: 'far_auto' }[n] ?? 'far_pistol');
export const FAR = 70;

const names = (n) => (FILES[n] === 'wav' ? [[n, `${n}.wav`]] : FILES[n] ? Array.from({ length: FILES[n] }, (_, i) => [`${n}${i}`, `${n}${i}.mp3`]) : [[n, `${n}.mp3`]]);
export class Samples {
  constructor(base = `${import.meta.env?.BASE_URL ?? '/'}sounds/`) { this.base = base; this.buf = {}; this.last = {}; }
  /** Завантажує все потроху: спершу постріли, решта слідом. */
  async load(ctx) {
    if (this.busy) return; this.busy = true; const list = Object.keys(FILES).flatMap(names); const next = async () => { while (list.length) { const [k, f] = list.shift(); try { const r = await fetch(this.base + f); if (r.ok) this.buf[k] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* лишиться звук із коду */ } } };
    await Promise.all([next(), next(), next(), next()]);
  }
  /** Варіант запису, не той самий, що минулого разу. */
  pick(n) { const m = FILES[n]; if (!(m > 0)) return this.buf[n] ?? null; let i = Math.floor(Math.random() * m); if (i === this.last[n]) i = (i + 1) % m; this.last[n] = i; return this.buf[`${n}${i}`] ?? this.buf[`${n}0`] ?? null; }
}
