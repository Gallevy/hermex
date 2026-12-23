import type { ParserState, UsagePatterns } from '../types';

export function createState(): ParserState {
  const usagePatterns: UsagePatterns = {
    namedImports: new Set(),
    namespaceImports: new Set(),
    defaultImports: new Set(),
    aliasedImports: new Map(),
    lazyImports: new Set(),
    dynamicImports: new Set(),
    jsxUsage: new Map(),
  };

  return {
    usagePatterns,
    componentNames: new Set(),
    allIdentifiers: new Set(),
  };
}
