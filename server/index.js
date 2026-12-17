// Server Coretan: menyajikan hasil build (dist/) dan menangani battle online lewat WebSocket.
// Jalankan: npm start  (atau npm run dev saat development).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createHub } from './battle.js';

// Saat development (--dev) server selalu di 8787 supaya tidak bentrok dengan Vite.
const PORT = process.argv.includes("--dev") ? 8787 : Number(process.env.PORT) || 8787;
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');


// ---------- File statis ----------

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(hub.stats()));
    return;
  }
  let file = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end();
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  if (!fs.existsSync(file)) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Server battle Coretan berjalan. Jalankan "npm run build" untuk menyajikan websitenya dari sini, atau buka http://localhost:5173 saat development.');
    return;
  }
  const ext = path.extname(file);
  res.writeHead(200, {
    'content-type': MIME[ext] ?? 'application/octet-stream',
    'cache-control': file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  fs.createReadStream(file).pipe(res);
});

// ---------- Battle ----------

const hub = createHub();
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });

wss.on('connection', (ws) => {
  const link = hub.open({
    send: (text) => {
      if (ws.readyState === 1) ws.send(text);
    },
    close: (code, reason) => ws.close(code, reason),
  });
  ws.on('message', (data) => link.message(String(data)));
  ws.on('close', () => link.close());
  ws.on('error', () => link.close());
});

server.listen(PORT, () => {
  console.log(`Server Coretan berjalan di http://localhost:${PORT} (battle: /ws)`);
});
