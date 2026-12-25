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
      if (
        decl.init?.type === 'Identifier' &&
        isKnownComponent(decl.init.name, state)
      ) {
        state.componentNames.add(decl.id.name);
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
