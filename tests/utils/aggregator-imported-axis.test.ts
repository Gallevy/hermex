import { describe, expect, it } from 'vitest';
import { parseCode } from '../../src/oxc-parser';
import { aggregateReports } from '../../src/utils/aggregator';
import { HermexConfigSchema } from '../../src/config/schema';
import { applyOverrides } from '../../src/config/overrides';
import { readFixture } from '../helpers/read-fixture';

/**
 * The imported axis, end to end through the real parser over the real
 * fixtures — #174.
 *
 * `importingFileCount` counts files and `usageCount` counts uses. These
 * fixtures are function-only, so every use is a call or `other` and the two
 * axes give different numbers for the same package.
 */
const VERSIONS = {
  lodash: '4.17.21',
  'es-toolkit': '1.39.10',
  '@design-system/foundation': '2.5.3',
};

const LODASH_FILES = [
  'versus/03-function-only-lodash.ts',
  'versus/04-function-only-lodash-subpath.ts',
  'versus/06-function-only-dynamic.ts',
];
const ES_TOOLKIT_FILES = ['versus/05-function-only-es-toolkit.ts'];

async function aggregateFixtures(paths: string[]) {
  const reports = await Promise.all(
    paths.map(async (path) => parseCode(await readFixture(path), path)),
  );
  return aggregateReports(reports, VERSIONS);
}

/**
 * Reads the **inventory**, which is where the axis lives and what versus
 * selects from. `packageDistribution` is the packages-table view and drops
 * anything `isOwnedByRepo` rejects, such as an undeclared package that is
 * imported but never used. The last test below asserts the distribution
 * carries the axis too.
 */
function inventoryFor(
  result: Awaited<ReturnType<typeof aggregateFixtures>>,
  packageName: string,
) {
  return result.packageInventory.find((p) => p.packageName === packageName);
}

describe('aggregateReports — the imported axis, through the full parse pipeline', () => {
  it('counts the files importing a function-only package, and its uses by kind', async () => {
    const result = await aggregateFixtures([
      ...LODASH_FILES,
      ...ES_TOOLKIT_FILES,
    ]);

    const lodash = inventoryFor(result, 'lodash');
    expect(lodash?.importingFileCount).toBe(3);
    // groupBy(), uniqBy() and debounce(), plus one dynamic import().
    expect(lodash).toMatchObject({
      usageCount: 4,
      renderCount: 0,
      callCount: 3,
      otherCount: 1,
    });
    expect(lodash?.componentCount).toBe(0);

    const esToolkit = inventoryFor(result, 'es-toolkit');
    expect(esToolkit?.importingFileCount).toBe(1);
    expect(esToolkit).toMatchObject({ usageCount: 2, callCount: 2 });
  });

  it('resolves a subpath import back to its package rather than dropping it', async () => {
    // `import debounce from 'lodash/debounce'` — the package is the first
    // path segment, everything after it is a subpath export.
    const result = await aggregateFixtures([
      'versus/04-function-only-lodash-subpath.ts',
    ]);

    expect(inventoryFor(result, 'lodash')?.importingFileCount).toBe(1);
  });

  it('counts a package reached only through a dynamic import', async () => {
    // A code-split path is still a dependency, so `collectImportedPackages`
    // folds lazy and dynamic sources in beside the static import forms.
    const result = await aggregateFixtures([
      'versus/06-function-only-dynamic.ts',
    ]);

    expect(inventoryFor(result, 'lodash')?.importingFileCount).toBe(1);
  });

  it('counts a file once however many symbols it imports from the same package', async () => {
    // `import { groupBy, uniqBy } from 'lodash'` is one file depending on
    // lodash, not two. Counting bound symbols would make collapsing that
    // import to one helper look like migration progress.
    const result = await aggregateFixtures([
      'versus/03-function-only-lodash.ts',
    ]);

    expect(inventoryFor(result, 'lodash')?.importingFileCount).toBe(1);
  });

  it('does not count relative imports, or specifiers naming no known package', async () => {
    // 05 imports a type from 03 by relative path and a type from lodash
    // (#235), and neither file mentions a package outside VERSIONS — so
    // nothing but es-toolkit may appear.
    const result = await aggregateFixtures(ES_TOOLKIT_FILES);

    const counted = result.packageInventory
      .filter((p) => p.importingFileCount > 0)
      .map((p) => p.packageName);
    expect(counted).toEqual(['es-toolkit']);
  });

  it.each([
    ["import type { A } from 'lodash';", 0],
    ["import type A from 'lodash';", 0],
    ["import type * as A from 'lodash';", 0],
    ["import { type A, type B } from 'lodash';", 0],
    ["import { type A as B } from 'lodash';", 0],
    ["import { type A, get } from 'lodash';", 1],
    ["import _, { type A } from 'lodash';", 1],
    ["import type { A } from 'lodash';\nimport { get } from 'lodash';", 1],
    ["import type { A } from 'lodash';\nconst _ = require('lodash');", 1],
  ])('%s counts %i file(s)', (code, files) => {
    const result = aggregateReports([parseCode(code, 'file.ts')], VERSIONS);

    expect(inventoryFor(result, 'lodash')?.importingFileCount).toBe(files);
  });

  it('drives the versus split off the imported axis, so a function-only migration reads its real progress', async () => {
    const reports = await Promise.all(
      [...LODASH_FILES, ...ES_TOOLKIT_FILES].map(async (path) =>
        parseCode(await readFixture(path), path),
      ),
    );
    const config = applyOverrides(
      HermexConfigSchema.parse({
        versus: [
          {
            name: 'Utility Library Migration',
            packages: ['lodash', 'es-toolkit'],
          },
        ],
      }),
      process.cwd(),
    );

    const result = aggregateReports(reports, VERSIONS, config);

    const [group] = result.versusResults;
    expect(group.totalImportingFileCount).toBe(4);
    expect(group.entries).toEqual([
      {
        packageName: 'lodash',
        importingFileCount: 3,
        usageCount: 4,
        renderCount: 0,
        callCount: 3,
        otherCount: 1,
        percentage: 75,
        present: true,
      },
      {
        packageName: 'es-toolkit',
        importingFileCount: 1,
        usageCount: 2,
        renderCount: 0,
        callCount: 2,
        otherCount: 0,
        percentage: 25,
        present: true,
      },
    ]);
  });

  // #206: pooling counts files, so a file importing two pooled packages
  // must count once — which needs the per-file sets, not the inventory sums.
  it('counts a file importing two packages of a pooled side once', async () => {
    const reports = [
      await parseCode(
        "import { debounce } from 'lodash';\nimport { chunk } from 'es-toolkit';\n",
        'both.ts',
      ),
      await parseCode("import { chunk } from 'es-toolkit';\n", 'one.ts'),
      await parseCode(
        "import { Button } from '@design-system/foundation';\n",
        'ds.tsx',
      ),
    ];
    const config = applyOverrides(
      HermexConfigSchema.parse({
        versus: [
          {
            name: 'Pooled',
            packages: [['lodash', 'es-toolkit'], '@design-system/*'],
          },
        ],
      }),
      process.cwd(),
    );

    const [group] = aggregateReports(reports, VERSIONS, config).versusResults;

    expect(group.entries[0]).toMatchObject({
      packageName: 'lodash, es-toolkit',
      importingFileCount: 2,
      members: [
        { packageName: 'es-toolkit', importingFileCount: 2, renderCount: 0 },
        { packageName: 'lodash', importingFileCount: 1, renderCount: 0 },
      ],
    });
    expect(group.entries[1]).toMatchObject({
      packageName: '@design-system/*',
      importingFileCount: 1,
      members: [
        {
          packageName: '@design-system/foundation',
          importingFileCount: 1,
          renderCount: 0,
        },
      ],
    });
    expect(group.totalImportingFileCount).toBe(3);
  });

  it('carries the axis into packages[] for a package the lockfile records as a root dependency', async () => {
    // The real pipeline's shape: with resolutions present, lodash clears
    // `isOwnedByRepo` and reaches the packages table — where the two axes sit
    // side by side and read 3 and 4 for the same package.
    const reports = await Promise.all(
      LODASH_FILES.map(async (path) =>
        parseCode(await readFixture(path), path),
      ),
    );

    const result = aggregateReports(
      reports,
      VERSIONS,
      undefined,
      {},
      {
        lodash: { rootVersion: '4.17.21', allVersions: ['4.17.21'] },
      },
    );

    const lodash = result.packageDistribution.find(
      (p) => p.packageName === 'lodash',
    );
    expect(lodash?.importingFileCount).toBe(3);
    expect(lodash?.usageCount).toBe(4);
  });

  it('counts a component package by uses and by files independently', async () => {
    const result = await aggregateFixtures([
      'versus/03-function-only-lodash.ts',
      'patterns/01-direct-usage.tsx',
    ]);

    const foundation = inventoryFor(result, '@design-system/foundation');
    expect(foundation?.importingFileCount).toBe(1);
    expect(foundation?.usageCount).toBeGreaterThan(1);
  });
});
