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
  try { process.loadEnvFile('.env.local'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

export async function buildCloud(output = new URL('../dist/', import.meta.url)) {
  await mkdir(output, { recursive: true });
  await writeFile(new URL('cloud-config.json', output), JSON.stringify(cloudConfig()));
  await build({
    stdin: { contents: "export { createClient } from '@supabase/supabase-js';", resolveDir: process.cwd() },
    bundle: true, platform: 'browser', format: 'esm', target: 'es2022', minify: true,
    outfile: fileURLToPath(new URL('cloud-client.js', output)),
    logLevel: 'silent', legalComments: 'eof',
  });
}
