import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import type { RegistryPackageInfo } from '../../src/npm-registry/types';

vi.mock('../../src/npm-registry/client', () => ({
  fetchPackageInfo: vi.fn(),
}));

import { fetchPackageInfo } from '../../src/npm-registry/client';
import {
  cachePathFor,
  getPackageInfo,
  readCache,
  writeCache,
} from '../../src/npm-registry/cache';

const mockFetchPackageInfo = fetchPackageInfo as ReturnType<typeof vi.fn>;

const REGISTRY = 'https://registry.npmjs.org';

function makeInfo(name: string): RegistryPackageInfo {
  return {
    name,
    time: { '1.0.0': new Date().toISOString() },
    versions: {},
  };
}

let cacheDir: string;

beforeEach(async () => {
  vi.clearAllMocks();
  cacheDir = await mkdtemp(join(tmpdir(), 'hermex-cache-test-'));
});

afterEach(async () => {
  await rm(cacheDir, { recursive: true, force: true });
});

describe('readCache / writeCache', () => {
  it('round-trips a written entry', async () => {
    const info = makeInfo('react');
    await writeCache(REGISTRY, 'react', info, { cacheDir });
    const result = await readCache(REGISTRY, 'react', { cacheDir });
    expect(result).toEqual(info);
  });

  it('returns null on a cache miss', async () => {
    const result = await readCache(REGISTRY, 'nonexistent-pkg', { cacheDir });
    expect(result).toBeNull();
  });

  it('falls back to the default cache directory when no cacheDir override is given', async () => {
    // No cacheDir passed at all — exercises the `?? DEFAULT_CACHE_DIR`
    // fallback. A cache miss on this path is read-only (readFile + catch),
    // so this is safe to run against the real default location without any
    // writes or directory creation.
    const result = await readCache(
      REGISTRY,
      '@hermex-test/definitely-not-a-real-package-xyz',
    );
    expect(result).toBeNull();
  });

  it('returns null and does not throw on a corrupt cache file', async () => {
    const info = makeInfo('lodash');
    await writeCache(REGISTRY, 'lodash', info, { cacheDir });

    const path = cachePathFor(REGISTRY, 'lodash', { cacheDir });
    await writeFile(path, 'not valid json {{{', 'utf8');

    const result = await readCache(REGISTRY, 'lodash', { cacheDir });
    expect(result).toBeNull();
  });

  it('returns null when the cached entry belongs to a different registry/package (filename collision)', async () => {
    const info = makeInfo('react');
    await writeCache(REGISTRY, 'react', info, { cacheDir });
    // Overwrite with a same-path entry recorded under a different registry.
    await writeCache('https://registry.npmjs.org', 'react', info, {
      cacheDir,
    });
    const path = cachePathFor(REGISTRY, 'react', { cacheDir });
    const entry = JSON.parse(await readFile(path, 'utf8'));
    await writeFile(
      path,
      JSON.stringify({
        ...entry,
        registryUrl: 'https://other-registry.example.com',
      }),
      'utf8',
    );

    const result = await readCache(REGISTRY, 'react', { cacheDir });
    expect(result).toBeNull();
  });

  it('ignores an entry written in an older cache format (#215)', async () => {
    const info = makeInfo('react');
    await writeCache(REGISTRY, 'react', info, { cacheDir });
    const path = cachePathFor(REGISTRY, 'react', { cacheDir });
    const { format: _format, ...legacy } = JSON.parse(
      await readFile(path, 'utf8'),
    );
    await writeFile(path, JSON.stringify(legacy), 'utf8');

    expect(await readCache(REGISTRY, 'react', { cacheDir })).toBeNull();
  });

  it('keeps registries on the same host in separate folders (#210)', async () => {
    const remote = 'https://artifactory.example/api/npm/npm-remote';
    const internal = 'https://artifactory.example/api/npm/npm-internal';
    await writeCache(remote, 'react', makeInfo('react-remote'), { cacheDir });
    await writeCache(internal, 'react', makeInfo('react-internal'), {
      cacheDir,
    });

    expect(cachePathFor(remote, 'react', { cacheDir })).not.toBe(
      cachePathFor(internal, 'react', { cacheDir }),
    );
    expect((await readCache(remote, 'react', { cacheDir }))?.name).toBe(
      'react-remote',
    );
    expect((await readCache(internal, 'react', { cacheDir }))?.name).toBe(
      'react-internal',
    );
  });

  it('names the folder with only path-safe characters, whatever the URL holds', () => {
    const path = cachePathFor(
      'https://mirror.example:8443/npm/repo?x=1',
      'react',
      { cacheDir },
    );
    const folder = basename(dirname(path));
    expect(folder).toMatch(/^mirror\.example_8443-[0-9a-f]{12}$/);
  });

  it('returns null once the entry is past its TTL', async () => {
    const info = makeInfo('react');
    await writeCache(REGISTRY, 'react', info, { cacheDir });
    const result = await readCache(REGISTRY, 'react', { cacheDir, ttlMs: 0 });
    expect(result).toBeNull();
  });

  it('safely encodes scoped package names into a single filename', async () => {
    const info = makeInfo('@company/ui');
    await writeCache(REGISTRY, '@company/ui', info, { cacheDir });
    const result = await readCache(REGISTRY, '@company/ui', { cacheDir });
    expect(result).toEqual(info);
  });

  it('produces valid JSON after many concurrent writes to the same key', async () => {
    const writes = Array.from({ length: 10 }, (_, i) =>
      writeCache(REGISTRY, 'react', makeInfo(`react-${i}`), { cacheDir }),
    );
    await Promise.all(writes);

    const result = await readCache(REGISTRY, 'react', { cacheDir });
    expect(result).not.toBeNull();
    expect(result?.name).toMatch(/^react-\d$/);
  });
});

describe('getPackageInfo', () => {
  it('returns the cached value without calling fetchPackageInfo on a hit', async () => {
    const info = makeInfo('react');
    await writeCache(REGISTRY, 'react', info, { cacheDir });

    const result = await getPackageInfo('react', REGISTRY, undefined, {
      cacheDir,
    });

    expect(result).toEqual(info);
    expect(mockFetchPackageInfo).not.toHaveBeenCalled();
  });

  it('fetches live and populates the cache on a miss', async () => {
    const info = makeInfo('react');
    mockFetchPackageInfo.mockResolvedValueOnce(info);

    const result = await getPackageInfo('react', REGISTRY, undefined, {
      cacheDir,
    });

    expect(result).toEqual(info);
    expect(mockFetchPackageInfo).toHaveBeenCalledTimes(1);

    const cached = await readCache(REGISTRY, 'react', { cacheDir });
    expect(cached).toEqual(info);
  });

  it('revalidates an expired entry and makes it fresh again', async () => {
    const info = { ...makeInfo('react'), etag: '"v1"' };
    await writeCache(REGISTRY, 'react', info, { cacheDir });
    const path = cachePathFor(REGISTRY, 'react', { cacheDir });
    const entry = JSON.parse(await readFile(path, 'utf8'));
    await writeFile(path, JSON.stringify({ ...entry, cachedAt: 0 }), 'utf8');
    mockFetchPackageInfo.mockImplementationOnce(
      async (_name, _url, _token, previous) => previous,
    );

    const result = await getPackageInfo('react', REGISTRY, undefined, {
      cacheDir,
    });

    expect(result).toEqual(info);
    expect(mockFetchPackageInfo).toHaveBeenCalledTimes(1);
    expect(await readCache(REGISTRY, 'react', { cacheDir })).toEqual(info);
  });

  it('reuses an entry fetched with the same token', async () => {
    mockFetchPackageInfo.mockResolvedValueOnce(makeInfo('react'));
    const options = { cacheDir };

    await getPackageInfo('react', REGISTRY, 'token-a', options);
    const again = await getPackageInfo('react', REGISTRY, 'token-a', options);

    expect(again?.name).toBe('react');
    expect(mockFetchPackageInfo).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another token', 'token-a', 'token-b'],
    ['no token', 'token-a', undefined],
    ['a token, when it was fetched without one', undefined, 'token-a'],
  ])('never serves an entry to %s', async (_, writer, reader) => {
    mockFetchPackageInfo.mockResolvedValueOnce(makeInfo('theirs'));
    mockFetchPackageInfo.mockResolvedValueOnce(makeInfo('ours'));

    await getPackageInfo('react', REGISTRY, writer, { cacheDir });
    const result = await getPackageInfo('react', REGISTRY, reader, {
      cacheDir,
    });

    expect(result?.name).toBe('ours');
    // Not offered as a base for a 304 either.
    expect(mockFetchPackageInfo.mock.lastCall?.[3]).toBeUndefined();
  });

  it('writes neither the token nor its own hash to disk', async () => {
    const token = 'npm_secret';
    mockFetchPackageInfo.mockResolvedValueOnce(makeInfo('react'));
    await getPackageInfo('react', REGISTRY, token, { cacheDir });

    const path = cachePathFor(REGISTRY, 'react', {
      cacheDir,
      authToken: token,
    });
    const written = path + (await readFile(path, 'utf8'));
    expect(written).not.toContain(token);
    expect(written).not.toContain(
      createHash('sha256').update(token).digest('hex').slice(0, 12),
    );
  });

  it.skipIf(process.platform === 'win32')(
    'lets only this user read what a token fetched',
    async () => {
      const options = { cacheDir, authToken: 'token-a' };
      await writeCache(REGISTRY, '@acme/ui', makeInfo('@acme/ui'), options);

      const path = cachePathFor(REGISTRY, '@acme/ui', options);
      expect((await stat(path)).mode & 0o777).toBe(0o600);
      expect((await stat(dirname(path))).mode & 0o777).toBe(0o700);
    },
  );

  it('bypasses the cache entirely when disabled is set', async () => {
    const info = makeInfo('react');
    await writeCache(REGISTRY, 'react', info, { cacheDir });
    mockFetchPackageInfo.mockResolvedValueOnce(makeInfo('react-fresh'));

    const result = await getPackageInfo('react', REGISTRY, undefined, {
      cacheDir,
      disabled: true,
    });

    expect(result?.name).toBe('react-fresh');
  });

  it('does not throw when the cache directory cannot be created', async () => {
    const blockerFile = join(cacheDir, 'blocker');
    await writeFile(blockerFile, 'x', 'utf8');
    const badCacheDir = join(blockerFile, 'npm');

    const info = makeInfo('react');
    mockFetchPackageInfo.mockResolvedValueOnce(info);

    const result = await getPackageInfo('react', REGISTRY, undefined, {
      cacheDir: badCacheDir,
    });

    expect(result).toEqual(info);
  });
});
