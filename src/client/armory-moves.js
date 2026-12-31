/* Числа складу зброї для рук і звуку: окремо від моделей і без імпортів, щоб motions.js, viewmodel.js та audio.js не тягли моделей. */
/** Рух перезарядки: ті самі поля, що в LOADS. down: магазин виймають просто вниз, up: знімають угору. */
const R = (z, y = 0.05, way = 0.08) => ({ at: [0.044, y, z], hand: 'R', way }), LEFT = (z, y, way = 0.07) => ({ at: [-0.034, y, z], hand: 'L', way }), SLIDE = (y) => ({ at: [0, y, 0.036], hand: 'L', way: 0.034, r: 0.014, lock: true }), MAG = (y, z, r = 0.018, o = {}) => ({ at: [0, y, z], r, ...o }), DOWN = { down: true };
const AK = { mag: MAG(-0.115, -0.137, 0.017), rack: { at: [0.043, 0.052, -0.095], hand: 'R', way: 0.085 } }, AR = { mag: MAG(-0.09, -0.105, 0.016), rack: { at: [0, 0.058, 0.114], hand: 'L', way: 0.06, r: 0.01 } }, BOX = (z) => MAG(-0.07, z, 0.042, DOWN), pist = (y, m, z = 0.052) => ({ mag: MAG(m, z, 0.014), rack: SLIDE(y) }), tube = (way = 0.075) => ({ way, port: [0, -0.012, -0.08] });
export const ARMORY_LOADS = {
  // пістолети
  deagle: pist(0.028, -0.13), aps: pist(0.026, -0.125, 0.058), colt: pist(0.026, -0.12), fiveseven: pist(0.028, -0.125), glock20: { mag: MAG(-0.13, 0.055, 0.014), rack: SLIDE(0.028) }, hawk: {}, flaregun: { shells: 1, breech: [0, 0.03, -0.045], fat: 1.4 }, tec9: { mag: MAG(-0.1, -0.096, 0.016, DOWN), rack: LEFT(-0.05, 0.044, 0.06) },
  // пістолети-кулемети
  integral: { mag: MAG(-0.15, 0.033, 0.013, DOWN), rack: { at: [0, 0.055, 0.1], hand: 'L', way: 0.05, r: 0.012 } }, p90: { mag: MAG(0.066, -0.02, 0.018, { up: true }), rack: LEFT(-0.13, 0.03, 0.06) }, vector: { mag: MAG(-0.13, -0.1, 0.017, DOWN), rack: LEFT(-0.15, 0.05, 0.06) }, mp40: { mag: MAG(-0.13, -0.126, 0.016, DOWN), rack: LEFT(-0.04, 0.048) }, thompson: { mag: MAG(-0.12, -0.115, 0.016, DOWN), rack: R(-0.06, 0.044) }, mac10: { mag: MAG(-0.125, 0.03, 0.013), rack: { at: [0, 0.084, -0.06], hand: 'L', way: 0.06, r: 0.012 } },
  // дробовики
  aa12: { mag: MAG(-0.1, -0.11, 0.026), rack: LEFT(-0.2, 0.054) }, win1200: tube(), mossberg: tube(), m1014: tube(0.06), spas: tube(0.06), striker: { way: 0.06, port: [0.03, 0.02, -0.05] },
  // автомати
  ak47: AK, ak12: AK, m4: AR, hk416: AR, mk18: AR, m416: AR, scar: { mag: MAG(-0.08, -0.112), rack: LEFT(-0.16, 0.05) }, g36: { mag: MAG(-0.115, -0.13), rack: { at: [0, 0.07, -0.11], hand: 'L', way: 0.08, r: 0.012 } }, fort221: { mag: MAG(-0.12, 0.18), rack: LEFT(-0.16, 0.05) }, aug: { mag: MAG(-0.12, 0.165), rack: LEFT(-0.15, 0.044) },
  // кулемети
  pkm: { mag: BOX(-0.11), rack: R(-0.06, 0.028) }, m240: { mag: BOX(-0.11), rack: R(-0.02, 0.03) }, browning: { mag: BOX(-0.13), rack: R(-0.05, 0.026) }, mg4: { mag: BOX(-0.105), rack: R(-0.08, 0.03) }, dp28: { mag: MAG(0.066, -0.15, 0.03, { up: true }), rack: R(-0.075, 0.022) }, bren: { mag: MAG(0.15, -0.14, 0.018, { up: true }), rack: R(-0.07, 0.03) },
  // гвинтівки
  alligator: { mag: MAG(-0.08, -0.13, 0.026, DOWN), rack: { at: [0.062, 0.027, 0.03], hand: 'R', way: 0.1 }, slow: true }, berkut: { mag: MAG(-0.07, -0.12, 0.022, DOWN), rack: { at: [0.062, 0.025, 0.03], hand: 'R', way: 0.1 }, slow: true }, tur: { mag: MAG(-0.08, -0.115), rack: R(-0.13, 0.054) }, lynx: { mag: MAG(-0.06, -0.11), rack: R(-0.13) }, m14: { mag: MAG(-0.08, -0.1), rack: R(-0.1) }, m700: { knob: [0.062, 0.025, 0.03], axis: 0.044, way: 0.088, port: [0, 0.08, -0.05] },
  step: { way: 0.8, port: [0.03, 0.036, -0.05], lever: [0, -0.01, -0.02] },
  // важке
  zhban: { shells: 1, breech: [0, 0.034, -0.045], fat: 2 }, rpg: { muzzle: [0, 0.052, -0.36] }, xbow: { mag: MAG(0.09, -0.19, 0.022, { up: true }), rack: { at: [0, 0.055, 0.02], hand: 'R', way: 0.05, r: 0.012 } },
};
/** Кому магазин стоїть у руків'ї: його тягнуть прямо вниз. */
export const GRIPMAG = ['pistol', 'deagle', 'tt', 'aps', 'glock', 'glock20', 'colt', 'fiveseven', 'integral', 'mac10'];
export const ARMORY_GRIPS = { armyknife: { r: 0.0135, R: -0.06 } };
/** Звук пострілу, складений кодом: [тривалість, висота, гучність]. */
export const ARMORY_SHOTS = {
  hawk: [0.5, 3100, 0.85], deagle: [0.52, 2800, 0.9], aps: [0.24, 4000, 0.55], glock20: [0.22, 4100, 0.55], colt: [0.3, 3400, 0.62], fiveseven: [0.2, 4500, 0.58], tec9: [0.2, 4200, 0.52], flaregun: [0.3, 1300, 0.55],
  integral: [0.18, 4000, 0.5], p90: [0.2, 3900, 0.52], vector: [0.2, 3500, 0.52], mp40: [0.24, 3500, 0.55], thompson: [0.27, 3200, 0.6], mac10: [0.18, 4100, 0.52], aa12: [0.5, 2500, 0.95], win1200: [0.52, 2400, 0.95], mossberg: [0.52, 2400, 0.95], m1014: [0.5, 2500, 0.95], spas: [0.52, 2350, 0.95], striker: [0.52, 2300, 0.95],
  ak47: [0.38, 2900, 0.75], ak12: [0.32, 3300, 0.68], m4: [0.3, 3600, 0.68], hk416: [0.3, 3500, 0.68], mk18: [0.32, 3700, 0.74], m416: [0.34, 3400, 0.72], scar: [0.45, 3000, 0.85], g36: [0.3, 3500, 0.68], fort221: [0.3, 3400, 0.66], aug: [0.3, 3450, 0.66],
  pkm: [0.6, 2700, 0.95], m240: [0.55, 2750, 0.92], browning: [0.58, 2650, 0.94], dp28: [0.6, 2600, 0.92], mg4: [0.34, 3200, 0.74], bren: [0.55, 2700, 0.9],
  alligator: [1.3, 2000, 1], berkut: [1.1, 2300, 1], tur: [0.6, 3000, 0.9], lynx: [0.55, 3000, 0.88], m14: [0.55, 2950, 0.88], m700: [0.6, 3000, 0.9], step: [0.42, 2900, 0.8], zhban: [0.24, 900, 0.7], ubgl: [0.24, 950, 0.7], ubshot: [0.48, 2500, 0.92], rpg: [0.9, 1100, 1], xbow: [0.09, 1500, 0.3],
};
/** Скільки глушник чи гальмо додає до ствола. */
export const TIPS = { silencer: 0.145, comp: 0.089, tacsil: 0.26, flashhider: 0.043, brake: 0.073, choke: 0.051 };
