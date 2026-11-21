import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const branchPattern = /^(feature|fix|docs|chore|refactor|test|style|perf)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const subjectPattern = /^(add|fix|refactor|test|docs|style|perf|chore): \S[^\r\n]*$/;
const japanese = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const aiTool = /\b(codex|chatgpt|openai|claude|anthropic|copilot|gemini|cursor|aider|windsurf)\b/i;

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function validateSubject(subject, label) {
  if (!subjectPattern.test(subject) || !japanese.test(subject)) {
    fail(`${label} must use "type: 日本語の変更内容". Received: ${JSON.stringify(subject)}`);
  }
}

function validateCommit(message, label) {
  validateSubject(message.split(/\r?\n/, 1)[0], label);
  const trailers = execFileSync('git', ['interpret-trailers', '--parse'], {
    input: message,
    encoding: 'utf8',
  });
  if (aiTool.test(trailers)) {
    fail(`${label} contains an AI tool attribution in a Git trailer. Remove the trailer and retry.`);
  }
}

const [mode, path] = process.argv.slice(2);
if (mode === 'commit') {
  const message = execFileSync('git', ['stripspace', '--strip-comments'], {
    input: readFileSync(path, 'utf8'),
    encoding: 'utf8',
  });
  validateCommit(message, 'Commit message');
} else if (mode === 'pr') {
  const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  if (!branchPattern.test(pr.head.ref)) {
    fail(`Branch name must use "<type>/<kebab-case>". Received: ${JSON.stringify(pr.head.ref)}`);
  }
  validateSubject(pr.title, 'PR title');

  const messages = execFileSync(
    'git',
    ['log', '--no-merges', '-z', '--format=%h%n%B', `${pr.base.sha}..${pr.head.sha}`],
    { encoding: 'utf8' },
  );
  for (const record of messages.split('\0').filter(Boolean)) {
    const separator = record.indexOf('\n');
    validateCommit(record.slice(separator + 1), `Commit ${record.slice(0, separator)}`);
  }
} else {
  fail('Usage: node scripts/validate-git.mjs commit <file> | pr');
}
