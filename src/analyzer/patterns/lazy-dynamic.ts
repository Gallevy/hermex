import type { ParserState } from '../types';
import { lineOf } from '../utils/span';
import { nameOf, unwrapSpread } from '../utils/estree';

/**
 * Analyzes React.lazy() imports
 */
export function analyzeLazyImport(node: any, state: ParserState): void {
  const arg = unwrapSpread(node.arguments?.[0]);
  if (
    arg?.type === 'ArrowFunctionExpression' &&
    arg.body?.type === 'ImportExpression'
  ) {
    const source = nameOf(arg.body.source);
    if (source) {
      state.usagePatterns.lazyImports.add({
        source,
        line: lineOf(node),
      });
    }
  }
}

/**
 * Analyzes dynamic import() calls (an `ImportExpression`)
 */
export function analyzeDynamicImport(node: any, state: ParserState): void {
  const source = nameOf(node.source);
  if (source) {
    state.usagePatterns.dynamicImports.add({
      source,
      line: lineOf(node),
    });
  }
}
