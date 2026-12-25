import { describe, expect, it } from 'vitest';
import { calculateVersusResults } from '../../src/utils/versus';
import type { VersusConfig } from '../../src/config/types';
import type { VersusEntry } from '../../src/utils/versus';
import { createMockInventoryEntry } from '../helpers/mock-reports';

describe('calculateVersusResults', () => {
  it('sorts entries by count descending and computes percentages of the versus total', () => {
    const moment = createMockInventoryEntry('moment', {
      importingFileCount: 30,
    });
    const dayjs = createMockInventoryEntry('dayjs', { importingFileCount: 10 });
    const versusConfigs: VersusConfig[] = [
      { name: 'Date libraries', packages: ['dayjs', 'moment'] },
    ];

    const [result] = calculateVersusResults([moment, dayjs], versusConfigs);

    expect(result.totalImportingFileCount).toBe(40);
    expect(result.entries.map((e) => e.packageName)).toEqual([
      'moment',
      'dayjs',
    ]);
    expect(result.entries[0].importingFileCount).toBe(30);
    expect(result.entries[0].percentage).toBeCloseTo(75);
    expect(result.entries[1].importingFileCount).toBe(10);
    expect(result.entries[1].percentage).toBeCloseTo(25);
  });

  // The bug #174 reports: every migration versus is actually used for is
  // function-only, and on the JSX axis both sides of one read 0 — a migration
  // 80% done was indistinguishable from one never started.
  it('scores a function-only pair from imports, not renders, so a migration in progress is visible', () => {
    const moment = createMockInventoryEntry('moment', {
      usageCount: 0,
      componentCount: 0,
      importingFileCount: 2,
    });
    const dateFns = createMockInventoryEntry('date-fns', {
      usageCount: 0,
      componentCount: 0,
      importingFileCount: 8,
    });
    const versusConfigs: VersusConfig[] = [
      { name: 'Date libraries', packages: ['moment', 'date-fns'] },
    ];

    const [result] = calculateVersusResults([moment, dateFns], versusConfigs);

    expect(result.totalImportingFileCount).toBe(10);
    expect(result.entries[0]).toMatchObject({
      packageName: 'date-fns',
      importingFileCount: 8,
    });
    expect(result.entries[0].percentage).toBeCloseTo(80);
    expect(result.entries[1].percentage).toBeCloseTo(20);
  });

  // Renders and imports diverge for any package used more than once per file,
  // which is most of them. This pins which of the two the entry reads.
  it('ignores usageCount entirely, even for a package that renders far more than it imports', () => {
    const chakra = createMockInventoryEntry('@chakra-ui/react', {
      usageCount: 90,
      importingFileCount: 1,
    });
    const mui = createMockInventoryEntry('@mui/material', {
      usageCount: 2,
      importingFileCount: 3,
    });

    const [result] = calculateVersusResults(
      [chakra, mui],
      [{ name: 'UI', packages: ['@chakra-ui/react', '@mui/material'] }],
    );

    expect(result.totalImportingFileCount).toBe(4);
    expect(result.entries[0]).toMatchObject({
      packageName: '@mui/material',
      importingFileCount: 3,
    });
  });

  it('reports usage by kind without letting it drive the split', () => {
    const chakra = createMockInventoryEntry('@chakra-ui/react', {
      usageCount: 90,
      renderCount: 70,
      callCount: 15,
      otherCount: 5,
      importingFileCount: 1,
    });
    const mui = createMockInventoryEntry('@mui/material', {
      usageCount: 2,
      renderCount: 2,
      importingFileCount: 3,
    });

    const [result] = calculateVersusResults(
      [chakra, mui],
      [{ name: 'UI', packages: ['@chakra-ui/react', '@mui/material'] }],
    );

    const byName = new Map(result.entries.map((e) => [e.packageName, e]));
    expect(byName.get('@chakra-ui/react')).toMatchObject({
      importingFileCount: 1,
      usageCount: 90,
      renderCount: 70,
      callCount: 15,
      otherCount: 5,
    });
    expect(byName.get('@mui/material')).toMatchObject({
      importingFileCount: 3,
      renderCount: 2,
    });
    // 3 of 4 files, not 2 of 92 uses.
    expect(byName.get('@mui/material')?.percentage).toBeCloseTo(75);
  });

  it('gives a configured package absent from the distribution a zero count', () => {
    const moment = createMockInventoryEntry('moment', {
      importingFileCount: 5,
    });
    const versusConfigs: VersusConfig[] = [
      { name: 'Date libraries', packages: ['moment', 'dayjs'] },
    ];

    const [result] = calculateVersusResults([moment], versusConfigs);

    const dayjsEntry = result.entries.find((e) => e.packageName === 'dayjs');
    expect(dayjsEntry?.importingFileCount).toBe(0);
    expect(dayjsEntry?.percentage).toBe(0);
  });

  // The second half of #174: `importingFileCount: 0` alone cannot tell "a dependency
  // nobody has imported yet" from "not in this repo at all" (misspelled,
  // `packages.ignore`d, or purely transitive), and the two call for opposite
  // reactions from the reader.
  it('marks a package missing from the distribution as absent, and a present-but-unimported one as present', () => {
    const moment = createMockInventoryEntry('moment', {
      importingFileCount: 5,
    });
    const dayjs = createMockInventoryEntry('dayjs', {
      usageCount: 0,
      componentCount: 0,
      importingFileCount: 0,
    });

    const [result] = calculateVersusResults(
      [moment, dayjs],
      [{ name: 'Date libraries', packages: ['moment', 'dayjs', 'dat-fns'] }],
    );

    const byName = new Map(result.entries.map((e) => [e.packageName, e]));
    expect(byName.get('moment')).toMatchObject({
      importingFileCount: 5,
      present: true,
    });
    // Installed and declared, simply not imported yet — a migration at 0%.
    expect(byName.get('dayjs')).toMatchObject({
      importingFileCount: 0,
      present: true,
    });
    // Not a dependency at all; the 0 here means nothing about any migration.
    expect(byName.get('dat-fns')).toMatchObject({
      importingFileCount: 0,
      present: false,
    });
  });

  // `packageDistribution` drops purely transitive packages, and an
  // undeclared one stays in only while something uses it (`isUsed`).
  // So a package imported but unused, and not declared, is missing
  // from that view while the repo demonstrably imports it — reading the
  // inventory instead is what stops versus reporting "not here" about
  // something it just counted three imports of.
  it('counts a package the repo imports but never uses or declares', () => {
    const phantom = createMockInventoryEntry('lodash', {
      declaredIn: [],
      rootVersion: null,
      usageCount: 0,
      componentCount: 0,
      importingFileCount: 3,
    });
    const esToolkit = createMockInventoryEntry('es-toolkit', {
      usageCount: 0,
      componentCount: 0,
      importingFileCount: 1,
    });

    const [result] = calculateVersusResults(
      [phantom, esToolkit],
      [{ name: 'Utilities', packages: ['lodash', 'es-toolkit'] }],
    );

    const lodash = result.entries.find((e) => e.packageName === 'lodash');
    expect(lodash).toMatchObject({ importingFileCount: 3, present: true });
    expect(lodash?.percentage).toBeCloseTo(75);
  });

  // The one filter versus shares with the packages table: `packages.ignore`
  // takes a package out of the reported surface deliberately, so it must not
  // rejoin it through this section.
  it('treats a package under packages.ignore as absent rather than counting it', () => {
    const ignored = createMockInventoryEntry('lodash', {
      ignored: true,
      importingFileCount: 9,
    });
    const esToolkit = createMockInventoryEntry('es-toolkit', {
      importingFileCount: 1,
    });

    const [result] = calculateVersusResults(
      [ignored, esToolkit],
      [{ name: 'Utilities', packages: ['lodash', 'es-toolkit'] }],
    );

    expect(result.totalImportingFileCount).toBe(1);
    expect(
      result.entries.find((e) => e.packageName === 'lodash'),
    ).toMatchObject({ importingFileCount: 0, present: false });
  });

  it('returns an empty array when there is no versus config', () => {
    const moment = createMockInventoryEntry('moment', {
      importingFileCount: 5,
    });

    expect(calculateVersusResults([moment], [])).toEqual([]);
  });

  it('leaves all percentages at zero when total usage is zero', () => {
    const versusConfigs: VersusConfig[] = [
      { name: 'Date libraries', packages: ['moment', 'dayjs'] },
    ];

    const [result] = calculateVersusResults([], versusConfigs);

    expect(result.totalImportingFileCount).toBe(0);
    for (const entry of result.entries) {
      expect(entry.percentage).toBe(0);
      expect(entry.importingFileCount).toBe(0);
      expect(entry.present).toBe(false);
    }
  });

  // #206: a migration away from a family of packages, not one package.
  describe('a side that pools several packages', () => {
    const memberNames = (entry: VersusEntry) =>
      (entry.members ?? []).map((m) => m.packageName);

    const renders = (n: number) => ({
      usageCount: n,
      renderCount: n,
      callCount: 0,
      otherCount: 0,
    });

    const family = [
      createMockInventoryEntry('@acme/ui', {
        usageCount: 10,
        renderCount: 10,
        importingFileCount: 3,
      }),
      createMockInventoryEntry('@acme/core', {
        usageCount: 0,
        renderCount: 0,
        importingFileCount: 2,
      }),
      createMockInventoryEntry('@acme/blabla', {
        usageCount: 4,
        renderCount: 4,
        importingFileCount: 1,
      }),
      createMockInventoryEntry('@new/ds', {
        usageCount: 6,
        renderCount: 6,
        importingFileCount: 2,
      }),
    ];
    // a.tsx imports both @acme/ui and @acme/core: one file for the family.
    const files = new Map([
      ['@acme/ui', new Set(['a.tsx', 'b.tsx', 'c.tsx'])],
      ['@acme/core', new Set(['a.tsx', 'd.ts'])],
      ['@acme/blabla', new Set(['e.tsx'])],
      ['@new/ds', new Set(['f.tsx', 'g.tsx'])],
    ]);

    it('counts an array side as one entry over the distinct files importing any of its packages', () => {
      const [result] = calculateVersusResults(
        family,
        [
          {
            name: 'Design system',
            packages: [['@acme/ui', '@acme/core', '@acme/blabla'], '@new/ds'],
          },
        ],
        files,
      );

      expect(result.entries).toHaveLength(2);
      const [old, next] = result.entries;
      expect(old).toMatchObject({
        packageName: '@acme/ui, @acme/core, @acme/blabla',
        // a, b, c, d, e — not 3 + 2 + 1.
        importingFileCount: 5,
        renderCount: 14,
        present: true,
      });
      expect(old.percentage).toBeCloseTo((5 / 7) * 100);
      // The breakdown, by importingFileCount: members overlap (a.tsx imports two), so
      // they sum to 6 against the side's 5.
      expect(old.members).toEqual([
        { packageName: '@acme/ui', importingFileCount: 3, ...renders(10) },
        { packageName: '@acme/core', importingFileCount: 2, ...renders(0) },
        { packageName: '@acme/blabla', importingFileCount: 1, ...renders(4) },
      ]);
      expect(next).toMatchObject({
        packageName: '@new/ds',
        importingFileCount: 2,
      });
      // A plain side has no breakdown: it would only repeat the entry.
      expect(next).not.toHaveProperty('members');
      expect(result.packages).toEqual([
        '@acme/ui, @acme/core, @acme/blabla',
        '@new/ds',
      ]);
    });

    it('matches a glob side against the inventory', () => {
      const [result] = calculateVersusResults(
        family,
        [{ name: 'Design system', packages: ['@acme/*', '@new/ds'] }],
        files,
      );

      expect(result.entries[0]).toMatchObject({
        packageName: '@acme/*',
        importingFileCount: 5,
      });
    });

    it('honours negations inside an array side', () => {
      const [result] = calculateVersusResults(
        family,
        [
          {
            name: 'Design system',
            packages: [['@acme/*', '!@acme/core'], '@new/ds'],
          },
        ],
        files,
      );

      expect(memberNames(result.entries[0])).toEqual([
        '@acme/ui',
        '@acme/blabla',
      ]);
      expect(result.entries[0]).toMatchObject({
        // a, b, c, e
        importingFileCount: 4,
        renderCount: 14,
      });
    });

    it('does not let a glob pull in a package under packages.ignore', () => {
      const withIgnored = [
        ...family,
        createMockInventoryEntry('@acme/legacy', {
          ignored: true,
          importingFileCount: 50,
        }),
      ];
      const [result] = calculateVersusResults(
        withIgnored,
        [{ name: 'Design system', packages: ['@acme/*', '@new/ds'] }],
        new Map([...files, ['@acme/legacy', new Set(['z.tsx'])]]),
      );

      expect(memberNames(result.entries[0])).not.toContain('@acme/legacy');
      expect(result.entries[0].importingFileCount).toBe(5);
    });

    it('counts a pooled package nobody imports yet as present, adding no files', () => {
      const unimported = ['@acme/forms', '@acme/a11y'].map((name) =>
        createMockInventoryEntry(name, {
          usageCount: 0,
          importingFileCount: 0,
        }),
      );
      const [result] = calculateVersusResults(
        [...family, ...unimported],
        [{ name: 'Design system', packages: ['@acme/*', '@new/ds'] }],
        files,
      );

      expect(memberNames(result.entries[0])).toEqual([
        '@acme/ui',
        '@acme/core',
        '@acme/blabla',
        // Tied at 0 files: by name.
        '@acme/a11y',
        '@acme/forms',
      ]);
      expect(result.entries[0].importingFileCount).toBe(5);
    });

    it('reports a glob that matches nothing as absent', () => {
      const [result] = calculateVersusResults(
        family,
        [{ name: 'Design system', packages: ['@nope/*', '@new/ds'] }],
        files,
      );

      expect(
        result.entries.find((e) => e.packageName === '@nope/*'),
      ).toMatchObject({ importingFileCount: 0, members: [], present: false });
    });

    // #274: the joined patterns change whenever the pool does, so a consumer
    // needs a label that doesn't.
    it('adds the configured name and counts the side exactly like the array form', () => {
      const patterns = ['@acme/*', '!@acme/core'];
      const [unnamed, named] = calculateVersusResults(
        family,
        [
          { name: 'Array', packages: [patterns, '@new/ds'] },
          {
            name: 'Named',
            packages: [{ name: 'Old UI', packages: patterns }, '@new/ds'],
          },
        ],
        files,
      );

      expect(named.entries[0]).toEqual({
        ...unnamed.entries[0],
        name: 'Old UI',
      });
      expect(named.entries[0].packageName).toBe('@acme/*, !@acme/core');
      expect(named.packages).toEqual(unnamed.packages);
      expect(unnamed.entries[0]).not.toHaveProperty('name');
      expect(named.entries[1]).not.toHaveProperty('name');
    });

    it('breaks down a named side of one package, since the name hides it', () => {
      const [result] = calculateVersusResults(
        family,
        [
          {
            name: 'Design system',
            packages: ['@acme/ui', { name: 'New UI', packages: ['@new/ds'] }],
          },
        ],
        files,
      );

      expect(result.entries.find((e) => e.name === 'New UI')).toMatchObject({
        packageName: '@new/ds',
        members: [
          { packageName: '@new/ds', importingFileCount: 2, ...renders(6) },
        ],
      });
    });
  });
});
