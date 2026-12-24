import { ITEMS } from './items.js';

// Інвентар: масив комірок, у кожній null або { item, count, ammo? }.
export const makeSlots = (n) => new Array(n).fill(null);

/** Кладе предмет в інвентар. Повертає, скільки не влізло. */
export function addStack(slots, stack) {
  const max = ITEMS[stack.item].stack ?? 1;
  let left = stack.count;
  if (max > 1) {
    for (const s of slots) {
      if (!left) break;
      if (s && s.item === stack.item && s.count < max) {
        const n = Math.min(left, max - s.count);
        s.count += n; left -= n;
      }
    }
  }
  for (let i = 0; i < slots.length && left > 0; i++) {
    if (slots[i]) continue;
    const n = Math.min(left, max);
    slots[i] = { ...stack, count: n };
    left -= n;
  }
  return left;
}

export const countItem = (slots, item) =>
  slots.reduce((sum, s) => sum + (s && s.item === item ? s.count : 0), 0);

/** Забирає до n предметів. Повертає, скільки забрали. */
export function takeItem(slots, item, n) {
  let got = 0;
  for (let i = slots.length - 1; i >= 0 && got < n; i--) {
    const s = slots[i];
    if (!s || s.item !== item) continue;
    const k = Math.min(n - got, s.count);
    s.count -= k; got += k;
    if (!s.count) slots[i] = null;
  }
  return got;
}

export function moveSlot(slots, from, to) {
  if (from === to || !slots[from] || !(to in slots)) return;
  const a = slots[from], b = slots[to];
  const max = ITEMS[a.item].stack ?? 1;
  if (b && b.item === a.item && max > 1) {
    const n = Math.min(a.count, max - b.count);
    b.count += n; a.count -= n;
    if (!a.count) slots[from] = null;
    return;
  }
  slots[to] = a; slots[from] = b;
}
