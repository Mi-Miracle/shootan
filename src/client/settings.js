/*
 * Налаштування гравця. TABS описує кожне: з цього опису малюється меню (settings-ui.js) і перевіряється збережене.
 * Нове налаштування: запис у TABS, а якщо це графіка, то ще й число в кожному з PRESETS. Застосовує їх apply() у main.js.
 * type: pick (список [значення, назва]), range (min, max, step), flag. online: лише у грі з друзями.
 */
const OFF = [0, 'Вимкнено'];
export const TABS = [
  ['gfx', 'Графіка', [
    { k: 'quality', name: 'Якість загалом', type: 'pick', def: 'mid', opts: [['min', 'Для слабкого ПК'], ['low', 'Низька'], ['mid', 'Середня'], ['high', 'Висока'], ['ultra', 'Найвища'], ['own', 'Своя']], tip: 'Міняє одразу все нижче в розділах «Відстань і деталі» та «Світло й обробка»' },
    { k: 'maxfps', name: 'Обмеження кадрів', type: 'pick', def: 0, opts: [OFF, ...[30, 45, 60, 75, 90, 120, 144, 165].map((n) => [n, `${n} за секунду`])], tip: 'Менше кадрів: тихіший і прохолодніший комп\'ютер' },
    { k: 'hold', name: 'Тримати плавність', type: 'pick', def: 0, opts: [OFF, [30, '30 кадрів'], [45, '45 кадрів'], [60, '60 кадрів']], tip: 'Коли кадрів бракує, гра сама знижує чіткість, а тоді повертає' },
    { k: 'fov', name: 'Кут огляду', type: 'range', def: 72, min: 55, max: 95, step: 1, unit: '°' },
    { k: 'bright', name: 'Яскравість', type: 'range', def: 1, min: 0.6, max: 1.6, step: 0.05, unit: '%' },
    { h: 'Відстань і деталі' },
    { k: 'scale', name: 'Чіткість кадру', type: 'range', def: 1, min: 0.5, max: 1.5, step: 0.05, unit: '%', gfx: true, tip: 'Найбільше впливає на відеокарту. Понад 100% згладжує краї' },
    { k: 'lod', name: 'Деталі здалеку', type: 'range', def: 1, min: 0.5, max: 3, step: 0.1, unit: '%', gfx: true, tip: 'Як далеко авто, речі, люди й зомбі мають повні моделі. Далі стоять простіші' },
    { k: 'far', name: 'Дальність лісу й речей', type: 'range', def: 1, min: 0.5, max: 2, step: 0.1, unit: '%', gfx: true },
    { k: 'crowd', name: 'Людей і зомбі видно до', type: 'range', def: 150, min: 90, max: 190, step: 10, unit: ' м', gfx: true },
    { k: 'grass', name: 'Густота трави', type: 'range', def: 0.75, min: 0, max: 1, step: 0.05, unit: '%', gfx: true },
    { h: 'Світло й обробка' },
    { k: 'shadow', name: 'Тіні', type: 'pick', def: 2, opts: [OFF, [1, 'Низькі'], [2, 'Середні'], [3, 'Високі'], [4, 'Найвищі']], gfx: true, tip: 'Після чіткості кадру це найважче' },
    { k: 'aa', name: 'Згладжування країв', type: 'pick', def: 4, opts: [OFF, [2, '2x'], [4, '4x']], gfx: true },
    { k: 'mirror', name: 'Дзеркала в авто й «Рогачі»', type: 'pick', def: 2, opts: [OFF, [1, 'Прості'], [2, 'Звичайні'], [3, 'Плавні']], gfx: true, tip: 'Кожне дзеркало малює дорогу позаду ще раз. Працюють лише в тому авто чи гелікоптері, де ти сидиш' },
    { k: 'ao', name: 'Тіні в кутках', type: 'pick', def: 1, opts: [OFF, [1, 'Звичайні'], [2, 'Високі']], gfx: true },
    { k: 'bloom', name: 'Сяйво яскравого', type: 'flag', def: true, gfx: true },
    { k: 'rays', name: 'Промені сонця', type: 'flag', def: true, gfx: true },
    { k: 'sharp', name: 'Різкість', type: 'range', def: 0, min: 0, max: 1, step: 0.05, unit: '%', tip: 'Допомагає, коли чіткість кадру знижено' },
    { k: 'color', name: 'Насиченість кольорів', type: 'range', def: 1, min: 0, max: 1.6, step: 0.05, unit: '%' },
    { k: 'vig', name: 'Темніші краї кадру', type: 'flag', def: true },
  ]],
  ['snd', 'Звук', [
    { k: 'volume', name: 'Загальна гучність', type: 'range', def: 0.7, min: 0, max: 1, step: 0.05, unit: '%' },
    ...[['guns', 'Зброя і вибухи'], ['beasts', 'Голоси зомбі, людей, звірів'], ['steps', 'Кроки'], ['fx', 'Речі й довкілля поруч'], ['cars', 'Двигуни й сигнали авто'], ['radio', 'Музика й рація'], ['amb', 'Вітер, дощ, вогонь, аномалії'], ['ui', 'Меню й інвентар']].map(([k, name]) => ({ k: `v_${k}`, name, type: 'range', def: 1, min: 0, max: 1.5, step: 0.05, unit: '%' })),
    { k: 'night', name: 'Нічний режим', type: 'flag', def: false, tip: 'Гучне стає тихішим, тихе чутнішим: щоб постріли нікого не будили' },
    { k: 'mono', name: 'Однаково в обидва вуха', type: 'flag', def: false, tip: 'Для одного навушника. Бік, звідки звук, тоді не чути' },
    { k: 'away', name: 'Тиша, коли вікно не активне', type: 'flag', def: false },
    { k: 'airing', name: 'Справжнє радіо напоготові', type: 'pick', def: 'all', opts: [['all', 'Усі станції'], ['one', 'Вибрана в авто'], ['off', 'Лише коли слухаю']], tip: 'Щоб магнітола не шукала станцію, гра слухає їх від самого запуску. Усі разом це приблизно 0,9 ГБ за годину' },
    { h: 'Розмови з друзями', online: true },
    { k: 'voice', name: 'Мій голос', type: 'pick', def: 'hold', opts: [['hold', 'Поки тримаю клавішу'], ['open', 'Слухає весь час'], ['off', 'Вимкнено']], online: true },
    { k: 'voices', name: 'Голоси друзів', type: 'range', def: 1, min: 0, max: 2, step: 0.1, unit: '%', online: true },
  ]],
  ['ctl', 'Керування', [
    { k: 'sens', name: 'Чутливість миші', type: 'range', def: 1, min: 0.1, max: 3, step: 0.05 },
    { k: 'aim', name: 'Чутливість у прицілі', type: 'range', def: 1, min: 0.2, max: 2, step: 0.05, unit: '%' },
    { k: 'invert', name: 'Перевернути миш угору-вниз', type: 'flag', def: false },
    { k: 'raw', name: 'Миша без прискорення Windows', type: 'flag', def: false },
    { k: 'aimkey', name: 'Підняти зброю', type: 'pick', def: 'hold', opts: [['hold', 'Поки тримаю ПКМ'], ['tap', 'Натиснув ПКМ: підняв чи опустив']] },
    { k: 'gearbox', name: 'Коробка передач в авто', type: 'pick', def: 'hand', opts: [['hand', 'Ручна: Shift вище, Ctrl нижче'], ['auto', 'Автомат']], tip: 'W газ, S лише гальма. Передачу міняєш тільки ти: Ctrl із першої дає нейтраль, далі задню (у ручної коробки їх дві). Нейтраль ще й на Z' },
    { k: 'runkey', name: 'Біг', type: 'pick', def: 'hold', opts: [['hold', 'Поки тримаю'], ['tap', 'Натиснув: біжу, доки не спинюся']] },
  ]],
  ['game', 'Екран і гра', [
    { k: 'hud', name: 'Розмір показників', type: 'range', def: 1, min: 0.7, max: 1.6, step: 0.05, unit: '%' },
    { k: 'mark', name: 'Позначка влучання', type: 'flag', def: true },
    { k: 'compass', name: 'Компас угорі', type: 'flag', def: true },
    { k: 'bob', name: 'Погойдування під час ходи', type: 'range', def: 1, min: 0, max: 1, step: 0.1, unit: '%' },
    { k: 'shake', name: 'Тремтіння від вибухів і ударів', type: 'range', def: 1, min: 0, max: 1, step: 0.1, unit: '%' },
    { k: 'widen', name: 'Ширший огляд на бігу й у швидкому авто', type: 'flag', def: true },
    { k: 'stats', name: 'Лічильник кадрів', type: 'pick', def: 0, opts: [OFF, [1, 'Кадри за секунду'], [2, 'Докладно']] },
  ]],
];
export const ITEMS_OF = TABS.flatMap(([, , l]) => l).filter((s) => s.k), GFX = ITEMS_OF.filter((s) => s.gfx).map((s) => s.k);
/** dpr: скільки справжніх точок екрана в одній. Чіткість слабших наборів рахуємо від звичайної точки, щоб масштаб Windows їх не обтяжував. */
export const PRESETS = {
  min: { scale: 0.6, lod: 0.6, far: 0.5, crowd: 90, grass: 0.15, shadow: 0, mirror: 0, aa: 0, ao: 0, bloom: false, rays: false },
  low: { scale: 0.75, lod: 0.8, far: 0.6, crowd: 110, grass: 0.35, shadow: 1, mirror: 1, aa: 0, ao: 0, bloom: false, rays: false },
  mid: { scale: 1, lod: 1, far: 1, crowd: 150, grass: 0.75, shadow: 2, mirror: 2, aa: 4, ao: 1, bloom: true, rays: true },
  high: { scale: 1, lod: 1.5, far: 1.5, crowd: 170, grass: 1, shadow: 3, mirror: 2, aa: 4, ao: 2, bloom: true, rays: true },
  ultra: { scale: 1, lod: 2.5, far: 2, crowd: 190, grass: 1, shadow: 4, mirror: 3, aa: 4, ao: 2, bloom: true, rays: true },
};
export const SHADOWS = [null, { range: 40, map: 1024, every: 2 }, { range: 60, map: 2048, every: 2 }, { range: 90, map: 2048, every: 1 }, { range: 120, map: 4096, every: 1 }];
export function usePreset(o, name, dpr = 1) { const P = PRESETS[name]; o.quality = P ? name : 'own'; if (!P) return o; Object.assign(o, P); if (['min', 'low', 'mid'].includes(name)) o.scale = Math.max(0.5, Math.round(P.scale / Math.min(2, dpr) * 20) / 20); return o; }
/** Змінює одне налаштування. Окрема графіка робить набір «своїм». */
export function change(o, k, v, dpr = 1) { if (k === 'quality') return usePreset(o, v, dpr); o[k] = v; if (GFX.includes(k)) o.quality = 'own'; return o; }
const fits = (s, v) => (s.type === 'flag' ? typeof v === 'boolean' : s.type === 'pick' ? s.opts.some(([q]) => q === v) : typeof v === 'number' && v >= s.min && v <= s.max);
/** Збережене → повний набір. Незнайоме й зіпсоване стає звичайним, старе збереження знало лише «якість» із трьох. */
export function restore(saved, dpr = 1) {
  const S = saved && typeof saved === 'object' ? saved : {}, o = { v: 2, keys: S.keys && typeof S.keys === 'object' ? S.keys : {}, she: S.she === 1 ? 1 : 0, shoulder: S.shoulder !== false, stick: S.stick === true }; for (const s of ITEMS_OF) o[s.k] = fits(s, S[s.k]) ? S[s.k] : S.v === 2 && s.gfx ? PRESETS[S.quality]?.[s.k] ?? s.def : s.def; /* нове графічне: з обраного набору */
  if (S.v !== 2 || !fits(ITEMS_OF[0], S.quality)) usePreset(o, PRESETS[S.quality] ? S.quality : 'mid', dpr); return o;
}
export const reset = (o, tab, dpr = 1) => { for (const s of TABS.find(([id]) => id === tab)[2]) if (s.k) o[s.k] = s.def; if (tab === 'gfx') usePreset(o, 'mid', dpr); return o; };
/** Як показати число біля повзунка. */
export const show = (s, v) => (s.unit === '%' ? `${Math.round(v * 100)}%` : s.unit ? `${Math.round(v)}${s.unit}` : v.toFixed(2).replace('.', ','));

/** Сам підбирає чіткість під плавність: знижує одразу, повертає обережно й дедалі рідше, якщо щоразу доводилося знижувати знову. */
export class Governor {
  constructor() { this.k = 1; this.slow = 0; this.good = 0; this.wait = 6; }
  /** dt: скільки тривав кадр, goal: бажані кадри. Повертає true, коли k змінився. */
  step(dt, goal) {
    if (!goal) { const was = this.k; this.k = 1; return was !== 1; } if (dt > 0.25) return false; this.avg = this.avg === undefined ? dt : this.avg + (dt - this.avg) * 0.06; const fps = 1 / this.avg;
    if (fps < goal * 0.92) { this.good = 0; this.slow += dt; if (this.slow < 1 || this.k <= 0.5) return false; if (this.rose) this.wait = Math.min(90, this.wait * 2); this.rose = false; this.slow = 0; this.k = Math.max(0.5, +(this.k - 0.1).toFixed(2)); return true; }
    this.slow = 0; if (this.k >= 1 || fps < goal * 0.97) { this.good = 0; return false; } this.good += dt; if (this.good < this.wait) return false; this.good = 0; this.rose = true; this.k = Math.min(1, +(this.k + 0.1).toFixed(2)); return true;
  }
}
