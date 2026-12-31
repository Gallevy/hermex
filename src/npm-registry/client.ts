import { readPackument } from './packument-reader';
import { PermanentLookupError } from './retry';
import type { RegistryPackageInfo } from './types';

/**
 * Fetches one packument. `null` means the registry answered that it doesn't
 * have the package (404), which is normal for a private one. Anything else
 * that yields no data throws, so a registry outage can't pass for a package
 * with nothing to report (#129). A failure that a retry won't change throws
 * `PermanentLookupError` (#330).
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
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }

    if (previous?.etag) headers['If-None-Match'] = previous.etag;

    const response = await fetch(url, {
      headers,
      signal: controller.signal,
    });

    if (response.status === 304 && previous) return previous;
    if (response.status === 404) return null;
    if (!response.ok) {
      const message = `Registry responded with ${response.status}`;
      const temporary = response.status === 429 || response.status >= 500;
      throw temporary ? new Error(message) : new PermanentLookupError(message);
    }

    const info = readPackument(new Uint8Array(await response.arrayBuffer()));
    if (!info) {
      throw new PermanentLookupError(
        'Registry response is not a package document',
      );
    }
    const etag = response.headers.get('etag');
    return etag ? { ...info, etag } : info;
  } finally {
    clearTimeout(timeoutId);
  }
}
