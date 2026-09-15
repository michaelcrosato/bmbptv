import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { buildCloud, loadLocalEnv } from './cloud.mjs';

const preview = process.argv.includes('--preview');
const source = new URL(preview ? '../dist/index.html' : '../bmbptv.html', import.meta.url);
const port = Number(process.env.PORT || 3000);
loadLocalEnv();
let cloudFiles = null;
if (!preview) {
  try { cloudFiles = await buildCloud(null); } catch (error) { console.error(error.message); process.exit(1); }
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const { pathname } = new URL(request.url, 'http://127.0.0.1');
  if (['/cloud-config.json', '/cloud-client.js'].includes(pathname)) {
    try {
      const bytes = cloudFiles?.get(pathname) ?? await readFile(new URL('../dist' + pathname, import.meta.url));
      response.writeHead(200, {
        'Content-Type': pathname.endsWith('.json') ? 'application/json' : 'text/javascript',
        'Cache-Control': 'no-store',
      }).end(request.method === 'HEAD' ? undefined : bytes);
    } catch { response.writeHead(503).end('Cloud client is unavailable.'); }
    return;
  }
  if (pathname === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  if (!['/', '/index.html', '/bmbptv.html', '/privacy.html'].includes(pathname)) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }

  try {
    const page = pathname === '/privacy.html'
      ? new URL(preview ? '../dist/privacy.html' : '../privacy.html', import.meta.url)
      : source;
    const html = await readFile(page);
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': html.length,
      'Cache-Control': 'no-store',
    });
    response.end(request.method === 'HEAD' ? undefined : html);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      .end(preview ? 'Run npm run build before previewing.' : 'Unable to read bmbptv.html.');
  }
});

server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  console.log(`${preview ? 'Preview' : 'Game'}: http://127.0.0.1:${port}`);
});
