// Cloud records (Google sign-in, career records, leaderboards) for the hosted game. The Vercel build reads the two
// public Supabase values from its environment and writes /cloud-config.json and /cloud-client.js next to the page;
// without them (local builds, tests) the game keeps records on the device only. See supabase/README.md.
import { build } from 'vite';
import { fileURLToPath } from 'node:url';

// Only these two public values are ever shipped to a browser.
/** @param {Record<string, string | undefined>} env */
export function cloudConfig(env = process.env) {
  const url = env.PUBLIC_SUPABASE_URL?.trim() || '';
  const key = env.PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || env.PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
  if (!url && !key) return { enabled: false };
  if (!url || !key) throw new Error('Set both PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  const parsed = new URL(url);
  if (
    parsed.protocol !== 'https:' ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  )
    throw new Error('PUBLIC_SUPABASE_URL must be an HTTPS project origin.');
  let publicKey = key.startsWith('sb_publishable_');
  if (!publicKey) {
    try {
      publicKey = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'anon';
    } catch {}
  }
  if (!publicKey) throw new Error('Use a publishable key or legacy anon key, never a secret/service-role key.');
  return { enabled: true, url: parsed.origin, key };
}

// The Supabase browser client as one ES module (records.js imports it lazily from /cloud-client.js).
export async function cloudClient() {
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      target: 'es2022',
      minify: true,
      lib: {
        entry: fileURLToPath(new URL('cloud-client-entry.js', import.meta.url)),
        formats: ['es'],
        fileName: 'cloud-client',
      },
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  const chunks = (Array.isArray(out) ? out : [out]).flatMap((o) => ('output' in o ? o.output : []));
  const entry = chunks.filter((c) => c.type === 'chunk');
  if (entry.length !== 1) throw new Error(`cloud client built into ${entry.length} chunks, expected 1`);
  return /** @type {import('vite').Rollup.OutputChunk} */ (entry[0]).code;
}

/**
 * The files the hosted game needs, by published path.
 * @param {Record<string, string | undefined>} env
 * @returns {Promise<Map<string, string>>}
 */
export async function cloudFiles(env = process.env) {
  const config = cloudConfig(env);
  const files = new Map([['cloud-config.json', JSON.stringify(config)]]);
  if (config.enabled) files.set('cloud-client.js', await cloudClient());
  return files;
}
