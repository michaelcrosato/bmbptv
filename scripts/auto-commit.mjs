// Claude Code Stop hook: run the test suite; commit on green, send failures back to Claude on red.
import { execSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

process.chdir(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
const input = (() => { try { return JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return {}; } })();
const git = (args) => execSync(`git ${args}`, { encoding: 'utf8' }).trim();
const say = (msg) => console.log(JSON.stringify({ systemMessage: msg }));

if (!git('status --porcelain')) process.exit(0);

const run = spawnSync('npm test', { encoding: 'utf8', shell: true, timeout: 280_000 });
if (run.status !== 0) {
  const tail = `${run.stdout ?? ''}\n${run.stderr ?? ''}`.trim().split('\n').slice(-40).join('\n');
  // WHY: stop_hook_active means Claude already got one fix attempt; blocking again risks an endless loop.
  if (input.stop_hook_active) {
    say('Tests still failing after one fix attempt. Changes left UNCOMMITTED. Say "roll back" to discard them.');
    process.exit(0);
  }
  process.stderr.write(`npm test failed, so nothing was committed. Fix the cause (or revert your change), then stop again.\n\n${tail}\n`);
  process.exit(2);
}

function lastUserPrompt() {
  try {
    const lines = readFileSync(input.transcript_path, 'utf8').trim().split('\n').reverse();
    for (const line of lines) {
      const entry = JSON.parse(line);
      if (entry.type !== 'user' || entry.isMeta) continue;
      const content = entry.message?.content;
      const text = typeof content === 'string' ? content : content?.find?.((b) => b.type === 'text')?.text;
      if (text && !text.startsWith('<')) return text.replace(/\s+/g, ' ').trim().slice(0, 72);
    }
  } catch {}
  return null;
}

git('add -A');
const files = git('diff --cached --name-only').split('\n');
const subject = `auto: ${lastUserPrompt() ?? `update ${files.slice(0, 3).join(', ')}${files.length > 3 ? ', ...' : ''}`}`;
const body = `Tests passed (npm test). Files:\n${files.map((f) => `- ${f}`).join('\n')}\n\nCo-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>`;
spawnSync('git', ['commit', '-q', '-m', subject, '-m', body], { encoding: 'utf8' });
say(`Tests passed. Saved checkpoint ${git('rev-parse --short HEAD')}: ${subject}`);
