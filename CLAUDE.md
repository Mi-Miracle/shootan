# Шутан: правила проєкту

- Мета: гра, схожа на DayZ. Зараз 3D від першої особи, наодинці, у браузері. Далі онлайн.
- `src/sim/` не має знати про браузер, DOM чи three.js: цей код потім запуститься на Node-сервері.
- Клієнт змінює світ лише через `connection.send(input)` та `connection.act(action)`. Перевірки дій живуть у `src/sim/world.js`.
- Для онлайну: зробити `NetConnection` з тим самим інтерфейсом, що й `LocalConnection` у `src/client/connection.js`.
- Числа балансу тримати в `src/sim/config.js`, предмети в `src/sim/items.js`, 3D-моделі предметів у `src/client/items3d.js`.
- Тексти в грі українською.
- Моделі, текстури й звуки створюються кодом, зовнішніх файлів немає.
- Перевірка: `npm test`, `npm run build`. У режимі dev є `window.__game`; `window.__manual = true` зупиняє цикл, далі кадри крутить `__game.frame(ms)`.
