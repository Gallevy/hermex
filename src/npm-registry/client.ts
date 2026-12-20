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

    clearTimeout(timeoutId);

    if (!response.ok) return null;

    return trimPackument(await response.json());
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}
