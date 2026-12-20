import type { ParserState } from '../types';
import { lineOf } from '../utils/span';

/**
 * Analyzes conditional expressions (ternary operators) with components
 */
export function analyzeConditionalExpression(
  node: any,
  state: ParserState,
): void {
  const consequent =
    node.consequent?.type === 'Identifier' ? node.consequent.name : null;
  const alternate =
    node.alternate?.type === 'Identifier' ? node.alternate.name : null;

  if (
    (consequent && state.componentNames.has(consequent)) ||
    (alternate && state.componentNames.has(alternate))
  ) {
    state.usagePatterns.conditionalUsage.add({
      consequent: consequent || '',
      alternate: alternate || '',
      line: lineOf(node),
    });
  }
}
