import semver from 'semver';
import type { SemverBump } from './types';

/**
 * How far moving from `from` to `to` goes, or `null` when `to` is not a
 * newer release of the same package line semver can classify. Prerelease
 * steps fold into their release tier.
 *
 * Shared by the registry layer, which classifies each release against the
 * installed copy, and the `no-outdated-packages` rule, which re-classifies
 * the same releases against a candidate target to check that adopting it
 * would actually clear the breach (#198).
 */
export function classifyBump(from: string, to: string): SemverBump | null {
  const diff = semver.diff(from, to);
  if (!diff) return null;
  if (diff === 'patch' || diff === 'prepatch') return 'patch';
  if (diff === 'minor' || diff === 'preminor') return 'minor';
  if (diff === 'major' || diff === 'premajor') return 'major';
  return null;
}
