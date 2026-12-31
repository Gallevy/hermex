import type { AnalysisFacts } from './aggregator';
import { isPackageSource } from './package-inventory';

export interface SummaryCounts {
  filesAnalyzed: number;
  packages: number;
  externalComponents: number;
  totalUsages: number;
}

/**
 * The run's headline numbers. The terminal Summary, the JSON `summary` and the
 * plugin view all read them from here, so they can't disagree (#236).
 */
export function countSummary(
  facts: Pick<
    AnalysisFacts,
    | 'filesAnalyzed'
    | 'packageDistribution'
    | 'topComponents'
    | 'externalComponents'
  >,
): SummaryCounts {
  return {
    filesAnalyzed: facts.filesAnalyzed,
    packages: facts.packageDistribution.length,
    externalComponents:
      facts.externalComponents ??
      facts.topComponents.filter(({ source }) => isPackageSource(source))
        .length,
    totalUsages: facts.packageDistribution.reduce(
      (sum, pkg) => sum + pkg.usageCount,
      0,
    ),
  };
}
