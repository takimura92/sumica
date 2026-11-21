import { execFileSync } from 'node:child_process';
import { chmodSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
for (const hook of ['pre-commit', 'commit-msg']) {
  chmodSync(new URL(`../.githooks/${hook}`, import.meta.url), 0o755);
}
execFileSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], { cwd: root });
console.log('Git hooks enabled for this repository.');
