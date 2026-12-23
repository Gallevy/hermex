import type { ParserState, JSXUsage } from '../types';
import {
  getJSXElementName,
  isMemberExpressionComponent,
  extractJSXProps,
  getUsageContext,
} from '../utils/jsx-helpers';
import { analyzePropsInDetail } from './props';
import { lineOf } from '../utils/span';

/**
 * Analyzes JSX element usage
 */
export function analyzeJSXElement(node: any, state: ParserState): void {
  if (node.openingElement) {
    analyzeJSXOpeningElement(node.openingElement, state, node);
  }
}

/**
 * Analyzes JSX opening element and tracks component usage
 */
export function analyzeJSXOpeningElement(
  node: any,
  state: ParserState,
  parent?: any,
): void {
  const elementName = getJSXElementName(node.name);

  // Check if this is a known component
  if (
    !state.componentNames.has(elementName) &&
    !isMemberExpressionComponent(node.name, state)
  ) {
    return;
  }

  const existing = state.usagePatterns.jsxUsage.get(elementName);
  if (existing) existing.offsets.push(node.start);

  const propsAnalysis = analyzePropsInDetail(
    node.attributes,
    elementName,
    state,
  );
  const usage: JSXUsage = {
    component: elementName,
    offsets: [node.start],
    props: extractJSXProps(node.attributes).map((p) => p.name),
    propsAnalysis,
    line: lineOf(node),
    context: getUsageContext(parent),
  };

  // Track JSX usage
  if (!existing) {
    state.usagePatterns.jsxUsage.set(elementName, usage);
  }
}
