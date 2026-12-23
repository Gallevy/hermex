import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPackageInfo, trimPackument } from '../../src/npm-registry/client';

const REGISTRY = 'https://registry.npmjs.org';

const fullPackument = {
  _id: 'left-pad',
  _rev: '42-abc',
  name: 'left-pad',
  description: 'String left pad',
  readme: '# left-pad\n'.repeat(1000),
  maintainers: [{ name: 'someone' }],
  'dist-tags': { latest: '1.3.0', next: '2.0.0-rc.1' },
  time: {
    created: '2014-03-01T00:00:00.000Z',
    modified: '2020-01-01T00:00:00.000Z',
    '1.0.0': '2014-03-01T00:00:00.000Z',
    '1.3.0': '2018-04-09T00:00:00.000Z',
  },
  versions: {
    '1.0.0': {
      name: 'left-pad',
      version: '1.0.0',
      dist: { tarball: 'https://example/left-pad-1.0.0.tgz' },
      deprecated: 'use String.prototype.padStart()',
    },
    '1.3.0': {
      name: 'left-pad',
      version: '1.3.0',
      dist: { tarball: 'https://example/left-pad-1.3.0.tgz' },
    },
  },
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchPackageInfo', () => {
  it('requests the encoded package name from the registry', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ name: 'react', time: {}, versions: {} }),
    });

    await fetchPackageInfo('react', REGISTRY);

    expect(fetchMock).toHaveBeenCalledWith(
      `${REGISTRY}/react`,
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
  });

  it('encodes scoped package names but keeps the leading @ literal', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ name: '@company/ui', time: {}, versions: {} }),
    });

    await fetchPackageInfo('@company/ui', REGISTRY);

    expect(fetchMock).toHaveBeenCalledWith(
      `${REGISTRY}/@company%2Fui`,
      expect.anything(),
    );
  });

  it('sends a Bearer authorization header when an authToken is provided', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ name: 'react', time: {}, versions: {} }),
    });

    await fetchPackageInfo('react', REGISTRY, 'secret-token');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: {
          Accept: 'application/json',
          Authorization: 'Bearer secret-token',
        },
      }),
    );
  });

  it('returns null when the registry does not have the package', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 });
    const result = await fetchPackageInfo('react', REGISTRY);
    expect(result).toBeNull();
  });

  // A registry that can't answer must not look like one with nothing to
  // report (#129).
  it.each([401, 403, 429, 500, 503])(
    'throws on a %i response',
    async (status) => {
      fetchMock.mockResolvedValueOnce({ ok: false, status });
      await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow(
        String(status),
      );
    },
  );

  it('throws when the fetch throws', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network error'));
    await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow(
      'network error',
    );
  });

  it('throws when the body is not a package document', async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => 'nope' });
    await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow(
      'not a package document',
    );
  });

  it('returns the trimmed packument, never the full one (#215)', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => fullPackument,
    });

    const info = await fetchPackageInfo('left-pad', REGISTRY);

    expect(info).toEqual(trimPackument(fullPackument));
    expect(info).not.toHaveProperty('readme');
  });
});

describe('trimPackument', () => {
  it('keeps only the fields the enricher reads', () => {
    expect(trimPackument(fullPackument)).toEqual({
      name: 'left-pad',
      'dist-tags': fullPackument['dist-tags'],
      time: fullPackument.time,
      versions: {
        '1.0.0': { deprecated: 'use String.prototype.padStart()' },
      },
    });
  });

  it('keeps a package-level deprecation notice', () => {
    expect(
      trimPackument({ ...fullPackument, deprecated: 'gone' })?.deprecated,
    ).toBe('gone');
  });

  it('tolerates a document without versions or dist-tags', () => {
    expect(trimPackument({ name: 'x', time: {} })).toEqual({
      name: 'x',
      time: {},
      versions: {},
    });
  });

  it('returns null for a non-object body', () => {
    expect(trimPackument(null)).toBeNull();
    expect(trimPackument('nope')).toBeNull();
  });
});
