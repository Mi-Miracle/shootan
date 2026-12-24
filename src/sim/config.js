// Баланс гри в одному місці. Міняй числа тут.
export const TICK = 1 / 60;
export const WORLD = { seed: 2026, size: 1000, cells: 250 };

export const PLAYER = {
  radius: 0.35, height: 1.8, crouchHeight: 1.15, eye: 1.65, crouchEye: 1.0,
  walk: 3.9, sprint: 6.8, crouch: 1.8, swim: 1.9, jump: 5.2, gravity: 15, step: 0.45,
  hotbar: 8, start: { body: 'hoodie', legs: 'jeans', feet: 'sneakers', shoulder: 'ak', melee: 'knife' },
  pockets: [['ammo545', 60], ['bandage', 2], ['matches', 8], ['apple', 2]], trunk: ['axe', 'jerrycan', 'toolbox', 'water', 'stew'],
  foodPerSec: 100 / (30 * 60), waterPerSec: 100 / (22 * 60),
  starvePerSec: 0.45, bleedPerSec: 0.5, regenPerSec: 0.35,
  staminaDrain: 11, staminaRegen: 13, reach: 2.7,
};

export const ZOMBIE = {
  count: 70, radius: 0.35, height: 1.75, hp: 100,
  walk: 0.8, runMin: 4.3, runMax: 5.7,
  sight: 28, chaseSight: 1.55, loseAfter: 5,
  damage: [6, 12], bleedChance: 0.28, windup: 0.42, cooldown: 1.15,
  activeRange: 170, corpseTime: 60, respawnTime: 240,
};

// Помітність. run/walk/sneak: на скільки метрів чутно кроки; focus/side: косинуси половини кута зору
export const SENSES = { run: 11, walk: 4.5, sneak: 1.2, land: 7, focus: 0.8, side: 0.2, stone: 15 };
export const ANIMALS = { active: 170, respawn: 300, herd: { deer: [3, 3], boar: [3, 2], wolf: [2, 3], hare: [7, 1], cow: [2, 2], chicken: [3, 3] } }; // [груп, у групі]
export const SURVIVAL = { comfort: 9, coldAt: 25, coldPerSec: 0.3, heal: 0.35, fireTime: 240, woodTime: 90 };

export const TIME = { startHour: 9, secondsPerHour: 60 };
export const LOOT = { spotChance: 0.6, respawnEvery: 25, safeDistance: 70 };
