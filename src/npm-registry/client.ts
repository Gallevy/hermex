import { httpGet, isSuccess } from './http-get';
import { readPackument } from './packument-reader';
import type { RegistryPackageInfo } from './types';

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
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  if (previous?.etag) headers['If-None-Match'] = previous.etag;

  const { status, etag, body } = await httpGet(
    url,
    headers,
    AbortSignal.timeout(10_000),
  );

  if (status === 304 && previous) return previous;
  if (status === 404) return null;
  if (!isSuccess(status)) throw new Error(`Registry responded with ${status}`);

  const info = readPackument(body);
  if (!info) throw new Error('Registry response is not a package document');
  return etag ? { ...info, etag } : info;
}
