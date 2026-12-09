/**
 * Publishes the built `dist/` folder to the `gh-pages` branch of the game repo.
 * Usage: GITHUB_TOKEN=xxx npm run deploy
 *
 * The repo's Pages site serves the `gh-pages` branch, so a push here goes live
 * within about a minute. (The Actions workflow needs a token with `workflow`
 * scope, which the shared deploy token does not have.)
 */
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPO ?? 'eafdgcj-design/beyond-horizon';
if (!token) {
  console.error('GITHUB_TOKEN is required');
  process.exit(1);
}

const root = process.cwd();
const work = join(tmpdir(), 'bh-pages-deploy');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

console.log('building...');
execSync('npm run build', { cwd: root, stdio: 'inherit' });

cpSync(join(root, 'dist'), work, { recursive: true });
writeFileSync(join(work, '.nojekyll'), '');

const run = (cmd) => execSync(cmd, { cwd: work, stdio: 'inherit' });
run('git init -q -b gh-pages');
run('git add -A');
run('git -c user.name=eafdgcj-design -c user.email=eafdgcj-design@users.noreply.github.com commit -q -m "deploy: build"');
run(`git push --force "https://x-access-token:${token}@github.com/${repo}.git" gh-pages`);
console.log(`published -> https://eafdgcj-design.github.io/${repo.split('/')[1]}/`);
