/*
 * Прилади, ліки й сировина для радіації. Одяг, маски й фільтри лежать у wear.js, як усе вдягнене; самі правила в radiation.js.
 * Ліки: med { shield: виводить дозу, block: не дає пилу засвоїтись, bind: виводить те, що всередині, marrow: кровотворення, settle: не нудить, ward: доза вдвічі менша }.
 * flush: крапельниця одразу знімає дозу; scrub: скільки пилу змиває; probe: проба крові, strip: разова картка; inner: скільки радіації потрапляє всередину.
 */
export const RADITEMS = {
  // ---------- прилади ----------
  dosstrip: { name: 'Картка «Хамелеон»', kind: 'medical', stack: 5, size: [1, 1], strip: true, time: 1.4 },
  clicker: { name: 'Клацалка «Цвіркун»', kind: 'gadget', size: [1, 1] },
  radiometer: { name: 'Радіометр «Стриж»', kind: 'gadget', size: [2, 1] },
  spectro: { name: 'Спектрометр «Призма»', kind: 'gadget', size: [2, 2] },
  bloodmeter: { name: 'Аналізатор крові «Крапля»', kind: 'medical', size: [2, 2], probe: true, needs: 'lancet', time: 6 },
  lancet: { name: 'Скарифікатор', kind: 'material', stack: 10, size: [1, 1] },
  // ---------- ліки ----------
  iodide: { name: 'Йодид калію', kind: 'medical', stack: 6, size: [1, 1], med: { block: 240 }, time: 1.3 },
  sorbent: { name: 'Сорбент «Синька»', kind: 'medical', stack: 4, size: [1, 1], med: { bind: 70 }, time: 1.6 },
  flush: { name: 'Крапельниця «Промивка»', kind: 'medical', size: [1, 2], needs: 'ivset', flush: [38, 28], water: -12, time: 7 },
  marrow: { name: 'Стимулятор «Кровотвір»', kind: 'medical', stack: 2, size: [1, 1], med: { marrow: 300 }, time: 2.5 },
  settler: { name: 'Пігулки «Спокій»', kind: 'medical', stack: 6, size: [1, 1], med: { settle: 240 }, time: 1.3 },
  wardpen: { name: 'Автоін\'єктор «Заслін»', kind: 'medical', stack: 2, size: [1, 1], med: { ward: 200 }, time: 1 },
  soap: { name: 'Мило', kind: 'medical', size: [1, 1], scrub: 55, wash: true, uses: 4, time: 4 },
  decon: { name: 'Розчин «Чистик»', kind: 'medical', size: [1, 2], scrub: 100, uses: 3, time: 3 },
  wolfbrew: { name: 'Настій двоголова', kind: 'medical', stack: 2, size: [1, 1], med: { pep: 260 }, time: 2 },
  // ---------- з мутованих звірів ----------
  hotmeat: { name: 'Радіоактивне м\'ясо', kind: 'food', stack: 4, size: [1, 1], food: 16, raw: true, inner: 24, cooked: 'hotsteak', time: 2 },
  hotsteak: { name: 'Смажене радіоактивне м\'ясо', kind: 'food', stack: 4, size: [1, 1], food: 30, inner: 15, time: 2 },
  twinfang: { name: 'Подвійне ікло', kind: 'material', stack: 6, size: [1, 1] },
  glowantler: { name: 'Світний ріг', kind: 'material', stack: 2, size: [2, 2] },
  bearmarrow: { name: 'Мозок із кістки горбаня', kind: 'material', stack: 3, size: [1, 1] },
  quill: { name: 'Голка голкопса', kind: 'material', stack: 10, size: [1, 1] },
};
export const RADLOOT = {
  home: [['iodide', 1.6, 1, 3], ['soap', 4, 1, 1], ['clicker', 0.8, 1, 1]], shop: [['soap', 5, 1, 1], ['iodide', 2, 1, 3]], farm: [['clicker', 0.6, 1, 1], ['soap', 2, 1, 1]], garage: [['clicker', 1.4, 1, 1], ['radiometer', 0.5, 1, 1]],
  medical: [['iodide', 6, 2, 5], ['sorbent', 4, 1, 3], ['flush', 2.4, 1, 1], ['marrow', 2, 1, 1], ['settler', 4, 1, 4], ['lancet', 6, 3, 8], ['bloodmeter', 0.9, 1, 1], ['dosstrip', 3, 1, 3], ['decon', 2.5, 1, 1], ['soap', 3, 1, 1]],
  military: [['clicker', 2, 1, 1], ['radiometer', 1.6, 1, 1], ['spectro', 0.35, 1, 1], ['dosstrip', 5, 1, 4], ['iodide', 4, 1, 4], ['wardpen', 2, 1, 1], ['decon', 2.5, 1, 1]],
  pockets: [['iodide', 1, 1, 2]], soldier: [['dosstrip', 3, 1, 2], ['iodide', 2, 1, 2], ['wardpen', 0.6, 1, 1], ['clicker', 0.8, 1, 1]], worker: [['dosstrip', 2, 1, 2], ['soap', 1, 1, 1]], medic: [['sorbent', 3, 1, 2], ['lancet', 5, 2, 6], ['iodide', 4, 1, 3], ['settler', 3, 1, 3], ['marrow', 0.8, 1, 1]],
  lab: [['radiometer', 4, 1, 1], ['spectro', 1.4, 1, 1], ['bloodmeter', 2.4, 1, 1], ['lancet', 7, 3, 9], ['sorbent', 5, 1, 3], ['flush', 3, 1, 1], ['marrow', 3, 1, 2], ['wardpen', 2.4, 1, 2], ['decon', 4, 1, 1], ['dosstrip', 5, 1, 4], ['iodide', 5, 1, 5]],
};
