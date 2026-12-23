import type { ImportUse, ParserState, UsageReport } from '../types';

/**
 * Generates a comprehensive usage report from parser state
 */
export function generateReport(
  state: ParserState,
  filePath: string,
  uses: ImportUse[],
): UsageReport {
  const report: UsageReport = {
    filePath,
    summary: {
      totalImports:
        state.usagePatterns.defaultImports.size +
        state.usagePatterns.namedImports.size +
        state.usagePatterns.namespaceImports.size,
      totalComponents: state.componentNames.size,
    },
    patterns: {
      imports: {
        default: Array.from(state.usagePatterns.defaultImports),
        named: Array.from(state.usagePatterns.namedImports),
        namespace: Array.from(state.usagePatterns.namespaceImports),
        aliased: Array.from(state.usagePatterns.aliasedImports.values()),
      },
      usage: {
        jsx: Array.from(state.usagePatterns.jsxUsage.values()),
      },
      advanced: {
        lazy: Array.from(state.usagePatterns.lazyImports),
        dynamic: Array.from(state.usagePatterns.dynamicImports),
      },
    },
    components: Array.from(state.componentNames).sort(),
    uses,
  };

  return report;
}
