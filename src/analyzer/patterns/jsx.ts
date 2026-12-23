import type { ParserState } from '../types';
import {
  getJSXElementName,
  isMemberExpressionComponent,
} from '../utils/jsx-helpers';

/**
 * Analyzes JSX element usage
 */
export function analyzeJSXElement(node: any, state: ParserState): void {
  if (node.openingElement) {
    analyzeJSXOpeningElement(node.openingElement, state);
  }
}

/**
 * Analyzes JSX opening element and tracks component usage
 */
export function analyzeJSXOpeningElement(node: any, state: ParserState): void {
  const elementName = getJSXElementName(node.name);

  // Check if this is a known component
  if (
    !state.componentNames.has(elementName) &&
    !isMemberExpressionComponent(node.name, state)
  ) {
    return;
  }

  const existing = state.usagePatterns.jsxUsage.get(elementName);
  if (existing) {
    existing.offsets.push(node.start);
    return;
  }
  state.usagePatterns.jsxUsage.set(elementName, {
    component: elementName,
    offsets: [node.start],
  });
}
