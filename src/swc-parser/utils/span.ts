/**
 * The node's `span.start`, or 0 for a synthetic node. Despite the name this
 * is a 1-based UTF-8 byte offset, not a line number (plans/013).
 */
export function lineOf(node: any): number {
  return node?.span?.start || 0;
}
