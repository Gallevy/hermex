import { describe, test, expect } from 'vitest';
import { isHOCPattern } from '../../../src/analyzer/utils/matchers';

describe('matchers - isHOCPattern', () => {
  test('returns true for names starting with HOC prefixes', () => {
    expect(isHOCPattern('withAuth')).toBe(true);
    expect(isHOCPattern('connectToStore')).toBe(true);
    expect(isHOCPattern('createForm')).toBe(true);
  });

  test('returns false for non-HOC names', () => {
    expect(isHOCPattern('renderButton')).toBe(false);
    expect(isHOCPattern('Button')).toBe(false);
  });
});
