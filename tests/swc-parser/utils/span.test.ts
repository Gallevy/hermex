import { describe, test, expect } from 'vitest';
import { lineOf } from '../../../src/swc-parser/utils/span';

describe('span - lineOf', () => {
  test('returns the 1-based start offset of a node', () => {
    expect(lineOf({ start: 41, end: 56 })).toBe(42);
  });

  test('falls back to 0 for nodes assembled without a position', () => {
    expect(lineOf({})).toBe(0);
    expect(lineOf(undefined)).toBe(0);
  });
});
