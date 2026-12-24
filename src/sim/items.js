// kind: weapon | ammo | food | drink | medical | bag
export const ITEMS = {
  axe: { name: 'Сокира', kind: 'weapon', melee: true, damage: 55, rate: 0.75, range: 2.2, noise: 8 },
  pistol: { name: 'Пістолет ПМ', kind: 'weapon', damage: 36, mag: 8, rate: 0.17, spread: 1.0, reload: 1.7, ammo: 'ammo9', noise: 85, kick: 1.3 },
  shotgun: { name: 'Рушниця ІЖ-43', kind: 'weapon', damage: 17, pellets: 9, mag: 2, rate: 0.35, spread: 3.4, reload: 2.6, ammo: 'ammo12', noise: 130, kick: 4, fixedSpread: true },
  rifle: { name: 'Гвинтівка Мосіна', kind: 'weapon', damage: 115, mag: 5, rate: 1.35, spread: 0.15, reload: 3.0, ammo: 'ammo762', noise: 160, kick: 3.6 },
  ak: { name: 'Автомат АК-74', kind: 'weapon', damage: 44, mag: 30, rate: 0.1, auto: true, spread: 0.8, reload: 2.4, ammo: 'ammo545', noise: 145, kick: 0.95 },

  ammo9: { name: 'Набої 9×18', kind: 'ammo', stack: 48 },
  ammo12: { name: 'Набої 12 калібру', kind: 'ammo', stack: 24 },
  ammo762: { name: 'Набої 7,62×54', kind: 'ammo', stack: 30 },
  ammo545: { name: 'Набої 5,45×39', kind: 'ammo', stack: 90 },

  apple: { name: 'Яблуко', kind: 'food', stack: 5, food: 14, water: 5, time: 1.3 },
  stew: { name: 'Тушонка', kind: 'food', stack: 3, food: 45, water: 3, time: 2.4 },
  chocolate: { name: 'Шоколад', kind: 'food', stack: 5, food: 24, time: 1.3 },
  water: { name: 'Пляшка води', kind: 'drink', stack: 3, water: 45, time: 1.8 },
  cola: { name: 'Газованка', kind: 'drink', stack: 3, water: 28, food: 6, time: 1.5 },

  bandage: { name: 'Бинт', kind: 'medical', stack: 5, heal: 5, stopBleed: true, time: 2.2 },
  medkit: { name: 'Аптечка', kind: 'medical', stack: 2, heal: 60, stopBleed: true, time: 4 },

  backpack: { name: 'Рюкзак', kind: 'bag' },
};

export const FISTS = { name: 'Кулаки', kind: 'weapon', melee: true, damage: 18, rate: 0.5, range: 1.7, noise: 4 };

// [предмет, вага, мін, макс]
export const LOOT_TABLES = {
  home: [
    ['apple', 9, 1, 2], ['stew', 9, 1, 1], ['chocolate', 7, 1, 2], ['water', 11, 1, 1], ['cola', 8, 1, 1],
    ['bandage', 10, 1, 2], ['axe', 5, 1, 1], ['pistol', 5, 1, 1], ['ammo9', 11, 6, 14],
    ['ammo12', 5, 2, 6], ['shotgun', 2, 1, 1], ['backpack', 4, 1, 1], ['medkit', 1, 1, 1],
  ],
  shop: [
    ['apple', 10, 1, 3], ['stew', 16, 1, 2], ['chocolate', 14, 1, 3], ['water', 18, 1, 2], ['cola', 15, 1, 2],
    ['bandage', 8, 1, 2], ['medkit', 3, 1, 1], ['backpack', 3, 1, 1],
  ],
  farm: [
    ['axe', 12, 1, 1], ['apple', 10, 1, 3], ['shotgun', 7, 1, 1], ['ammo12', 14, 3, 8], ['rifle', 3, 1, 1],
    ['ammo762', 7, 4, 8], ['water', 8, 1, 1], ['backpack', 4, 1, 1], ['bandage', 6, 1, 1],
  ],
  military: [
    ['ak', 8, 1, 1], ['ammo545', 20, 15, 40], ['rifle', 6, 1, 1], ['ammo762', 12, 5, 12], ['pistol', 7, 1, 1],
    ['ammo9', 10, 8, 20], ['medkit', 8, 1, 1], ['bandage', 9, 1, 3], ['stew', 9, 1, 2], ['water', 7, 1, 1], ['backpack', 4, 1, 1],
  ],
};

export function rollLoot(table, rng) {
  const rows = LOOT_TABLES[table];
  let r = rng.next() * rows.reduce((s, row) => s + row[1], 0);
  for (const [item, weight, lo, hi] of rows) {
    r -= weight;
    if (r <= 0) {
      const stack = { item, count: rng.int(lo, hi) };
      const def = ITEMS[item];
      if (def.mag) stack.ammo = rng.int(0, def.mag);
      return stack;
    }
  }
  return { item: rows[0][0], count: 1 };
}
