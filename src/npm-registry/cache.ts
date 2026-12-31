import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { RegistryPackageInfo } from './types';
import { fetchPackageInfo } from './client';

const DEFAULT_TTL_MS = 60 * 60 * 1000; // 1 hour
const DEFAULT_CACHE_DIR = join(homedir(), '.hermex', 'cache', 'npm');

export interface CacheOptions {
  /** Time-to-live for cache entries, in milliseconds. Default: 1 hour. */
  ttlMs?: number;
  /** Override the cache root directory — primarily for tests. */
  cacheDir?: string;
  /** Fully disable cache reads and writes (falls straight through to a live fetch). */
  disabled?: boolean;
  /** Entries fetched with a token are only used with that token. */
  authToken?: string;
}

/** Bump when the shape of `data` changes, so older entries are refetched. */
const CACHE_FORMAT = 2;

interface CacheEntry {
  format: number;
  cachedAt: number;
  registryUrl: string;
  packageName: string;
  data: RegistryPackageInfo;
}

/**
 * Where one package's entry lives for one registry.
 *
 * The folder is the host plus a short hash of the full URL, so two
 * registries on one host don't overwrite each other (#210). The URL itself
 * can't be a folder name: Windows rejects `/`, `:` and `?`.
 *
 * A token is part of the hash, because what a registry shows depends on who
 * asks. The token itself is never written.
 */
export function cachePathFor(
  registryUrl: string,
  packageName: string,
  options?: CacheOptions,
): string {
  const root = options?.cacheDir ?? DEFAULT_CACHE_DIR;
  const host = new URL(registryUrl).host.replace(/:/g, '_');
  const key = options?.authToken
    ? `${registryUrl}\n${options.authToken}`
    : registryUrl;
  const keyHash = createHash('sha256').update(key).digest('hex').slice(0, 12);
  const fileName = `${encodeURIComponent(packageName)}.json`;
  return join(root, `${host}-${keyHash}`, fileName);
}

/** The entry whatever its age, or `null` when there is no usable one. */
async function readEntry(
  registryUrl: string,
  packageName: string,
  options?: CacheOptions,
): Promise<CacheEntry | null> {
  try {
    const path = cachePathFor(registryUrl, packageName, options);
    const entry = JSON.parse(await readFile(path, 'utf8')) as CacheEntry;
    return entry.format === CACHE_FORMAT &&
      entry.registryUrl === registryUrl &&
      entry.packageName === packageName
      ? entry
      : null;
  } catch {
    return null;
  }
}

function isFresh(entry: CacheEntry, options?: CacheOptions): boolean {
  return Date.now() - entry.cachedAt < (options?.ttlMs ?? DEFAULT_TTL_MS);
}

export async function readCache(
  registryUrl: string,
  packageName: string,
  options?: CacheOptions,
): Promise<RegistryPackageInfo | null> {
  const entry = await readEntry(registryUrl, packageName, options);
  return entry && isFresh(entry, options) ? entry.data : null;
}

export async function writeCache(
  registryUrl: string,
  packageName: string,
  data: RegistryPackageInfo,
  options?: CacheOptions,
): Promise<void> {
  const finalPath = cachePathFor(registryUrl, packageName, options);
  const tmpPath = `${finalPath}.tmp-${randomUUID()}`;
  // What a token gives access to is for this user only. Windows ignores modes.
  const isPrivate = Boolean(options?.authToken);

  try {
    await mkdir(dirname(finalPath), {
      recursive: true,
      ...(isPrivate && { mode: 0o700 }),
    });
    const entry: CacheEntry = {
      format: CACHE_FORMAT,
      cachedAt: Date.now(),
      registryUrl,
      packageName,
      data,
    };
    await writeFile(tmpPath, JSON.stringify(entry), {
      encoding: 'utf8',
      ...(isPrivate && { mode: 0o600 }),
    });
    await rename(tmpPath, finalPath);
  } catch {
    try {
      await unlink(tmpPath);
    } catch {
      // best-effort cleanup only
    }
  }
}

/** Reads through the cache. Returns and throws as `fetchPackageInfo` does. */
export async function getPackageInfo(
  packageName: string,
  registryUrl: string,
  authToken?: string,
  options?: Omit<CacheOptions, 'authToken'>,
): Promise<RegistryPackageInfo | null> {
  const cacheEnabled = !options?.disabled;
  const scoped = { ...options, authToken };

  const entry = cacheEnabled
    ? await readEntry(registryUrl, packageName, scoped)
    : null;
  if (entry && isFresh(entry, options)) return entry.data;

  // An expired entry still saves the download when nothing was published.
  const info = await fetchPackageInfo(
    packageName,
    registryUrl,
    authToken,
    entry?.data,
  );
  if (info && cacheEnabled) {
    await writeCache(registryUrl, packageName, info, scoped);
  }
  return info;
}
