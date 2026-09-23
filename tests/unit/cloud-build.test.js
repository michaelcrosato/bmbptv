// The hosted game's cloud records files (scripts/cloud.mjs): only public Supabase values reach the browser, and the
// client bundles into one module that exports createClient.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cloudConfig, cloudFiles } from '../../scripts/cloud.mjs';

test('browser configuration never accepts a secret or service-role key', () => {
  assert.deepEqual(cloudConfig({}), { enabled: false });
  const url = 'https://example.supabase.co';
  assert.throws(() => cloudConfig({ PUBLIC_SUPABASE_URL: url }), /both/);
  for (const key of [
    'sb_secret_nope',
    'garbage',
    'e30.' + Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url') + '.signature',
  ])
    assert.throws(
      () => cloudConfig({ PUBLIC_SUPABASE_URL: url, PUBLIC_SUPABASE_PUBLISHABLE_KEY: key }),
      /never a secret/,
    );
  assert.equal(
    cloudConfig({ PUBLIC_SUPABASE_URL: url, PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example' }).enabled,
    true,
  );
  const anon = 'e30.' + Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url') + '.signature';
  assert.equal(cloudConfig({ PUBLIC_SUPABASE_URL: url, PUBLIC_SUPABASE_ANON_KEY: anon }).key, anon);
  assert.throws(
    () =>
      cloudConfig({
        PUBLIC_SUPABASE_URL: 'http://example.supabase.co',
        PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
      }),
    /HTTPS/,
  );
});

test('without the Vercel settings the build keeps records on the device; with them it ships the client', async () => {
  const offline = await cloudFiles({});
  assert.deepEqual([...offline.keys()], ['cloud-config.json']);
  assert.deepEqual(JSON.parse(offline.get('cloud-config.json') || ''), { enabled: false });
  const online = await cloudFiles({
    PUBLIC_SUPABASE_URL: 'https://records-test.supabase.co',
    PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  });
  assert.deepEqual(JSON.parse(online.get('cloud-config.json') || ''), {
    enabled: true,
    url: 'https://records-test.supabase.co',
    key: 'sb_publishable_test',
  });
  const client = online.get('cloud-client.js') || '';
  assert.match(client, /export\s*\{[^}]*\bcreateClient\b/);
  // One self-contained module: the page imports it by URL, so it can't import packages or other chunks.
  assert.doesNotMatch(client, /^\s*import\s|\bimport\(/m);
});
