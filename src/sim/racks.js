/*
 * Багажні місця авто: куди стає скриня, ящик чи діжка. Свої для кожної моделі: у легковика дах, у пікапа кузов, у бусика три місця на даху.
 * [гніздо, назва, x, y, z, найбільша ширина, висота, довжина]; y: на чому стоїть. Гнізда живуть у v.att поруч із деталями, але деталями не рахуються.
 */
const roof = (y, l, w = 1.05) => l.map((z, i) => [`rack${i + 1}`, l.length > 1 ? `Дах ${i + 1}` : 'Дах', 0, y, z, w, 1, 1.4]);
export const RACKS = {
  niva: roof(1.7, [0.56]), volga: roof(1.53, [0.28]), zhiguli: roof(1.49, [0.3]), lanos: roof(1.48, [0.34]), zaz: roof(1.45, [0.22], 0.85), golf: roof(1.47, [0.34]),
  bus: roof(2.15, [-0.75, 0.72]), van: roof(2.02, [-0.5, 0.92]), uaz: [['rack1', 'Корма', 0, 0.98, 1.42, 0.85, 0.6, 0.5]],
  pickup: [['rack1', 'Кузов 1', -0.37, 0.74, 1.53, 0.7, 1, 0.86], ['rack2', 'Кузов 2', 0.37, 0.74, 1.53, 0.7, 1, 0.86], ['rack3', 'Кузов, край', 0, 0.74, 2.14, 1.4, 1, 0.42]],
  raptor: [['rack1', 'Кузов 1', -0.42, 0.93, 1.62, 0.8, 1, 0.9], ['rack2', 'Кузов 2', 0.42, 0.93, 1.62, 0.8, 1, 0.9], ['rack3', 'Кузов, край', 0, 0.93, 2.38, 1.5, 1, 0.58], ['rack4', 'Дах', 0, 1.99, 0.1, 1.1, 0.7, 1.4]],
};
export const racksOf = (type) => (RACKS[type] ?? []).map((r) => r[0]);
export const rackAt = (type, slot) => RACKS[type]?.find((r) => r[0] === slot) ?? null;
/** Як стане ящик: 'along' довшим боком уздовж авто, 'across' упоперек, null: завеликий. */
export function rackFits(type, slot, d) {
  const R = rackAt(type, slot); if (!R || !d.dim) return null; const [w, h, l] = d.dim, [, , , , , W, H, L] = R; if (h > H) return null;
  const a = w <= W && l <= L, b = l <= W && w <= L; return a && (!b || W >= L || l > w) ? 'across' : b ? 'along' : a ? 'across' : null;
}
