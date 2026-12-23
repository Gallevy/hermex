import { describe, test, expect } from 'vitest';
import { parseCode } from '../../../src/oxc-parser';

const PREAMBLE = `import { Button, Card } from '@ui/components';\n`;

describe('Parser - JSX usage', () => {
  test('a known component element is tracked in patterns.usage.jsx', () => {
    const code = `${PREAMBLE}function App() { return <Button />; }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx).toHaveLength(1);
    expect(report.patterns.usage.jsx[0].component).toBe('Button');
  });

  // #234
  test('every render of a component is counted, aliased or not', () => {
    const code = `import { Button as Btn } from '@ui/components';
export const D = () => <div><Btn /><Btn>hi</Btn></div>;
export const E = () => <Btn />;`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx).toHaveLength(1);
    expect(report.patterns.usage.jsx[0]).toMatchObject({
      component: 'Btn',
      offsets: [76, 83, 127],
    });
  });

  test('unknown host elements (div, span) are not tracked', () => {
    const code = `${PREAMBLE}function App() { return <div><span /></div>; }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx).toEqual([]);
  });

  test('namespace member JSX usage (UI.Button) is tracked with a dotted component name', () => {
    const code = `import * as UI from '@ui/components';\nfunction App() { return <UI.Button />; }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx).toHaveLength(1);
    expect(report.patterns.usage.jsx[0].component).toContain('.');
    expect(report.patterns.usage.jsx[0].component).toBe('UI.Button');
  });
});

// Regression tests for https://github.com/Gallevy/hermex/issues/64
// JSX nested inside a prop value was never visited, so components used
// exclusively in attribute positions were dropped from usage tracking.
describe('Parser - JSX nested inside attribute values (issue #64)', () => {
  const CHILD_PREAMBLE = `import { Child } from '@ui/components';\n`;

  test('a component in a prop value is tracked', () => {
    const code = `${CHILD_PREAMBLE}import { Attr } from '@ui/components';\nfunction App() { return <Child subtitle={<Attr>x</Attr>} />; }`;

    const report = parseCode(code, 'file.tsx');

    const components = report.patterns.usage.jsx.map((u) => u.component);
    expect(components).toContain('Child');
    expect(components).toContain('Attr');
  });

  test('a self-closing component in a prop value is tracked', () => {
    const code = `${CHILD_PREAMBLE}import { Attr } from '@ui/components';\nfunction App() { return <Child subtitle={<Attr />} />; }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx.map((u) => u.component)).toContain('Attr');
  });

  test('a conditionally-rendered component in a prop value is tracked', () => {
    const code = `${CHILD_PREAMBLE}import { Attr } from '@ui/components';\nfunction App() { return <Child subtitle={cond && <Attr />} />; }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx.map((u) => u.component)).toContain('Attr');
  });

  test('a component in a prop value on an unknown host element is tracked', () => {
    const code = `import { Attr } from '@ui/components';\nfunction App() { return <div title={<Attr />}>x</div>; }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx.map((u) => u.component)).toContain('Attr');
  });

  test('a fragment-wrapped component in a prop value is tracked', () => {
    const code = `${CHILD_PREAMBLE}import { Attr } from '@ui/components';\nfunction App() { return <Child subtitle={<><Attr /></>} />; }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx.map((u) => u.component)).toContain('Attr');
  });

  test('a component used only in a prop position is not double-counted when also used as a child elsewhere', () => {
    const code = `${CHILD_PREAMBLE}import { Both } from '@ui/components';\nfunction App() { return <div><Both /><Child subtitle={<Both />} /></div>; }`;

    const report = parseCode(code, 'file.tsx');

    const bothEntries = report.patterns.usage.jsx.filter(
      (u) => u.component === 'Both',
    );
    expect(bothEntries).toHaveLength(1);
    expect(
      bothEntries[0].offsets.map((start) => code.slice(start, start + 8)),
    ).toEqual(['<Both />', '<Both />']);
  });

  test('a component imported but never rendered (including in props) stays untracked', () => {
    const code = `${CHILD_PREAMBLE}import { Unused } from '@ui/components';\nfunction App() { return <Child />; }`;

    const report = parseCode(code, 'file.tsx');

    expect(report.patterns.usage.jsx.map((u) => u.component)).not.toContain(
      'Unused',
    );
  });
});
