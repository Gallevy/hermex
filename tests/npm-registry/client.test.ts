import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPackageInfo } from '../../src/npm-registry/client';
import { PermanentLookupError } from '../../src/npm-registry/retry';

const REGISTRY = 'https://registry.npmjs.org';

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
    fetchMock.mockResolvedValueOnce(
      Response.json({ name: 'react', time: {}, versions: {} }),
    );

    await fetchPackageInfo('react', REGISTRY);

    expect(fetchMock).toHaveBeenCalledWith(
      `${REGISTRY}/react`,
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
  });

  it('encodes scoped package names but keeps the leading @ literal', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ name: '@company/ui', time: {}, versions: {} }),
    );

    await fetchPackageInfo('@company/ui', REGISTRY);

    expect(fetchMock).toHaveBeenCalledWith(
      `${REGISTRY}/@company%2Fui`,
      expect.anything(),
    );
  });

  it('sends a Bearer authorization header when an authToken is provided', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ name: 'react', time: {}, versions: {} }),
    );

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

  it.each([
    [401, true],
    [403, true],
    [429, false],
    [500, false],
    [503, false],
  ])('marks a %i as permanent: %s (#330)', async (status, permanent) => {
    fetchMock.mockResolvedValueOnce({ ok: false, status });
    const error = await fetchPackageInfo('react', REGISTRY).catch(
      (e: unknown) => e,
    );
    expect(error instanceof PermanentLookupError).toBe(permanent);
  });

  it('throws when the fetch throws', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network error'));
    await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow(
      'network error',
    );
  });

  it('throws when the body is not a package document', async () => {
    fetchMock.mockResolvedValueOnce(Response.json('nope'));
    await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow(
      'not a package document',
    );
  });

  it('keeps the ETag and sends it back to revalidate', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ name: 'react', time: {} }, { headers: { etag: '"v1"' } }),
    );
    const previous = await fetchPackageInfo('react', REGISTRY);
    expect(previous?.etag).toBe('"v1"');

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 304 }));
    const again = await fetchPackageInfo(
      'react',
      REGISTRY,
      undefined,
      previous!,
    );

    expect(again).toBe(previous);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: { Accept: 'application/json', 'If-None-Match': '"v1"' },
      }),
    );
  });

  it('returns only the fields hermex reads (#215)', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ name: 'react', time: {}, versions: {}, readme: '# hi' }),
    );
    expect(await fetchPackageInfo('react', REGISTRY)).toEqual({
      name: 'react',
      time: {},
      versions: {},
    });
  });
});
