import { copyFile, mkdir } from 'node:fs/promises';
import { buildCloud, loadLocalEnv } from './cloud.mjs';

const source = new URL('../bmbptv.html', import.meta.url);
const output = new URL('../dist/', import.meta.url);

loadLocalEnv();
await mkdir(output, { recursive: true });
await copyFile(source, new URL('index.html', output));
await copyFile(source, new URL('bmbptv.html', output));
await copyFile(new URL('../privacy.html', import.meta.url), new URL('privacy.html', output));
await buildCloud(output);

console.log('Built dist/index.html and dist/bmbptv.html from bmbptv.html.');
