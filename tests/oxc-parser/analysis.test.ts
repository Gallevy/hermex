import { describe, test, expect } from 'vitest';
import { parseCode } from '../../src/oxc-parser';

/**
 * One end-to-end check per pattern category, through oxc and normalize: each
 * still comes out with the values it is supposed to have. The per-analyzer
 * cases live in `tests/analyzer/patterns/*`.
 */

const IMPORTS = `import { Button, Card } from '@ui/components';\n`;

describe('oxc — imports', () => {
  test('named imports are tracked with their source', () => {
    const report = parseCode(`${IMPORTS}const B = Button;`, 'file.tsx');

    expect(report.patterns.imports.named).toEqual([
      expect.objectContaining({ name: 'Button', source: '@ui/components' }),
      expect.objectContaining({ name: 'Card', source: '@ui/components' }),
    ]);
    expect(report.summary.totalImports).toBe(2);
  });

  test('a default import is tracked separately from named ones', () => {
    const report = parseCode(`import React from 'react';`, 'file.tsx');

    expect(report.patterns.imports.default).toEqual([
      expect.objectContaining({ name: 'React', source: 'react' }),
    ]);
  });

  test('an aliased import records both the imported and local name', () => {
    const report = parseCode(
      `import { Button as Btn } from '@ui/components';\nconst X = Btn;`,
      'file.tsx',
    );

    expect(report.patterns.imports.aliased).toEqual([
      expect.objectContaining({
        imported: 'Button',
        local: 'Btn',
        source: '@ui/components',
      }),
    ]);
  });

  test('a namespace import is tracked as a namespace, not a component', () => {
    const report = parseCode(
      `import * as UI from '@ui/components';`,
      'file.tsx',
    );

    expect(report.patterns.imports.namespace).toEqual([
      expect.objectContaining({ name: 'UI', source: '@ui/components' }),
    ]);
    expect(report.components).not.toContain('UI');
  });

  test('import positions are 1-based byte offsets, not zero', () => {
    const report = parseCode(`${IMPORTS}const B = Button;`, 'file.tsx');

    expect(report.patterns.imports.named[0].line).toBe(1);
  });
});

describe('oxc — JSX usage', () => {
  test('a known component element is tracked', () => {
    const report = parseCode(
      `${IMPORTS}function App() { return <Button />; }`,
      'file.tsx',
    );

    expect(report.patterns.usage.jsx).toHaveLength(1);
    expect(report.patterns.usage.jsx[0].component).toBe('Button');
  });

  test('host elements are not tracked', () => {
    const report = parseCode(
      `${IMPORTS}function App() { return <div><span /></div>; }`,
      'file.tsx',
    );

    expect(report.patterns.usage.jsx).toEqual([]);
  });

  test('namespace member usage keeps the dotted name', () => {
    const report = parseCode(
      `import * as UI from '@ui/components';\nfunction App() { return <UI.Button />; }`,
      'file.tsx',
    );

    expect(report.patterns.usage.jsx[0].component).toBe('UI.Button');
  });

  test('JSX nested in a prop value is tracked (issue #64)', () => {
    const report = parseCode(
      `${IMPORTS}function App() { return <Card subtitle={<Button />} />; }`,
      'file.tsx',
    );

    expect(report.patterns.usage.jsx.map((u) => u.component)).toEqual(
      expect.arrayContaining(['Card', 'Button']),
    );
  });

  test('an imported but never rendered component stays untracked', () => {
    const report = parseCode(
      `${IMPORTS}function App() { return <Button />; }`,
      'file.tsx',
    );

    expect(report.patterns.usage.jsx.map((u) => u.component)).not.toContain(
      'Card',
    );
  });
});

describe('oxc — names bound to a component', () => {
  test('a component assigned to a variable is tracked', () => {
    const report = parseCode(`${IMPORTS}const Btn = Button;`, 'file.tsx');

    expect(report.components).toContain('Btn');
  });

  test('destructuring a namespace import is tracked', () => {
    const report = parseCode(
      `import * as UI from '@ui/components';\nconst { Button } = UI;`,
      'file.tsx',
    );

    expect(report.components).toEqual(['Button']);
  });
});

describe('oxc — lazy and dynamic imports', () => {
  test('React.lazy(() => import(...)) records the source', () => {
    const report = parseCode(
      `const B = React.lazy(() => import('./Button'));`,
      'file.tsx',
    );

    expect(report.patterns.advanced.lazy[0].source).toBe('./Button');
  });

  test('await import(...) records the source', () => {
    const report = parseCode(
      `async function load() { return await import('./module'); }`,
      'file.tsx',
    );

    expect(report.patterns.advanced.dynamic[0].source).toBe('./module');
  });
});

describe('oxc — file extensions', () => {
  test.each(['file.tsx', 'file.jsx', 'file.js', 'file.mjs', 'file.cjs'])(
    'JSX parses in %s',
    (file) => {
      const report = parseCode(
        `${IMPORTS}export function App() { return <Button />; }`,
        file,
      );

      expect(report.patterns.usage.jsx[0].component).toBe('Button');
    },
  );

  test.each(['file.ts', 'file.mts', 'file.cts'])(
    'TypeScript syntax parses in %s',
    (file) => {
      const report = parseCode(
        `${IMPORTS}interface P { a: string }\nconst B: typeof Button = Button;`,
        file,
      );

      expect(report.components).toContain('B');
    },
  );

  // JSX mode rejects this syntax, so it proves these files get plain `ts`.
  test.each(['file.ts', 'file.mts', 'file.cts'])(
    'an angle-bracket type assertion parses in %s',
    (file) => {
      const report = parseCode(
        `import { get } from 'lodash';\nconst name = <string>get({}, 'name');`,
        file,
      );

      expect(report.uses).toMatchObject([{ source: 'lodash', kind: 'call' }]);
    },
  );

  test('import = require() is counted in .cts', () => {
    const report = parseCode(
      `import _ = require('lodash');\n_.get({}, 'name');`,
      'file.cts',
    );

    expect(report.uses).toMatchObject([{ source: 'lodash', kind: 'call' }]);
  });
});

describe('oxc — parse errors', () => {
  test('a syntax error throws rather than returning an empty report', () => {
    expect(() =>
      parseCode(`export const Broken = ( : : :;`, 'file.tsx'),
    ).toThrow();
  });

  test('the thrown message describes the failure', () => {
    expect(() => parseCode(`const = ;`, 'file.tsx')).toThrow(
      /expect|unexpected/i,
    );
  });

  test('the thrown message points at the offending line and column', () => {
    expect(() =>
      parseCode(`export const Broken = ( : : :;`, 'src/Broken.tsx'),
    ).toThrow(/\[src\/Broken\.tsx:1:25\][\s\S]*export const Broken/);
  });
});
