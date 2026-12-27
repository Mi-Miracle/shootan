import * as THREE from 'three';
import { PAINTS } from '../sim/paints.js';
import { FRAME, H, TH, TW, W, drawLivery, flips, thumb } from './livery.js';
import { carPaint } from './parts.js';

/*
 * Аерографія на кузові: полотна з livery.js малює фоновий livery.worker.js, тут вони стають текстурами. Доки полотно не готове, авто просто в кольорі.
 * topPaint(тип, { c, art }) дає готовий матеріал фарби. Полотен тримаємо KEEP: старіші лишаються лише в тих авто, що їх носять.
 */
const KEEP = 6, sheets = new Map(), jobs = new Map(), FIN = { gloss: [0.3, 0.08, 1, 0.06], matte: [0.72, 0.1, 0.05, 0.6], metal: [0.36, 0.55, 0.9, 0.1], candy: [0.26, 0.42, 1, 0.04], flip: [0.3, 0.5, 1, 0.05] };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let worker = null; try { if (typeof OffscreenCanvas !== 'undefined') worker = Object.assign(new Worker(new URL('./livery.worker.js', import.meta.url), { type: 'module' }), { onmessage: ({ data: { key, px, mini: m } }) => { if (!m) ready(key, px); else if (mini?.key === key) mini.got(px); }, onerror: () => { worker = null; for (const k of [...jobs.keys()]) paintHere(k); } }); } catch { worker = null; }
const blank = () => new Uint8Array(4);
function ready(key, px) { const t = jobs.get(key); jobs.delete(key); if (!t) return; t.dispose(); t.image = { data: new Uint8Array(px.buffer ?? px), width: W, height: H }; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; sheetDone?.(key); }
function paintHere(key) { const [type, art] = key.split('|'); ready(key, drawLivery(canvas, type, art).getContext('2d').getImageData(0, 0, W, H).data); }
/** Хто чекає на готове полотно (тести й галерея). */
let sheetDone = null; export const onSheet = (f) => { sheetDone = f; }; export const pending = () => jobs.size;
export function sheet(type, art) {
  const key = `${type}|${art}`; let t = sheets.get(key); if (t) { sheets.delete(key); sheets.set(key, t); return t; }
  t = new THREE.DataTexture(blank(), 1, 1, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; sheets.set(key, t); while (sheets.size > KEEP) { const [k, q] = sheets.entries().next().value; sheets.delete(k); q.dispose(); } if (art === 'none') return t;
  jobs.set(key, t); if (worker) worker.postMessage({ key, type, art }); else setTimeout(() => paintHere(key)); return t;
}
/** Маленькі картинки малюнків для вікна вибору: по одній, щоб велике полотно не чекало в черзі. ready(тип, малюнок, canvas). */
const minis = new Map(); let mini = null;
export function thumbs(type, arts, ready) {
  const list = [...arts], next = () => {
    const art = list.shift(); if (!art) return; const key = `${type}|${art}`, got = (px) => { const c = canvas(TW, TH); c.getContext('2d').putImageData(new ImageData(px, TW, TH), 0, 0); minis.set(key, c); ready(type, art, c); next(); };
    if (minis.has(key)) { ready(type, art, minis.get(key)); next(); } else if (worker) { mini = { key, got }; worker.postMessage({ key, type, art, mini: true }); } else setTimeout(() => got(thumb(canvas, type, art)));
  }; next();
}
/** Матеріал фарби для вигляду { c, art }. Звичайна емаль (plain) лягає на будь-яке авто без полотна. */
export function topPaint(type, { c, art }, rust = 0.05) {
  const P = PAINTS[c] ?? PAINTS.graphite, F = FRAME[type]; if (!F || P.fin === 'plain') return carPaint(P.c, rust); const { s = 1, up = 0 } = F, L = F.R - F.F;
  const m = carPaint(P.c, 0.05, { map: sheet(type, art), span: [F.F * s, F.R * s], fit: [s, up], turn: flips(type, art).map((q) => q.map((z) => (z - F.F) / L)), to: P.to }), [r, k, coat, cr] = FIN[P.fin]; Object.assign(m, { roughness: r, metalness: k, clearcoat: coat, clearcoatRoughness: cr }); return m;
}
