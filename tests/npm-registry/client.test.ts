import { EventEmitter } from 'node:events';
import https from 'node:https';
import { Readable } from 'node:stream';
import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPackageInfo } from '../../src/npm-registry/client';

vi.mock('node:https', () => ({ default: { get: vi.fn() } }));

const REGISTRY = 'https://registry.npmjs.org';
const getMock = https.get as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  getMock.mockReset();
});

/** Makes the next request answer with this. */
function respond(
  statusCode: number,
  body: string | Buffer = '',
  headers: Record<string, string> = {},
): void {
  getMock.mockImplementationOnce(() => {
    const request = new EventEmitter();
    const response = Object.assign(Readable.from([Buffer.from(body)]), {
      statusCode,
      headers,
    });
    queueMicrotask(() => request.emit('response', response));
    return request;
  });
}

const REACT = { name: 'react', time: {}, versions: {} };

describe('fetchPackageInfo', () => {
  it('requests the encoded package name from the registry', async () => {
    respond(200, JSON.stringify(REACT));

    await fetchPackageInfo('react', REGISTRY);

    expect(getMock).toHaveBeenCalledWith(
      `${REGISTRY}/react`,
      expect.objectContaining({
        headers: expect.objectContaining({ Accept: 'application/json' }),
      }),
    );
  });

  it('encodes scoped package names but keeps the leading @ literal', async () => {
    respond(200, JSON.stringify(REACT));

    await fetchPackageInfo('@company/ui', REGISTRY);

    expect(getMock).toHaveBeenCalledWith(
      `${REGISTRY}/@company%2Fui`,
      expect.anything(),
    );
  });

  it('sends a Bearer authorization header when an authToken is provided', async () => {
    respond(200, JSON.stringify(REACT));

    await fetchPackageInfo('react', REGISTRY, 'secret-token');

    expect(getMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer secret-token',
        }),
      }),
    );
  });

  it('returns null when the registry does not have the package', async () => {
    respond(404);
    const result = await fetchPackageInfo('react', REGISTRY);
    expect(result).toBeNull();
  });

  // A registry that can't answer must not look like one with nothing to
  // report (#129).
  it.each([301, 401, 403, 429, 500, 503])(
    'throws on a %i response',
    async (status) => {
      respond(status);
      await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow(
        String(status),
      );
    },
  );

  it('throws when the request fails', async () => {
    getMock.mockImplementationOnce(() => {
      const request = new EventEmitter();
      queueMicrotask(() => request.emit('error', new Error('network error')));
      return request;
    });
    await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow(
      'network error',
    );
  });

  it('throws when the body is not a package document', async () => {
    respond(200, '"nope"');
    await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow(
      'not a package document',
    );
  });

  it('keeps the ETag and sends it back to revalidate', async () => {
    respond(200, JSON.stringify(REACT), { etag: '"v1"' });
    const previous = await fetchPackageInfo('react', REGISTRY);
    expect(previous?.etag).toBe('"v1"');

    respond(304);
    const again = await fetchPackageInfo(
      'react',
      REGISTRY,
      undefined,
      previous!,
    );

    expect(again).toBe(previous);
    expect(getMock).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({ 'If-None-Match': '"v1"' }),
      }),
    );
  });

  it('returns only the fields hermex reads (#215)', async () => {
    respond(200, JSON.stringify({ ...REACT, readme: '# hi' }));
    expect(await fetchPackageInfo('react', REGISTRY)).toEqual(REACT);
  });

  it('unzips a gzip body', async () => {
    const body = gzipSync(JSON.stringify(REACT));
    respond(200, body, { 'content-encoding': 'gzip' });
    expect(await fetchPackageInfo('react', REGISTRY)).toEqual(REACT);
  });

  it('throws on a gzip body that was cut off', async () => {
    const body = gzipSync(JSON.stringify(REACT)).subarray(0, 20);
    respond(200, body, { 'content-encoding': 'gzip' });
    await expect(fetchPackageInfo('react', REGISTRY)).rejects.toThrow();
  });
});
