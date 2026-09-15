import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';


// Only these two public values are ever shipped to a browser.
export function cloudConfig(env = process.env) {
  const url = env.PUBLIC_SUPABASE_URL?.trim() || '';
  const key = env.PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || env.PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
  if (!url && !key) return { enabled: false };
  if (!url || !key) throw new Error('Set both PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('PUBLIC_SUPABASE_URL must be an HTTPS project origin.');
  }
  let publicKey = key.startsWith('sb_publishable_');
  if (!publicKey) {
    try { publicKey = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'; } catch {}
  }
  if (!publicKey) throw new Error('Use a publishable key or legacy anon key, never a secret/service-role key.');
  return { enabled: true, url: parsed.origin, key };
}

export function loadLocalEnv() {
  try { process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url))); } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

export async function buildCloud(output = new URL('../dist/', import.meta.url), env = process.env) {
  const config = Buffer.from(JSON.stringify(cloudConfig(env)));
  const result = await build({
    stdin: { contents: "export { createClient } from '@supabase/supabase-js';", resolveDir: fileURLToPath(new URL('../', import.meta.url)) },
    bundle: true, platform: 'browser', format: 'esm', target: 'es2022', minify: true,
    write: false,
    logLevel: 'silent', legalComments: 'eof',
  });
  const files = new Map([
    ['/cloud-config.json', config],
    ['/cloud-client.js', result.outputFiles[0].contents],
  ]);
  // Dev/test servers serve their own assets without changing a production build.
  if (output) {
    await mkdir(output, { recursive: true });
    await Promise.all([...files].map(([name, bytes]) => writeFile(new URL(name.slice(1), output), bytes)));
  }
  return files;
}
