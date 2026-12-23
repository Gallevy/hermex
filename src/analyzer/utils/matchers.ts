import type { ParserState } from '../types';

/**
 * Checks if a name is a known component from imports
 */
export function isKnownComponent(name: string, state: ParserState): boolean {
  return state.componentNames.has(name) || state.allIdentifiers.has(name);
}
