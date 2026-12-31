import { execFile } from 'node:child_process';

/**
 * The commit checked out in `cwd`, or `undefined` when a report made now
 * wouldn't describe one: no git repo, no commit yet, or changes to tracked
 * files. Untracked files don't count, or `hermex scan > scan.json` would hide
 * the commit by creating the file.
 */
export function readCommit(cwd: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    execFile(
      'git',
      [
        // Leaves the index alone, so other git commands aren't blocked.
        '--no-optional-locks',
        'status',
        '--porcelain=v2',
        '--branch',
        '--no-ahead-behind',
        '--untracked-files=no',
      ],
      { cwd },
      (error, stdout) => {
        const lines = stdout.split('\n').filter(Boolean);
        const changed = lines.some((line) => !line.startsWith('#'));
        const commit = /^# branch\.oid ([0-9a-f]{40,64})$/m.exec(stdout)?.[1];
        resolve(error || changed ? undefined : commit);
      },
    );
  });
}
