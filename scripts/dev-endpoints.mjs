// The two dev endpoints, shared by Vite (vite.config.js) and the static test server (scripts/serve.mjs):
//   POST /__rec  saves a flight recording (F10 in the game) to recordings/<time>.json
//   /legacy/     serves the pre-refactor build (create it once with: npm run legacy)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.map': 'application/json', '.mp3': 'audio/mpeg',
  '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
};

// Resolves a URL path inside `base`, or null if it would leave it (or names a hidden file).
export function inside(base, urlPath) {
  let path;
  try {
    path = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const segments = path.split('/').filter(Boolean);
  if (segments.some((s) => s.startsWith('.') || s.includes('\\') || s.includes(':') || s.includes('~'))) return null;
  const file = normalize(join(base, ...(segments.length ? segments : ['index.html'])));
  return file.startsWith(normalize(base + sep)) || file === normalize(base) ? file : null;
}

export async function sendFile(res, file) {
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
    return true;
  } catch {
    return false;
  }
}

const RECORDING_LIMIT = 5_500_000;
export async function recordingMiddleware(req, res, next) {
  if (req.method !== 'POST' || new URL(req.url, 'http://x').pathname !== '/__rec') return next();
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
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    await mkdir(join(ROOT, 'recordings'), { recursive: true });
    let name = stamp;
    // WHY: two saves in the same second (parallel tests) must not overwrite each other.
    for (let n = 2; ; n++) {
      try {
        await writeFile(join(ROOT, 'recordings', name + '.json'), JSON.stringify(rec), { flag: 'wx' });
        break;
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        name = stamp + '-' + n;
      }
    }
    console.log(`  Saved replay recordings/${name}.json (${rec.steps} steps). Ask the agent: npm run replay:import -- recordings/${name}.json`);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ name }));
  } catch (e) {
    res.writeHead(400).end(String(e.message));
  }
}

export async function legacyMiddleware(req, res, next) {
  const pathname = new URL(req.url, 'http://x').pathname;
  if (pathname !== '/legacy' && !pathname.startsWith('/legacy/')) return next();
  const file = inside(join(ROOT, '.legacy'), pathname.slice('/legacy'.length));
  if (!file || !(await sendFile(res, file))) res.writeHead(404).end('Not found (create it with: npm run legacy)');
}

