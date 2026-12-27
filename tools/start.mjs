/*
 * Запуск без консолі: tools/app/splash.mjs (віконце «Завантаження») виконує цей файл у фоні, вивід іде в game.log, а віконце показує з нього останній рядок.
 * Мітки для віконця: [open] гру відкрито, [free] закрийся, бо зараз міняється сама програма.
 */
import { main as update } from './update.mjs';

await update({ out: 'log', swap: async () => { console.log('[free]'); await new Promise((ok) => setTimeout(ok, 2000)); } });
const code = process.exitCode; process.exitCode = 0; if (code) console.log('Не все вдалося оновити, пробую запустити гру.');
const { play } = await import('./play.mjs'); await play(() => console.log('[open]')); // після оновлення, щоб узяти вже нову версію
