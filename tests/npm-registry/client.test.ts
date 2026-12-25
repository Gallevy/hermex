import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { fetchPackageInfo } from '../../src/npm-registry/client';

const servers: Server[] = [];

/** A registry on localhost. Returns its URL and the requests it received. */
async function startRegistry(answer: RequestListener) {
  const requests: { url?: string; headers: Record<string, unknown> }[] = [];
  const server = createServer((request, response) => {
    requests.push({ url: request.url, headers: request.headers });
    answer(request, response);
  });
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, requests };
}

function answerJson(
  body: unknown,
  headers: Record<string, string> = {},
): RequestListener {
  return (_, response) =>
    response.writeHead(200, headers).end(JSON.stringify(body));
}

afterEach(() => {
  for (const server of servers.splice(0)) {
    server.close();
    server.closeAllConnections();
  }
});

const REACT = { name: 'react', time: {}, versions: {} };

describe('fetchPackageInfo', () => {
  it('requests the encoded package name from the registry', async () => {
    const { url, requests } = await startRegistry(answerJson(REACT));
    await fetchPackageInfo('react', url);
    expect(requests[0]).toMatchObject({
      url: '/react',
      headers: { accept: 'application/json', 'accept-encoding': 'gzip' },
    });
  });

  it('encodes scoped package names but keeps the leading @ literal', async () => {
    const { url, requests } = await startRegistry(answerJson(REACT));
    await fetchPackageInfo('@company/ui', url);
    expect(requests[0]?.url).toBe('/@company%2Fui');
  });

  it('sends a Bearer authorization header when an authToken is provided', async () => {
    const { url, requests } = await startRegistry(answerJson(REACT));
    await fetchPackageInfo('react', url, 'secret-token');
    expect(requests[0]?.headers['authorization']).toBe('Bearer secret-token');
  });

  it('returns null when the registry does not have the package', async () => {
    const { url } = await startRegistry((_, res) => res.writeHead(404).end());
    expect(await fetchPackageInfo('react', url)).toBeNull();
  });

  // A registry that can't answer must not look like one with nothing to
  // report (#129).
  it.each([401, 403, 429, 500, 503])(
    'throws on a %i response',
    async (status) => {
      const { url } = await startRegistry((_, res) =>
        res.writeHead(status).end(),
      );
      await expect(fetchPackageInfo('react', url)).rejects.toThrow(
        String(status),
      );
    },
  );

  it('throws when the connection drops before the body is complete', async () => {
    const { url } = await startRegistry((_, res) => {
      res.writeHead(200, { 'content-length': '100' });
      res.write('{"name":', () => res.destroy());
    });
    await expect(fetchPackageInfo('react', url)).rejects.toThrow();
  });

  it('throws when nothing is listening', async () => {
    await expect(
      fetchPackageInfo('react', 'http://127.0.0.1:1'),
    ).rejects.toThrow();
  });

  it('throws when the body is not a package document', async () => {
    const { url } = await startRegistry(answerJson('nope'));
    await expect(fetchPackageInfo('react', url)).rejects.toThrow(
      'not a package document',
    );
  });

  it('keeps the ETag and sends it back to revalidate', async () => {
    const { url, requests } = await startRegistry((request, response) =>
      request.headers['if-none-match'] === '"v1"'
        ? response.writeHead(304).end()
        : answerJson(REACT, { etag: '"v1"' })(request, response),
    );
    const previous = await fetchPackageInfo('react', url);
    expect(previous?.etag).toBe('"v1"');

    const again = await fetchPackageInfo('react', url, undefined, previous!);
    expect(again).toBe(previous);
    expect(requests).toHaveLength(2);
  });

  it('returns only the fields hermex reads (#215)', async () => {
    const { url } = await startRegistry(answerJson({ ...REACT, readme: '#' }));
    expect(await fetchPackageInfo('react', url)).toEqual(REACT);
  });

  describe('compressed bodies', () => {
    const text = JSON.stringify({ ...REACT, readme: 'x'.repeat(100_000) });

    it.each([
      ['with the size in its last bytes', gzipSync(text)],
      // Two gzip members: the last bytes hold only the second one's size.
      [
        'whose last bytes give the wrong size',
        Buffer.concat([
          gzipSync(text.slice(0, 90_000)),
          gzipSync(text.slice(90_000)),
        ]),
      ],
    ])('unzips a gzip body %s', async (_, body) => {
      const { url } = await startRegistry((_request, response) =>
        response.writeHead(200, { 'content-encoding': 'gzip' }).end(body),
      );
      expect(await fetchPackageInfo('react', url)).toEqual(REACT);
    });

    it.each([
      ['a truncated gzip body', 'gzip', gzipSync(text).subarray(0, 60)],
      ['a gzip body too short to be one', 'gzip', Buffer.from('x')],
      ['an encoding it did not ask for', 'br', Buffer.from('x')],
    ])('throws on %s', async (_, encoding, body) => {
      const { url } = await startRegistry((_request, response) =>
        response.writeHead(200, { 'content-encoding': encoding }).end(body),
      );
      await expect(fetchPackageInfo('react', url)).rejects.toThrow();
    });
  });

  describe('redirects', () => {
    it('follows one and keeps the token on the same origin', async () => {
      const { url, requests } = await startRegistry((request, response) =>
        request.url === '/react'
          ? response.writeHead(302, { location: '/moved/react' }).end()
          : answerJson(REACT)(request, response),
      );
      expect(await fetchPackageInfo('react', url, 'secret')).toEqual(REACT);
      expect(requests[1]).toMatchObject({
        url: '/moved/react',
        headers: { authorization: 'Bearer secret' },
      });
    });

    it('does not send the token to another origin', async () => {
      const other = await startRegistry(answerJson(REACT));
      const { url } = await startRegistry((_, response) =>
        response.writeHead(307, { location: `${other.url}/react` }).end(),
      );
      expect(await fetchPackageInfo('react', url, 'secret')).toEqual(REACT);
      expect(other.requests[0]?.headers).not.toHaveProperty('authorization');
    });

    it('gives up on a loop', async () => {
      const { url } = await startRegistry((_, response) =>
        response.writeHead(301, { location: '/react' }).end(),
      );
      await expect(fetchPackageInfo('react', url)).rejects.toThrow(
        'Too many redirects',
      );
    });
  });
});
