import { BENCHES } from './benches.js';
import { holdsWater } from './camp.js';
import { second } from './armory.js';
import { ITEMS, careTrouble, fed, fitsAtt, freeSlot, loadOf, weaponStats } from './items.js';
import { hasItem, loaded, maxStack } from './inventory.js';
import { RECIPES, canCraft, cargoCount, hasTool, isTool } from './survival.js';

/*
 * Поєднання: одна річ у руках, до неї додають іншу. Ремесло береться з RECIPES,
 * зброю можна зарядити, почистити або доповнити модулем, однакові речі складаються в стос.
 */
export const inHands = (world, p) => p.gear.carry ?? world.heldItem(p);
export const nearItems = (world, p) => world.nearbyLoot(p).map((l) => l.it);
export const isCloth = (it) => !!ITEMS[it.item].cloth && !loaded(it);
const worn = (p, it) => Object.entries(p.gear).some(([s, g]) => s !== 'carry' && g === it);

/** Чи бере річ участь у рецепті. */
export const takesPart = (R, it) => it.item in R.need || (!!R.tool && isTool(R.tool, it)) || (!!R.with && isTool(R.with, it)) || (!!R.cloth && isCloth(it));
export const toolName = (t) => (t === 'knife' ? 'ніж або інше лезо' : t === 'hammer' ? 'молоток або кувалда' : t === 'axe' ? 'сокира' : t === 'dig' ? 'лопата або копачка' : t === 'screw' ? 'викрутка або мультитул' : t === 'pliers' ? 'плоскогубці або мультитул' : t === 'saw' ? 'ножівка' : ITEMS[t].name);
export const lacking = (p, id, near) => {
  const R = RECIPES[id], out = Object.entries(R.need).filter(([i, n]) => cargoCount(p, i, near) < n).map(([i, n]) => `${ITEMS[i].name} ${cargoCount(p, i, near)}/${n}`);
  return out.length ? `Бракує: ${out.join(', ')}` : R.tool && !hasTool(p, R.tool, near) ? `Потрібно: ${toolName(R.tool)}` : R.fire && !p.byFire ? 'Потрібен вогонь поруч' : R.bench && !p.benches?.includes(R.bench) ? `Потрібен ${BENCHES[R.bench].name} поруч` : null;
};

/** Що вийде, якщо до речі в руках додати b: [{ kind, id, name, ok, why }], спершу те, що вже можна. */
export function combos(world, p, b) {
  const a = inHands(world, p), out = []; if (!a || !b || a === b) return out;
  const gun = [a, b].find((i) => ITEMS[i.item].mag && hasItem(p, i.uid)), add = gun === a ? b : a, d = ITEMS[add.item];
  if (gun) {
    const s = weaponStats(gun);
    const mine = d.kind === 'ammo' && d.base === s.ammo, other = gun.ammo > 0 && loadOf(gun) !== add.item, u = second(gun, ITEMS);
    if (d.kind === 'ammo' && u && u.d.gun.ammo === d.base) out.push({ kind: 'sub', id: 'sub', name: `Зарядити: ${u.d.name}`, ok: (u.it.ammo ?? 0) < u.d.gun.mag && !(u.it.ammo > 0 && (u.it.shell ?? d.base) !== add.item), why: 'Уже заряджене' });
    if (mine && fed(gun.item)) out.push({ kind: 'fill', id: 'fill', name: `Набити магазин: ${ITEMS[gun.item].name}`, ok: !!gun.att.mag && gun.ammo < s.mag && !other, why: gun.att.mag ? other && gun.ammo < s.mag ? 'У магазині набої іншого виду' : 'Магазин повний' : 'У зброї немає магазина' });
    else if (mine) out.push({ kind: 'reload', id: 'reload', name: `Зарядити: ${ITEMS[gun.item].name}`, ok: gun.ammo < s.mag && !gun.jam && !other, why: gun.jam ? 'Зброю заклинило' : other ? 'Заряджено набоями іншого виду' : 'Магазин повний' });
    if (['att', 'mag'].includes(d.kind) && fitsAtt(gun, d.att, add)) out.push({ kind: 'att', id: 'att', name: `${d.cap ? 'Вставити' : 'Встановити'}: ${d.name}`, ok: true });
  }
  const tool = [a, b].find((i) => ITEMS[i.item].care), arm = tool && (tool === a ? b : a);
  if (tool && (ITEMS[arm.item].kind === 'weapon' || ITEMS[arm.item].hp) && hasItem(p, tool.uid) && hasItem(p, arm.uid)) { const bad = careTrouble(tool, arm); out.push({ kind: 'clean', id: 'clean', name: `${{ whetstone: 'Нагострити', tape: 'Підмотати стрічкою', gunkit: 'Відремонтувати', sewkit: 'Зашити', armorkit: 'Відремонтувати' }[tool.item] ?? 'Почистити'}: ${ITEMS[arm.item].name}`, ok: !bad, why: bad }); }
  // Модулі на одяг: підсумок, рація, фляга; ніж і пістолет у свої місця
  const wear = [a, b].find((i) => ITEMS[i.item].kind === 'wear' && ITEMS[i.item].att), bit = wear && (wear === a ? b : a);
  if (wear && ITEMS[bit.item].kind !== 'wear') { const s = freeSlot(wear, bit); if (s) out.push({ kind: 'clip', id: 'clip', name: `Причепити: ${ITEMS[bit.item].name}`, slot: s, ok: true }); }
  const pot = [a, b].find((i) => ITEMS[i.item].cook && holdsWater(i)) ?? [a, b].find((i) => holdsWater(i)), jug = pot && (pot === a ? b : a);
  if (pot && (jug.item === 'water' || holdsWater(jug))) out.push({ kind: 'pour', id: 'pour', name: `Налити в: ${ITEMS[pot.item].name}`, to: pot.uid, ok: !pot.soup && (pot.water ?? 0) < holdsWater(pot) && (jug.item === 'water' || jug.water > 0), why: jug.item !== 'water' && !(jug.water > 0) ? 'Нема що лити' : 'Місця для води немає' });
  const pill = [a, b].find((i) => i.item === 'chlorine'), dirt = pill && (pill === a ? b : a); if (dirt?.dirty) out.push({ kind: 'pure', id: 'pure', name: 'Знезаразити воду', ok: true });
  const mag = [a, b].find((i) => ITEMS[i.item].cap), rounds = mag === a ? b : a;
  const odd = mag?.ammo > 0 && loadOf(mag) !== rounds.item; if (mag && ITEMS[rounds.item].kind === 'ammo' && ITEMS[mag.item].ammo === ITEMS[rounds.item].base) out.push({ kind: 'fill', id: 'fill', name: `Набити: ${ITEMS[mag.item].name}`, ok: mag.ammo < ITEMS[mag.item].cap && hasItem(p, mag.uid) && !odd, why: hasItem(p, mag.uid) ? odd ? 'У магазині набої іншого виду' : 'Магазин повний' : 'Спершу візьми магазин' });
  if ([a, b].some((i) => i.item === 'ivset')) { const bag = a.item === 'ivset' ? b : a; if (ITEMS[bag.item].needs === 'ivset') out.push({ kind: 'use', id: 'use', name: `Перелити: ${ITEMS[bag.item].name}`, uid: bag.uid, ok: hasItem(p, a.uid) && hasItem(p, b.uid), why: 'Спершу візьми обидві речі' }); }
  if (a.item === b.item) { if (maxStack(a) > 1 && a.count < maxStack(a)) out.push({ kind: 'stack', id: 'stack', name: 'Скласти разом', ok: true }); return out; }
  const near = nearItems(world, p);
  for (const [id, R] of Object.entries(RECIPES)) {
    if (!takesPart(R, a) || !takesPart(R, b)) continue;
    const cloth = R.cloth ? [a, b].find(isCloth) : null; if (R.cloth && (!cloth || worn(p, cloth))) continue;
    out.push({ kind: 'craft', id, name: R.name, cloth: cloth?.uid, ok: canCraft(p, id, near, cloth), why: lacking(p, id, near) ?? 'Чогось бракує' });
  }
  return out.sort((x, y) => y.ok - x.ok);
}
