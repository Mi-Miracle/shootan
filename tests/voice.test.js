import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { TICK, VOICE } from '../src/sim/config.js';
import { Host } from '../src/net/host.js';
import { Replica } from '../src/net/replica.js';
import { BYTES, DOWN, FRAME, MARK, NEAR, OVER, RADIO, RATE, UP, numOf, squeeze, unfold } from '../src/net/voice.js';
import { Voice } from '../src/client/voice.js';

const map = new ZoneMap(), I0 = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
const speech = (n, k = 0.4) => Float32Array.from({ length: FRAME }, (_, i) => { const t = (n * FRAME + i) / RATE; return k * (Math.sin(t * 900) * 0.6 + Math.sin(t * 2900) * 0.3 + Math.sin(t * 6100) * 0.1) * (0.6 + 0.4 * Math.sin(t * 25)); });
const pack = (seq, flags, s, k) => { const b = new Uint8Array(UP + BYTES); b[0] = MARK; b[1] = flags; b[2] = seq & 255; b[3] = seq >> 8; squeeze(speech(seq, k), s, b, UP); return b; };
function party(names) {
  const host = new Host({ map }), W = host.world, wires = []; W.happen.next = W.storm.t = 1e9; const all = names.map((name) => { const g = { got: [] }; g.c = host.connect((s) => { if (typeof s === 'string') wires.push(() => g.r.receive(s)); else g.got.push(s); }); g.r = new Replica({ map: new ZoneMap(), send: (s) => wires.push(() => host.receive(g.c, s)), who: { name, token: `${name}-token-0123456789`, key: '' } }); return g; });
  const go = (sec) => { for (let i = 0; i < sec / TICK; i++) { for (const f of wires.splice(0)) f(); W.zombies = []; host.step(); for (const g of all) { g.r.send(I0); g.r.update(TICK); } } }; go(0.4); for (const g of all) { g.p = W.players.get(g.r.id); g.p.cheat = { god: true, ghost: true }; } return { host, W, all, go };
}
const stand = (p, x, z) => Object.assign(p, { x, z, y: map.terrain.height(x, z) + 0.05, vx: 0, vz: 0, vehicle: null }), give = (W, p, f) => { const r = Object.assign(W.make('radio'), { on: true, ch: 0, mem: Array(8).fill(f), vol: 3 }); p.gear.carry = r; return r; };

test('Голос: стиснення вчетверо лишає мову розбірливою, кожен шматок самостійний', () => {
  const s = { v: 0, i: 0 }; let err = 0, all = 0; for (let n = 0; n < 30; n++) { const x = speech(n), b = new Uint8Array(BYTES); squeeze(x, s, b, 0); const y = unfold(b, 0); if (n < 2) continue; for (let i = 0; i < FRAME; i++) { err += (x[i] - y[i]) ** 2; all += x[i] ** 2; } } const db = 10 * Math.log10(all / err); assert.ok(db > 20, `сигнал до шуму ${db.toFixed(1)} дБ`); assert.ok(BYTES * RATE / FRAME < 8200, 'байтів за секунду');
  const loud = new Float32Array(FRAME).fill(5), b = new Uint8Array(BYTES); squeeze(loud, s, b, 0); squeeze(new Float32Array(FRAME).fill(NaN), s, b, 0); assert.ok(unfold(b, 0).every((v) => Math.abs(v) <= 1)); assert.ok(unfold(new Uint8Array(BYTES).fill(255), 0).every(Number.isFinite));
});
test('Голос поруч: чує той, хто близько, далекий і мертвий ні; зомбі теж чують', () => {
  const { host, W, all: [a, b, c], go } = party(['Оля', 'Тарас', 'Іван']); stand(a.p, 900, 8200); stand(b.p, 910, 8200); stand(c.p, 900 + VOICE.near + 20, 8200); const s = { v: 0, i: 0 }, noises = []; W.noise = (x, z, r) => noises.push(r); const m = pack(1, NEAR, s); host.hear(a.c, m); assert.equal(b.got.length, 1); assert.equal(c.got.length, 0); assert.equal(a.got.length, 0, 'себе не чує');
  const q = b.got[0]; assert.equal(q.length, DOWN + BYTES); assert.equal(q[1], NEAR); assert.equal(q[4] | q[5] << 8, numOf(a.r.id)); assert.deepEqual(unfold(q, DOWN), unfold(m, UP)); assert.ok(noises.some((r) => r > VOICE.noise[0])); go(0.15); assert.equal(b.r.world.players.get(a.r.id).voice, 1, 'видно, що говорить'); go(0.6); assert.ok(!b.r.world.players.get(a.r.id).voice);
  b.p.alive = false; host.hear(a.c, pack(2, NEAR, s)); assert.equal(b.got.length, 1); b.p.alive = true; a.p.alive = false; host.hear(a.c, pack(3, NEAR, s)); assert.equal(b.got.length, 1);
});
test('Голос: сервер не дає засипати інших і не вірить чужому сміттю', () => {
  const { host, all: [a, b] } = party(['Оля', 'Тарас']); stand(a.p, 900, 8200); stand(b.p, 905, 8200); for (const junk of [new Uint8Array(0), new Uint8Array(5), new Uint8Array(UP + BYTES), new Uint8Array(60000).fill(86)]) host.hear(a.c, junk); assert.equal(b.got.length, 0); const s = { v: 0, i: 0 }; for (let i = 0; i < 400; i++) host.hear(a.c, pack(i, NEAR, s)); assert.ok(b.got.length >= 15 && b.got.length < 40, `${b.got.length}`); const c = host.connect(() => {}); host.hear(c, pack(1, NEAR, s));
});
test('Рація: чути на спільній частоті за кілометри, на іншій ні, далеко крізь шум, поруч із власником теж', () => {
  const { host, W, all: [a, b, c] } = party(['Оля', 'Тарас', 'Іван']), s = { v: 0, i: 0 }, say = () => { for (const g of [b, c]) g.got.length = 0; host.hear(a.c, pack(1, NEAR | RADIO, s)); }; stand(a.p, 900, 8200); stand(b.p, 3500, 8200); stand(c.p, 3508, 8200); for (const g of [a, b, c]) for (const [k, it] of Object.entries(g.p.gear)) if (it?.item === 'radio') g.p.gear[k] = null;
  say(); assert.equal(b.got.length, 0, 'без рацій тиша'); const ra = give(W, a.p, 1440), rb = give(W, b.p, 1440); say(); assert.equal(b.got[0][1], RADIO); assert.ok(b.got[0][6] > 230, 'чисто'); assert.equal(c.got[0][1], OVER, 'сусід чує з динаміка'); assert.equal(c.got[0][7] | c.got[0][8] << 8, numOf(b.r.id));
  rb.mem[0] = 1441; say(); assert.equal(b.got.length + c.got.length, 0, 'сусідня поділка: нічого'); ra.mem[0] = 1523.75; rb.mem[0] = 1523.7; say(); assert.equal(b.got.length, 0); rb.mem[0] = 1523.75; say(); assert.equal(b.got[0][1], RADIO, 'своя частота'); ra.mem[0] = 1440; rb.mem[0] = 1450; say(); assert.equal(b.got.length + c.got.length, 0, 'інша частота'); rb.mem[0] = 1440; rb.on = false; say(); assert.equal(b.got.length, 0); rb.on = true; ra.on = false; say(); assert.equal(b.got.length, 0); ra.on = true;
  stand(b.p, 9000, 8200); say(); const weak = b.got[0][6]; assert.ok(weak > 20 && weak < 200, `${weak}`); stand(b.p, 900 + VOICE.radio[1] + 100, 8200); say(); assert.equal(b.got.length, 0, 'поза межею'); stand(b.p, 905, 8200); say(); assert.equal(b.got[0][1], NEAR, 'поруч чути й так');
});
test('Рація: частоту чужої рації не видно навіть у повідомленнях сервера', () => {
  const { W, all: [a, b], go } = party(['Оля', 'Тарас']); stand(a.p, 900, 8200); stand(b.p, 905, 8200); give(W, a.p, 1523.75); go(0.4); const seen = b.r.world.players.get(a.r.id).gear.carry; assert.equal(seen?.item, 'radio'); assert.equal(seen.mem, undefined); assert.deepEqual(a.r.me.gear.carry.mem[0], 1523.75);
});

test('Кнопка рації пищить раз на натискання і раз на відпускання', () => {
  const heard = [], v = new Voice({ peep: (down) => heard.push(down), click() {} }, () => {}), me = { air: { f: 1440, vol: 2 } }; v.state = 'ready'; v.mic = { state: 'running' };
  v.key('radio', true, {}); assert.deepEqual(heard, [], 'рація вимкнена'); v.key('radio', true, me); v.key('radio', true, me); assert.deepEqual(heard, [true]); v.key('radio', false); v.key('radio', false); assert.deepEqual(heard, [true, false]);
  v.key('near', true, me); v.key('near', false); assert.equal(heard.length, 2, 'голос поруч не пищить'); v.key('radio', true, me); v.release(); v.release(); assert.deepEqual(heard.slice(2), [true, false], 'вікно втратило фокус');
});
