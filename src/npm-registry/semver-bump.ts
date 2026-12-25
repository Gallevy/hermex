import semver, { type SemVer } from 'semver';
import type { SemverBump } from './types';

/**
 * How far moving from `from` to `to` goes, or `null` when `to` is not a
 * newer release of the same package line semver can classify. Prerelease
 * steps fold into their release tier.
 */
export function classifyBump(
  from: string | SemVer,
  to: string | SemVer,
): SemverBump | null {
  const diff = semver.diff(from, to);
  if (!diff) return null;
  if (diff === 'patch' || diff === 'prepatch') return 'patch';
  if (diff === 'minor' || diff === 'preminor') return 'minor';
  if (diff === 'major' || diff === 'premajor') return 'major';
  return null;
}
