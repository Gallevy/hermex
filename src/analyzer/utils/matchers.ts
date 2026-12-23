import type { ParserState } from '../types';

/**
 * Checks if a name is a known component from imports
 */
export function isKnownComponent(name: string, state: ParserState): boolean {
  return state.componentNames.has(name) || state.allIdentifiers.has(name);
}

/**
 * Checks if a function name matches HOC patterns
 */
export function isHOCPattern(name: string): boolean {
  const hocPatterns = ['with', 'enhance', 'wrap', 'connect', 'create'];
  return hocPatterns.some((pattern) => name.startsWith(pattern));
}
