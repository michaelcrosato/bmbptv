// Static server for a built copy of the game, plus the two dev endpoints Vite also gets (vite.config.js):
//   POST /__rec  saves a flight recording (F10 in the game) to recordings/<time>.json
//   /legacy/     serves the pre-refactor build (create it once with: npm run legacy)
// Usage: PORT=47317 node scripts/serve.mjs --build   -> build into dist/site-<port>, then serve it (the tests do this)
//        BMBP_SITE_DIR=<dir> PORT=... node scripts/serve.mjs  -> serve an existing build (e.g. one made from an old commit)
// `npm run dev` uses Vite instead (no build step; edits show up on reload).
import { createServer } from 'node:http';
import { join } from 'node:path';
import { ROOT, inside, legacyMiddleware, recordingMiddleware, sendFile } from './dev-endpoints.mjs';

async function main() {
  const port = Number(process.env.PORT || 47317);
  let dir = process.env.BMBP_SITE_DIR ? join(ROOT, process.env.BMBP_SITE_DIR) : join(ROOT, 'dist', `site-${port}`);
  if (process.argv.includes('--build') && !process.env.BMBP_SITE_DIR) {
    const { build } = await import('vite');
    process.env.BMBP_OUT_DIR = dir;
    await build({ mode: 'test', logLevel: 'warn' });
  }
  const server = createServer((req, res) =>
    recordingMiddleware(req, res, () =>
      legacyMiddleware(req, res, async () => {
        const file = inside(dir, new URL(req.url, 'http://x').pathname);
        if (!file || !(await sendFile(res, file))) res.writeHead(404).end('Not found');
      }),
    ),
  );
  server.once('error', (err) => {
    console.error(err.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : `Could not start the server: ${err.message}`);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => console.log(`  Serving ${dir} at http://127.0.0.1:${port}`));
}

main();
