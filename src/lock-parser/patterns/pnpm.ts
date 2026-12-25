import fs from 'fs';
import path from 'path';
import { loadAll } from 'js-yaml';
import {
  parse as parseDependencyPath,
  removeSuffix,
} from '@pnpm/dependency-path';
import {
  createResolutionAccumulator,
  linkVersion,
  type LockfileAdapter,
  type LockfileResolutionMap,
} from '../lock-file-adapter';

const IMPORTER_DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
];

function parsePackageKey(
  rawKey: string,
): { name: string; version: string } | null {
  const key = rawKey.startsWith('/') ? rawKey.slice(1) : rawKey;

  const parsed = parseDependencyPath(key);
  if (parsed.name && parsed.version) {
    return { name: parsed.name, version: parsed.version };
  }

  // Legacy pnpm v5/v6 format ("/@babel/core/7.22.5"), which
  // @pnpm/dependency-path's `parse` doesn't recognize.
  const slashMatch = key.match(/^(.+?)\/(\d+\.\d+\.\d+.*)$/);
  if (slashMatch) return { name: slashMatch[1], version: slashMatch[2] };

  return null;
}

/**
 * Picks the project lockfile out of `pnpm-lock.yaml`. Since pnpm 12 the file
 * can start with a "boot" document for pnpm's own binaries, and the project
 * lockfile is always last (https://pnpm.io/lockfile, #142). Takes the last
 * mapping document, so a trailing empty `---` doesn't hide the graph, and
 * throws when there is none.
 */
export function selectProjectDocument(
  documents: unknown[],
): Record<string, unknown> {
  for (let i = documents.length - 1; i >= 0; i--) {
    const doc = documents[i];
    if (typeof doc === 'object' && doc !== null && !Array.isArray(doc)) {
      return doc as Record<string, unknown>;
    }
  }
  throw new Error('no lockfile document found');
}

export class PnpmLockfileAdapter implements LockfileAdapter {
  name = 'pnpm';
  supportedVersions = ['v5', 'v6', 'v9'];

  detect(projectPath: string): string | null {
    const lockfilePath = path.join(projectPath, 'pnpm-lock.yaml');
    return fs.existsSync(lockfilePath) ? lockfilePath : null;
  }

  resolve(lockFilePath: string): LockfileResolutionMap {
    const content = fs.readFileSync(lockFilePath, 'utf8');
    const lockData = selectProjectDocument(loadAll(content)) as any;
    const acc = createResolutionAccumulator();

    // Every resolved copy anywhere in the lockfile: allVersions.
    if (lockData.packages) {
      Object.keys(lockData.packages).forEach((key) => {
        const parsed = parsePackageKey(key);
        if (!parsed) return;
        acc.addVersion(parsed.name, parsed.version);
      });
    }

    // One importer per workspace package, and `.` for the root.
    let hasImporterVersions = false;
    for (const [dir, importer] of Object.entries<any>(
      lockData.importers ?? {},
    )) {
      for (const depsField of IMPORTER_DEPENDENCY_FIELDS) {
        for (const [name, data] of Object.entries<any>(
          importer?.[depsField] ?? {},
        )) {
          if (typeof data?.version !== 'string') continue;
          const version = data.version.startsWith('link:')
            ? linkVersion(dir, data.version.slice('link:'.length))
            : removeSuffix(data.version);
          if (dir === '.') acc.setRoot(name, version);
          else acc.addDirect(name, version);
          hasImporterVersions = true;
        }
      }
    }

    // pnpm v5–v8 have no importers outside a workspace and no root/nested
    // distinction, so their single resolution is treated as root.
    if (!hasImporterVersions) {
      // pnpm v6-8 uses "packages" field
      if (lockData.packages) {
        Object.keys(lockData.packages).forEach((key) => {
          // Key format: "/@babel/core/7.22.5" or "/package/1.0.0"
          const match = key.match(/\/(.+?)\/(\d+\.\d+\.\d+.*?)(?:_|$)/);
          if (match) {
            const [, pkgName, version] = match;
            const resolved = removeSuffix(version);
            acc.setRoot(pkgName, resolved);
          }
        });
      }

      // pnpm v5 uses "dependencies" and "specifiers"
      if (lockData.dependencies) {
        Object.entries(lockData.dependencies).forEach(
          ([name, versionSpec]: [string, any]) => {
            // versionSpec format: "1.0.0" or "link:../package"
            let version: string | undefined;
            if (
              typeof versionSpec === 'string' &&
              !versionSpec.startsWith('link:')
            ) {
              version = removeSuffix(versionSpec);
            } else if (typeof versionSpec === 'object' && versionSpec.version) {
              version = removeSuffix(versionSpec.version);
            }
            if (version) {
              acc.setRoot(name, version);
            }
          },
        );
      }
    }

    return acc.build();
  }
}
