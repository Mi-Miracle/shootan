import { render } from './tunes.js';

/* Рахує пісні магнітоли окремо від гри, щоб приймач озивався одразу й кадри не затиналися. Приходить { key, id, i }, повертає { key, pcm }. */
onmessage = ({ data: { key, id, i } }) => { const g = render(id, i); let s; do s = g.next(); while (!s.done); postMessage({ key, pcm: s.value }, [s.value.buffer]); };
