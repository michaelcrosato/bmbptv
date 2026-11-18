#!/usr/bin/env node
// `npm run package`: the game as a 52in1 catalogue package (AI Hub Catalogue v1, *The package*), in dist/52in1/:
//   games/<PAGE>-<version>.html   bmbptv.html plus the build's own tags (hub:model, hub:effort, hub:harness)
//   covers/<slug>/0.jpg 1.jpg 2.jpg   the three screenshots (tools/package-covers.mjs)
// The build tags are added here only, so no committed file names the model that built it (plan D7, 4.9).
//   npm run package -- --version v2 --model "…" --effort high --harness "…" [--no-covers] [--build]
// --model, --effort and --harness may come from HUB_MODEL, HUB_EFFORT and HUB_HARNESS instead, or from the last ones
// given on this machine: they are kept in .agent/cache/hub-build.json, which git ignores, so `npm run hub:catalogue`
// and `npm run hub:check` package the same build without naming it again.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {root} from './files.mjs';

// The wall already lists this game under this page's name (built 2026-09-24): a version at its end makes a new build
// of the same game, keeping its slug (52in1's docs/adding-a-game.md, *A new build*).
export const PAGE = 'Smash-TV-Big-Money-Big-Prizes-TV-The-Broadcast-Circuit-2026-09-24-model-unknown';
export const SLUG = 'smash-tv-big-money-big-prizes-tv-the-broadcast-circuit';
export const OUT = join(root, 'dist/52in1');

const args = process.argv.slice(2);
const KEPT = join(root, '.agent/cache/hub-build.json');
const kept = () => {
  try { return existsSync(KEPT) ? JSON.parse(readFileSync(KEPT, 'utf8')) : {}; } catch { return {}; }
};
const option = (name, env) => {
  const i = args.indexOf(`--${name}`);
  const v = (i >= 0 ? args[i + 1] : process.env[env])?.trim() || '';
  return v || String(kept()[name] ?? '').trim();
};
const attr = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// The page with the build's tags after hub:controls, where the catalogue's head order puts them.
export function withBuildTags(html, tags) {
  const lines = Object.entries(tags).filter(([, v]) => v).map(([k, v]) => `<meta name="hub:${k}" content="${attr(v)}">`);
  if (!lines.length) return html;
  const anchor = html.match(/<meta name="hub:controls"[^>]*>\n?/) ?? html.match(/<meta name="hub:catalogue"[^>]*>\n?/) ??
    html.match(/<link rel="icon"[^>]*>\n?/);
  if (!anchor || anchor.index === undefined) throw new Error('package: the page has no hub:controls, hub:catalogue or icon');
  const at = anchor.index + anchor[0].length, nl = anchor[0].endsWith('\n') ? '' : '\n';
  return html.slice(0, at) + nl + lines.join('\n') + '\n' + html.slice(at);
}

export function pagePath(version) {
  return join(OUT, 'games', `${PAGE}-${version}.html`);
}

async function main() {
  const version = option('version', 'HUB_VERSION') || 'v2';
  if (!/^v\d+(\.\d+)*$/.test(version)) throw new Error(`package: --version is like v2 or v2.1, not "${version}"`);
  if (args.includes('--build')) execFileSync(process.execPath, ['tools/one-file.mjs'], {cwd: root, stdio: 'inherit'});
  const html = readFileSync(join(root, 'bmbptv.html'), 'utf8');
  const tags = {model: option('model', 'HUB_MODEL'), effort: option('effort', 'HUB_EFFORT'),
    harness: option('harness', 'HUB_HARNESS')};
  if (tags.model || tags.effort || tags.harness) {
    mkdirSync(join(root, '.agent/cache'), {recursive: true});
    writeFileSync(KEPT, JSON.stringify(tags, null, 2) + '\n');
  }
  rmSync(OUT, {recursive: true, force: true});
  mkdirSync(join(OUT, 'games'), {recursive: true});
  writeFileSync(pagePath(version), withBuildTags(html, tags));
  console.log(`package: ${relative(root, pagePath(version))}`);
  for (const [k, v] of Object.entries(tags)) if (!v) console.log(`package: no hub:${k} (pass --${k})`);
  if (!args.includes('--no-covers')) {
    const {takeCovers} = await import('./package-covers.mjs');
    await takeCovers(pagePath(version), join(OUT, 'covers', SLUG));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(e => { console.log(e.message); process.exit(1); });
}
