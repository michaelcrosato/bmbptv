#!/usr/bin/env node
// Serves the game folder at http://127.0.0.1:27182. Browsers only let the game read its
// audio files over http, so opening index.html straight from disk plays no sound.
// Usage: node serve.mjs [port]      Set HOST=0.0.0.0 to play from another device.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
// 27182 is uncommon on purpose, so it rarely meets other local servers. Tests use 27183.
const port = Number(process.argv[2] || process.env.PORT || 27182);
const host = process.env.HOST || '127.0.0.1';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
};

createServer(async (req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400).end(); return; }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(root, path));
  // Serve the game only: not .git, .claude, tooling, or tests.
  const top = path.split('/')[1];
  if (!file.startsWith(root) || /\/\./.test(path) || ['node_modules', 'scripts', 'tests'].includes(top)) {
    res.writeHead(403).end();
    return;
  }

  let info;
  try { info = await stat(file); } catch {}
  if (!info?.isFile()) { res.writeHead(404, {'Content-Type': 'text/plain'}).end('Not found'); return; }

  const headers = {
    'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  };
  // Range requests let the browser seek and loop the music track.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  let start = 0, end = info.size - 1, status = 200;
  if (range && (range[1] || range[2])) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
    else start = Math.max(0, info.size - Number(range[2]));
    if (start > end) {
      res.writeHead(416, {'Content-Range': `bytes */${info.size}`}).end();
      return;
    }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
  }
  headers['Content-Length'] = end - start + 1;
  res.writeHead(status, headers);
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file, {start, end}).pipe(res);
}).on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: node serve.mjs ${port + 10}` : error.message);
  process.exit(1);
}).listen(port, host, () => {
  console.log(`Big Money Big Prizes TV: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`);
});
