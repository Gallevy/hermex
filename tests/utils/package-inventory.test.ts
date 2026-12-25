import { describe, expect, it } from 'vitest';
import {
  buildPackageInventory,
  isDeclared,
  isInstalled,
  isOwnedByRepo,
  isUsed,
} from '../../src/utils/package-inventory';
import type {
  ComponentUsage,
  PackageInventoryEntry,
} from '../../src/utils/package-inventory';
import { HermexConfigSchema } from '../../src/config/schema';
import type { HermexConfigInput } from '../../src/config/schema';
import { applyOverrides } from '../../src/config/overrides';

function createConfig(input: HermexConfigInput = {}) {
  return applyOverrides(HermexConfigSchema.parse(input), process.cwd());
}

function usageMap(
  ...components: { name: string; source: string; renderCount?: number }[]
): Map<string, ComponentUsage> {
  return new Map(
    components.map((c) => [
      `${c.source}::${c.name}`,
      {
        name: c.name,
        source: c.source,
        renderCount: c.renderCount ?? 1,
        files: new Set(),
      },
    ]),
  );
}

function find(
  inventory: PackageInventoryEntry[],
  packageName: string,
): PackageInventoryEntry | undefined {
  return inventory.find((entry) => entry.packageName === packageName);
}

describe('buildPackageInventory — axes', () => {
  it('merges declared, installed and used packages into one list', () => {
    const inventory = buildPackageInventory({
      versions: { react: '18.0.0', oxlint: '1.0.0', 'lru-cache': '10.0.0' },
      declared: { react: ['dependencies'], oxlint: ['devDependencies'] },
      componentUsage: usageMap({ name: 'Button', source: 'react' }),
    });

    expect(inventory.map((e) => e.packageName).sort()).toEqual([
      'lru-cache',
      'oxlint',
      'react',
    ]);
  });

  it('records every bucket that declares a package', () => {
    const inventory = buildPackageInventory({
      declared: { react: ['peerDependencies', 'devDependencies'] },
    });

    expect(find(inventory, 'react')?.declaredIn).toEqual([
      'peerDependencies',
      'devDependencies',
    ]);
  });

  it('includes a package that is only imported, never declared or installed', () => {
    const inventory = buildPackageInventory({
      componentUsage: usageMap({ name: 'Button', source: '@acme/ui' }),
    });

    const entry = find(inventory, '@acme/ui');
    expect(entry).toBeDefined();
    expect(isUsed(entry!)).toBe(true);
    expect(isDeclared(entry!)).toBe(false);
    expect(isInstalled(entry!)).toBe(false);
  });

  it('excludes local and unresolved import sources', () => {
    const inventory = buildPackageInventory({
      componentUsage: usageMap(
        { name: 'Header', source: 'local' },
        { name: 'Mystery', source: 'unknown' },
      ),
    });

    expect(inventory).toEqual([]);
  });

  it('folds several components from one package into a single entry', () => {
    const inventory = buildPackageInventory({
      componentUsage: usageMap(
        { name: 'Button', source: 'antd', renderCount: 3 },
        { name: 'Card', source: 'antd', renderCount: 2 },
      ),
    });

    const entry = find(inventory, 'antd');
    expect(entry?.usageCount).toBe(5);
    expect(entry?.componentCount).toBe(2);
  });

  it('orders entries by usage, so every view derived from it is usage-ranked', () => {
    const inventory = buildPackageInventory({
      versions: { jest: '29.0.0' },
      componentUsage: usageMap(
        { name: 'Button', source: 'antd', renderCount: 1 },
        { name: 'Moment', source: 'moment', renderCount: 9 },
      ),
    });

    expect(inventory.map((e) => e.packageName)).toEqual([
      'moment',
      'antd',
      'jest',
    ]);
  });
});

describe('buildPackageInventory — version resolution', () => {
  it('carries the effective version, root version and every resolved copy', () => {
    const inventory = buildPackageInventory({
      versions: { antd: '5.0.0' },
      multiVersions: { antd: ['5.0.0', '4.0.0'] },
      resolutions: { antd: { rootVersion: '5.0.0', allVersions: ['5.0.0'] } },
      componentUsage: usageMap({ name: 'Button', source: 'antd' }),
    });

    const entry = find(inventory, 'antd');
    expect(entry?.version).toBe('5.0.0');
    expect(entry?.rootVersion).toBe('5.0.0');
    expect(entry?.allVersions).toEqual(['5.0.0', '4.0.0']);
    expect(entry?.hasVersionConflict).toBe(true);
  });

  it('resolves a scoped subpath import to its base package version', () => {
    const inventory = buildPackageInventory({
      versions: { '@my-org/ui': '2.0.0' },
      resolutions: {
        '@my-org/ui': { rootVersion: '2.0.0', allVersions: ['2.0.0'] },
      },
      componentUsage: usageMap({ name: 'Icon', source: '@my-org/ui/icons' }),
    });

    const entry = find(inventory, '@my-org/ui/icons');
    expect(entry?.version).toBe('2.0.0');
    expect(entry?.rootVersion).toBe('2.0.0');
  });

  it('marks a purely transitive dependency as installed on the tree axis only', () => {
    const inventory = buildPackageInventory({
      versions: { 'lru-cache': '10.0.0' },
      resolutions: {
        'lru-cache': { rootVersion: null, allVersions: ['10.0.0'] },
      },
    });

    const entry = find(inventory, 'lru-cache')!;
    expect(isInstalled(entry, 'tree')).toBe(true);
    expect(isInstalled(entry, 'root')).toBe(false);
  });
});

describe('buildPackageInventory — config flags', () => {
  it('flags packages matching packages.ignore instead of dropping them', () => {
    const config = createConfig({ packages: { ignore: ['react'] } });
    const inventory = buildPackageInventory({
      versions: { react: '18.0.0' },
      declared: { react: ['dependencies'] },
      config,
    });

    const entry = find(inventory, 'react');
    // Still present — `require-packages` must be able to see it — but
    // marked so reporting views and forbid rules can skip it.
    expect(entry).toBeDefined();
    expect(entry?.ignored).toBe(true);
    expect(isOwnedByRepo(entry!)).toBe(false);
  });
});

describe('inventory predicates', () => {
  it('isOwnedByRepo accepts a root dependency the lockfile knows about but the manifest omits', () => {
    const inventory = buildPackageInventory({
      versions: { 'react-dom': '18.3.1' },
      resolutions: {
        'react-dom': { rootVersion: '18.3.1', allVersions: ['18.3.1'] },
      },
    });

    const entry = find(inventory, 'react-dom')!;
    expect(isDeclared(entry)).toBe(false);
    expect(isUsed(entry)).toBe(false);
    // The lockfile's own record of direct dependencies stands in for the
    // manifest, so an unreadable/out-of-sync package.json does not silently
    // exempt a repo's direct dependencies from forbid rules.
    expect(isOwnedByRepo(entry)).toBe(true);
  });

  it('isOwnedByRepo rejects an ignored package even when it is declared, installed and used', () => {
    const config = createConfig({ packages: { ignore: ['react'] } });
    const inventory = buildPackageInventory({
      versions: { react: '18.0.0' },
      resolutions: {
        react: { rootVersion: '18.0.0', allVersions: ['18.0.0'] },
      },
      declared: { react: ['dependencies'] },
      componentUsage: usageMap({ name: 'Button', source: 'react' }),
      config,
    });

    expect(isOwnedByRepo(find(inventory, 'react')!)).toBe(false);
  });

  it('records importingFileCount per package, independently of component usage', () => {
    const inventory = buildPackageInventory({
      versions: { lodash: '4.17.21', '@acme/ui': '1.0.0' },
      importingFiles: new Map([
        ['lodash', 3],
        ['@acme/ui', 1],
      ]),
      componentUsage: usageMap({ name: 'Button', source: '@acme/ui' }),
    });

    // Imported by three files, rendered by none — the axis #174 is about.
    expect(find(inventory, 'lodash')).toMatchObject({
      importingFileCount: 3,
      usageCount: 0,
      componentCount: 0,
    });
    expect(find(inventory, '@acme/ui')).toMatchObject({
      importingFileCount: 1,
      usageCount: 1,
    });
  });

  it('defaults importingFileCount to 0 for a package no scanned file imports', () => {
    const inventory = buildPackageInventory({
      versions: { moment: '2.29.4' },
      declared: { moment: ['devDependencies'] },
    });

    expect(find(inventory, 'moment')?.importingFileCount).toBe(0);
  });

  // `collectImportedPackages` only resolves names the lockfile layer already
  // knows, so in practice this cannot happen — but the union that builds the
  // name set must include the imported axis regardless, or a package could be
  // counted into a map nothing ever reads back.
  it('includes a package known only from the imported axis in the name set', () => {
    const inventory = buildPackageInventory({
      importingFiles: new Map([['es-toolkit', 2]]),
    });

    expect(find(inventory, 'es-toolkit')).toMatchObject({
      importingFileCount: 2,
      version: null,
      declaredIn: [],
    });
  });

  it('isUsed ignores a package that is imported but never used', () => {
    const inventory = buildPackageInventory({
      versions: { lodash: '4.17.21' },
      importingFiles: new Map([['lodash', 3]]),
    });

    expect(isUsed(find(inventory, 'lodash')!)).toBe(false);
  });

  it('isUsed is true for a package that is only called', () => {
    const inventory = buildPackageInventory({
      versions: { lodash: '4.17.21' },
      functionUsage: new Map([['lodash', { callCount: 2, otherCount: 1 }]]),
    });

    const lodash = find(inventory, 'lodash')!;
    expect(isUsed(lodash)).toBe(true);
    expect(lodash).toMatchObject({
      usageCount: 3,
      renderCount: 0,
      callCount: 2,
      otherCount: 1,
    });
  });

  // The sort is by usageCount alone, so everything unused ties at 0 and
  // insertion order ranks the tail: a package the repo imports must not sit
  // below one nothing references.
  it('ranks an imported-but-unused package above one nothing references', () => {
    const inventory = buildPackageInventory({
      versions: { eslint: '9.0.0', lodash: '4.17.21', '@acme/ui': '1.0.0' },
      declared: { eslint: ['devDependencies'] },
      importingFiles: new Map([['lodash', 3]]),
      componentUsage: usageMap({ name: 'Button', source: '@acme/ui' }),
    });

    expect(inventory.map((e) => e.packageName)).toEqual([
      '@acme/ui',
      'lodash',
      'eslint',
    ]);
  });

  it('isOwnedByRepo accepts declared-but-unused and used-but-undeclared packages', () => {
    const inventory = buildPackageInventory({
      versions: { oxlint: '1.0.0', 'lru-cache': '10.0.0' },
      resolutions: {
        oxlint: { rootVersion: '1.0.0', allVersions: ['1.0.0'] },
        'lru-cache': { rootVersion: null, allVersions: ['10.0.0'] },
      },
      declared: { oxlint: ['devDependencies'] },
      componentUsage: usageMap({ name: 'Button', source: '@acme/ui' }),
    });

    expect(
      inventory
        .filter(isOwnedByRepo)
        .map((e) => e.packageName)
        .sort(),
    ).toEqual(['@acme/ui', 'oxlint']);
  });
});
