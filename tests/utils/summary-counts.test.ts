import { describe, expect, it } from 'vitest';
import { countSummary } from '../../src/utils/summary-counts';
import type {
  ComponentUsage,
  PackageDistribution,
} from '../../src/utils/package-distribution';

const component = (name: string, source: string): ComponentUsage => ({
  name,
  source,
  renderCount: 1,
  files: new Set(['a.tsx']),
});

const pkg = (packageName: string, usageCount: number) =>
  ({ packageName, usageCount }) as PackageDistribution;

describe('countSummary', () => {
  it('counts packages, sums their usages, and skips components with no package', () => {
    expect(
      countSummary({
        filesAnalyzed: 4,
        packageDistribution: [pkg('ui', 5), pkg('lodash', 2), pkg('eslint', 0)],
        topComponents: [
          component('Button', 'ui'),
          component('Card', 'ui'),
          component('Fancy', 'unknown'),
          component('Doc', 'local'),
        ],
      }),
    ).toEqual({
      filesAnalyzed: 4,
      packages: 3,
      externalComponents: 2,
      totalUsages: 7,
    });
  });

  it('uses the saved component count when the components were not saved', () => {
    expect(
      countSummary({
        filesAnalyzed: 4,
        packageDistribution: [],
        topComponents: [],
        externalComponents: 9,
      }).externalComponents,
    ).toBe(9);
  });
});
