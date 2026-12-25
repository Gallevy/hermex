import chalk from 'chalk';
import { formatNoun } from './format-utils';
import type { RuleViolation } from '../rules/evaluator';

export type DisplaySeverity = 'error' | 'warn' | 'info' | 'success';

const ICONS: Record<DisplaySeverity, string> = {
  error: '🔴',
  warn: '🟡',
  info: '🔵',
  success: '🟢',
};

const COLORS: Record<DisplaySeverity, (text: string) => string> = {
  error: chalk.red,
  warn: chalk.yellow,
  info: chalk.blue,
  success: chalk.green,
};

/** Colored-circle glyph for a severity — carries meaning without relying on ANSI color. */
export function severityIcon(severity: DisplaySeverity): string {
  return ICONS[severity];
}

/** chalk color function for a severity, for text that needs coloring. */
export function severityColor(
  severity: DisplaySeverity,
): (text: string) => string {
  return COLORS[severity];
}

/**
 * An explicit color override from the CLI flag or NO_COLOR
 * (https://no-color.org). `undefined` leaves chalk's auto-detection alone.
 */
export function resolveColorLevel(opts: {
  colorFlag?: boolean;
  noColorEnv?: string;
}): 0 | 1 | undefined {
  if (opts.colorFlag === false) return 0;
  if (opts.colorFlag === true) return 1;
  if (opts.noColorEnv !== undefined) return 0;
  return undefined;
}

// oxlint-disable-next-line no-control-regex -- matching the ANSI escape byte is the point
const ANSI_ESCAPE_PATTERN = /\x1b\[[0-9;]*m/g;

/** Removes ANSI color escapes — for output destinations (files, PR comments) that can't render them. */
export function stripAnsi(text: string): string {
  return text.replace(ANSI_ESCAPE_PATTERN, '');
}

function stripAnsiWrites(stream: NodeJS.WriteStream): void {
  const originalWrite = stream.write.bind(stream);
  stream.write = ((chunk: unknown, ...rest: unknown[]) => {
    const stripped = typeof chunk === 'string' ? stripAnsi(chunk) : chunk;
    return (originalWrite as (...args: unknown[]) => boolean)(
      stripped,
      ...rest,
    );
  }) as typeof stream.write;
}

/**
 * Sets chalk's level and, when color is off, strips ANSI at the stream:
 * cli-table3 and ora color their output without going through hermex's chalk.
 */
export function applyColorLevel(level: 0 | 1 | undefined): void {
  if (level === undefined) return;
  chalk.level = level;
  if (level === 0) {
    stripAnsiWrites(process.stdout);
    stripAnsiWrites(process.stderr);
  }
}

const SEVERITY_RANK: Record<RuleViolation['severity'], number> = {
  error: 0,
  warn: 1,
  info: 2,
};

/**
 * Sorts violations error → warn → info, keeping detection order within a
 * severity so runs are diffable (#87). The pipeline calls it once (#147), so
 * anything reading `aggregated.ruleViolations` is already sorted.
 */
export function sortViolationsBySeverity<T extends RuleViolation>(
  violations: T[],
): T[] {
  return violations
    .map((v, index) => ({ v, index }))
    .sort((a, b) => {
      const rankDiff =
        SEVERITY_RANK[a.v.severity] - SEVERITY_RANK[b.v.severity];
      return rankDiff !== 0 ? rankDiff : a.index - b.index;
    })
    .map(({ v }) => v);
}

/**
 * Buckets items by severity: the one partition the rules table,
 * `--summary-file` and the verdict all use (#88). Works on rendered rows as
 * well as violations.
 */
export function groupBySeverity<
  T extends { severity: RuleViolation['severity'] },
>(items: T[]): Record<RuleViolation['severity'], T[]> {
  const groups: Record<RuleViolation['severity'], T[]> = {
    error: [],
    warn: [],
    info: [],
  };
  for (const v of items) groups[v.severity].push(v);
  return groups;
}

/**
 * The colored "N errors, N warnings[, N info]" line under a table. Pass the
 * rows actually rendered so the count matches them (#88).
 */
export function formatSeverityTally(
  violations: { severity: RuleViolation['severity'] }[],
  options?: { includeInfo?: boolean },
): string {
  const groups = groupBySeverity(violations);
  const parts: string[] = [];
  if (groups.error.length > 0)
    parts.push(
      severityColor('error')(
        formatNoun(groups.error.length, { one: 'error', other: 'errors' }),
      ),
    );
  if (groups.warn.length > 0)
    parts.push(
      severityColor('warn')(
        formatNoun(groups.warn.length, { one: 'warning', other: 'warnings' }),
      ),
    );
  if (options?.includeInfo && groups.info.length > 0)
    parts.push(severityColor('info')(`${groups.info.length} info`));
  return parts.join(', ');
}
