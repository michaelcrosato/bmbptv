// Usage: npm run dev                     -> serve the game and open it in the browser (next free port if 3000 is taken)
//        npm run dev -- --lan            -> also reachable from phones on the same Wi-Fi (prints the address)
//        PORT=47317 node scripts/serve.mjs -> exact port, fail if taken (used by the tests)
// POST /__rec saves a flight recording (F10 in the game) to recordings/<time>.json.
// /legacy/ serves the pre-refactor build (create it once with: npm run legacy).
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { exec } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGame } from './build.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIXED_PORT = process.env.PORT ? Number(process.env.PORT) : null;
const OPEN = process.argv.includes('--open');
const LAN = process.argv.includes('--lan');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
};
// WHY: an allowlist, compared case-sensitively segment by segment, so /.Git/config, /GIT~1/ or /NODE_MODULES/ can't slip through on Windows.
const FILES = new Set(['index.html', 'game.js', 'styles.css', 'cloud-config.json']);
// Source fragments are served too so the browser's source map can show them.
const SOURCE_DIRS = new Set(['src']);
const DIRS = new Set(['assets', 'css']);

function resolveFile(url) {
  let path;
  try {
    path = decodeURIComponent(new URL(url, 'http://x').pathname);
  } catch {
    return null;
  }
  let segments = path.split('/').filter(Boolean);
  let base = ROOT;
  if (segments[0] === 'legacy') {
    base = join(ROOT, '.legacy');
    segments = segments.slice(1);
  }
  if (!segments.length) segments = ['index.html'];
  if (segments.some((s) => s.startsWith('.') || s.includes('\\') || s.includes(':') || s.includes('~'))) return null;
  const ok = segments.length === 1 ? FILES.has(segments[0]) : DIRS.has(segments[0]) || SOURCE_DIRS.has(segments[0]);
  return ok ? join(base, ...segments) : null;
}

const RECORDING_LIMIT = 5_500_000;
async function saveRecording(req, res) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > RECORDING_LIMIT) {
      res.writeHead(413).end('Recording too large');
      return;
    }
    chunks.push(chunk);
  }
  try {
    const rec = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!rec || rec.version !== 1 || !Array.isArray(rec.input)) throw Error('not a flight recording');
    const name = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    await mkdir(join(ROOT, 'recordings'), { recursive: true });
    await writeFile(join(ROOT, 'recordings', name + '.json'), JSON.stringify(rec));
    console.log(`  Saved replay recordings/${name}.json (${rec.steps} steps). Ask the agent: npm run replay:import -- recordings/${name}.json`);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ name }));
  } catch (e) {
    res.writeHead(400).end(String(e.message));
  }
}

const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://x').pathname;
  if (req.method === 'POST' && pathname === '/__rec') return saveRecording(req, res);
  // The game is built from src/game/*.js on every request, so edits show up on reload.
  if (pathname === '/game.js' || pathname === '/game.js.map') {
    // Test tooling (tools/mutate.mjs) can serve a modified build instead.
    if (process.env.BMBP_GAME_OVERRIDE && pathname === '/game.js') {
      res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }).end(await readFile(process.env.BMBP_GAME_OVERRIDE));
      return;
    }
    try {
      const { code, map } = buildGame();
      const body = pathname === '/game.js' ? `${code}//# sourceMappingURL=game.js.map\n` : map;
      res.writeHead(200, { 'Content-Type': TYPES[pathname === '/game.js' ? '.js' : '.json'], 'Cache-Control': 'no-store' }).end(body);
    } catch (e) {
      res.writeHead(500).end(String(e));
    }
    return;
  }
  const file = resolveFile(req.url);
  if (!file) {
    res.writeHead(404).end('Not found');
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

function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

server.once('listening', () => {
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}`;
  const note = FIXED_PORT === null && port !== 3000 ? ` (port 3000 was busy, so using ${port})` : '';
  console.log(`\n  Big Money Big Prizes TV is running at ${url}${note}`);
  if (LAN) for (const ip of lanAddresses()) console.log(`  On a phone on the same Wi-Fi: http://${ip}:${port}`);
  console.log('  Press Ctrl+C to stop.\n');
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
  server.listen(port, LAN ? '0.0.0.0' : '127.0.0.1');
}

listen(FIXED_PORT ?? 3000, 20);
