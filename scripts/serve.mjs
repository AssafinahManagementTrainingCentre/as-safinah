// Local preview only. Serves public/ on loopback; never serves the repository root.
import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, relative, extname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { injectPublicSettings, publicSettings } from './public-site-config.mjs';

const root = await realpath(fileURLToPath(new URL('../public/', import.meta.url)));
const port = Number(process.env.PORT || 8080);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('PORT must be between 1024 and 65535.');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const inside = path => { const rel = relative(root, path); return !rel.startsWith('..') && !isAbsolute(rel); };

const settings = publicSettings(process.env);
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
  try {
    const url = new URL(req.url, 'http://localhost');
    const homepage = process.argv.includes('--intro') && url.pathname === '/';
    const path = resolve(root, homepage ? 'intro-home.html' : '.' + decodeURIComponent(url.pathname));
    if (!inside(path)) throw new Error('Outside public root');
    const target = await realpath((await stat(path)).isDirectory() ? resolve(path, 'index.html') : path);
    if (!inside(target)) throw new Error('Outside public root');
    let content = await readFile(target);
    if (target === resolve(root, 'index.html') || target === resolve(root, 'intro-home.html')) {
      content = Buffer.from(injectPublicSettings(content.toString('utf8'), settings));
    }
    res.writeHead(200, { 'Content-Type': mime[extname(target)] || 'application/octet-stream', 'Content-Length': content.length });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); }
});
server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Stop that preview or choose another PORT.` : error.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`As Safinah preview: http://127.0.0.1:${port}/\nServing public/ only. Press Ctrl+C to stop.`));
