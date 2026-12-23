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

/** A call argument or array element, with a spread unwrapped to its operand. */
export function unwrapSpread(node: any): any {
  return node?.type === 'SpreadElement' ? node.argument : node;
}
