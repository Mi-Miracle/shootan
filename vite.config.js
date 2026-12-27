import { lobby } from './tools/lobby.mjs';
import { media } from './tools/media.mjs';

/* Гра наодинці: сервер vite роздає ще й теку music та радіостанції і вміє запустити сервер для друзів. Збірці це не потрібно, там те саме робить tools/host.mjs. */
export default { plugins: [{ name: 'music', apply: 'serve', configureServer(s) { const M = media(), F = lobby(); s.middlewares.use((q, r, next) => { if (!M.handle(q, r) && !F.handle(q, r)) next(); }); s.httpServer?.on('close', () => { M.stop(); F.stop(); }); } }], server: { watch: { ignored: ['**/music/**', '**/server/**', '**/dist/**'] } } };
