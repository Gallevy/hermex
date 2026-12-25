import fs from 'fs';
import path from 'path';
import {
  createResolutionAccumulator,
  linkVersion,
  type LockfileAdapter,
  type LockfileResolutionMap,
} from '../lock-file-adapter';

function canonicalPackageName(pkgPath: string): string {
  // pkgPath examples:
  //   "node_modules/react"
  //   "node_modules/@scope/pkg"
  //   "node_modules/react/node_modules/scheduler"
  //   "node_modules/@scope/a/node_modules/@scope/b"
  // We want the last segment after the last "node_modules/"
  const idx = pkgPath.lastIndexOf('node_modules/');
  if (idx === -1) return pkgPath;
  return pkgPath.slice(idx + 'node_modules/'.length);
}

const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
];

/** The names one manifest entry of the lockfile's `packages` declares. */
function declaredNames(manifest: unknown): Set<string> {
  const names = new Set<string>();
  if (typeof manifest !== 'object' || manifest === null) return names;

  for (const field of DEPENDENCY_FIELDS) {
    const bucket = (manifest as Record<string, unknown>)[field];
    if (typeof bucket !== 'object' || bucket === null || Array.isArray(bucket))
      continue;
    for (const name of Object.keys(bucket)) names.add(name);
  }
  return names;
}

/**
 * The copy of `name` a folder gets, found as Node does: its own
 * `node_modules`, then each parent's, up to the repo root.
 */
function resolveFrom(
  dir: string,
  name: string,
  packages: Record<string, any>,
): any {
  for (let current = dir; ; current = path.posix.dirname(current)) {
    const isRepoRoot = current === '' || current === '.';
    const entry =
      packages[`${isRepoRoot ? '' : `${current}/`}node_modules/${name}`];
    if (entry || isRepoRoot) return entry;
  }
}

export class NpmLockfileAdapter implements LockfileAdapter {
  name = 'npm';
  supportedVersions = ['v2', 'v3'];

  detect(projectPath: string): string | null {
    const lockfilePath = path.join(projectPath, 'package-lock.json');
    return fs.existsSync(lockfilePath) ? lockfilePath : null;
  }

  resolve(lockFilePath: string): LockfileResolutionMap {
    const content = fs.readFileSync(lockFilePath, 'utf8');
    const lockData = JSON.parse(content);
    const acc = createResolutionAccumulator();
    let sawPackages = false;

    // npm v7+ (lockfileVersion 2, 3). Installed copies are keyed by their
    // `node_modules` path, the root and its workspaces by their folder.
    if (lockData.packages) {
      const packages: Record<string, any> = lockData.packages;
      const manifestDirs: string[] = [];

      for (const [pkgPath, pkgData] of Object.entries(packages)) {
        if (!pkgPath.includes('node_modules/')) {
          // `../` is a linked folder outside this repo.
          if (!pkgPath.startsWith('../')) manifestDirs.push(pkgPath);
          continue;
        }
        if (!pkgData?.version) continue;
        sawPackages = true;
        acc.addVersion(canonicalPackageName(pkgPath), pkgData.version);
      }

      // Read from the manifests, because hoisting puts transitive packages
      // at `node_modules/<name>` too.
      let sawDeclared = false;
      for (const dir of manifestDirs) {
        for (const name of declaredNames(packages[dir])) {
          sawDeclared = true;
          const entry = resolveFrom(dir, name, packages);
          const version = entry?.link
            ? linkVersion('', entry.resolved)
            : entry?.version;
          if (!version) continue;
          if (dir === '') acc.setRoot(name, version);
          else acc.addDirect(name, version);
        }
      }

      // Without any declared names, depth is all there is (#94).
      if (!sawDeclared) {
        for (const [pkgPath, pkgData] of Object.entries(packages)) {
          if (pkgPath.lastIndexOf('node_modules/') !== 0) continue;
          if (!pkgData?.version) continue;
          acc.setRoot(canonicalPackageName(pkgPath), pkgData.version);
        }
      }
    }

    // npm v6 fallback. Keyed by package name so nested copies share one
    // allVersions entry.
    if (lockData.dependencies && !sawPackages) {
      function extractVersions(deps: any, depth = 0): void {
        Object.entries(deps).forEach(([name, data]: [string, any]) => {
          if (data.version) {
            acc.addVersion(name, data.version);
            if (depth === 0) acc.setRoot(name, data.version);
          }
          if (data.dependencies) {
            extractVersions(data.dependencies, depth + 1);
          }
        });
      }
      extractVersions(lockData.dependencies);
    }

    return acc.build();
  }
}
