import { readFile, writeFile } from 'node:fs/promises';

// Keep the deliverable self-contained. Re-run only after changing a source asset.
const root = new URL('../', import.meta.url);
const definitions = {
  stage: ['stage.webp', 'image/webp'],
  paper: ['blue-paper.webp', 'image/webp'],
  menuLogo: ['menu-logo.webp', 'image/webp'],
  splashLogo: ['splash-logo.webp', 'image/webp'],
  font: ['LuckiestGuy-Regular.ttf', 'font/ttf'],
  check: ['check-fat-fill.svg', 'image/svg+xml'],
};
const assets = {};
for (const [name, [file, mime]] of Object.entries(definitions)) {
  const bytes = await readFile(new URL('design/host-big-show/' + file, root));
  assets[name] = `data:${mime};base64,${bytes.toString('base64')}`;
}
const licenses={
  'Luckiest Guy':await readFile(new URL('design/host-big-show/LuckiestGuy-LICENSE.txt',root),'utf8'),
  'Phosphor Icons':await readFile(new URL('design/host-big-show/Phosphor-LICENSE.txt',root),'utf8'),
};
const file = new URL('bmbptv.html', root);
const source = await readFile(file, 'utf8');
const start = '// SHOW_ASSETS_BEGIN', end = '// SHOW_ASSETS_END';
if (source.split(start).length !== 2 || source.split(end).length !== 2) throw new Error('Expected one show asset block');
const next = source.slice(0, source.indexOf(start)) + start + ' — embedded by scripts/embed-show-assets.mjs; solo remains one offline file.\nconst SHOW_ASSETS=' + JSON.stringify(assets) + ';\nconst SHOW_ASSET_LICENSES=' + JSON.stringify(licenses) + ';\n' + source.slice(source.indexOf(end));
await writeFile(file, next);
console.log('Embedded host artwork, logos, display font and route icon.');
