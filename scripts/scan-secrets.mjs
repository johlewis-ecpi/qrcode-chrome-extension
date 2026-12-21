import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cwd = fileURLToPath(new URL('../', import.meta.url));
// The upstream CLI is MIT licensed; no organization license, comment bot, or
// GitHub write token is required. Go verifies downloaded modules with its sum DB.
const tool = 'github.com/zricethezav/gitleaks/v8@v8.30.1';
for (const args of [
  ['run', tool, 'dir', '--redact=100', '--no-banner', '--ignore-gitleaks-allow', '.'],
  ['run', tool, 'git', '--redact=100', '--no-banner', '--ignore-gitleaks-allow', '--log-opts=--all', '.']
]) {
  // Before the first commit there is no history; always scan directory contents.
  if (args[2] === 'git' && spawnSync('git', ['rev-parse', '--verify', 'HEAD'], {cwd, stdio: 'ignore'}).status !== 0) continue;
  const result = spawnSync('go', args, {cwd, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
