import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { buildCloud } from '../scripts/cloud.mjs';

const checksum = bytes => createHash('sha256').update(bytes).digest('hex');
async function productionHashes() {
  return Promise.all(['cloud-config.json','cloud-client.js'].map(async name => {
    try { return checksum(await readFile(new URL('../dist/'+name,import.meta.url))); }
    catch(error) { if(error.code==='ENOENT')return null;throw error; }
  }));
}

test('server bundles stay isolated and leave production cloud assets unchanged',async()=>{
  const before=await productionHashes();
  const online=await buildCloud(null,{PUBLIC_SUPABASE_URL:'https://records-test.supabase.co',PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test'});
  const offline=await buildCloud(null,{});
  assert.equal(JSON.parse(online.get('/cloud-config.json')).enabled,true);
  assert.deepEqual(JSON.parse(offline.get('/cloud-config.json')),{enabled:false});
  assert.equal(JSON.parse(online.get('/cloud-config.json')).url,'https://records-test.supabase.co');
  assert.equal(checksum(online.get('/cloud-client.js')),checksum(offline.get('/cloud-client.js')));
  assert.match(new TextDecoder().decode(offline.get('/cloud-client.js')),/createClient/);
  assert.deepEqual(await productionHashes(),before);
});
