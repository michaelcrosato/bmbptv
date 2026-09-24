// The build ships only the records database's public address and key, and fails loudly on anything else.
import {describe, expect, it} from 'vitest';
import {cloudConfig} from './cloud-config.ts';

const URL_OK = 'https://abcd.supabase.co';
const jwt = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`;

describe('cloud-config.json', () => {
  it('is off without the host\'s values', () => {
    expect(cloudConfig({})).toEqual({enabled: false});
    expect(cloudConfig({PUBLIC_SUPABASE_URL: ' ', PUBLIC_SUPABASE_PUBLISHABLE_KEY: ''})).toEqual({enabled: false});
  });

  it('carries the project origin and a public key', () => {
    expect(cloudConfig({PUBLIC_SUPABASE_URL: `${URL_OK}/`, PUBLIC_SUPABASE_PUBLISHABLE_KEY: ' sb_publishable_k '}))
      .toEqual({enabled: true, url: URL_OK, key: 'sb_publishable_k'});
    const anon = jwt({role: 'anon'});
    expect(cloudConfig({PUBLIC_SUPABASE_URL: URL_OK, PUBLIC_SUPABASE_ANON_KEY: anon})).toEqual({enabled: true,
      url: URL_OK, key: anon});
  });

  it('refuses a secret key, half a setup, or an address that is not an HTTPS origin', () => {
    const bad = [
      {PUBLIC_SUPABASE_URL: URL_OK, PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_k'},
      {PUBLIC_SUPABASE_URL: URL_OK, PUBLIC_SUPABASE_PUBLISHABLE_KEY: jwt({role: 'service_role'})},
      {PUBLIC_SUPABASE_URL: URL_OK},
      {PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_k'},
      {PUBLIC_SUPABASE_URL: 'http://abcd.supabase.co', PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_k'},
      {PUBLIC_SUPABASE_URL: `${URL_OK}/rest/v1`, PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_k'},
    ];
    for (const env of bad) expect(() => cloudConfig(env), JSON.stringify(env)).toThrow();
  });
});
