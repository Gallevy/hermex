import { describe, test, expect } from 'vitest';
import { parseCode } from '../../../src/oxc-parser';

describe('Parser - variable assignments and destructuring', () => {
  test('assigning a known component to a variable makes the variable a component', () => {
    const code = `import { Button } from '@ui/components';\nconst Btn = Button;\nexport const App = () => <Btn />;`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx.map((u) => u.component)).toEqual(['Btn']);
  });

  test('assigning a non-component value is not tracked', () => {
    const code = `const x = 42;`;

    const report = parseCode(code, 'file.tsx');

    expect(report.components).toEqual([]);
  });

  test('destructuring from a namespace import makes the property a component', () => {
    const code = `import * as UI from '@ui/components';\nconst { Button } = UI;\nexport const App = () => <Button />;`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx.map((u) => u.component)).toEqual([
      'Button',
    ]);
  });
});
