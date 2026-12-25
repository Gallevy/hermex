import fs from 'fs';
import path from 'path';
import lockfile from '@yarnpkg/lockfile';
import {
  createResolutionAccumulator,
  linkVersion,
  type LockfileAdapter,
  type LockfileResolutionMap,
} from '../lock-file-adapter';
import { readRepoManifests } from '../../rules/shared';

// Peers first: the last match becomes the root version, and a range the
// repo installs for itself says more than one it accepts.
const DEPENDENCY_FIELDS = [
  'peerDependencies',
  'dependencies',
  'devDependencies',
  'optionalDependencies',
] as const;

function extractPackageName(key: string): string {
  if (key.startsWith('@')) {
    const match = key.match(/^(@[^@]+\/[^@]+)@/);
    return match ? match[1] : key;
  }
  const match = key.match(/^([^@]+)@/);
  return match ? match[1] : key;
}

/**
 * Every `[name, range]` one manifest declares. Its direct versions are the
 * yarn.lock entries keyed `name@range`, because yarn.lock itself doesn't
 * record who depends on what directly (#57). A name can repeat: a library
 * often has a package as both a peer and a dev dependency.
 */
function collectRanges(pkgJson: Record<string, unknown>): [string, string][] {
  const ranges: [string, string][] = [];
  for (const field of DEPENDENCY_FIELDS) {
    const deps = pkgJson[field];
    if (!deps || typeof deps !== 'object') continue;
    for (const [name, range] of Object.entries(deps)) {
      if (typeof range === 'string') ranges.push([name, range]);
    }
  }
  return ranges;
}

export class YarnLockfileAdapter implements LockfileAdapter {
  name = 'yarn';
  supportedVersions = ['v1'];

  detect(projectPath: string): string | null {
    const lockfilePath = path.join(projectPath, 'yarn.lock');
    return fs.existsSync(lockfilePath) ? lockfilePath : null;
  }

  resolve(lockFilePath: string, projectPath: string): LockfileResolutionMap {
    const content = fs.readFileSync(lockFilePath, 'utf8');
    const parsed = lockfile.parse(content);

    if (parsed.type !== 'success') {
      throw new Error(`parser reported "${parsed.type}"`);
    }

    const acc = createResolutionAccumulator();

    Object.entries(parsed.object).forEach(([key, value]: [string, any]) => {
      if (!value.version) return;
      acc.addVersion(extractPackageName(key), value.version);
    });

    const manifests = readRepoManifests(projectPath);
    const workspaceDirs = new Map(
      manifests.map(({ dir, manifest }) => [manifest['name'], dir]),
    );
    for (const { dir, manifest } of manifests) {
      for (const [name, range] of collectRanges(manifest)) {
        // yarn.lock leaves out workspace packages that depend on each other.
        const workspaceDir = workspaceDirs.get(name);
        const version =
          parsed.object[`${name}@${range}`]?.version ??
          (workspaceDir && linkVersion('', workspaceDir));
        if (!version) continue;
        if (dir === '.') acc.setRoot(name, version);
        else acc.addDirect(name, version);
      }
    }

    return acc.build();
  }
}
