import fs from 'node:fs';
import path from 'node:path';
import type { ImportUseKind, UsageReport } from '../analyzer/types';
import { importedLocalNames } from './aggregator-core';
import { resolvePackageFromImportPath } from './package-distribution';
import { UNKNOWN_SOURCE } from './package-inventory';

/** One use that hermex counted, and the code it counted. */
export interface TracedUse {
  package: string;
  kind: ImportUseKind;
  /** Set only for a render. */
  component?: string;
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

    const imported = importedLocalNames(report);
    const counted = [
      ...report.uses.map((use) => ({
        ...use,
        package: resolvePackageFromImportPath(use.source, availablePackages),
      })),
      // Components with no import of their own, which count for no package.
      ...report.patterns.usage.jsx
        .filter((jsx) => !imported.has(jsx.component.split('.')[0]))
        .map((jsx) => ({
          ...jsx,
          kind: 'render' as const,
          package: UNKNOWN_SOURCE,
        })),
    ];

    const uses = counted.flatMap(({ offsets, kind, component, ...use }) =>
      offsets.map((offset): TracedUse => ({
        package: use.package,
        kind,
        ...(component === undefined ? {} : { component }),
        file: relative,
        ...locate(offset),
      })),
    );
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
