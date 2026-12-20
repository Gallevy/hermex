import type { ParserState } from '../types';
import { lineOf } from '../utils/span';
import { memberPropertyName, nameOf, unwrapSpread } from '../utils/estree';

/**
 * Analyzes Higher-Order Component (HOC) usage
 */
export function analyzeHOCUsage(node: any, state: ParserState): void {
  state.usagePatterns.hocUsage.add({
    function: nameOf(node.callee) || '[unknown]',
    component: nameOf(unwrapSpread(node.arguments?.[0])) || '[unknown]',
    line: lineOf(node),
  });
}

/**
 * Analyzes React.memo() usage
 */
export function analyzeMemoUsage(node: any, state: ParserState): void {
  const component = unwrapSpread(node.arguments?.[0]);
  if (
    component?.type === 'Identifier' &&
    state.componentNames.has(component.name)
  ) {
    state.usagePatterns.memoizedComponents.add({
      component: component.name,
      line: lineOf(node),
    });
  }
}

/**
 * Analyzes React.forwardRef() usage
 */
export function analyzeForwardRefUsage(node: any, state: ParserState): void {
  state.usagePatterns.forwardedRefs.add({
    line: lineOf(node),
  });
}

/**
 * Analyzes ReactDOM.createPortal() usage
 */
export function analyzePortalUsage(node: any, state: ParserState): void {
  state.usagePatterns.portalUsage.add({
    line: lineOf(node),
  });
}

/**
 * Analyzes member expression access (e.g., Foundation.Button)
 */
export function analyzeMemberExpression(node: any, state: ParserState): void {
  // Check if this is a namespace access like Foundation.Button
  if (
    node.object?.type === 'Identifier' &&
    state.allIdentifiers.has(node.object.name)
  ) {
    const propertyName = memberPropertyName(node);

    if (propertyName) {
      // Track namespace property access
      state.componentNames.add(propertyName);
    }
  }
}

/**
 * Checks if a node represents HOC pattern
 */
export function isHOCPattern(node: any, state: ParserState): boolean {
  // Simple heuristic: function that returns a component-like structure
  return (
    node.callee?.type === 'Identifier' &&
    node.arguments?.some(
      (arg: any) =>
        unwrapSpread(arg)?.type === 'Identifier' &&
        state.componentNames.has(unwrapSpread(arg).name),
    )
  );
}
