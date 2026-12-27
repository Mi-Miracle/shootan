// Замість GitHub у перевірках: віддає версію гілки, архів і окремі файли з цієї теки Git.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';

/** Вертає { url, stop }. rev() каже, який коміт зараз останній. */
export async function hub(root, rev = () => 'HEAD') {
  const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 4e8 }), sha = () => git('rev-parse', rev()).toString().trim();
  const s = createServer((q, r) => {
    try {
      const p = new URL(q.url, 'http://x').pathname, a = /^\/archive\/([0-9a-f]{40})\.tar\.gz$/.exec(p); if (p === '/info/refs') { r.end(`001e# service=git-upload-pack\n0000015b${sha()} HEAD\0symref=HEAD:refs/heads/master\n003f${sha()} refs/heads/master\n0000`); return; }
      if (a) { r.end(git('archive', '--format=tar.gz', `--prefix=shootan-${a[1]}/`, a[1])); return; } if (p.startsWith('/raw/')) { r.end(git('show', `${rev()}:${p.slice(5)}`)); return; } r.writeHead(404); r.end();
    } catch { r.writeHead(500); r.end(); }
  }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); return { url: `http://127.0.0.1:${s.address().port}`, stop: () => { s.closeAllConnections(); s.close(); } };
}
