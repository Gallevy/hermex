import { describe, expect, it } from 'vitest';
import {
  diffUses,
  usesSection,
  usesSummary,
} from '../../scripts/output-review-uses';
import type { TracedUse } from '../../scripts/output-review-uses';

function use(overrides: Partial<TracedUse> = {}): TracedUse {
  return {
    package: '@ui/kit',
    kind: 'render',
    component: 'Button',
    file: 'src/app.tsx',
    line: 3,
    column: 5,
    code: '<Button />',
    ...overrides,
  };
}

describe('diffUses', () => {
  it('ignores a use that only moved to another line', () => {
    expect(diffUses([use()], [use({ line: 9 })])).toEqual([]);
  });

  it('counts identical lines separately', () => {
    const added = use({ line: 4 });
    expect(diffUses([use()], [use(), added])).toEqual([
      { before: undefined, after: added },
    ]);
  });

  it('pairs the same code counted under another package', () => {
    const before = use({ package: 'unknown', component: 'Ds.Button' });
    expect(diffUses([before], [use()])).toEqual([{ before, after: use() }]);
  });

  it('reports a use that is no longer counted', () => {
    expect(diffUses([use()], [])).toEqual([{ before: use() }]);
  });
});

describe('usesSummary', () => {
  it('gives the counts on both sides, only for what changed', () => {
    const lodash = use({ package: 'lodash', kind: 'call' });
    expect(
      usesSummary({
        before: [use(), lodash],
        after: [use(), use({ line: 8, code: '<Button wide />' }), lodash],
        beforeBase: null,
        afterBase: null,
      }),
    ).toEqual(['- <code>@ui/kit</code>, render: 1 → 2']);
  });

  it('is empty when the target branch has no list', () => {
    expect(
      usesSummary({ after: [use()], beforeBase: null, afterBase: null }),
    ).toEqual([]);
  });
});

describe('usesSection', () => {
  const bases = { beforeBase: 'https://x/old', afterBase: 'https://x/new' };

  it('links each new use and says how the target branch counted it', () => {
    const page = usesSection({
      before: [use({ package: 'unknown', component: 'Ds.Button' })],
      after: [use(), use({ line: 7, code: '<Button wide />' })],
      ...bases,
    }).join('\n');

    expect(page).toContain(
      '| [src/app.tsx:3](https://x/new/src/app.tsx#L3) | <code>&#60;Button /&#62;</code> | render of <code>Ds.Button</code> in <code>unknown</code> |',
    );
    expect(page).toContain(
      '<code>&#60;Button wide /&#62;</code> | not counted |',
    );
  });

  it('links a use that is gone to the target branch', () => {
    const page = usesSection({ before: [use()], after: [], ...bases });
    expect(page.join('\n')).toContain('(https://x/old/src/app.tsx#L3)');
  });

  it('escapes Markdown, which would split the cell or change the code', () => {
    const page = usesSection({
      after: [use({ code: '_a_ || <Button />' })],
      ...bases,
    });
    expect(page.join('\n')).toContain(
      '&#95;a&#95; &#124;&#124; &#60;Button /&#62;',
    );
  });

  it('says so when the target branch has no list to compare with', () => {
    const page = usesSection({ after: [use()], ...bases }).join('\n');
    expect(page).toContain('The target branch has no list');
    expect(page).not.toContain('new</summary>');
  });

  it('is left out when neither branch counts anything', () => {
    expect(usesSection({ before: [], after: [], ...bases })).toEqual([]);
  });
});
