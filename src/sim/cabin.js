import { BATTERY, CABIN } from './config.js';
import { broadcast } from './radio.js';
import { patrol } from './paints.js';
import { hash2 } from './rng.js';
import { agape } from './seats.js';
import { VEHICLES, carTrouble, chargeOf, live, manual, parked, pickGear, rpmOf } from './vehicles.js';

/*
 * Усе, що водій робить за кермом: світло, повороти, сигнал, магнітола, двигун. Дія cabin: { do, n }, лише для того, хто сидить за кермом.
 * v.lights ближнє, v.high дальнє, v.blink: 'L' | 'R' | 'H' (аварійка), v.dome світло в салоні, v.horn сигнал натиснуто, v.cut двигун заглушено, v.km пробіг за гру.
 * v.beacon: блимавки поліцейського авто, 1 лише світло, 2 разом із сиреною (вигляд police у paints.js).
 * v.man: ручна коробка (do: 'gearbox', так каже налаштування водія), v.sel вибрана передача (-1 і -2 задні), Shift вища й Ctrl нижча (do: 'shift', n: 1 або -1). Сама вона не скидається, і задня сама не вмикається, на автоматі теж (так просив власник).
 * W лише газ, S лише гальма: v.brake.
 * v.park ручник (do: 'park', X): false відпущено, інакше тримає; рушаючи з місця, відпускається сам. v.neut нейтраль (do: 'neutral', Z, або між першою та задньою); з неї вертається та сама передача.
 * v.radio: { on, src: звідки грає, st: номер станції Зони, vol: 1..10, tr: з якого запису теки, t0: коли його ввімкнено (world.ticks), mix: зерно мішанки, net: номер справжньої станції }.
 * Музику складає src/client/tunes.js, теку й потоки роздає tools/media.mjs, тут лише хто й на скільки метрів її чує.
 */
export const WAVES = [
  { id: 'news', f: 884, name: 'Вісті Зони' }, { id: 'folk', f: 912, name: 'Поліська хвиля' }, { id: 'synth', f: 956, name: 'Траса 80' },
  { id: 'rock', f: 991, name: 'Бункер рок' }, { id: 'dance', f: 1034, name: 'Дискач' }, { id: 'quiet', f: 1070, name: 'Тихий ефір' },
];
/** Повна магнітола з екраном і Ютубом: лише в класах «Потужний» і «Топ» (так просив власник). Решті лишається те, що можна слухати. */
export const wideDeck = (v) => VEHICLES[v.type].cls >= 3;
export const SOURCES = ['fm', 'tape', 'net', 'tube', 'open'];
/** Черга вільної музики (джерело open): лежить у самій магнітолі, тому грає всім однаково й тоді, коли в авто нікого немає. Назви чужі: на екран лише як текст. */
export function queueOf(list) {
  if (!Array.isArray(list)) return []; return list.filter((q) => q && typeof q.id === 'string' && /^[A-Za-z0-9]{3,16}$/.test(q.id)).slice(0, CABIN.queue).map((q) => ({ id: q.id, name: String(q.name ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 90), len: Math.max(1, Math.min(7200, Math.round(+q.len) || CABIN.track)) }));
}
/** Стан магнітоли; доки її не чіпали, станція залежить від авто. */
export const deckOf = (v) => v.radio ?? { on: false, st: 1 + Math.floor((v.color ?? 0) * 997) % (WAVES.length - 1), vol: 4 };
export const srcOf = (r) => SOURCES[r.src ?? 0] ?? 'fm';
/** Порядок записів: як у теці або перемішаний зерном. */
export function playlist(n, mix) { const l = Array.from({ length: n }, (_, i) => i); return mix ? l.sort((a, b) => hash2(a, 3, mix) - hash2(b, 3, mix) || a - b) : l; }
/** Що з теки грає в мить ticks: { i: номер запису, at: секунда, k: місце в порядку }. Рахує кожен сам, і в усіх виходить те саме. */
export function onTape(r, tracks, ticks) {
  if (!tracks.length) return null; const l = playlist(tracks.length, r.mix), len = (i) => tracks[i].len || CABIN.track, all = l.reduce((s, i) => s + len(i), 0); let k = Math.max(0, l.indexOf(Math.min(r.tr ?? 0, tracks.length - 1))), t = ticks - (r.t0 ?? 0); if (!(t >= 0)) t = Math.max(0, ticks); t %= all;
  while (t >= len(l[k])) { t -= len(l[k]); k = (k + 1) % l.length; } return { i: l[k], at: t, k };
}
/** На скільки метрів чути магнітолу: крізь зачинені вікна менше. */
export const radioRange = (v) => { const r = deckOf(v); return r.on && live(v) ? (CABIN.near + r.vol * CABIN.loud) * (v.open?.win || agape(v) ? 1 : CABIN.shut) : 0; };
/** Чи крутиться двигун. */
export const running = (v) => v.idle > 0 || (v.driver !== null && !v.cut && !carTrouble(v));
/** Передача й оберти 0..1: для стрілки тахометра і для звуку. */
export function revs(v) { if (!running(v)) return { gear: 0, rpm: 0 }; return { gear: v.gear ?? 0, rpm: Math.min(1, Math.max(VEHICLES[v.type].electric ? 0 : 0.13, (v.neut ? 0 : rpmOf(v)) * 0.86) + (v.neut ? Math.abs(v.throttle ?? 0) * 0.62 : Math.abs(v.speed) < 1 ? Math.abs(v.throttle ?? 0) * 0.2 : 0)) }; }
/** Що вибрано важелем: N, R (у ручної коробки R1, R2), D на автоматі або номер передачі. */
export const gearWord = (v) => (v.neut ? 'N' : v.sel < 0 ? manual(v) ? `R${-v.sel}` : 'R' : manual(v) ? `${v.sel ?? 1}` : VEHICLES[v.type].electric || !(v.gear > 0) ? 'D' : `D${v.gear}`);
/** Пробіг на одометрі, км: у кожного авто за плечима своє життя. */
export const odometer = (v) => 21000 + Math.floor((v.color ?? 0) * 260000) + (v.km ?? 0);

const at = (v, more) => ({ x: v.x, y: v.y + 0.9, z: v.z, ...more });
export function cabinAct(world, p, a) {
  // Хто ввімкнув ролик, той і далі ним керує, навіть коли вийшов: наступний ролик має дійти до всіх
  const v = world.carOf(p) ?? (a.do === 'radio' && a.what === 'tube' ? world.vehicles.find((q) => q.uid === a.uid && q.radio?.on && q.radio.by === p.id && srcOf(q.radio) === 'tube') : null); if (!v || (v.driver !== p.id && !['radio', 'dome'].includes(a.do))) return; const say = (t) => world.say(p, t), power = live(v), click = () => world.emit({ type: 'click', player: p.id });
  if (a.do === 'horn') { if (a.n && power && !v.horn) { v.horn = true; v.hornT = CABIN.horn; world.noise(v.x, v.z, CABIN.hornNoise, p); } else if (!a.n && v.horn) v.horn = false; return; }
  if (a.do === 'engine') {
    if (v.cut) { const bad = carTrouble(v); if (bad) return say(bad); v.cut = false; spark(v); world.emit({ type: 'start', ...at(v), kind: v.type }); world.noise(v.x, v.z, 30, p); } else { if (carTrouble(v)) return say(carTrouble(v)); v.cut = true; v.throttle = 0; world.emit({ type: 'stall', ...at(v) }); } return;
  }
  if (a.do === 'park') { v.park = !parked(v); v.settled = false; world.emit({ type: 'ratchet', ...at(v), on: v.park }); return say(v.park ? 'Ручник затягнуто' : 'Ручник відпущено'); }
  if (a.do === 'neutral') { v.neut = !v.neut; if (!v.neut && v.sel < 0 && v.speed > 1) v.sel = 1; if (!v.neut && v.sel > 0 && v.speed < -1) v.sel = -1; v.settled = false; world.emit({ type: 'gear', player: p.id, n: 0 }); return say(v.neut ? 'Нейтраль: авто котиться вільно' : 'Передачу ввімкнено'); }
  if (a.do === 'gearbox') { v.man = !!a.n; v.sel = v.gear || (v.sel < 0 ? -1 : 1); return; }
  if (a.do === 'shift') { const no = pickGear(v, a.n > 0 ? 1 : -1); if (no) return say(no); world.emit({ type: 'gear', player: p.id, n: v.neut ? 0 : v.sel }); return; }
  if (!power) return say(v.att.battery ? 'Акумулятор сів: у салоні все мертве' : 'Немає акумулятора: у салоні все мертве');
  switch (a.do) {
    case 'lights': { const n = a.n === undefined ? (!v.lights ? 1 : v.high ? 0 : 2) : a.n | 0; v.lights = n > 0; v.high = n > 1; return click(); }
    case 'blink': if (!['L', 'R', 'H'].includes(a.n)) return; v.blink = v.blink === a.n ? null : a.n; v.blinkT = 0; return click();
    case 'dome': v.dome = !v.dome; return click();
    case 'beacon': if (!patrol(v)) return; v.beacon = Math.max(0, Math.min(2, a.n | 0)); v.wailT = 0; return click();
    case 'radio': {
      const r = (v.radio ??= deckOf(v)), n = Number.isFinite(a.n) ? Math.round(a.n) : 0;
      if (!wideDeck(v) && (a.what === 'tube' || (a.what === 'src' && SOURCES[n] === 'tube'))) return;
      if (a.what === 'power') { r.on = !r.on; r.t0 = world.ticks ?? 0; } else if (a.what === 'vol') r.vol = Math.max(1, Math.min(10, n)); else if (a.what === 'st') { r.st = Math.max(0, Math.min(WAVES.length - 1, n)); r.src = 0; r.on = true; }
      else if (a.what === 'src') { r.src = Math.max(0, Math.min(SOURCES.length - 1, n)); r.t0 = world.ticks ?? 0; r.on = true; } else if (a.what === 'tape') { r.src = 1; r.tr = Math.max(0, Math.min(1999, n)); r.t0 = world.ticks ?? 0; r.on = true; } else if (a.what === 'net') { r.src = 2; r.net = Math.max(0, Math.min(499, n)); r.on = true; }
      else if (a.what === 'tube') { if (typeof a.id !== 'string' || !/^[\w-]{11}$/.test(a.id)) return; r.src = 3; r.vid = a.id; r.by = p.id; r.t0 = world.ticks ?? 0; r.on = true; } // ролик: лише номер
      else if (a.what === 'open') { const q = queueOf(a.list); if (!q.length) return; r.src = 4; r.q = q; r.tr = Math.max(0, Math.min(q.length - 1, n)); r.mix = 0; r.t0 = world.ticks ?? 0; r.on = true; } else if (a.what === 'song') { if (!r.q?.length) return; r.src = 4; r.tr = Math.max(0, Math.min(r.q.length - 1, n)); r.t0 = world.ticks ?? 0; r.on = true; }
      else if (a.what === 'mix') { r.mix = r.mix ? 0 : 1 + Math.floor((world.ticks ?? 0) * 60) % 9973; r.tr = Math.max(0, Math.min(1999, n)); r.t0 = world.ticks ?? 0; } else if (a.what === 'step') { r.st = (r.st + (n < 0 ? -1 : 1) + WAVES.length) % WAVES.length; r.on = true; } else return;
      if (a.what !== 'vol') v.newsT = 1.5; return click();
    }
  }
}
/** Сів акумулятор або авто замкнули: що скидається. Замкнене грає далі (music: false), доки магнітолу не вимкнуть. */
export function hush(v, music = true) { v.horn = false; v.blink = v.blink === 'H' ? 'H' : null; if (v.radio && music) v.radio.on = false; v.lights = v.high = v.dome = false; if (v.beacon) v.beacon = 0; }

/** Стартер забирає трохи заряду. */
export const spark = (v) => { if (v.att.battery) v.att.battery.charge = Math.max(0, chargeOf(v) - BATTERY.start); };
/** Двигун заряджає акумулятор, а світло, музика й сирена без двигуна його садять. */
function charge(v, step) {
  const D = BATTERY.drain, was = chargeOf(v), use = (v.radio?.on ? D.radio * v.radio.vol : 0) + (v.lights ? v.high ? D.high : D.lights : 0) + (v.dome ? D.dome : 0) + (v.blink ? D.blink : 0) + (v.siren > 0 || v.beacon > 1 ? D.siren : v.beacon ? D.blink : 0) + (v.horn ? D.horn : 0), to = Math.max(0, Math.min(1, was + (running(v) ? BATTERY.gain : -use) * step));
  if (to !== was) v.att.battery.charge = to;
}
/** Чверть секунди життя салону; викликає stepCars. */
export function stepCabin(world, v, step) {
  if (v.radio?.src === 3 && !wideDeck(v)) { v.radio.src = 0; v.radio.on = false; } // старе збереження: колись Ютуб був у кожному авто
  if (v.att.battery) charge(v, step); if (!live(v)) { if (v.horn || v.radio?.on || v.blink || v.dome || v.lights || v.beacon) { hush(v); v.blink = null; } }
  if (v.horn) { v.hornT -= step; if (v.driver === null || !(v.hornT > 0)) v.horn = false; else if (Math.floor(v.hornT) !== Math.floor(v.hornT + step)) world.noise(v.x, v.z, CABIN.hornNoise); }
  if (v.beacon && !patrol(v)) v.beacon = 0; if (v.beacon > 1) { if ((v.wailT = (v.wailT ?? 0) - step) <= 0) { v.wailT = 1; world.noise(v.x, v.z, CABIN.wail); } } // сирену чути далеко; виє й без водія, доки не вимкнуть або не сяде акумулятор
  if (v.driver !== null) { v.odo = (v.odo ?? 0) + Math.abs(v.speed) * step; if (v.odo > 100) { v.km = Math.round(((v.km ?? 0) + Math.floor(v.odo / 100) / 10) * 10) / 10; v.odo %= 100; } }
  if (v.blink === 'L' || v.blink === 'R') { const s = v.blink === 'L' ? -1 : 1; if (v.driver === null) v.blink = null; else if (v.steer * s > 0.12) v.blinkT = 1; else if (v.blinkT && Math.abs(v.steer) < 0.04) { v.blink = null; v.blinkT = 0; } } // повернув, випростав кермо: вимикається сам
  if (!v.radio?.on) return; const range = radioRange(v);
  if ((v.radioT = (v.radioT ?? 0) - step) <= 0) { v.radioT = CABIN.every; world.noise(v.x, v.z, range * CABIN.lure); }
  if (srcOf(v.radio) !== 'fm' || WAVES[v.radio.st].id !== 'news' || (v.newsT = (v.newsT ?? 1.5) - step) > 0) return;
  const who = world.players.get(v.driver) ?? [...world.players.values()].sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[0]; if (!who) return;
  v.newsT = CABIN.news; v.newsN = ((v.newsN ?? -1) + 1) % 4; const id = ['weather', 'rescue', 'army', 'stalkers'][v.newsN]; world.emit({ type: 'carnews', ...at(v), uid: v.uid, id, text: broadcast(world, who, id), range });
}
export const kmh = (v) => Math.abs(v.speed) * 3.6; // справжня швидкість, без прикрас
export const topSpeed = (type) => Math.ceil(VEHICLES[type].max * 3.6 * 1.12 / 20) * 20; // до скількох розмічено спідометр
