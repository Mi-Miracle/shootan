/* Спорядження для пірнання: де лежить, скільки коштує, як заправити балон (без імпортів; самі речі у wear.js, пірнання у dive.js). */
export const DIVELOOT = {
  garage: [['divemask', 1, 1, 1], ['flippers', 1, 1, 1], ['airtank', 0.7, 1, 1]], hunter: [['divemask', 1.6, 1, 1], ['flippers', 1.6, 1, 1], ['wetsuit', 0.7, 1, 1], ['wetpants', 0.7, 1, 1]],
  military: [['scuba', 0.7, 1, 1], ['airtank', 1.2, 1, 1], ['wetsuit', 0.8, 1, 1], ['wetpants', 0.8, 1, 1], ['divemask', 0.8, 1, 1]], lab: [['airtank', 1.5, 1, 1]],
};
export const DIVEPRICE = { divemask: 180, flippers: 160, wetsuit: 620, wetpants: 480, scuba: 1900, airtank: 340 };
export const DIVERECIPES = {
  airfill: { cat: 'tool', name: 'Заправити балон повітрям', need: { airtank: 1, cells: 1 }, tool: 'toolbox', bench: 'work', out: ['airtank', 1], time: 14, about: 'Ручний компресор на верстаку: порожній балон знову дає дев\'ять хвилин подиху' },
  rubberfins: { cat: 'wear', name: 'Саморобні ласти', need: { rubber: 3, rope: 1, scrap: 1 }, tool: 'knife', out: ['flippers', 1], time: 8, about: 'Гума з камери й мотузка: пливеш майже вдвічі швидше' },
};
