import type { ParserState } from '../types';
import { lineOf } from '../utils/span';
import { nameOf, propertyKeyName, unwrapSpread } from '../utils/estree';

/**
 * Analyzes array expressions containing components
 */
export function analyzeArrayExpression(node: any, state: ParserState): void {
  // Check if array contains components
  const hasComponents = node.elements?.some((elem: any) => {
    const value = unwrapSpread(elem);
    if (value?.type === 'Identifier') {
      return state.componentNames.has(value.name);
    }
    return false;
  });

  if (hasComponents) {
    state.usagePatterns.arrayMappings.add({
      components: node.elements
        ?.map((elem: any) => nameOf(unwrapSpread(elem)))
        .filter(Boolean),
      line: lineOf(node),
    });
  }
}

/** `{ key: value }`: not a method, getter, setter or shorthand. */
function isKeyValueProperty(prop: any): boolean {
  return (
    prop.type === 'Property' &&
    prop.kind === 'init' &&
    !prop.method &&
    !prop.shorthand
  );
}

/**
 * Analyzes object expressions with component mappings
 */
export function analyzeObjectExpression(node: any, state: ParserState): void {
  // Check if object contains component mappings
  const componentProps = node.properties?.filter((prop: any) => {
    if (isKeyValueProperty(prop) && prop.value?.type === 'Identifier') {
      return state.componentNames.has(prop.value.name);
    }
    return false;
  });

  if (componentProps?.length > 0) {
    state.usagePatterns.objectMappings.add({
      mappings: componentProps.map((prop: any) => ({
        key: propertyKeyName(prop) || '[computed]',
        component: prop.value?.name,
      })),
      line: lineOf(node),
    });
  }
}
