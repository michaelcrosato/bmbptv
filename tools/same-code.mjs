// Proves an edit changed only comments, JSDoc types and formatting: minifying drops comments and redundant
// parentheses, so the same minified output before and after an edit means the browser runs the same program.
//   node tools/same-code.mjs [files...]  each changed .js file under src/ (or the files named) against the last commit:
//                                        prints the files whose code changed; exit 1 if any did
//   node tools/same-code.mjs --build     one hash of the whole minified build (compare it before and after)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { minifySync } from 'rolldown/utils';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1e8 });
const code = (file, source) => {
  const out = minifySync(file, source, { compress: true, mangle: true });
  if (out.errors?.length) throw new Error(`${file}: ${out.errors[0].message}`);
  return out.code;
};

if (process.argv.includes('--build')) {
  const { build } = await import('vite');
  const out = mkdtempSync(join(tmpdir(), 'bmbp-same-code-'));
  try {
    await build({ logLevel: 'silent', mode: 'test', build: { outDir: out, emptyOutDir: true, minify: true, sourcemap: false } });
    const hash = createHash('sha256');
    for (const f of readdirSync(out, { recursive: true }).map(String).filter((f) => f.endsWith('.js')).sort())
      hash.update(readFileSync(join(out, f)));
    console.log(hash.digest('hex').slice(0, 16));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
} else {
  const named = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const files = named.length
    ? named
    : git('diff', '--name-only', 'HEAD', '--', 'src').split('\n').filter((f) => f.endsWith('.js'));
  const changed = [];
  for (const f of files) {
    const path = f.replaceAll('\\', '/');
    let before = '';
    try {
      before = git('show', `HEAD:${path}`);
    } catch {
      changed.push(`${path} (new file)`);
      continue;
    }
    if (!existsSync(path)) changed.push(`${path} (deleted)`);
    else if (code(path, before) !== code(path, readFileSync(path, 'utf8'))) changed.push(path);
  }
  if (changed.length) {
    console.log(`Code changed (not just comments/types) in:\n  ${changed.join('\n  ')}`);
    process.exitCode = 1;
  } else console.log(`Same code in all ${files.length} changed files (only comments, types and formatting differ).`);
}
