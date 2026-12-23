import { describe, test, expect } from 'vitest';
import { getJSXElementName } from '../../../src/analyzer/utils/jsx-helpers';

describe('jsx-helpers - getJSXElementName', () => {
  test('reads an identifier name', () => {
    expect(getJSXElementName({ type: 'JSXIdentifier', name: 'Button' })).toBe(
      'Button',
    );
  });

  test('joins a member expression into a dotted name', () => {
    expect(
      getJSXElementName({
        type: 'JSXMemberExpression',
        object: { type: 'JSXIdentifier', name: 'Foundation' },
        property: { type: 'JSXIdentifier', name: 'Button' },
      }),
    ).toBe('Foundation.Button');
  });

  test('returns an empty name for a missing or unrecognised node', () => {
    expect(getJSXElementName(null)).toBe('');
    expect(getJSXElementName({ type: 'JSXNamespacedName' })).toBe('');
  });
});
