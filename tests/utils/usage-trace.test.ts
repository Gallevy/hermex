import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseFile } from '../../src/oxc-parser';
import { aggregateReports } from '../../src/utils/aggregator';
import { traceUses } from '../../src/utils/usage-trace';

const VERSIONS = { '@ui/kit': '1.0.0' };

describe('traceUses', () => {
  let repo: string;
  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'hermex-trace-'));
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  function parse(code: string) {
    const file = join(repo, 'app.tsx');
    writeFileSync(file, code);
    const report = parseFile(file);
    if (!report) throw new Error('nothing parsed');
    return [report];
  }

  it('names the file, line, column and code of every render', () => {
    const reports = parse(
      [
        "import { Button as Btn } from '@ui/kit/button';",
        'const App = () => (',
        '  <p title="é">',
        '    <Btn /><Btn>x</Btn>',
        '  </p>',
        ');',
      ].join('\n'),
    );

    const use = {
      package: '@ui/kit',
      kind: 'render',
      component: 'Button',
      file: 'app.tsx',
      line: 4,
      code: '<Btn /><Btn>x</Btn>',
    };
    expect(traceUses(reports, VERSIONS, repo)).toEqual([
      { ...use, column: 5 },
      { ...use, column: 12 },
    ]);
  });

  it('lists as many uses as usageCount counts', () => {
    const reports = parse(
      [
        "import { A, B, useKit } from '@ui/kit';",
        'const Local = A;',
        'const kit = useKit();',
        'const App = () => <A slot={<B />}><A /><Local /></A>;',
      ].join('\n'),
    );

    const { packageInventory } = aggregateReports(reports, VERSIONS);
    const listed = traceUses(reports, VERSIONS, repo).filter(
      (use) => use.package === '@ui/kit',
    );
    expect(listed).toHaveLength(5);
    expect(
      packageInventory.find((p) => p.packageName === '@ui/kit')?.usageCount,
    ).toBe(5);
  });
});
