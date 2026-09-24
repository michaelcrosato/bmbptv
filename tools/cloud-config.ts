// The switch for online records (cloud-config.json), made from the host's environment by the build and the dev
// server (vite.config.ts). Vercel supplies the records database's two public values; without them (local copies,
// tests) records stay on the device. Only a publishable or legacy anon key may reach a browser, never a secret one.
export type CloudConfigFile = {enabled: false} | {enabled: true; url: string; key: string};

export function cloudConfig(env: Record<string, string | undefined>): CloudConfigFile {
  const url = env.PUBLIC_SUPABASE_URL?.trim() ?? '';
  // The Vercel Marketplace integration may name the key ..._ANON_KEY.
  const key = env.PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || env.PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
  if (!url && !key) return {enabled: false};
  if (!url || !key) throw new Error('Set both PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search ||
    parsed.hash) throw new Error('PUBLIC_SUPABASE_URL must be an HTTPS project origin.');
  if (!key.startsWith('sb_publishable_') && !isAnonJwt(key)) {
    throw new Error('Use a publishable key or legacy anon key, never a secret or service-role key.');
  }
  return {enabled: true, url: parsed.origin, key};
}

function isAnonJwt(key: string): boolean {
  try {
    const claims = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()) as {role?: unknown};
    return claims.role === 'anon';
  } catch {
    return false;
  }
}
