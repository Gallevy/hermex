/**
 * The "Counted uses" part of an output review page: the code behind every
 * count, and what changed in it against the target branch.
 *
 * A diff that reads `96` → `115` can't be reviewed on its own. Both builds
 * write the uses they counted (`src/utils/usage-trace.ts`), so the page can
 * name each one.
 */

export interface TracedUse {
  package: string;
  kind: string;
  component?: string;
  file: string;
  line: number;
  column: number;
  code: string;
}

/** A use whose counting changed. A missing side means it isn't counted there. */
export interface UseChange {
  before?: TracedUse;
  after?: TracedUse;
}

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/** Line numbers are left out, so an edit above a use doesn't mark it changed. */
function place(use: TracedUse): string {
  return [use.file, use.code, use.column].join('\0');
}

function identity(use: TracedUse): string {
  return [place(use), use.package, use.kind, use.component].join('\0');
}

/** Takes from `pool` one use with the same `key` as `use`, if there is one. */
function take(
  pool: Map<string, TracedUse[]>,
  key: string,
): TracedUse | undefined {
  return pool.get(key)?.shift();
}

export function diffUses(before: TracedUse[], after: TracedUse[]): UseChange[] {
  const same = groupBy(before, identity);
  const unmatched = after.filter((use) => !take(same, identity(use)));

  // What is left at the same place is the same code, counted differently.
  const left = groupBy([...same.values()].flat(), place);
  const changes: UseChange[] = unmatched.map((use) => ({
    before: take(left, place(use)),
    after: use,
  }));
  for (const use of [...left.values()].flat()) changes.push({ before: use });
  return changes;
}

const groupOf = (use: TracedUse) => `${use.package}\0${use.kind}`;

function groupTitle(use: TracedUse): string {
  return `<code>${escape(use.package)}</code>, ${use.kind}`;
}

/** Escapes HTML, and the Markdown that is still parsed inside `<code>`. */
function escape(text: string): string {
  return text.replace(
    /[&<>|*_`~$[\]\\{}]/g,
    (character) => `&#${character.charCodeAt(0)};`,
  );
}

const MAX_CODE_LENGTH = 100;

function codeCell(use: TracedUse): string {
  const code =
    use.code.length > MAX_CODE_LENGTH
      ? `${use.code.slice(0, MAX_CODE_LENGTH)}…`
      : use.code;
  return `<code>${escape(code)}</code>`;
}

/** How the other side counted the same code. */
function describe(use: TracedUse | undefined): string {
  if (!use) return 'not counted';
  const name = use.component ? ` of <code>${escape(use.component)}</code>` : '';
  return `${use.kind}${name} in <code>${escape(use.package)}</code>`;
}

export interface UsesReport {
  /** Undefined when the target branch has no list to compare with. */
  before?: TracedUse[];
  after: TracedUse[];
  /** Links to the scanned repo on each side, or null when run locally. */
  beforeBase: string | null;
  afterBase: string | null;
}

function placeCell(use: TracedUse, base: string | null): string {
  const text = `${use.file}:${use.line}`;
  return base ? `[${text}](${base}/${use.file}#L${use.line})` : text;
}

function details(summary: string, table: string[]): string[] {
  // `markdown="1"` makes kramdown render the table inside.
  return [
    `<details markdown="1"><summary>${summary}</summary>`,
    '',
    ...table,
    '',
    '</details>',
    '',
  ];
}

/** One line per package and kind whose count or uses changed. */
export function usesSummary(report: UsesReport): string[] {
  const { before, after } = report;
  if (!before) return [];
  const changed = new Map<string, TracedUse>();
  for (const change of diffUses(before, after)) {
    for (const use of [change.before, change.after]) {
      if (use) changed.set(groupOf(use), use);
    }
  }
  const count = (uses: TracedUse[], group: string) =>
    uses.filter((use) => groupOf(use) === group).length;
  return [...changed].map(
    ([group, use]) =>
      `- ${groupTitle(use)}: ${count(before, group)} → ${count(after, group)}`,
  );
}

/** The full section, for the case's own page. */
export function usesSection(report: UsesReport): string[] {
  const { before, after, beforeBase, afterBase } = report;
  if (after.length === 0 && !before?.length) return [];
  const lines = ['## Counted uses', ''];

  if (!before) {
    lines.push(
      "The target branch has no list of its counted uses, so only this branch's are shown.",
      '',
    );
  } else {
    const changes = diffUses(before, after);
    if (changes.length === 0) {
      lines.push('Both branches count the same uses.', '');
    } else {
      lines.push(...usesSummary(report), '');
    }

    const now = groupBy(
      changes.filter((change) => change.after),
      (change) => groupOf(change.after!),
    );
    for (const group of now.values()) {
      lines.push(
        ...details(`${groupTitle(group[0].after!)}: ${group.length} new`, [
          '| Where | Code | On the target branch |',
          '| --- | --- | --- |',
          ...group.map(
            ({ before: old, after: use }) =>
              `| ${placeCell(use!, afterBase)} | ${codeCell(use!)} | ${describe(old)} |`,
          ),
        ]),
      );
    }

    const gone = groupBy(
      changes.filter((change) => change.before),
      (change) => groupOf(change.before!),
    );
    for (const group of gone.values()) {
      lines.push(
        ...details(`${groupTitle(group[0].before!)}: ${group.length} gone`, [
          '| Where | Code | On this branch |',
          '| --- | --- | --- |',
          ...group.map(
            ({ before: old, after: use }) =>
              `| ${placeCell(old!, beforeBase)} | ${codeCell(old!)} | ${describe(use)} |`,
          ),
        ]),
      );
    }
  }

  lines.push('Every use this branch counts:', '');
  for (const group of groupBy(after, groupOf).values()) {
    lines.push(
      ...details(`${groupTitle(group[0])}: ${group.length}`, [
        '| Where | Code |',
        '| --- | --- |',
        ...group.map(
          (use) => `| ${placeCell(use, afterBase)} | ${codeCell(use)} |`,
        ),
      ]),
    );
  }
  return lines;
}
