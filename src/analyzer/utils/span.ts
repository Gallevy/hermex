/**
 * The node's 1-based start offset (UTF-16), or 0 for a synthetic node.
 * Despite the name this is not a line number (plans/013).
 */
export function lineOf(node: any): number {
  return typeof node?.start === 'number' ? node.start + 1 : 0;
}
