import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { globSync } from 'glob';
import type { ImportPattern } from '../../src/analyzer/types';
import { parseCode } from '../../src/oxc-parser';
import { aggregateReports } from '../../src/utils/aggregator';

const ROOT = resolve(__dirname, '../..');

/**
 * The snapshots were recorded with `@swc/core` before it was removed (#218),
 * and the analyzers still reach the same conclusions reading oxc's AST
 * directly (#220): every import, JSX usage and lazy or dynamic import.
 * The one difference is `line`, a UTF-16 offset now where SWC's was a UTF-8
 * byte offset, so it shifts after non-ASCII text. `count` on each JSX usage
 * was added later (#234); it is the length of the report's `offsets`.
 */
function expectBaseline(code: string, filePath: string): void {
  // `uses` postdates the baseline; tests/analyzer/patterns/uses.test.ts covers it.
  const { uses: _uses, ...report } = parseCode(code, filePath);
  const { imports, usage } = report.patterns;
  // `typeOnly` postdates it too; aggregator-imported-axis.test.ts covers it.
  const withoutTypeOnly = (list: ImportPattern[]) =>
    list.map(({ typeOnly: _typeOnly, ...rest }) => rest);
  expect({
    ...report,
    patterns: {
      ...report.patterns,
      imports: {
        ...imports,
        default: withoutTypeOnly(imports.default),
        named: withoutTypeOnly(imports.named),
        namespace: withoutTypeOnly(imports.namespace),
      },
      usage: {
        ...usage,
        jsx: usage.jsx.map(({ offsets, ...jsx }) => ({
          ...jsx,
          count: offsets.length,
        })),
      },
    },
  }).toMatchSnapshot();
}

// ── Corpus 1: every real source file in fixtures/ ─────────────────────────────

const FIXTURE_FILES = globSync('fixtures/**/*.{tsx,jsx,ts,js,mjs,cjs}', {
  cwd: ROOT,
  ignore: ['**/node_modules/**', '**/*.d.ts'],
  posix: true,
})
  // These exist to fail parsing; for `broken/` that is asserted below.
  .filter(
    (file) =>
      !file.includes('fixtures/broken/') &&
      file !== 'fixtures/repos/unreadable/src/legacy.tsx',
  )
  .sort();

describe('swc baseline — fixture corpus', () => {
  test('the corpus is non-empty (a bad glob must not vacuously pass)', () => {
    expect(FIXTURE_FILES.length).toBeGreaterThan(20);
  });

  test.each(FIXTURE_FILES)('%s matches the swc baseline', (file) => {
    const absolute = resolve(ROOT, file);
    expectBaseline(readFileSync(absolute, 'utf8'), relative(ROOT, absolute));
  });
});

// ── Corpus 2: one snippet per analyzer ────────────────────────────────────────

const IMPORTS = `import { Button, Card } from '@ui/components';\n`;

const PATTERN_SNIPPETS: Record<string, string> = {
  'default import': `import React from 'react';\nfunction App() { return <React.Fragment />; }`,
  'named imports': `${IMPORTS}function App() { return <Button />; }`,
  'aliased import': `import { Button as Btn } from '@ui/components';\nfunction App() { return <Btn />; }`,
  'namespace import': `import * as UI from '@ui/components';\nfunction App() { return <UI.Button />; }`,
  'side-effect import': `import '@ui/components/styles.css';`,
  'type-only import': `import type { ButtonProps } from '@ui/components';`,
  'string-named import': `import { "kebab-case" as Kebab } from '@ui/components';\nconst X = Kebab;`,

  'jsx host elements': `${IMPORTS}function App() { return <div><span /></div>; }`,
  'jsx props by name': `${IMPORTS}function App() { return <Button variant="primary" disabled />; }`,
  'jsx spread props': `${IMPORTS}function App() { return <Button {...props} />; }`,
  'jsx object prop': `${IMPORTS}function App() { return <Button config={{ a: 1 }} />; }`,
  'jsx array prop': `${IMPORTS}function App() { return <Button items={[1, 2]} />; }`,
  'jsx call prop': `${IMPORTS}function App() { return <Button value={compute()} />; }`,
  'jsx conditional prop': `${IMPORTS}function App() { return <Button x={cond ? a : b} />; }`,
  'jsx event handler prop': `${IMPORTS}function App() { return <Button onClick={() => {}} />; }`,
  'jsx numeric/boolean/identifier props': `${IMPORTS}function App() { return <Button n={1} b={true} v={ref} s={\`t\`} />; }`,
  'jsx nested in an attribute (#64)': `${IMPORTS}function App() { return <Card subtitle={<Button />} />; }`,
  'jsx in a fragment inside an attribute': `${IMPORTS}function App() { return <Card subtitle={<><Button /></>} />; }`,
  'jsx member expression': `import * as UI from '@ui/components';\nfunction App() { return <UI.Button.Icon />; }`,
  'jsx namespaced name': `${IMPORTS}function App() { return <svg:rect />; }`,
  'jsx children and text': `${IMPORTS}function App() { return <Button>hello {name}</Button>; }`,
  'jsx empty expression container': `${IMPORTS}function App() { return <Button>{/* nothing */}</Button>; }`,

  'variable assignment': `${IMPORTS}const Btn = Button;`,
  'variable assignment from member expression': `import * as UI from '@ui/components';\nconst Btn = UI.Button;`,
  'variable assignment from a ternary': `${IMPORTS}const Btn = flag ? Button : Card;`,
  'non-component variable': `const x = 42;`,
  'destructuring a namespace': `import * as UI from '@ui/components';\nconst { Button } = UI;`,
  'destructuring with a default': `import * as UI from '@ui/components';\nconst { Button = Fallback } = UI;`,
  'destructuring with a rename': `import * as UI from '@ui/components';\nconst { Button: Renamed } = UI;`,
  'destructuring with a rest element': `import * as UI from '@ui/components';\nconst { Button, ...rest } = UI;`,
  'array destructuring': `${IMPORTS}const [first, second] = [Button, Card];`,

  'conditional identifiers': `${IMPORTS}const Display = show ? Button : Card;`,
  'conditional jsx branches': `${IMPORTS}function App() { return show ? <Button /> : null; }`,

  'array of components': `${IMPORTS}const tabs = [Button, Card];`,
  'array with a hole': `${IMPORTS}const tabs = [Button, , Card];`,
  'array with a spread': `${IMPORTS}const tabs = [Button, ...others];`,
  'array of non-components': `const nums = [1, 2, 3];`,
  'object component map': `${IMPORTS}const map = { primary: Button, card: Card };`,
  'object shorthand property': `${IMPORTS}const map = { Button, Card };`,
  'object computed key': `${IMPORTS}const map = { [key]: Button };`,
  'object string key': `${IMPORTS}const map = { 'primary': Button };`,
  'object with getter/setter/method': `${IMPORTS}const o = { get a() { return Button; }, set a(v) {}, m() { return Card; } };`,
  'object with a spread': `${IMPORTS}const map = { ...base, primary: Button };`,

  'React.lazy': `const Button = React.lazy(() => import('./Button'));`,
  'bare lazy': `import { lazy } from 'react';\nconst Card = lazy(() => import('./Card'));`,
  'await import': `async function load() { return await import('./module'); }`,
  'import with attributes': `const data = await import('./data.json', { with: { type: 'json' } });`,
  'React.memo': `${IMPORTS}const MemoButton = React.memo(Button);`,
  'React.forwardRef': `const Input = React.forwardRef((props, ref) => null);`,
  createPortal: `import { createPortal } from 'react-dom';\ncreatePortal(children, node);`,
  'ReactDOM.createPortal': `import ReactDOM from 'react-dom';\nReactDOM.createPortal(children, node);`,
  'HOC call': `${IMPORTS}const AuthButton = withAuth(Button);`,
  'HOC call with a spread argument': `${IMPORTS}const AuthButton = withAuth(Button, ...opts);`,

  'namespace member access': `import * as UI from '@ui/components';\nconst el = UI.Button;`,
  'namespace computed member access': `import * as UI from '@ui/components';\nconst el = UI['Button'];`,
  'optional chaining member access': `import * as UI from '@ui/components';\nconst el = UI?.Button;`,

  // Class method bodies go unanalyzed, as they did under SWC (see the
  // `MethodDefinition` case in normalize.ts). These pin that behaviour.
  'class method body': `${IMPORTS}class W extends React.Component { render() { return <Button variant="a" />; } }`,
  'class getter body': `${IMPORTS}class W { get el() { return <Button />; } }`,
  'class constructor body': `${IMPORTS}class W { constructor() { this.el = <Button variant="a" />; } }`,
  'class property arrow': `${IMPORTS}class W { render = () => <Button variant="a" />; }`,
  'class static block': `${IMPORTS}class W { static { const el = Button; } }`,
  'class computed method name': `${IMPORTS}class W { [key]() { return <Button />; } }`,

  'literals of every kind': `const s = 'a', n = 1, b = true, nul = null, re = /x/g, big = 1n;`,
  'template literal with a member expression': `import * as UI from '@ui/components';\nconst s = \`\${UI.Button}\`;`,
  'class with a decorator': `@sealed class Widget { render() { return null; } }`,
  'export forms': `${IMPORTS}export default Button;\nexport { Card };\nexport const Named = Button;`,
};

/**
 * Non-ASCII text ahead of a tracked pattern: everything but `line` must
 * still match SWC.
 */
const NON_ASCII_SNIPPETS: Record<string, string> = {
  'em-dash in a comment': `// a — dash\n${IMPORTS}function App() { return <Button />; }`,
  'accented identifier': `${IMPORTS}const café = 1;\nfunction App() { return <Button />; }`,
  'emoji (surrogate pair) in a string': `const s = '🎉';\n${IMPORTS}function App() { return <Button />; }`,
  'two-byte character': `const s = 'ß';\n${IMPORTS}function App() { return <Button />; }`,
  'mixed widths before every pattern': `// — ß 🎉\n${IMPORTS}const Btn = Button;\nconst map = { a: Card };\nconst L = React.lazy(() => import('./x'));\nfunction App() { return <Button variant="—" />; }`,
};

describe('swc baseline — per-analyzer snippets', () => {
  test.each(Object.entries(PATTERN_SNIPPETS))('%s', (_name, code) => {
    expectBaseline(code, 'snippet.tsx');
  });
});

describe('swc baseline — non-ASCII positions', () => {
  test.each(Object.entries(NON_ASCII_SNIPPETS))('%s', (_name, code) => {
    expectBaseline(code, 'snippet.tsx');
  });

  test('line is the 1-based UTF-16 offset, even after non-ASCII text', () => {
    const code = `// —\nimport { Button } from '@ui/c';\nconst B = Button;`;
    const report = parseCode(code, 'snippet.tsx');
    expect(report.patterns.imports.named[0].line).toBe(
      code.indexOf('import') + 1,
    );
  });
});

// ── Corpus 3: per-extension parse configuration ───────────────────────────────

describe('swc baseline — file extensions', () => {
  const JSX_IN_JS = `${IMPORTS}export function App() { return <Button />; }`;

  test.each(['file.tsx', 'file.jsx', 'file.js', 'file.mjs', 'file.cjs'])(
    'JSX in %s parses',
    (file) => {
      expectBaseline(JSX_IN_JS, file);
    },
  );

  test('.ts is parsed without JSX', () => {
    const code = `${IMPORTS}const widen = <T,>(v: T): T => v;\nconst B = Button;`;
    expectBaseline(code, 'file.ts');
  });

  test('TypeScript-only syntax parses', () => {
    const code = [
      IMPORTS,
      `enum Kind { A, B }`,
      `interface Props { label: string }`,
      `type Alias = Props['label'];`,
      `declare module 'x' {}`,
      `const asserted = Button as unknown as Props;`,
      `const nonNull = Button!;`,
      `abstract class Base<T extends object = {}> { abstract render(): T; }`,
    ].join('\n');
    expectBaseline(code, 'file.ts');
  });
});

// ── Parse failures ────────────────────────────────────────────────────────────

describe('swc baseline — parse failures', () => {
  // The pipeline tells an unparseable file from a parsed one by the throw.
  const BROKEN = readFileSync(
    resolve(ROOT, 'fixtures/broken/unparseable.tsx'),
    'utf8',
  );

  test('the broken fixture throws', () => {
    expect(() => parseCode(BROKEN, 'unparseable.tsx')).toThrow();
  });

  test('JSX in a .ts file is a syntax error', () => {
    const code = `export const El = <Button />;`;
    expect(() => parseCode(code, 'file.ts')).toThrow();
  });
});

// ── Derived axes ──────────────────────────────────────────────────────────────

/**
 * The imported axis (#174) is the only count that reads the advanced patterns
 * (`lazy` and `dynamic`), which normalize reconstructs rather than renames.
 */
describe('swc baseline — derived counts', () => {
  const FUNCTION_ONLY = [
    'fixtures/versus/03-function-only-lodash.ts',
    'fixtures/versus/04-function-only-lodash-subpath.ts',
    'fixtures/versus/05-function-only-es-toolkit.ts',
    'fixtures/versus/06-function-only-dynamic.ts',
  ];
  const VERSIONS = { lodash: '4.17.21', 'es-toolkit': '1.39.10' };

  function aggregate(files: string[]) {
    return aggregateReports(
      files.map((file) =>
        parseCode(readFileSync(resolve(ROOT, file), 'utf8'), file),
      ),
      VERSIONS,
    );
  }

  test('importingFileCount matches the swc baseline', () => {
    expect(
      aggregate(FUNCTION_ONLY).packageInventory.map((e) => [
        e.packageName,
        e.importingFileCount,
      ]),
    ).toEqual([
      ['lodash', 3],
      ['es-toolkit', 1],
    ]);
  });

  test('a dynamic import counts', () => {
    const only = ['fixtures/versus/06-function-only-dynamic.ts'];
    expect(
      aggregate(only).packageInventory.find((e) => e.packageName === 'lodash')
        ?.importingFileCount,
    ).toBe(1);
  });

  test('a React.lazy import counts', () => {
    const code = [
      `import { lazy } from 'react';`,
      `const Card = lazy(() => import('@ui/components/card'));`,
      `export default Card;`,
    ].join('\n');
    const versions = { '@ui/components': '1.0.0', react: '18.0.0' };

    expect(
      aggregateReports(
        [parseCode(code, 'lazy.ts')],
        versions,
      ).packageInventory.find((e) => e.packageName === '@ui/components')
        ?.importingFileCount,
    ).toBe(1);
  });
});
