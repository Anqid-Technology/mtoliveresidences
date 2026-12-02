// Minimal static server for dist/ with Netlify-style clean URLs. Used by the audit scripts.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.ico': 'image/x-icon' };

export function serve(root = 'dist', port = 4321) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    const candidates = path.endsWith('/') ? [path + 'index.html'] : [path, path + '.html', path + '/index.html'];
    for (const c of candidates) {
      const file = join(root, c);
      try {
        const s = await stat(file);
        if (!s.isFile()) continue;
        const ext = extname(file);
        const headers = { 'Content-Type': TYPES[ext] ?? 'application/octet-stream' };
        if (file.includes('_astro') || file.includes('fonts')) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
        let body = await readFile(file);
        // Netlify serves text assets compressed; match that so Lighthouse numbers are realistic.
        if (/\.(html|css|js|mjs|json|svg|xml|txt)$/.test(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
          body = gzipSync(body);
          headers['Content-Encoding'] = 'gzip';
        }
        res.writeHead(200, headers);
        res.end(body);
        return;
      } catch { /* try next */ }
    }
    try {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(await readFile(join(root, '404.html')));
    } catch {
      res.writeHead(404); res.end('Not found');
    }
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, url: `http://localhost:${port}` })));
}

if (process.argv[1] && process.argv[1].endsWith('serve.mjs')) {
  const { url } = await serve('dist', Number(process.env.PORT ?? 4321));
  console.log(`Serving dist at ${url}`);
}
