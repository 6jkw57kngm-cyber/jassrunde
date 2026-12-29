// Test-only static server. Mirrors the GitHub Pages /jassrunde/ subpath.
// Only app-shell resources are exposed, on loopback, with no build step.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const base = '/jassrunde/';
const files = new Set([
  'index.html', 'style.css', 'engine.js', 'cards.js', 'net.js', 'motion.js',
  'ui.js', 'peerjs.min.js', 'sw.js', 'manifest.json', 'icon.png', 'icon-192.png'
]);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
};

http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const name = pathname === base ? 'index.html' :
    pathname.startsWith(base) ? pathname.slice(base.length) : '';
  if (!files.has(name)) {
    res.writeHead(404).end('Not found');
    return;
  }
  fs.readFile(path.join(root, name), (error, bytes) => {
    if (error) {
      res.writeHead(500).end('App shell file missing');
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(name)],
      'Content-Length': bytes.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  });
}).listen(4173, '127.0.0.1', () => console.log('Jassrunde QA listening'));
