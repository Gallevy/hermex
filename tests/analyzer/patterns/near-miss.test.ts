import { describe, test, expect } from 'vitest';
import { parseCode } from '../../../src/oxc-parser';

const PREAMBLE = `import { Button, Card } from '@ui/components';\n`;

/**
 * Sources that reach a pattern analyzer but should not produce a match.
 * These are the guards that keep the report free of false positives, and
 * only a near-miss source exercises the rejecting side of them.
 */

describe('Parser - lazy imports that are not lazy imports', () => {
  test('React.lazy called with a bare identifier is not tracked', () => {
    const code = `${PREAMBLE}const C = React.lazy(Button);`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.advanced.lazy).toEqual([]);
  });

  test('React.lazy wrapping a call that is not import() is not tracked', () => {
    const code = `${PREAMBLE}const C = React.lazy(() => load('./Button'));`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.advanced.lazy).toEqual([]);
  });

  test('React.lazy over an interpolated specifier is not tracked', () => {
    const code =
      `${PREAMBLE}const C = React.lazy(() => import(` +
      '`./widgets/${name}`' +
      `));`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.advanced.lazy).toEqual([]);
  });
});

describe('Parser - dynamic imports without a static specifier', () => {
  test('an interpolated specifier is not tracked, having no static source', () => {
    const code =
      `async function load(name) { return await import(` +
      '`./locales/${name}.js`' +
      `); }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.advanced.dynamic).toEqual([]);
  });

  // A bare identifier specifier is recorded under the *variable's* name
  // rather than a module path — `Identifier` nodes carry the name in `.value`,
  // which is the same field a `StringLiteral` specifier uses.
  test('a bare identifier specifier is recorded under the variable name', () => {
    const code = `async function load(target) { return await import(target); }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.advanced.dynamic).toContainEqual(
      expect.objectContaining({ source: 'target' }),
    );
  });
});
