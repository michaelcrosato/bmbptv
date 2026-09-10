import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { test, expect } from '@playwright/test';

const source=await readFile(new URL('../bmbptv.html',import.meta.url));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

test('every supplied announcer recording matches its original checksum',async()=>{
  const html=source.toString('utf8');
  const readConstant=name=>JSON.parse(html.match(new RegExp('^const '+name+'=(.*);$','m'))[1]);
  const clips=readConstant('ANNOUNCER_RECORDINGS'),info=readConstant('ANNOUNCER_CLIP_INFO');
  expect(Object.keys(info)).toHaveLength(12);
  for(const [name,metadata] of Object.entries(info)){
    expect(digest(Buffer.from(clips[name],'base64')),metadata.file).toBe(metadata.sha256);
  }
});

test('both production files preserve the standalone game exactly',async()=>{
  for(const path of ['../dist/index.html','../dist/bmbptv.html']){
    const built=await readFile(new URL(path,import.meta.url));
    expect(digest(built),path).toBe(digest(source));
  }
});

test('all game routes serve HTML and the server rejects unrelated files and methods',async({request})=>{
  for(const path of ['/','/index.html','/bmbptv.html?test=1']){
    const response=await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    expect(digest(await response.body())).toBe(digest(source));
  }
  const head=await request.head('/');
  expect(head.status()).toBe(200);
  expect(await head.body()).toHaveLength(0);
  const policy=await request.get('/privacy.html');
  const policySource=await readFile(new URL('../privacy.html',import.meta.url));
  expect(policy.status()).toBe(200);
  expect(policy.headers()['content-type']).toContain('text/html');
  expect(digest(await policy.body())).toBe(digest(policySource));
  expect(digest(await readFile(new URL('../dist/privacy.html',import.meta.url)))).toBe(digest(policySource));
  expect((await request.get('/package.json')).status()).toBe(404);
  expect((await request.post('/')).status()).toBe(405);
});
