import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { SKILL, TICK } from '../src/sim/config.js';
import { SKILLS, TOP, ease, edge, grow, kept, level, needFor } from '../src/sim/skills.js';
import { makeZombie } from '../src/sim/zombies.js';
import { craftTime } from '../src/sim/benches.js';
import { RECIPES } from '../src/sim/recipes.js';

const fresh = () => { const w = new World({ seed: 5 }), p = w.addPlayer(1); w.zombies = []; w.animals = []; w.respawns = []; w.animalRespawns = []; w.storm.t = 1e9; w.happen.next = 1e9; w.weather.rain = 0; return [w, p]; };
test('Навички: рівні ростуть з досвідом, вплив має межу, смерть забирає частину', () => {
  const [w, p] = fresh(); for (const k of Object.keys(SKILLS)) { assert.equal(level(p, k), 0); grow(w, p, k, needFor(3)); assert.equal(level(p, k), 3); grow(w, p, k, 1e9); assert.equal(level(p, k), TOP); assert.ok(SKILLS[k].gives(1, SKILL.gain).every((s) => !/NaN|undefined/.test(s))); }
  for (const g of Object.keys(SKILL.gain)) if (g !== 'mend' && g !== 'stab') assert.ok(SKILL.gain[g] <= 0.5, g); assert.ok(ease(p, 'aim', 'spread') > 0.5 && edge(p, 'heal', 'last') > 1); assert.ok(craftTime(p, RECIPES.fire) < RECIPES.fire.time);
  const had = p.skills.aim; p.alive = false; w.action(1, { type: 'respawn' }); assert.equal(p.skills.aim, Math.round(had * SKILL.keep)); assert.deepEqual(kept({}), {});
  const s = JSON.parse(JSON.stringify(w.save())), [u] = fresh(); assert.ok(u.load(s)); assert.equal(u.players.get(1).skills.aim, p.skills.aim);
});
test('Навички: влучання, перев\'язка й скрадання дають досвід', () => {
  const [w, p] = fresh(); w.vehicles = []; const z = makeZombie(w, p.x, p.z - 3); z.sense = 99; w.zombies = [z]; p.cheat = { god: true, ghost: true }; Object.assign(p.input, { yaw: 0, pitch: Math.atan2(z.y + 1 - p.y - 1.65, 3), ads: true }); p.cool = 0; for (let i = 0; i < 200 && !(p.skills.aim > 0); i++) { p.input.fire = i % 20 < 2; z.hp = 100; z.x = p.x; z.z = p.z - 3; w.step(TICK); } assert.ok(p.skills.aim > 0, 'стрільба');
  p.input.fire = false; p.bleeding = 1; p.action = null; w.stow(p, w.make('bandage')); const b = [...w.players.values()][0]; const it = [...(b.gear.body?.cargo ?? []), ...(b.gear.legs?.cargo ?? []), ...(b.gear.back?.cargo ?? [])].find((q) => q.item === 'bandage'); w.zombies = []; w.action(1, { type: 'use', uid: it.uid }); for (let i = 0; i < 300; i++) w.step(TICK); assert.ok(p.skills.heal > 0, 'лікування');
  const q = makeZombie(w, p.x + 10, p.z); w.zombies = [q]; p.cheat = { ghost: true }; Object.assign(p.input, { crouch: true, mz: 1 }); for (let i = 0; i < 90; i++) { q.state = 'idle'; q.x = p.x + 10; q.z = p.z; w.step(TICK); } assert.ok(p.skills.stealth > 0, 'скрадання');
});
