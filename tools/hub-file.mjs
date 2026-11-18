// 52in1's own hub files that this repo does not keep a copy of (the catalogue checker, the session harness): from
// `HUB_LIB` (a folder), else a 52in1 clone beside this repo (`../52in1/lib/hub/`), else the copy already fetched into
// `.agent/cache/hub/` (git-ignored), else fetched from https://52in1.com/lib/hub/, where 52in1 publishes them.
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {root} from './files.mjs';

const SITE = 'https://52in1.com/lib/hub/';

export async function hubFile(name) {
  const dirs = [process.env.HUB_LIB, join(root, '../52in1/lib/hub'), join(root, '.agent/cache/hub')].filter(Boolean);
  for (const dir of dirs) if (existsSync(join(dir, name))) return join(dir, name);
  const res = await fetch(SITE + name);
  if (!res.ok) throw new Error(`no 52in1 ${name}: no ../52in1 clone, and ${SITE}${name} answered ${res.status}`);
  const cached = join(root, '.agent/cache/hub', name);
  mkdirSync(dirname(cached), {recursive: true});
  writeFileSync(cached, await res.text());
  return cached;
}
