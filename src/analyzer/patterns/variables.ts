import type { ParserState } from '../types';
import { isKnownComponent } from '../utils/matchers';
import { memberPropertyName } from '../utils/estree';

/**
 * Records names bound to a component, such as `const Fancy = Button`, so
 * rendering them is recognized.
 */
export function analyzeVariableDeclaration(
  node: any,
  state: ParserState,
): void {
  if (!node.declarations) return;

  for (const decl of node.declarations) {
    if (decl.id?.type === 'Identifier') {
      const varName = decl.id.name;

      // Check if it's assigning a component
      if (decl.init) {
        const assignment = extractAssignmentInfo(decl.init);
        if (assignment && isKnownComponent(assignment, state)) {
          state.componentNames.add(varName);
        }
      }
    }

    // Handle destructuring assignments
    if (decl.id?.type === 'ObjectPattern') {
      analyzeDestructuringPattern(decl.id, decl.init, state);
    }
  }
}

/**
 * Analyzes destructuring patterns
 */
export function analyzeDestructuringPattern(
  pattern: any,
  init: any,
  state: ParserState,
): void {
  if (!pattern.properties) return;

  for (const prop of pattern.properties) {
    if (
      prop.type === 'Property' &&
      prop.shorthand &&
      prop.key?.type === 'Identifier'
    ) {
      const propName = prop.key.name;

      if (init?.type === 'Identifier' && state.allIdentifiers.has(init.name)) {
        state.componentNames.add(propName);
      }
    }
  }
}

/** Records the property in `UI.Button`, where `UI` is a namespace import. */
export function analyzeMemberExpression(node: any, state: ParserState): void {
  if (
    node.object?.type === 'Identifier' &&
    state.allIdentifiers.has(node.object.name)
  ) {
    const propertyName = memberPropertyName(node);
    if (propertyName) state.componentNames.add(propertyName);
  }
}

/**
 * Extracts assignment information from various node types
 */
function extractAssignmentInfo(node: any): string | null {
  switch (node.type) {
    case 'Identifier':
      return node.name;
    case 'MemberExpression':
      return `${extractAssignmentInfo(node.object)}.${memberPropertyName(node)}`;
    case 'ConditionalExpression':
      return `${extractAssignmentInfo(node.consequent)} | ${extractAssignmentInfo(node.alternate)}`;
    default:
      return null;
  }
}
