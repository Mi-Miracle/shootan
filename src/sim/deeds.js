import { ITEMS } from './items.js';

/*
 * Чим людина зайнята, одним словом: це бачать інші гравці, а рухи до слів добирає src/client/deeds.js.
 * eat, dress, craft, pick, high, open, dig, sow, reap, pour, kneel, reload, push.
 */
const USE = { food: 'eat', drink: 'eat', medical: 'dress' }, ACT = {
  reload: 'reload', belt: 'reload', pods: 'craft', shells: 'reload', tube: 'craft', grab: 'craft', study: 'craft', eject: 'reload', unjam: 'reload', rounds: 'craft', check: 'craft', craft: 'craft', lid: 'craft', cap: 'craft', cells: 'craft', paint: 'craft', wrench: 'craft',
  wheel: 'kneel', build: 'kneel', raise: 'kneel', mend: 'kneel', strip: 'kneel', skin: 'kneel', trap: 'kneel', disarm: 'kneel', unsnag: 'kneel', dig: 'dig', open: 'open', fluid: 'pour',
};
export function deedOf(p) {
  const a = p.action; if (!a) return p.shove ? 'push' : undefined; if (a.type === 'use') return USE[ITEMS[a.item]?.kind] ?? 'craft';
  if (a.type === 'forage') return a.high ? 'high' : 'pick'; if (a.type === 'memo') return 'high'; if (a.type === 'yard') return a.what === 'honey' ? 'high' : 'pick'; if (a.type === 'tend') return a.do === 'water' ? 'pour' : a.do === 'reap' ? 'reap' : 'sow'; return ACT[a.type];
}
/** Те саме для людей Зони: перев'язується, обшукує тіло, порається біля худоби. */
export const choreOfMan = (z) => (z.state === 'chase' && z.patch > 0 ? 'dress' : z.prey && z.rob > 0 ? 'kneel' : z.job2 && z.low && z.state !== 'chase' ? 'sow' : undefined);
