# Шутан: правила проєкту

- Мета: гра, схожа на DayZ. Зараз 3D від першої особи, наодинці, у браузері. Далі онлайн.
- `src/sim/` не має знати про браузер, DOM чи three.js: цей код потім запуститься на Node-сервері.
- Клієнт змінює світ лише через `connection.send(input)` та `connection.act(action)`. Перевірки дій живуть у `src/sim/world.js`.
- Для онлайну: зробити `NetConnection` з тим самим інтерфейсом, що й `LocalConnection` у `src/client/connection.js`.
- Числа балансу тримати в `src/sim/config.js`, предмети в `src/sim/items.js`, 3D-моделі предметів у `src/client/items3d.js`.
- Речі: `src/sim/inventory.js` (сітка, контейнери), модулі зброї й деталі авто лежать у `att`, вміст у `cargo`. Нова річ потребує запису в `items.js` і моделі в `MODELS` з `items3d.js`.
- Транспорт: фізика й габарити в `src/sim/vehicles.js`, форма кузова кожного авто в `src/client/carspecs.js`, поверхня й панелі в `src/client/carbody.js`, збирання моделі в `src/client/vehicles3d.js`. Нове авто: записи у `VEHICLES` і `SPEC`, тон двигуна в `audio.js`, місце у `worldgen.js` (через `rng2` з `late: true`, щоб решта острова не змінилася).
- Збірка авто: гнізда `CAR_SLOTS`/`slotsOf`, порядок робіт `mountTrouble`, каркас `bareFrame` у `vehicles.js`; дії `mount`/`wrench` у `world.js`; предмети з `mount` ставляться за час і лише з `toolbox`. Порожнє гніздо це `null`, нема гнізда: ключа немає. `v.raw`: нефарбований каркас; `it.dye`: колір авто-донора (`carColor` у `carspecs.js`). Знімні двері й задню кришку `carve()` вирізає з готового кузова у `vehicles3d.js`. У «Запорожця» `rear`: спереду гніздо `trunk`, ззаду `hood`. Нові авто на острові для старих збережень: `late: 2` і `fleet` у `world.js`.
- Руйнування: `src/sim/damage.js`; матеріали `MATTER`, речі `BREAK` (матеріал і об'єм), пороги авто `CRASH` у `config.js`. Крихкі речі дає `map.breakables` (номер сталий для зерна), зламані лежать у `world.broken`. Нова річ, що ламається, потребує запису в `BREAK`. Стан авто: `v.wear`, малює `applyWear` у `vehicles3d.js`. Уламки: `debris.js`, крихти: `effects.js`, обробка кадру: `post.js`.
- Зір і слух (зомбі, тварини): `src/sim/senses.js`, числа в `config.js`. Тварини: `src/sim/animals.js`, моделі в `src/client/animals3d.js`. Погода, тепло, хвороби, вогнище, ремесло (`RECIPES`): `src/sim/survival.js`. Дощ, вогонь і каміння малює `src/client/world3d.js`.
- Декор без колізій (наличники, картини, пеньки) ставить `decor()` у `scenery.js`, моделі в `props3d.js`.
- Екрани: `inventory-ui.js` (перетягування), `mapview.js` (мапа), `doll.js` (фігура гравця), `hud.js` (решта).
- `dev/gallery.html?v=items|guns|humans|portrait|face|animals|cars|props` (для авто ще `&one=niva&hit=1..3&off=doorL,hood&frame=1`) показує моделі окремо від гри (лише в режимі dev).
- Збереження: ключ у `connection.js` і поле `v` у `world.js`. Якщо формат змінився, збільшити обидва.
- Тексти в грі українською.
- Моделі, текстури й звуки створюються кодом, зовнішніх файлів немає.
- Перевірка: `npm test`, `npm run build`. У режимі dev є `window.__game`; `window.__manual = true` зупиняє цикл, далі кадри крутить `__game.frame(ms)`.
- Автооновлення: `tools/update.mjs`, його викликає `play.bat`. Гравці отримують усе, що запушено в основну гілку, тому перед пушем проганяти `npm test` і `npm run build`.
