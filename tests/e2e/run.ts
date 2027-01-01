import { format } from 'node:util';
import { CommanderError } from 'commander';
import { vi } from 'vitest';
import { registryDocuments } from '../../fixtures/registry/timelines.ts';
import { createProgram } from '../../src/program';

/** Answers as the npm registry would, from `fixtures/registry/`. */
async function fakeRegistryFetch(url: string): Promise<Response> {
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  const document = registryDocuments()[name];
  return Response.json(document ?? {}, { status: document ? 200 : 404 });
}

/**
 * Runs hermex inside the test process and returns what a real process would:
 * exit code, stdout and stderr, without color, as in a pipe.
 *
 * Registry lookups get fixture data, never the network.
 *
 * Calls share one process, so they can't overlap. To test the process itself
 * (colors, config loading, the built file), use `spawnCli` in cli.test.ts.
 */
export async function run(args: string[], cwd: string) {
  let stdout = '';
  let stderr = '';
  const toStdout = (text: unknown) => Boolean((stdout += String(text)));
  const toStderr = (text: unknown) => Boolean((stderr += String(text)));
  const spies = [
    vi.spyOn(process.stdout, 'write').mockImplementation(toStdout),
    vi.spyOn(process.stderr, 'write').mockImplementation(toStderr),
    vi.spyOn(console, 'log').mockImplementation((...a) => {
      toStdout(`${format(...a)}\n`);
    }),
    vi.spyOn(console, 'warn').mockImplementation((...a) => {
      toStderr(`${format(...a)}\n`);
    }),
    vi.spyOn(console, 'error').mockImplementation((...a) => {
      toStderr(`${format(...a)}\n`);
    }),
  ];
  vi.stubEnv('NO_COLOR', '1');
  // Keeps the fixture data out of the real cache in the home directory.
  vi.stubEnv('HERMEX_REGISTRY_CACHE_DISABLED', '1');
  vi.stubGlobal('fetch', fakeRegistryFetch);
  const previousCwd = process.cwd();
  const previousExitCode = process.exitCode;
  process.chdir(cwd);
  process.exitCode = undefined;

  try {
    const program = createProgram();
    // Throw where commander would end the process.
    for (const command of [program, ...program.commands]) {
      command.exitOverride();
    }
    await program.parseAsync(args, { from: 'user' });
    return { status: Number(process.exitCode ?? 0), stdout, stderr };
  } catch (error: unknown) {
    if (error instanceof CommanderError) {
      return { status: error.exitCode, stdout, stderr };
    }
    // Node prints an uncaught error and exits with 1.
    return { status: 1, stdout, stderr: `${stderr}${format(error)}\n` };
  } finally {
    for (const spy of spies) spy.mockRestore();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    process.chdir(previousCwd);
    process.exitCode = previousExitCode;
  }
}
