// Claude Code Stop hook: run the test suite; commit on green, send failures back to Claude on red.
// Commit subject: .agent/commit-msg if the agent wrote one (deleted after use), else the owner's last request.
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { git, runCommand } from './lib.mjs';

process.chdir(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
const input = (() => {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
})();
const say = (msg) => console.log(JSON.stringify({ systemMessage: msg }));
const MSG_FILE = '.agent/commit-msg';

if (!git(['status', '--porcelain'])) process.exit(0);

const run = await runCommand('npm test', { timeoutMs: 280_000 });
if (run.status !== 0) {
  const tail = run.output.trim().split('\n').slice(-40).join('\n');
  const why = run.timedOut ? 'npm test timed out (the whole process tree was stopped)' : 'npm test failed';
  // WHY: stop_hook_active means Claude already got one fix attempt; blocking again risks an endless loop.
  if (input.stop_hook_active) {
    say(`Tests still failing after one fix attempt. Changes left UNCOMMITTED. Say "discard" to throw them away (the last good checkpoint is kept).`);
    process.exit(0);
  }
  process.stderr.write(`${why}, so nothing was committed. Fix the cause (or revert your change), then stop again.\n\n${tail}\n`);
  process.exit(2);
}

function promptText(content) {
  const text = typeof content === 'string' ? content : content?.find?.((b) => b.type === 'text')?.text;
  if (!text) return null;
  if (!text.startsWith('<')) return text;
  // Slash commands arrive as <command-name>/x</command-name><command-args>...</command-args>.
  const name = text.match(/<command-name>([^<]*)<\/command-name>/)?.[1];
  if (name) return `${name} ${text.match(/<command-args>([^<]*)<\/command-args>/)?.[1] ?? ''}`;
  const stripped = text.replace(/<([\w-]+)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');
  return stripped.trim() || null;
}

function lastUserPrompt() {
  try {
    const lines = readFileSync(input.transcript_path, 'utf8').trim().split('\n').reverse();
    for (const line of lines) {
      const entry = JSON.parse(line);
      if (entry.type !== 'user' || entry.isMeta) continue;
      if (Array.isArray(entry.message?.content) && entry.message.content.some((b) => b.type === 'tool_result')) continue;
      const text = promptText(entry.message?.content);
      if (text && !/^Caveat: /.test(text)) return text.replace(/\s+/g, ' ').trim().slice(0, 72);
    }
  } catch {}
  return null;
}

const agentMessage = existsSync(MSG_FILE) ? readFileSync(MSG_FILE, 'utf8').trim() : '';
rmSync(MSG_FILE, { force: true });
const before = git(['rev-parse', 'HEAD']);
git(['add', '-A']);
const files = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
if (!files.length) process.exit(0);
const [agentSubject, ...agentBody] = agentMessage.split('\n');
const subject = agentSubject || `auto: ${lastUserPrompt() ?? `update ${files.slice(0, 3).join(', ')}${files.length > 3 ? ', ...' : ''}`}`;
const body = [agentBody.join('\n').trim(), `Tests passed (npm test). Files:\n${files.map((f) => `- ${f}`).join('\n')}`, 'Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>']
  .filter(Boolean)
  .join('\n\n');
try {
  git(['commit', '-q', '-m', subject, '-m', body]);
} catch (e) {
  say(`Tests passed but git commit failed, so NOTHING was saved: ${String(e.stderr || e.message).trim().slice(0, 300)}`);
  process.exit(0);
}
const after = git(['rev-parse', 'HEAD']);
if (after === before) say('Tests passed but the commit did not move HEAD, so nothing was saved.');
else say(`Tests passed. Saved checkpoint ${after.slice(0, 7)}: ${subject}`);
