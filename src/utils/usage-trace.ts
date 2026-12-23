import fs from 'node:fs';
import path from 'node:path';
import type { UsageReport } from '../analyzer/types';
import { resolveRender } from './package-distribution';

/** One use that hermex counted, and the code it counted. */
export interface TracedUse {
  package: string;
  kind: 'render';
  component: string;
  /** Relative to the scanned repo, with `/` separators. */
  file: string;
  /** 1-based, as is `column`. */
  line: number;
  column: number;
  code: string;
}

/**
 * Lists every use behind `usageCount`. The output review shows this list, so
 * a changed count can be checked against the code. It is internal:
 * `HERMEX_FIXTURE_USAGE_TRACE` turns it on, and no command prints it.
 */
export function traceUses(
  reports: UsageReport[],
  versions: Record<string, string>,
  repoPath: string,
): TracedUse[] {
  const availablePackages = new Set(Object.keys(versions));
  return reports.flatMap((report) => {
    const file = path.resolve(repoPath, report.filePath);
    const locate = locator(fs.readFileSync(file, 'utf8'));
    const relative = path.relative(repoPath, file).replaceAll('\\', '/');

    const uses = report.patterns.usage.jsx.flatMap(({ component, offsets }) => {
      const { source, name } = resolveRender(
        component,
        report,
        availablePackages,
      );
      return offsets.map((offset): TracedUse => ({
        package: source,
        kind: 'render',
        component: name,
        file: relative,
        ...locate(offset),
      }));
    });
    return uses.sort((a, b) => a.line - b.line || a.column - b.column);
  });
}

/** Turns an offset into its line, column and line of code. */
function locator(text: string) {
  const lines = text.split('\n');
  return (offset: number) => {
    const before = text.slice(0, offset).split('\n');
    const line = before.length;
    return {
      line,
      column: before[line - 1].length + 1,
      code: lines[line - 1].trim(),
    };
  };
}

export function writeUsageTrace(
  tracePath: string,
  reports: UsageReport[],
  versions: Record<string, string>,
): void {
  const uses = traceUses(reports, versions, process.cwd());
  fs.writeFileSync(tracePath, JSON.stringify(uses));
}
