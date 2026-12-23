import { describe, expect, it } from 'vitest';
import { parseCode } from '../../../src/oxc-parser';

type Counts = { render?: number; call?: number; other?: number };

/** The uses of `pkg` in `code`, added up per kind. */
function countUses(code: string, file = 'file.tsx'): Counts {
  const counts: Counts = {};
  for (const use of parseCode(code, file).uses) {
    if (use.source === 'pkg') {
      counts[use.kind] = (counts[use.kind] ?? 0) + use.offsets.length;
    }
  }
  return counts;
}

function renderedNames(code: string): Array<string | undefined> {
  return parseCode(code, 'file.tsx')
    .uses.filter((use) => use.kind === 'render')
    .map((use) => use.component);
}

describe('collectImportUses — renders', () => {
  it.each<[string, string, Counts]>([
    [
      'every render, not one per file (#234)',
      `import { X as Y } from 'pkg'; const a = <div><Y /><Y>hi</Y></div>; const b = <Y />;`,
      { render: 3 },
    ],
    [
      'a namespace member',
      `import * as Ds from 'pkg'; const a = <Ds.Button />;`,
      { render: 1 },
    ],
    [
      'a member of a named import',
      `import { Menu } from 'pkg'; const a = <Menu><Menu.Item /></Menu>;`,
      { render: 2 },
    ],
    [
      'JSX inside a class method',
      `import { X } from 'pkg'; class A { render() { return <X />; } }`,
      { render: 1 },
    ],
    [
      'JSX inside a prop',
      `import { X } from 'pkg'; const a = <div icon={<X />} />;`,
      { render: 1 },
    ],
  ])('counts %s', (_name, code, expected) => {
    expect(countUses(code)).toEqual(expected);
  });

  it('does not count an HTML element that shares an import name', () => {
    expect(
      countUses(`import { button } from 'pkg'; const a = <button />;`),
    ).toEqual({});
  });

  it.each([
    ['an alias', `import { X as Y } from 'pkg'; const a = <Y />;`, 'X'],
    ['a default import', `import Btn from 'pkg'; const a = <Btn />;`, 'Btn'],
    [
      'an aliased default',
      `import { default as Btn } from 'pkg'; const a = <Btn />;`,
      'Btn',
    ],
    [
      'a namespace member',
      `import * as Ds from 'pkg'; const a = <Ds.Menu.Item />;`,
      'Menu.Item',
    ],
    [
      'a named import member',
      `import { Menu as M } from 'pkg'; const a = <M.Item />;`,
      'Menu.Item',
    ],
  ])('names %s by its export', (_name, code, expected) => {
    expect(renderedNames(code)).toEqual([expected]);
  });
});

describe('collectImportUses — calls', () => {
  it.each([
    ['a function call', `import { x } from 'pkg'; x(1);`],
    ['a hook', `import { useX } from 'pkg'; const a = () => useX();`],
    ['a member call', `import _ from 'pkg'; _.get(1);`],
    ['the start of a chain', `import { z } from 'pkg'; z.string().min(1);`],
    ['an optional call', `import { x } from 'pkg'; x?.(1);`],
    ['a parenthesized cast', `import { x } from 'pkg'; (x as any)(1);`],
    ['a non-null call', `import { x } from 'pkg'; x!(1);`],
    ['new', `import { X } from 'pkg'; new X();`],
    ['a tagged template', "import { css } from 'pkg'; css`a`;"],
    ['a tagged member', "import styled from 'pkg'; styled.div`a`;"],
    ['a decorator', `import { X } from 'pkg'; @X class A {}`],
    ['a decorator factory', `import { X } from 'pkg'; class A { @X() b = 1 }`],
    [
      'a parameter decorator',
      `import { X } from 'pkg'; class A { constructor(@X() b: any) {} }`,
    ],
  ])('counts %s once', (_name, code) => {
    expect(countUses(code, 'file.ts')).toEqual({ call: 1 });
  });

  it('counts the callee and the arguments separately', () => {
    expect(countUses(`import { x, y } from 'pkg'; x(y, y());`)).toEqual({
      call: 2,
      other: 1,
    });
  });
});

describe('collectImportUses — other uses', () => {
  it.each([
    ['extends', `import { X } from 'pkg'; class A extends X {}`],
    ['an argument', `import { X } from 'pkg'; const A = styled(X);`],
    ['a prop value', `import { x } from 'pkg'; const a = <a onClick={x} />;`],
    ['a constant', `import { E } from 'pkg'; const a = E.Red;`],
    ['an object value', `import { X } from 'pkg'; const a = { k: X };`],
    ['an object shorthand', `import { X } from 'pkg'; const a = { X };`],
    ['a computed key', `import { X } from 'pkg'; const a = { [X]: 1 };`],
    ['a spread', `import c from 'pkg'; const a = { ...c };`],
    ['an assignment', `import { X } from 'pkg'; const Y = X;`],
    ['destructuring', `import * as N from 'pkg'; const { X } = N;`],
    ['a default value', `import { x } from 'pkg'; const f = (a = x) => a;`],
    ['instanceof', `import { X } from 'pkg'; a instanceof X;`],
    ['an enum member', `import { x } from 'pkg'; enum E { A = x }`],
    ['an export', `import { X } from 'pkg'; export { X as Y };`],
    ['export default', `import { X } from 'pkg'; export default X;`],
    ['a re-export', `export { X, Y } from 'pkg';`],
    ['export *', `export * from 'pkg';`],
    ['import()', `const a = () => import('pkg');`],
    ['React.lazy', `const A = React.lazy(() => import('pkg'));`],
    ['require()', `const a = require('pkg');`],
    [
      'a require made by createRequire',
      `const require = createRequire(import.meta.url); require('pkg');`,
    ],
  ])('counts %s once', (_name, code) => {
    expect(countUses(code)).toEqual({ other: 1 });
  });

  it('counts import = require() by its uses', () => {
    expect(
      countUses(`import x = require('pkg'); x.a(); x.b;`, 'file.ts'),
    ).toEqual({ call: 1, other: 1 });
  });

  // The reason uses are found by reference, not by known syntax (#193).
  it('counts a use in syntax it has no case for', () => {
    expect(
      countUses(`import { x } from 'pkg'; function* f() { yield x; } void x;`),
    ).toEqual({ other: 2 });
  });
});

describe('collectImportUses — not uses', () => {
  it.each([
    ['an unused import', `import { X } from 'pkg';`],
    ['a side-effect import', `import 'pkg';`],
    ['a type-only import', `import type { X } from 'pkg'; let a: X;`],
    ['an inline type import', `import { type X } from 'pkg'; let a: X;`],
    ['a type annotation', `import { X } from 'pkg'; let a: X | Array<X>;`],
    ['typeof in a type', `import { X } from 'pkg'; type T = typeof X;`],
    ['implements', `import { X } from 'pkg'; class A implements X {}`],
    ['a generic argument', `import { X } from 'pkg'; f<X>();`],
    ['a type re-export', `export type { X } from 'pkg';`],
    ['an inline type re-export', `export { type X } from 'pkg';`],
    ['export type *', `export type * from 'pkg';`],
    ['a property of the same name', `import { x } from 'pkg'; a.x({ x: 1 });`],
    ['a prop of the same name', `import { x } from 'pkg'; <a x="1" />;`],
    [
      'a method of the same name',
      `import { x } from 'pkg'; class A { x() {} }`,
    ],
    [
      'a label of the same name',
      `import { x } from 'pkg'; x: for (;;) break x;`,
    ],
  ])('ignores %s', (_name, code) => {
    expect(countUses(code)).toEqual({});
  });
});

describe('collectImportUses — a local variable hiding an import', () => {
  it.each([
    ['a parameter', `const f = (x) => x();`],
    ['a destructured parameter', `const f = ({ a: [x], ...y }) => x();`],
    ['a rest parameter', `const f = (...x) => x();`],
    ['a const', `function f() { const x = 1; x(); }`],
    ['a var in a nested block', `function f() { { var x; } x(); }`],
    ['a var declared later', `function f() { x(); var x; }`],
    ['a function declared later', `function f() { x(); function x() {} }`],
    ['a loop variable', `for (const x of []) x();`],
    ['a catch parameter', `try {} catch (x) { x(); }`],
    ['a function expression name', `const f = function x() { x(); };`],
    ['a class expression name', `const f = class x { a = x; };`],
  ])('ignores %s', (_name, code) => {
    expect(countUses(`import { x } from 'pkg'; ${code}`)).toEqual({});
  });

  it('still counts the import outside the scope that hides it', () => {
    expect(
      countUses(
        `import { x } from 'pkg'; { const x = 1; x(); } x(); const f = () => x();`,
      ),
    ).toEqual({ call: 2 });
  });

  it('ignores a require that is a parameter', () => {
    expect(
      countUses(`export default function (require) { require('pkg'); }`),
    ).toEqual({});
  });
});

describe('collectImportUses — offsets', () => {
  it('points each use at the code it counted', () => {
    const code = `import * as Ds from 'pkg';
import { x } from 'pkg';
const a = <Ds.Button />;
x(Ds);
export * from 'pkg';
const b = () => [import('pkg'), require('pkg')];`;

    const snippets = parseCode(code, 'file.tsx').uses.flatMap((use) =>
      use.offsets.map(
        (offset) => `${use.kind} ${code.slice(offset, offset + 6)}`,
      ),
    );
    expect(snippets.sort()).toEqual([
      'call x(Ds);',
      'other Ds);\ne',
      'other export',
      'other import',
      'other requir',
      'render <Ds.Bu',
    ]);
  });
});
