import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type { Ora } from 'ora';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildReport } from '../../src/commands/pipeline';
import { hashConfig } from '../../src/config/config-hash';
import { HermexConfigSchema } from '../../src/config/schema';
import type { HermexConfigInput } from '../../src/config/schema';

const lockfile = JSON.stringify({
  lockfileVersion: 3,
  packages: { 'node_modules/ui': { version: '1.0.0' } },
});

const startDir = process.cwd();
let repo: string;
let printed: string[];

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'hermex-pipeline-'));
  process.chdir(repo);
  write({ 'package-lock.json': lockfile });
  printed = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((text) => {
    printed.push(stripVTControlCharacters(String(text)));
    return true;
  });
});
afterEach(() => {
  process.chdir(startDir);
  rmSync(repo, { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function write(files: Record<string, string>) {
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), content);
  }
}

/** Runs the pipeline in `repo`, and lists what the spinner showed. */
async function run(input: HermexConfigInput = {}) {
  const config = HermexConfigSchema.parse(input);
  const shown: string[] = [];
  const show = (text: string) => shown.push(stripVTControlCharacters(text));
  const spinner = {
    isEnabled: true,
    start: show,
    succeed: show,
    fail: show,
    set text(text: string) {
      show(text);
    },
  } as unknown as Ora;
  const { aggregated } = await buildReport(config, spinner, false);
  return { config, aggregated, shown };
}

const button = `import { Button } from 'ui';\nexport const A = () => <Button />;\n`;

describe('buildReport', () => {
  it('shows each step on the spinner', async () => {
    write({ 'src/a.tsx': button, 'src/b.tsx': button });
    const { shown } = await run();
    expect(shown.slice(1)).toEqual([
      'Finding files...',
      'Found 2 files',
      'Analyzing files...',
      'Analyzing files... (1/2)',
      'Analyzing files... (2/2)',
      'Analysis complete! Analyzed 2/2 files',
    ]);
  });

  it('still checks the repo when no file matches', async () => {
    write({ 'src/types.d.ts': 'export type A = 1;' });
    const { aggregated, shown } = await run({
      includes: ['src/**/*.ts'],
      rules: {
        'require-files': { severity: 'error', patterns: ['README.md'] },
      },
    });
    expect(shown.at(-1)).toBe('No files found matching includes: src/**/*.ts');
    expect(aggregated.coverage.noFilesMatched).toBe(true);
    expect(aggregated.ruleViolations).toMatchObject([
      { ruleId: 'require-files' },
    ]);
  });

  it('reports a file it cannot parse and analyzes the others', async () => {
    write({ 'src/a.tsx': button, 'src/broken.tsx': 'const = ;' });
    const { aggregated, shown } = await run();
    expect(shown.at(-1)).toBe('Analysis complete! Analyzed 1/2 files');
    expect(aggregated.coverage.filesFailed).toBe(1);
    expect(aggregated.filesAnalyzed).toBe(1);
    expect(printed.join('')).toContain('src/broken.tsx');
  });

  it('leaves out the package name and commit of a repo without them', async () => {
    const { config, aggregated } = await run();
    expect(aggregated.origin).toEqual({ configHash: hashConfig(config) });
  });

  it.each([
    ['its findings', true, 'Ran 1 plugin(s): p — 1 finding(s)'],
    ['no findings', false, 'Ran 1 plugin(s): p'],
  ])('names a plugin that ran, with %s', async (_what, finds, message) => {
    const { aggregated, shown } = await run({
      plugins: [
        {
          name: 'p',
          hooks: {
            onRunComplete: ({ violations }) => {
              if (finds)
                violations.add({
                  ruleId: 'found',
                  severity: 'warn',
                  message: 'from a plugin',
                });
            },
          },
        },
      ],
    });
    expect(shown.slice(-2)).toEqual(['Running plugins...', message]);
    expect(aggregated.ruleViolations).toHaveLength(finds ? 1 : 0);
  });

  it('writes the usage trace when asked to', async () => {
    write({ 'src/a.tsx': button });
    const trace = join(repo, 'trace.json');
    vi.stubEnv('HERMEX_FIXTURE_USAGE_TRACE', trace);
    await run();
    expect(JSON.parse(readFileSync(trace, 'utf8'))).toMatchObject([
      { component: 'Button', file: 'src/a.tsx', line: 2 },
    ]);
  });
});
