// Usage: npm run dev  -> serve the game and open it in the browser (next free port if 3000 is taken)
//        PORT=4317 node scripts/serve.mjs  -> exact port, fail if taken (used by the tests)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { exec } from 'node:child_process';
import { extname, isAbsolute, join, normalize, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIXED_PORT = process.env.PORT ? Number(process.env.PORT) : null;
const OPEN = process.argv.includes('--open');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
};

function resolveFile(url) {
  let path;
  try {
    path = decodeURIComponent(new URL(url, 'http://x').pathname);
  } catch {
    return null;
  }
  const file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
  const rel = relative(ROOT, file);
  const top = rel.split(sep)[0];
  if (rel.startsWith('..') || isAbsolute(rel) || top === '.git' || top === 'node_modules') return null;
  return file;
}

const server = createServer(async (req, res) => {
  const file = resolveFile(req.url);
  if (!file) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
}

server.once('listening', () => {
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}`;
  const note = FIXED_PORT === null && port !== 3000 ? ` (port 3000 was busy, so using ${port})` : '';
  console.log(`\n  Big Money Big Prizes TV is running at ${url}${note}\n  Press Ctrl+C to stop.\n`);
  if (OPEN) openBrowser(url);
});

function listen(port, triesLeft) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && FIXED_PORT === null && triesLeft > 0) return listen(port + 1, triesLeft - 1);
    console.error(err.code === 'EADDRINUSE'
      ? `Port ${port} is already in use by another program. Close it, or run with a different PORT.`
      : `Could not start the server: ${err.message}`);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1');
}

listen(FIXED_PORT ?? 3000, 20);
