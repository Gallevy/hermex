import type { RegistryPackageInfo } from './types';

/**
 * Keep only the packument fields the enricher reads. A full packument
 * averages 3 MB (README and all), and it is cached and re-parsed on every
 * run (#215). Only deprecated versions keep an entry under `versions`.
 */
export function trimPackument(raw: unknown): RegistryPackageInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const doc = raw as Record<string, unknown>;

  const versions: RegistryPackageInfo['versions'] = {};
  if (doc['versions'] && typeof doc['versions'] === 'object') {
    for (const [version, manifest] of Object.entries(
      doc['versions'] as Record<string, unknown>,
    )) {
      const deprecated = (manifest as { deprecated?: unknown } | null)
        ?.deprecated;
      if (typeof deprecated === 'string') versions[version] = { deprecated };
    }
  }

  return {
    name: doc['name'] as string,
    time: doc['time'] as Record<string, string>,
    versions,
    ...(typeof doc['deprecated'] === 'string'
      ? { deprecated: doc['deprecated'] }
      : {}),
    ...(doc['dist-tags'] && typeof doc['dist-tags'] === 'object'
      ? { 'dist-tags': doc['dist-tags'] as Record<string, string> }
      : {}),
  };
}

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

    const info = trimPackument(await response.json());
    if (!info) throw new Error('Registry response is not a package document');
    return info;
  } finally {
    clearTimeout(timeoutId);
  }
}
