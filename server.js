'use strict';
// The PC server: serves the game files and runs the game logic in core.js. Used by the desktop app and Host Paranoia.bat.
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 3000;
/* ---------- static files ---------- */
// Files the server writes (ranks, logs, bug reports, the dev password) go in PARANOIA_DATA when the desktop app sets it,
// because the app's own folder is read-only once installed.
const DATA = process.env.PARANOIA_DATA || __dirname; try { fs.mkdirSync(DATA, { recursive: true }); } catch {}
const PUB = path.join(__dirname, 'public'), zlib = require('zlib'), zips = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (p === '/health') { res.writeHead(200); return res.end('ok'); }
  if (p === '/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); return res.end(`window.PN = ${JSON.stringify({ static: false, pages: process.env.PARANOIA_PAGES || '', releases: process.env.PARANOIA_RELEASES || '', relay: RELAY, topic: TOPIC })};`); }
  if (p === '/link') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); return res.end(global.paranoiaLink || ''); }
  if (p === '/') p = '/index.html';
  const f = path.normalize(path.join(PUB, p));
  if (!f.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    const H = { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': /vendor|fonts/.test(p) ? 'public, max-age=604800' : 'no-cache', Vary: 'Accept-Encoding' };
    if (/\.(js|css|html)$/.test(f) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { const z = zips.get(f); H['Content-Encoding'] = 'gzip'; if (z && z.r.equals(b)) { res.writeHead(200, H); return res.end(z.b); } return zlib.gzip(b, (e2, o) => { if (e2) { delete H['Content-Encoding']; res.writeHead(200, H); return res.end(b); } zips.set(f, { r: b, b: o }); res.writeHead(200, H); res.end(o); }); }
    res.writeHead(200, H); res.end(b);
  });
});
const RELAY = process.env.PARANOIA_RELAY || 'https://ntfy.sh', TOPIC = process.env.PARANOIA_TOPIC || 'paranoia-party-rooms-v1-';
const core = require('./core')({
  load: n => { try { return fs.readFileSync(path.join(DATA, n), 'utf8'); } catch { return null; } },
  save: (n, t) => { try { fs.writeFileSync(path.join(DATA, n), t); } catch {} },
  append: (n, t) => fs.appendFile(path.join(DATA, n), t, () => {})
});
global.paranoiaAnnounceAll = core.announceAll;
const wss = new WebSocketServer({ server, maxPayload: 200 * 1024 });
wss.on('connection', ws => { ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {}); const h = core.attach(ws); ws.on('message', raw => h.message(String(raw))); ws.on('close', h.close); });
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } core.sweep(); }, 15000);
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Paranoia may already be running in another window.` : e); process.exit(1); });
server.listen(PORT, () => console.log(`\n  Paranoia is running.\n  On this computer: http://localhost:${PORT}\n`));
