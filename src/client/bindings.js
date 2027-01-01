/*
 * Клавіші гравця. Гра всюди питає звичну клавішу (KeyE, KeyY…), а тут лежить, що натиснути насправді: own = { звична: справжня }.
 * Нова справа з клавішею потребує запису в ACTIONS, інакше її не змінити. Цифри, Enter, Esc, Tab і F1 сталі.
 */
export const ACTIONS = [
  ['Голос і рація', [['KeyY', 'голос поруч'], ['Backquote', 'говорити в рацію'], ['KeyK', 'вікно рації'], ['KeyP', 'рація: живлення'], ['BracketLeft', 'рація: канал назад'], ['BracketRight', 'рація: канал уперед'], ['Minus', 'рація: частота нижче'], ['Equal', 'рація: частота вище']]],
  ['Рух', [['KeyW', 'вперед; впритул до авто без ручника: штовхати'], ['KeyS', 'назад'], ['KeyA', 'ліворуч'], ['KeyD', 'праворуч'], ['ShiftLeft', 'біг, а з піднятою зброєю: від бедра чи від плеча; за кермом вища передача'], ['KeyC', 'у гелікоптері нахил праворуч; пішки те саме, що Ctrl'], ['ControlLeft', 'сісти, а тримати: лягти; за кермом нижча передача, нейтраль і задня'], ['Mouse1', 'примружитись: тримати, трохи наближує'], ['Comma', 'визирнути ліворуч'], ['Period', 'визирнути праворуч'], ['Space', 'стрибок']]],
  ['Речі', [['KeyE', 'взяти, відчинити, тримати: сісти в авто чи вийти'], ['KeyQ', 'поєднати з рукою; у гелікоптері пересісти'], ['KeyR', 'перезарядити, тримати: розрядити; у авто й гелікоптері двигун, за пультом башти нова стрічка'], ['KeyB', 'глянути набої; у гелікоптері стабілізація'], ['KeyZ', 'режим вогню; за кермом нейтраль; у гелікоптері нахил ліворуч'], ['KeyX', 'прибрати з рук; за кермом ручник; у гелікоптері зависнути'], ['KeyG', 'викинути; у вантажному гелікоптері рампа, у бронетранспортері димова завіса'], ['KeyT', 'кинути; у гелікоптері керування мишею'], ['KeyF', 'ліхтарик, фари'], ['KeyN', 'нічне бачення'], ['KeyU', 'зняти чи поставити деталь авто (колесо: E), розібрати меблі у своєму домі']]],
  ['Вікна й авто', [['KeyJ', 'блокнот'], ['KeyM', 'мапа'], ['KeyO', 'жести, гурт, дуель'], ['AltLeft', 'меню авто, а пішки з A, D, W чи S: нахилитися вбік, уперед, назад'], ['KeyH', 'сигнал авто; у гелікоптері тримати висоту'], ['KeyV', 'камера в авто й гелікоптері']]],
];
export const KEYS = ACTIONS.flatMap(([, l]) => l.map(([k]) => k)), FIXED = ['Escape', 'Enter', 'NumpadEnter', 'Tab', 'F1', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', ...Array.from({ length: 10 }, (_, i) => `Digit${i}`)];
const NAMES = { Backquote: '~', BracketLeft: '[', BracketRight: ']', Minus: '−', Equal: '=', Space: 'Пробіл', ShiftLeft: 'Shift', ShiftRight: 'Правий Shift', ControlLeft: 'Ctrl', ControlRight: 'Правий Ctrl', AltLeft: 'Alt', AltRight: 'Правий Alt', CapsLock: 'Caps', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse1: 'Коліщатко', Mouse3: 'Миша 4', Mouse4: 'Миша 5' };
export const nameOf = (code) => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
const SPARE = ['Semicolon', 'Quote', 'Slash', 'Backslash', 'Insert', 'Home', 'End', 'PageUp', 'PageDown', 'Delete'];
const SAME = { ShiftRight: 'ShiftLeft', AltRight: 'AltLeft', ControlRight: 'ControlLeft' }; // двійники, доки їх не віддали під іншу справу. C пішки теж Ctrl (input.js): у браузері Ctrl+W закриває вкладку
export class Bindings {
  constructor(own = {}) { this.own = {}; for (const k of KEYS) if (typeof own?.[k] === 'string' && own[k] !== k && !FIXED.includes(own[k])) this.own[k] = own[k]; for (const k of KEYS) if (!this.own[k] && Object.values(this.own).includes(k)) this.own[k] = SPARE.find((c) => !Object.values(this.own).includes(c)) ?? k; this.turn(); } // нова справа гри не відбирає клавішу, яку гравець уже комусь віддав
  turn() { this.back = new Map(KEYS.map((k) => [this.real(k), k])); }
  real(k) { return this.own[k] ?? k; }
  /** Звична клавіша за натиснутою: null, якщо цю клавішу тепер ніщо не слухає. */
  logic(code) { const k = this.back.get(code); if (k) return k; if (SAME[code]) return this.back.get(SAME[code]) ?? null; return KEYS.includes(code) ? null : code; }
  name(k) { return nameOf(this.real(k)); }
  /** Ставить справі k клавішу code. Якщо та зайнята, справи міняються клавішами: повертає ту другу. false: клавіша стала. */
  set(k, code) { if (!KEYS.includes(k) || FIXED.includes(code)) return false; const other = this.back.get(code), was = this.real(k); this.own[k] = code; if (other && other !== k) this.own[other] = was; for (const q of KEYS) if (this.own[q] === q) delete this.own[q]; this.turn(); return other && other !== k ? other : null; }
  reset() { this.own = {}; this.turn(); }
  /** Підмінює назви клавіш у готовому тексті: <kbd>E</kbd> стає тим, що натискають тепер. */
  text(html) { return Object.keys(this.own).length ? html.replace(/<kbd>([^<]+)<\/kbd>/g, (all, n) => { const k = KEYS.find((q) => nameOf(q) === n); return k ? `<kbd>${this.name(k)}</kbd>` : all; }) : html; }
}
