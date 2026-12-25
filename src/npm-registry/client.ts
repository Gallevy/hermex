import { readPackument } from './packument-reader';
import type { RegistryPackageInfo } from './types';

/**
 * Fetches one packument. `null` means the registry answered that it doesn't
 * have the package (404), which is normal for a private one. Anything else
 * that yields no data throws, so a registry outage can't pass for a package
 * with nothing to report (#129).
 */
export async function fetchPackageInfo(
  name: string,
  registryUrl: string,
  authToken?: string,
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

    const response = await fetch(url, {
      headers,
      signal: controller.signal,
    });

    if (response.status === 404) return null;
    if (!response.ok) {
      throw new Error(`Registry responded with ${response.status}`);
    }

    const info = readPackument(new Uint8Array(await response.arrayBuffer()));
    if (!info) throw new Error('Registry response is not a package document');
    return info;
  } finally {
    clearTimeout(timeoutId);
  }
}
