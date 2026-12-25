import http, { type IncomingMessage } from 'node:http';
import https from 'node:https';
import { promisify } from 'node:util';
import { constants as zlibConstants, gunzip } from 'node:zlib';

const MAX_REDIRECTS = 5;

export interface HttpResponse {
  status: number;
  etag?: string;
  /** Decompressed; empty unless {@link isSuccess}. */
  body: Uint8Array;
}

export function isSuccess(status: number): boolean {
  return status >= 200 && status < 300;
}

/**
 * A GET for large compressed documents.
 *
 * `fetch` decompresses on the way in and passes the result through a web
 * stream in 16 KB pieces, all on the main thread. The registry's documents
 * are 8 times larger decompressed, so that took longer than the download.
 * This collects the compressed bytes and unzips them once, off the thread.
 */
export async function httpGet(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<HttpResponse> {
  let target = new URL(url);
  let sent = { ...headers, 'Accept-Encoding': 'gzip' };

  for (let redirects = 0; ; redirects++) {
    const response = await request(target, sent, signal);
    const status = response.statusCode ?? 0;
    const { location, etag } = response.headers;

    if (isSuccess(status)) {
      return { status, etag, body: await readBody(response) };
    }
    response.resume(); // Frees the connection for the next request.

    if (!location || ![301, 302, 303, 307, 308].includes(status)) {
      return { status, etag, body: new Uint8Array() };
    }
    if (redirects === MAX_REDIRECTS) throw new Error('Too many redirects');

    const next = new URL(location, target);
    // The token belongs to the registry, not to where it redirects.
    if (next.origin !== target.origin) sent = withoutAuthorization(sent);
    target = next;
  }
}

function request(
  url: URL,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<IncomingMessage> {
  const { get } = url.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    get(url, { headers, signal }, resolve).on('error', reject);
  });
}

async function readBody(response: IncomingMessage): Promise<Uint8Array> {
  const chunks: Buffer[] = [];
  for await (const chunk of response) chunks.push(chunk as Buffer);
  const body = Buffer.concat(chunks);

  const encoding = response.headers['content-encoding'] ?? 'identity';
  if (encoding === 'identity') return body;
  if (encoding !== 'gzip') throw new Error(`Unexpected encoding: ${encoding}`);
  return unzip(body, { chunkSize: unzippedSize(body) });
}

const unzip = promisify(gunzip);
const MAX_CHUNK = 256 * 1024 * 1024;

/**
 * The output buffer to start with. A gzip file ends with its unzipped size,
 * so the usual result is one buffer with nothing to copy. It is only a hint:
 * when it's wrong, zlib adds buffers as needed. One byte more than the size,
 * because zlib asks for another buffer when one is exactly full.
 */
function unzippedSize(gzipped: Buffer): number {
  if (gzipped.length < 4) return zlibConstants.Z_DEFAULT_CHUNK;
  const size = gzipped.readUInt32LE(gzipped.length - 4) + 1;
  return Math.min(Math.max(size, zlibConstants.Z_MIN_CHUNK), MAX_CHUNK);
}

function withoutAuthorization<T extends Record<string, string>>(headers: T): T {
  const { Authorization: _, ...rest } = headers;
  return rest as unknown as T;
}
