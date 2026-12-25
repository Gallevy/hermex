import { describe, test, expect } from 'vitest';
import { analyzeJSXElement } from '../../../src/analyzer/patterns/jsx';
import { createState } from '../../../src/analyzer/core/state';

describe('jsx - analyzeJSXElement guard', () => {
  test('an element with no opening tag is skipped', () => {
    const state = createState();

    analyzeJSXElement({ type: 'JSXElement' }, state);

    expect(state.usagePatterns.jsxUsage.size).toBe(0);
  });
});
