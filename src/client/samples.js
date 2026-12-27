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
  pistol: ['light', 0.6, 1], mp5: ['smg', 0.6, 1.06], shotgun: ['shotgun', 0.95, 1], rifle: ['rifle', 1, 1], ak: ['carbine', 0.78, 1.04], svd: ['sniper', 1, 1], tt: ['ppsh', 0.66, 0.96], cobalt: ['revolver', 0.68, 1], ppsh: ['ppsh', 0.62, 1.05], aksu: ['carbine', 0.85, 1.14], pump: ['pump', 0.95, 1], akm: ['ak', 0.86, 1], sks: ['sks', 0.88, 1], saiga: ['pump', 0.95, 1.06], uzi: ['smg', 0.62, 0.98], glock: ['pistol', 0.62, 1],
  vss: ['sks', 0.5, 0.8], sawnoff: ['sawn', 1, 1.05], mosincut: ['rifle', 1.05, 1.08], pipegun: ['sawn', 0.95, 0.86], pipeshot: ['sawn', 1, 0.92], borz: ['smg', 0.58, 0.9], dosh: ['rifle', 0.95, 1.05], hrab: ['carbine', 0.8, 0.96], tur: ['sniper', 0.95, 1.06], yastrub: ['carbine', 0.76, 1.08], berkut: ['rifle', 1.25, 0.72], step: ['ak', 0.9, 0.94], buria: ['shotgun', 0.95, 1.08], osa: ['smg', 0.56, 1.14], shershen: ['ppsh', 0.6, 1.12], stryzh: ['pistol', 0.6, 1.08],
  hetman: ['heavy', 0.95, 0.8], pipecarb: ['sks', 0.9, 0.86], mlyn: ['sawn', 0.95, 0.94], quad: ['sawn', 1.05, 0.97], konst545: ['carbine', 0.8, 1], konst39: ['ak', 0.86, 1.03], konst762: ['sniper', 0.95, 1.02], konst939: ['sks', 0.55, 0.84], konst12: ['pump', 0.95, 0.98],
};
const AMMO = { ammo9: ['pistol', 0.62, 1], ammo25: ['ppsh', 0.62, 1], ammo39: ['ak', 0.86, 1], ammo545: ['carbine', 0.8, 1], ammo762: ['rifle', 1, 1], ammo939: ['sks', 0.55, 0.84], ammo12: ['shotgun', 0.95, 1], ammo127: ['rifle', 1.25, 0.72] };
/** Запис для зброї або null: лук, гранатомет і цвяхомет мають свій звук у коді. */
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
