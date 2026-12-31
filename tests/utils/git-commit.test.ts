import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readCommit } from '../../src/utils/git-commit';

let dir: string;
const git = (...args: string[]) =>
  execFileSync(
    'git',
    [
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@example.com',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ],
    { cwd: dir, encoding: 'utf8', stdio: 'pipe' },
  ).trim();

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'hermex-git-commit-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function commitFile(): string {
  git('init', '-q');
  writeFileSync(join(dir, 'a.ts'), 'one');
  git('add', '.');
  git('commit', '-qm', 'first');
  return git('rev-parse', 'HEAD');
}

describe('readCommit', () => {
  it('returns the checked-out commit, from a subfolder too', async () => {
    const commit = commitFile();
    mkdirSync(join(dir, 'packages'));
    expect(await readCommit(dir)).toBe(commit);
    expect(await readCommit(join(dir, 'packages'))).toBe(commit);
  });

  it('ignores untracked files, such as the report being written', async () => {
    const commit = commitFile();
    writeFileSync(join(dir, 'scan.json'), '');
    expect(await readCommit(dir)).toBe(commit);
  });

  it.each([
    ['unstaged', false],
    ['staged', true],
  ])('returns nothing with %s changes', async (_what, stage) => {
    commitFile();
    writeFileSync(join(dir, 'a.ts'), 'changed');
    if (stage) git('add', '.');
    expect(await readCommit(dir)).toBeUndefined();
  });

  it('returns nothing before the first commit or outside a repo', async () => {
    expect(await readCommit(dir)).toBeUndefined();
    git('init', '-q');
    expect(await readCommit(dir)).toBeUndefined();
  });
});
