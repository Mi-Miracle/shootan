// Баланс гри в одному місці. Міняй числа тут.
export const TICK = 1 / 60;
export const WORLD = { seed: 2026, size: 1000, cells: 250 };

export const PLAYER = {
  radius: 0.35, height: 1.8, crouchHeight: 1.15, eye: 1.65, crouchEye: 1.0,
  walk: 3.9, sprint: 6.8, crouch: 1.8, swim: 1.9, jump: 5.2, gravity: 15, step: 0.45,
  hotbar: 8, start: { body: 'hoodie', legs: 'jeans', feet: 'sneakers' },
  foodPerSec: 100 / (30 * 60), waterPerSec: 100 / (22 * 60),
  starvePerSec: 0.45, bleedPerSec: 0.5, regenPerSec: 0.35,
  staminaDrain: 11, staminaRegen: 13, reach: 2.7,
};

export const ZOMBIE = {
  count: 70, radius: 0.35, height: 1.75, hp: 100,
  walk: 0.8, runMin: 4.3, runMax: 5.7,
  sightDay: 40, sightNight: 17, loseAfter: 7,
  damage: [6, 12], bleedChance: 0.28, windup: 0.42, cooldown: 1.15,
  activeRange: 170, corpseTime: 60, respawnTime: 240,
};

export const TIME = { startHour: 9, secondsPerHour: 60 };
export const LOOT = { spotChance: 0.6, respawnEvery: 25, safeDistance: 70 };
