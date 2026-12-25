import { once } from 'node:events';
import http, { type IncomingMessage } from 'node:http';
import https from 'node:https';
import { buffer } from 'node:stream/consumers';
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { readPackument } from './packument-reader';
import type { RegistryPackageInfo } from './types';

const unzip = promisify(gunzip);

/**
 * Fetches one packument. `null` means the registry answered that it doesn't
 * have the package (404), which is normal for a private one. Anything else
 * that yields no data throws, so a registry outage can't pass for a package
 * with nothing to report (#129).
 *
 * With `previous`, the registry is asked for the document only if it changed;
 * otherwise it answers 304 with no body and `previous` is returned.
 */
export async function fetchPackageInfo(
  name: string,
  registryUrl: string,
  authToken?: string,
  previous?: RegistryPackageInfo,
): Promise<RegistryPackageInfo | null> {
  const url = `${registryUrl.replace(/\/$/, '')}/${encodeURIComponent(name).replace('%40', '@')}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip',
  };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  if (previous?.etag) headers['If-None-Match'] = previous.etag;

  // Not `fetch`: it unzips on the main thread in 16 KB pieces, which takes
  // longer than the download. `gunzip` does it in one go, off the thread.
  const { get } = url.startsWith('http:') ? http : https;
  const signal = AbortSignal.timeout(10_000);
  const request = get(url, { headers, signal });
  const [response] = (await once(request, 'response')) as [IncomingMessage];
  const body = await buffer(response);

  const { statusCode, headers: received } = response;
  if (statusCode === 304 && previous) return previous;
  if (statusCode === 404) return null;
  if (statusCode !== 200) {
    throw new Error(`Registry responded with ${statusCode}`);
  }

  const zipped = received['content-encoding'] === 'gzip';
  const info = readPackument(zipped ? await unzip(body) : body);
  if (!info) throw new Error('Registry response is not a package document');
  return received.etag ? { ...info, etag: received.etag } : info;
}
