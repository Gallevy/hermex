import { describe, test, expect } from 'vitest';
import { parseCode } from '../../../src/oxc-parser';

describe('Parser - lazy and dynamic imports', () => {
  test('React.lazy(() => import(...)) is tracked in patterns.advanced.lazy', () => {
    const code = `const Button = React.lazy(() => import('./Button'));`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.advanced.lazy.length).toBeGreaterThan(0);
    expect(report.patterns.advanced.lazy[0].source).toBe('./Button');
  });

  test('bare lazy(() => import(...)) is tracked in patterns.advanced.lazy', () => {
    const code = `
      import { lazy } from 'react';
      const Card = lazy(() => import('./Card'));
    `;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.advanced.lazy.length).toBeGreaterThan(0);
  });

  test('await import(...) is tracked in patterns.advanced.dynamic', () => {
    const code = `
      async function loadModule() {
        const mod = await import('./module');
        return mod;
      }
    `;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.advanced.dynamic.length).toBeGreaterThan(0);
    expect(report.patterns.advanced.dynamic[0].source).toBe('./module');
  });
});
