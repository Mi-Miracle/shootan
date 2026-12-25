import { SURVIVAL } from './config.js';
import { ITEMS } from './items.js';
import { allItems, containersOf, loaded } from './inventory.js';
import { buildingAt } from './senses.js';
import { wornStats } from './wear.js';
import { clamp } from './rng.js';

/* Погода, тепло, хвороба, вогнище і ремесло. */
export const makeWeather = (rng) => ({ rain: 0, to: 0, next: rng.range(150, 320) });
export function stepWeather(world, dt) {
  const w = world.weather, r = world.rng; w.next -= dt;
  if (w.next < 0) { w.to = w.to > 0 ? 0 : r.chance(0.6) ? r.range(0.45, 1) : 0; w.next = w.to > 0 ? r.range(90, 210) : r.range(180, 420); }
  w.rain += clamp(w.to - w.rain, -dt * 0.05, dt * 0.05);
}

/** Повітря, вітер, одяг, вогонь: скільки градусів відчуває гравець. */
export function feltTemp(world, p) {
  const roof = !!buildingAt(world, p.x, p.z), car = p.vehicle !== null, V = car && world.carOf(p), shut = car && V.att.doorL !== null && V.att.doorR !== null, { warm } = wornStats(p);
  let t = 17 - world.nightness() * 11 - (roof || car ? 0 : world.weather.rain * 4) + warm * (1 - p.wet * 0.6) - p.wet * 8 + (roof ? 3 : 0) + (car ? (shut ? 10 : 2) : 0) + (p.pace > 5 ? 4 : 0);
  for (const f of world.fires) if (f.fuel > 0) { const d = Math.hypot(f.x - p.x, f.z - p.z); const R = f.up?.stove ? 6.5 : 5; if (d < R) t += (f.up?.stove ? 32 : 26) * (1 - d / R) + 4; }
  return t;
}
export function stepSurvival(world, p, dt) {
  const C = SURVIVAL, roof = p.vehicle !== null || !!buildingAt(world, p.x, p.z), near = world.fires.some((f) => f.fuel > 0 && Math.hypot(f.x - p.x, f.z - p.z) < 4);
  p.wet = clamp(p.wet + (p.y < -0.6 && !roof ? 0.4 : !roof && world.weather.rain > 0.15 ? world.weather.rain * 0.012 * (1 - wornStats(p).dry) : near ? -0.045 : -0.006) * dt, 0, 1);
  p.felt = feltTemp(world, p); p.warmth = clamp(p.warmth + clamp((p.felt - C.comfort) * 0.045, -0.7, 1.6) * dt, 0, 100);
}

// need: що витрачається; tool: потрібне, але лишається; with: чим можна зробити, додаючи до речі в руках
export const RECIPES = {
  fire: { name: 'Вогнище', need: { wood: 3, matches: 1 }, place: true, time: 3, about: 'Гріє, сушить, відлякує звірів. Далі його можна обкласти камінням, поставити рожен або скласти піч' },
  brushfire: { name: 'Багаття з палиць', need: { stick: 4, matches: 1 }, place: true, time: 3, about: 'Те саме вогнище, коли дров немає' },
  snap: { name: 'Зламати палицю на дрова', need: { stick: 1 }, out: ['wood', 1], time: 1.4, about: 'Голими руками' },
  skewer: { name: 'М\'ясо на палиці', need: { stick: 1, rawmeat: 1 }, out: ['skewraw', 1], time: 1.8, about: 'Візьми в руки й стань біля вогню: засмажиться саме. Не проґав, бо згорить' },
  torch: { name: 'Смолоскип', need: { stick: 1, bandage: 1, fat: 1 }, out: ['torch', 1], time: 2.5, about: 'Світить три хвилини й відлякує звірів' },
  ragtorch: { name: 'Смолоскип із ганчір\'я', need: { stick: 1, bandage: 2 }, out: ['torch', 1], time: 2.5, about: 'Світить три хвилини й відлякує звірів' },
  hiderope: { name: 'Мотузка зі шкіри', need: { hide: 1 }, tool: 'knife', out: ['rope', 2], time: 3, about: 'Дві мотузки' },
  gutrope: { name: 'Мотузка з кишок', need: { guts: 2 }, out: ['rope', 1], time: 3, about: 'Міцна, хоч і пахне' },
  bottlesil: { name: 'Глушник із пляшки', need: { bottle: 1, tape: 1 }, out: ['bottlesil', 1], time: 3, about: 'Для ПМ, MP5 та АК. Витримає 25 пострілів' },
  pipesil: { name: 'Глушник із труби', need: { scrap: 2, tape: 1 }, tool: 'toolbox', out: ['pipesil', 1], time: 6, about: 'На 140 пострілів, підходить і до гвинтівок' },
  flint: { name: 'Кам\'яний ніж', need: { stone: 2 }, out: ['flint', 1], time: 3, about: 'Каменем об камінь. Ріже туші, швидко тупиться' },
  stoneaxe: { name: 'Кам\'яна сокира', need: { stick: 1, stone: 2, rope: 1 }, out: ['stoneaxe', 1], time: 5, about: 'Рубає дерева на дрова' },
  whetstone: { name: 'Точильний камінь', need: { stone: 3 }, out: ['whetstone', 1], time: 4, about: 'Гострить ножі й сокири' },
  gunoil: { name: 'Мастило з жиру', need: { fat: 2, bottle: 1 }, out: ['gunoil', 1], time: 4, about: 'Для догляду за вогнепальною зброєю' },
  magpouch: { name: 'Підсумок для магазинів', need: { hide: 1, rope: 1 }, tool: 'knife', out: ['magpouch', 1], time: 5, about: 'Чіпляється на розвантаження, бронежилет або рюкзак' },
  utilpouch: { name: 'Універсальний підсумок', need: { hide: 2, rope: 1 }, tool: 'knife', out: ['utilpouch', 1], time: 5, about: 'Шість клітинок під будь-що' },
  tinpot: { name: 'Казанок із бляшанок', need: { tin: 2 }, tool: 'knife', out: ['tinpot', 1], time: 4, about: 'Варить юшку на двох і кип\'ятить воду' },
  cutham: { name: 'Нарізати окіст', need: { haunch: 1 }, tool: 'knife', out: ['rawmeat', 3], time: 3, about: 'Три шматки м\'яса' },
  catgut: { name: 'Хірургічна нитка', need: { guts: 1, iodine: 1 }, tool: 'knife', out: ['suture', 1], time: 5, about: 'З вичищених кишок. Зашиває рани' },
  bonesplint: { name: 'Шина з кісток', need: { bone: 2, bandage: 1 }, out: ['splint', 1], time: 2.5, about: 'Лікує зламану ногу' },
  bonebolts: { name: 'Стріли з кістки', need: { wood: 1, bone: 1, feather: 1 }, tool: 'knife', out: ['bolt', 6], time: 4, about: 'Шість арбалетних стріл' },
  hornspear: { name: 'Спис із рогом', need: { wood: 2, antler: 1 }, tool: 'knife', out: ['spear', 1], time: 4.5, about: 'Довгий: б\'є майже за три метри' },
  splint: { name: 'Шина', need: { wood: 1, bandage: 1 }, out: ['splint', 1], time: 2.5, about: 'Лікує зламану ногу' },
  sewkit: { name: 'Швацький набір', need: { rope: 1, scrap: 1 }, out: ['sewkit', 1], time: 4, about: 'Голка з дроту й нитки з мотузки: зашивати одяг, взуття й рюкзаки' },
  homeplate: { name: 'Сталева плита', need: { scrap: 3 }, tool: 'toolbox', out: ['steelplate', 1], time: 8, about: 'Важка саморобка для бронежилета чи плитоноски' },
  furhat: { name: 'Вушанка зі шкури', need: { hide: 1, rope: 1 }, tool: 'knife', out: ['ushanka', 1], time: 5, about: 'Тепла' },
  furmitts: { name: 'Хутряні рукавиці', need: { hide: 1 }, tool: 'knife', out: ['mittens', 1], time: 4, about: 'Гріють руки' },
  hidesack: { name: 'Мішок зі шкур', need: { hide: 2, rope: 2 }, tool: 'knife', out: ['sack', 1], time: 7, about: 'Рюкзак на перший час' },
  furroll: { name: 'Каремат зі шкури', need: { hide: 2, rope: 1 }, tool: 'knife', out: ['bedroll', 1], time: 5, about: 'Чіпляється до рюкзака, на ньому швидше відпочиваєш біля вогню' },
  bushsuit: { name: 'Костюм «кікімора»', need: { rope: 4, stick: 3 }, cloth: true, tool: 'knife', out: ['ghillie', 1], time: 12, about: 'Старий одяг, гілки й мотузки. Дуже ховає в лісі' },
  rags: { name: 'Бинти з одягу', cloth: true, need: {}, with: 'knife', out: ['bandage', 2], time: 2.5, about: 'Рве зайву річ із тканини' },
  tourniquet: { name: 'Джгут', need: { hide: 1 }, tool: 'knife', out: ['tourniquet', 1], time: 2.5, about: 'Миттю спиняє кров на дві з половиною хвилини' },
  furgloves: { name: 'Рукавиці зі шкіри', need: { hide: 1 }, tool: 'knife', out: ['gloves', 1], time: 3, about: 'Тепло для рук' },
  carframe: { name: 'Каркас «Запорожця»', need: { scrap: 8 }, tool: 'toolbox', frame: 'zaz', time: 9, about: 'Голий кузов на рівному місці перед тобою. Далі постав на нього двигун, двері, колеса та інше' },
  cardoor: { name: 'Двері авто', need: { scrap: 3 }, tool: 'toolbox', out: ['door', 1], time: 5, about: 'Підходять з будь-якого боку' },
  carhood: { name: 'Капот', need: { scrap: 3 }, tool: 'toolbox', out: ['hood', 1], time: 5, about: 'Закриває двигун' },
  cartrunk: { name: 'Кришка багажника', need: { scrap: 3 }, tool: 'toolbox', out: ['trunk', 1], time: 5, about: 'Для будь-якого авто' },
  shiv: { name: 'Заточка', need: { scrap: 1, bandage: 1 }, out: ['shiv', 1], time: 3, about: 'Уламок металу, обмотаний ганчіркою' },
  nailbat: { name: 'Дрюк із цвяхами', need: { wood: 2, scrap: 1 }, out: ['nailbat', 1], time: 4, about: 'Б\'є сильніше за биту' },
  spear: { name: 'Спис', need: { wood: 2, scrap: 1, bandage: 1 }, out: ['spear', 1], time: 4.5, about: 'Найдовший: б\'є майже за три метри' },
  sawclub: { name: 'Сокира з пилки', need: { wood: 1, scrap: 2 }, tool: 'toolbox', out: ['sawclub', 1], time: 5, about: 'Рубає і зомбі, і дерева' },
  crossbow: { name: 'Арбалет', need: { wood: 3, scrap: 2, bandage: 1 }, tool: 'toolbox', out: ['crossbow', 1], time: 8, about: 'Майже безшумний, стріли можна підібрати' },
  bolts: { name: 'Арбалетні стріли', need: { wood: 1, scrap: 1 }, tool: 'knife', out: ['bolt', 5], time: 3, about: 'П\'ять стріл' },
  pipegun: { name: 'Самопал', need: { wood: 1, scrap: 2 }, tool: 'toolbox', out: ['pipegun', 1], time: 6, about: 'Один постріл 12 калібру зблизька. Клинить' },
  pipeshot: { name: 'Саморобна рушниця', need: { wood: 2, scrap: 3 }, tool: 'toolbox', out: ['pipeshot', 1], time: 7, about: 'Труба на дошці, 12 калібр. Клинить' },
  borz: { name: 'Саморобний ПП', need: { wood: 1, scrap: 5 }, tool: 'toolbox', out: ['borz', 1], time: 9, about: 'Стріляє чергами набоями 9×18. Клинить часто' },
  magborz: { name: 'Саморобний магазин', need: { scrap: 1 }, tool: 'toolbox', out: ['magborz', 1], time: 4, about: 'До саморобного ПП, 24 набої' },
  sawnoff: { name: 'Обріз', need: { shotgun: 1 }, tool: 'toolbox', out: ['sawnoff', 1], time: 5, about: 'Зі своєї двостволки: влазить у кобуру, зблизька страшний' },
  furpack: { name: 'Рюкзак зі шкіри', need: { hide: 4 }, tool: 'knife', out: ['backpack', 1], time: 5, about: 'Місце 7×6' },
};
/** Що можна пустити в діло: у руках, у сумках і (near) на землі поруч. */
const stock = (p, near = []) => [...(p.gear.carry ? [p.gear.carry] : []), ...['shoulder', 'shoulder2', 'holster', 'melee'].map((s) => p.gear[s]).filter(Boolean), ...containersOf(p).flatMap((c) => c.cargo), ...near];
export const cargoCount = (p, item, near) => stock(p, near).reduce((n, i) => n + (i.item === item ? i.count : 0), 0);
export const clothOf = (p) => stock(p).find((i) => ITEMS[i.item].cloth && !loaded(i));
export const has = (p, item, near) => { for (const i of allItems(p)) if (i.item === item) return true; return !!near?.some((i) => i.item === item); };
/** cloth: тканину вже вибрано (вона може лежати й на землі). */
export const canCraft = (p, id, near, cloth = null) => { const R = RECIPES[id]; return !!R && Object.entries(R.need).every(([i, n]) => cargoCount(p, i, near) >= n) && (!R.tool || has(p, R.tool, near)) && (!R.cloth || !!cloth || !!clothOf(p)); };
