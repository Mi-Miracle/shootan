import { H, W, drawLivery, thumb } from './livery.js';

/* Малює аерографію окремо від гри, щоб кадри не затиналися. Приходить { key, type, art, mini }, повертає { key, px, mini }: точки полотна або малої картинки. */
const mk = (w, h) => new OffscreenCanvas(w, h);
onmessage = ({ data: { key, type, art, mini } }) => { const px = mini ? thumb(mk, type, art) : drawLivery(mk, type, art).getContext('2d').getImageData(0, 0, W, H).data; postMessage({ key, px, mini }, [px.buffer]); };
