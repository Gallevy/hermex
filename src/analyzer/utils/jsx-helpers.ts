import type { ParserState } from '../types';

/**
 * Extracts the name from a JSX element (handles identifiers and member expressions)
 */
export function getJSXElementName(nameNode: any): string {
  if (!nameNode) return '';

  switch (nameNode.type) {
    case 'JSXIdentifier':
      return nameNode.name;
    case 'JSXMemberExpression':
      return `${getJSXElementName(nameNode.object)}.${nameNode.property.name}`;
    default:
      return '';
  }
}

/**
 * Checks if a JSX member expression is a known component
 */
export function isMemberExpressionComponent(
  nameNode: any,
  state: ParserState,
): boolean {
  if (nameNode?.type === 'JSXMemberExpression') {
    const objectName = getJSXElementName(nameNode.object);
    return state.allIdentifiers.has(objectName);
  }
  return false;
}
