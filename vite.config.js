import { media } from './tools/media.mjs';

/* Гра наодинці: сервер vite роздає ще й теку music та радіостанції. Збірці це не потрібно, там те саме робить tools/host.mjs. */
export default { plugins: [{ name: 'music', apply: 'serve', configureServer(s) { const M = media(); s.middlewares.use((q, r, next) => { if (!M.handle(q, r)) next(); }); s.httpServer?.on('close', () => M.stop()); } }], server: { watch: { ignored: ['**/music/**', '**/server/**'] } } };
