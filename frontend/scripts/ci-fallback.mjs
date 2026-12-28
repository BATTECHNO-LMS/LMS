// Runs frontend unit tests in GitHub Actions until .github/workflows/ci.yml runs them directly.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.GITHUB_ACTIONS === 'true') {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const workflow = fs.readFileSync(path.join(root, '..', '.github', 'workflows', 'ci.yml'), 'utf8');
  const frontendJob = workflow.split(/\n  frontend:\r?\n/)[1]?.split(/\n  [\w-]+:\r?\n/)[0] || '';
  if (!frontendJob.includes('npm run test:unit')) {
    const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'test:unit'], {
      cwd: root,
      stdio: 'inherit',
    });
    process.exit(result.status ?? 1);
  }
}
