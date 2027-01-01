import { CHB2, DUGA, NPP, PRIPYAT, YANIV } from './geography.js';
import { makeRng } from './rng.js';

/*
 * Авто класу «Топ» рідкісні: кожної моделі в цілій Зоні стоїть одна, і лише в небезпечному місці. Місць на модель п'ять, яке з них справжнє, вирішує сама гра (world.rare: модель → номер місця),
 * тож у кожній новій грі шукати треба заново. Авто служб на КПП і базах сюди не рахуються: вони замкнені. Нове топове авто потребує запису.
 */
const SKLAD = [-2600, 1500], YANTAR = [-8500, -2600], AGRO = [-4600, -300], DARK = [6300, -3200], JUP = [-9700, 2900], ROSTOK = [2700, 1900], at = ([x, z], dx, dz, yaw = 0.4) => [x + dx, z + dz, yaw];
export const RARE_SPOTS = {
  raptor2: [at(DARK, 40, 60), at(JUP, -60, 70, 1.5), at(SKLAD, 50, 60, 0.2), at(PRIPYAT, 60, 40, 1.5), at(DUGA, 100, 110, 1.3)],
  raptor3: [at(JUP, 80, 60, 1.5), at(ROSTOK, 60, 70), at(PRIPYAT, -380, 20, 1.5), at(YANTAR, 50, 50, 0.9), at(CHB2, -110, 60, 1.4)],
  rhino: [at(SKLAD, -50, -50, 1.4), at(CHB2, 60, -60), at(NPP, 120, 190, 1.5), at(YANIV, 60, -50, 1.6), at(PRIPYAT, 60, 560, 0.2)],
  nomad: [at(DUGA, -60, -120, 0.5), at(YANTAR, -50, 40, 1.2), at(AGRO, 50, 60, 0.3), at(DARK, -60, -50, 1.5), at(NPP, 190, -150, 0.8)],
  dune: [at(DUGA, 70, 110, 1.3), at(NPP, -120, 210, 0.6), at(JUP, -90, -70, 0.3), at(ROSTOK, -70, -60, 1.4), at(DARK, 70, -60, 0.7)],
  hybrid: [at(PRIPYAT, -40, 20, 0.3), at(PRIPYAT, 420, -300, 1.5), at(NPP, 60, 180, 1.5), at(CHB2, 150, 20, 1.5), at(AGRO, -60, 40, 0.2)],
  truck: [at(YANIV, -100, 62, 1.6), at(NPP, -190, 150, 1.4), at(JUP, 110, -80, 1.5), at(SKLAD, 70, -60, 0.2), at(DARK, -40, 80, 1.5)],
  chumak: [at(PRIPYAT, -150, 300, 0.3), at(YANTAR, 70, -40, 1.5), at(AGRO, 80, -50, 1.4), at(ROSTOK, 90, -70, 0.2), at(CHB2, -40, 90, 1.2)],
  apc: [at(CHB2, 110, 40, 0.8), at(NPP, 190, 150, 1.5), at(SKLAD, -80, 60, 0.3), at(PRIPYAT, 300, 320, 1.5), at(YANIV, 40, 64, 1.5)],
  apclab: [at(NPP, -190, 170, 0.2), at(YANTAR, -70, -40, 1.5), at(AGRO, -80, -60, 0.9), at(DUGA, -110, 60, 0.9), at(YANIV, 150, -80, 1.5)],
};
/** Яке місце справжнє для кожної моделі в новій грі. */
export const pickRare = (seed) => { const r = makeRng(seed + 211); return Object.fromEntries(Object.entries(RARE_SPOTS).map(([t, l]) => [t, r.int(0, l.length - 1)])); };
/** Чи стоїть тут авто в цій грі: звичайне завжди, топове лише на своєму місці. */
export const standsHere = (world, c) => c.rare === undefined || world.rare[c.type] === c.rare;
/** Збереження до рідкісних авто: що гравець уже бачив, те й лишається, нове ставимо лише тих моделей, яких він ще не зустрів, і лише там, де він не був. */
export function rareFor(world, vehicles, seen) {
  const out = { ...world.rare }; for (const t of Object.keys(out)) {
    if (vehicles.some((v) => v.type === t && !String(v.alarm?.owner ?? '').startsWith('own:'))) { out[t] = -1; continue; }
    const free = world.map.plan.cars.filter((c) => c.type === t && c.rare !== undefined && !seen.has(world.map.index(c.x, c.z))).map((c) => c.rare); out[t] = free.includes(out[t]) ? out[t] : free[0] ?? -1;
  } return out;
}
