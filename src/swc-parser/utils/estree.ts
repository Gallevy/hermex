/**
 * Readers over oxc's ESTree AST. Each matches what the analyzers read before
 * the AST was read directly, so reports stay identical (#220).
 */

/** An identifier's name, or else the node's own `value` (a literal's). */
export function nameOf(node: any): any {
  if (node?.type === 'Identifier' || node?.type === 'JSXIdentifier') {
    return node.name;
  }
  return node?.value;
}

/** `a.b` → `'b'`; a computed `a[b]` names nothing. */
export function memberPropertyName(node: any): any {
  return node?.computed ? undefined : nameOf(node?.property);
}

/** `{ b: c }` → `'b'`; a computed `{ [b]: c }` names nothing. */
export function propertyKeyName(prop: any): any {
  return prop?.computed ? undefined : nameOf(prop?.key);
}

/** A call argument or array element, with a spread unwrapped to its operand. */
export function unwrapSpread(node: any): any {
  return node?.type === 'SpreadElement' ? node.argument : node;
}

/** ESTree has one `Literal` node; this tells its kinds apart. */
export function isLiteralOf(
  node: any,
  kind: 'string' | 'number' | 'boolean',
): boolean {
  return node?.type === 'Literal' && typeof node.value === kind;
}
