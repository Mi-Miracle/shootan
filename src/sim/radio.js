import { KINDS } from './happenings.js';
import { airAt, seasonAt } from './season.js';
import { comingWeather } from './weather.js';
import { advert } from './trade.js';
import { rumour } from './war.js';
import { RIFTS, riftsNear } from './rift.js';
import { RADIO, TIME } from './config.js';
import { buildingAt } from './senses.js';
import { allItems } from './inventory.js';
import { wornStats } from './wear.js';

/*
 * Рація: { on, ch: канал 0..7, mem: частота кожного каналу в десятих МГц, vol: 1..3 }.
 * Канал лише пам'ятає частоту. Станції мовлять на своїх частотах: чотири записано з заводу, решту треба знайти настроюванням або пошуком.
 * Частоту можна набрати й руками, з точністю до 5 кГц (дія set): така розмова нікому не потрапить на пошук.
 * Перший канал порожній: на ньому перемовляються гравці. Чути одне одного можна на будь-якій спільній частоті (src/net/voice.js).
 */
export const STATIONS = {
  weather: { f: 1443, name: 'Метеостанція' }, army: { f: 1451, name: 'Військові' }, stalkers: { f: 1458, name: 'Бродяги (Сталкери)' },
  rescue: { f: 1465, name: 'Рятувальники' }, numbers: { f: 1472, name: 'Числова станція' }, trade: { f: 1446, name: 'Торгова хвиля' },
};
export const TALK = 1440;
const FACTORY = [TALK, 1443, 1451, 1465, 1446, 1454, 1469, 1480];
export const mhz = (f) => (f / 10).toFixed(3).replace(/0{1,2}$/, '').replace('.', ',');
/** Набране руками «145,375» → частота в десятих МГц або null. */
export function dial(text) { const f = Number(String(text).trim().replace(',', '.')) * 10; return Number.isFinite(f) && f >= RADIO.min - 1e-6 && f <= RADIO.max + 1e-6 ? snap(f) : null; }
const snap = (f) => Math.round(Math.round(f / RADIO.step) * RADIO.step * 100) / 100;
/** Рація з усіма полями: стара або щойно знайдена їх ще не має. */
export function tune(r) { r.mem ??= [...FACTORY]; r.ch ??= 0; r.vol ??= 2; return r; }
export const freqOf = (r) => tune(r).mem[r.ch];
/** Що чути на частоті: { id, k }, k: чистота 0..1. На сусідній поділці станцію чути крізь шум. */
export function signal(world, p, f) {
  const hit = Object.entries(STATIONS).map(([id, s]) => [id, Math.abs(s.f - f)]).sort((a, b) => a[1] - b[1])[0]; if (hit[1] > 1.001) return { id: null, k: 0 };
  const deep = p.y < world.map.terrain.height(p.x, p.z) - 1.5; // бункер: сюди майже не доходить
  return { id: hit[0], k: (hit[1] > 0.3 ? 0.45 : 1) * (deep ? 0.3 : buildingAt(world, p.x, p.z, p.y) ? 0.9 : 1) * (1 - world.weather.rain * 0.12) };
}

const SIDES = ['на північ', 'на північний схід', 'на схід', 'на південний схід', 'на південь', 'на південний захід', 'на захід', 'на північний захід'];
export const sideOf = (dx, dz) => SIDES[Math.round((Math.atan2(dx, -dz) / (Math.PI * 2) + 1) * 8) % 8];
const far = (d) => (d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} км` : `${Math.max(50, Math.round(d / 50) * 50)} м`);
const by = (l, p) => l.map((q) => [q, Math.hypot(q.x - p.x, q.z - p.z)]).sort((a, b) => a[1] - b[1]);
const where = (q, p, d) => `${sideOf(q.x - p.x, q.z - p.z)}, ${far(d)}`;
const SOON = { rain: 'дощ', thunder: 'гроза', fog: 'туман', wind: 'сильний вітер', blizzard: 'хуртовина' };
/** Текст передачі станції id. */
export function broadcast(world, p, id = 'weather') {
  const w = world.weather, places = by(world.map.places.filter((q) => q.name), p).filter(([q, d]) => d > q.r);
  const S = world.storm; if (id === 'weather' && S.phase === 'warn') return `Увага, заграва. За ${Math.max(10, Math.round(S.t / 10) * 10)} секунд усім під дах`; if (id === 'weather' && S.phase === 'peak') return 'Не виходьте надвір. Не дивіться на небо';
  if (id === 'weather' && S.t < 300) return 'Прилади сходять з розуму: найближчим часом буде заграва';
  const P = comingWeather(world), ahead = (t) => Math.max(1, Math.round(t - world.time));
  if (id === 'weather') return `${w.kind === 'thunder' && w.fall > 0.2 ? 'Гроза, тримайтеся далі від високих дерев' : w.kind === 'blizzard' ? 'Хуртовина, видимість майже нульова' : (w.fog ?? 0) > 0.3 ? 'Густий туман' : (w.snowing ?? 0) > 0.1 ? 'Іде сніг' : w.kind === 'wind' ? 'Сильний вітер' : w.to > w.rain + 0.1 ? 'Дощ сильнішає' : w.rain > 0.1 ? `Дощ ущухне десь за ${ahead(P?.at <= world.time ? P.till : world.time + w.next / TIME.secondsPerHour)} год` : P && P.at > world.time && P.at - world.time < 8 ? `Поки ясно, десь за ${ahead(P.at)} год ${P.kind === 'rain' && seasonAt(world).temp < 0 ? 'сніг' : SOON[P.kind]}` : 'Ясно, змін не чекаємо'}. Повітря ${Math.round(airAt(world))}°${(w.snow ?? 0) > 0.3 ? '. Дороги засніжені' : ''}${(w.mud ?? 0) > 0.35 ? '. Ґрунтові дороги розкисли' : (w.film ?? 0) > 0.3 ? '. Асфальт слизький' : ''}`;
  if (id === 'army') {
    const ev = by(world.happen.list.filter((e) => KINDS[e.kind].radio && world.time - e.born < 4), p).find(([, d]) => d < 1500); if (ev) { if (!ev[0].heard.includes(p.id)) ev[0].heard.push(p.id); return `${KINDS[ev[0].kind].radio}: ${where(ev[0], p, ev[1])}`; }
    const live = world.zombies.filter((z) => z.state !== 'dead' && !z.side), horde = by(live.filter((z) => z.pack), p).find(([, d]) => d < 450);
    if (horde) return `Усім постам: орда ${where(horde[0], p, horde[1])}. Не наближатися`; const n = live.filter((z) => Math.hypot(z.x - p.x, z.z - p.z) < 150).length;
    return n ? `У вашому квадраті заражених: ${n < 5 ? 'кілька' : n < 12 ? 'до десятка' : 'багато'}. Будьте на зв'язку` : 'Квадрат чистий. Продовжуємо спостереження';
  }
  if (id === 'stalkers') { const heard = world.rng.chance(0.6) && rumour(world, p); if (heard) return heard; if (!places.length) return 'Хтось мовчки дихає в мікрофон'; const [q, d] = world.rng.pick(places.slice(0, 4)); return `${world.rng.pick(['Бачив там людей', 'Кажуть, ще не все винесли', 'Уночі туди не ходи', 'Там можна перечекати'])}: ${q.name}, ${where(q, p, d)}`; }
  if (id === 'trade') { const a = advert(world, p); if (!a) return 'Сьогодні торгу немає'; return a.d < a.h.r ? a.text : `${a.h.name}, ${where(a.h, p, a.d)}. ${a.text}`; }
  if (id === 'rescue') {
    const well = by(world.map.wells, p)[0], car = by(world.vehicles.filter((v) => !v.starter && v.driver === null), p)[0], l = [];
    const rift = by(riftsNear(world, p.x, p.z, 260), p)[0]; if (rift) l.push(`Обережно, ${RIFTS[rift[0].kind].name.toLowerCase()} ${where(rift[0], p, rift[1])}`); if (well) l.push(`Чиста вода: криниця ${where(well[0], p, well[1])}`); if (car) l.push(`Покинуте авто ${where(car[0], p, car[1])}`); return l.length ? world.rng.pick(l) : 'Тримайтеся, допомога в дорозі';
  }
  if (id === 'numbers') { // азимут і відстань до місця, де лишилася зброя
    const q = by(world.map.places.filter((o) => ['military', 'army', 'checkpoint', 'duga', 'lab', 'camp'].includes(o.kind)), p).find(([o, d]) => d > o.r); if (!q) return 'Нуль, нуль, нуль. Кінець передачі';
    const a = Math.round((Math.atan2(q[0].x - p.x, -(q[0].z - p.z)) / Math.PI * 180 + 360) % 360); return `Увага. Азимут ${String(a).padStart(3, '0').split('').join('-')}. Дистанція ${String(Math.round(q[1] / 100)).padStart(2, '0').split('').join('-')}. Повторюю`;
  }
  return 'Шипіння';
}
/** Погано чути: частина слів губиться в шумі. */
export const garble = (rng, text, k) => (k > 0.7 ? text : text.split(' ').map((s) => (rng.next() < 0.75 - k * 0.8 ? '…' : s)).join(' ').replace(/(… ?)+/g, '… ').trim());

const hear = (world, p, r, id, name, text, k) => {
  const quiet = !!wornStats(p).hear, loud = quiet ? 0 : [2, 6, 12][r.vol - 1], f = freqOf(r); world.emit({ type: 'radio', player: p.id, id, f, name: k > 0.7 ? name : '', text, k, vol: r.vol }); if (loud) world.noise(p.x, p.z, loud, p);
  p.log = [{ t: world.time, f, text, name: k > 0.7 ? name : '' }, ...(p.log ?? []).filter((q) => q.text !== text)].slice(0, RADIO.log);
};
/** Сигнал лиха: б'є на всіх частотах одразу, тож чує кожна ввімкнена рація. Під землею й під загравою крізь шум. */
export function sos(world, text) {
  for (const p of world.players.values()) { if (!p.alive) continue; let r = null; for (const i of allItems(p)) if (i.on && i.item === 'radio') r = i; if (!r) continue; tune(r); const k = (p.y < world.map.terrain.height(p.x, p.z) - 1.5 ? 0.55 : 1) * (world.storm.phase === 'peak' ? 0.75 : 1); p.radioIn = Math.max(p.radioIn ?? 0, 9); hear(world, p, r, 'sos', 'Усім, усім', garble(world.rng, text, k), k); }
}

/** Щомиті: увімкнена рація на робочій частоті говорить, а на порожній шипить. Шум чують і зомбі. */
export function stepRadio(world, p, dt, r) {
  if (!r) { p.radioIn = 4; p.air = null; return; }
  const f = freqOf(r), s = signal(world, p, f), quiet = !!wornStats(p).hear; p.air = { f, id: s.id, k: s.k, vol: r.vol, quiet };
  if ((p.radioIn = (p.radioIn ?? 4) - dt) > 0) return;
  if (!s.id) { p.radioIn = 6; return; } // порожній ефір шумодав глушить: рацію можна тримати ввімкненою
  p.radioIn = world.rng.range(...RADIO.pause); hear(world, p, r, s.id, STATIONS[s.id].name, garble(world.rng, broadcast(world, p, s.id), s.k), s.k);
}

/** Ручки рації. do: power, ch (n: на скільки каналів), to (n: номер каналу), freq (n: поділок), scan (n: напрямок), vol. */
export function turnRadio(world, p, r, what, n = 1) {
  tune(r); const click = () => world.emit({ type: 'click', player: p.id }); if (what === 'set') { if (typeof n !== 'number' || !(n >= RADIO.min && n <= RADIO.max)) return; r.mem[r.ch] = snap(n); p.radioIn = 1.6; return click(); } n = Math.sign(n) * Math.min(100, Math.abs(Math.round(n) || 0));
  if (what === 'power') { r.on = !r.on; p.radioIn = 2; click(); world.say(p, r.on ? `Рацію ввімкнено: канал ${r.ch + 1}, ${mhz(freqOf(r))} МГц` : 'Рацію вимкнено'); return; }
  if (what === 'vol') { r.vol = r.vol % 3 + 1; click(); return; }
  if (what === 'to') r.ch = Math.max(0, Math.min(7, n)); else if (what === 'ch') r.ch = (r.ch + n + 80) % 8;
  else if (what === 'freq') r.mem[r.ch] = Math.max(RADIO.min, Math.min(RADIO.max, snap(r.mem[r.ch] + n)));
  else if (what === 'scan') { // до наступної станції по колу
    const l = Object.values(STATIONS).map((s) => s.f).sort((a, b) => a - b), f = freqOf(r); r.mem[r.ch] = n < 0 ? l.filter((q) => q < f).at(-1) ?? l.at(-1) : l.find((q) => q > f) ?? l[0]; if (!r.on) r.on = true;
  } else return;
  p.radioIn = 1.6; click();
}
