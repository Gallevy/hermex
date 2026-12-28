/**
 * Format a number with thousand separators
 * @param num - Number to format
 * @returns Formatted string (e.g., 1,234,567)
 */
export function formatCount(num: number): string {
  return num.toLocaleString();
}

/** Both forms are spelled out because English plurals are irregular. */
export interface Noun {
  one: string;
  other: string;
}

const pluralRules = new Intl.PluralRules('en');

/** A count with its noun, e.g. "1 copy", "3 copies". */
export function formatNoun(count: number, noun: Noun): string {
  return `${count} ${pluralRules.select(count) === 'one' ? noun.one : noun.other}`;
}

const DAY: Noun = { one: 'day', other: 'days' };

/**
 * Format how far a tier is past its age threshold.
 * @returns Formatted string (e.g., "40 days overdue", "1 day overdue")
 */
export function formatDaysOverdue(daysOverdue: number): string {
  return `${formatNoun(daysOverdue, DAY)} overdue`;
}

/**
 * Format how long until an upgrade candidate breaches its age threshold
 * @returns Formatted string (e.g., "due in 12 days", "due in 1 day", "due today")
 */
export function formatDaysRemaining(daysRemaining: number): string {
  if (daysRemaining === 0) return 'due today';
  return `due in ${formatNoun(daysRemaining, DAY)}`;
}

/**
 * Join a list of items, showing only the first `limit` and summarizing the rest
 * @returns Formatted string (e.g., "a, b and 3 other files", "a, b and 1 other file")
 */
export function formatTruncatedList(
  items: string[],
  noun: Noun,
  limit = 2,
): string {
  const shown = items.slice(0, limit).join(', ');
  const rest = items.length - limit;
  if (rest <= 0) return shown;
  return `${shown} and ${formatNoun(rest, noun)}`;
}
