import { describe, it, expect } from 'vitest';
import {
  formatCount,
  formatDaysOverdue,
  formatDaysRemaining,
  formatNoun,
  formatTruncatedList,
} from '../../src/utils/format-utils';

describe('formatCount', () => {
  it('adds thousand separators', () => {
    expect(formatCount(1234567)).toBe('1,234,567');
  });
});

describe('formatDaysOverdue', () => {
  it('pluralizes "days" when the overdue count is not 1', () => {
    expect(formatDaysOverdue(40)).toBe('40 days overdue');
  });

  it('uses the singular "day" when the overdue count is exactly 1', () => {
    expect(formatDaysOverdue(1)).toBe('1 day overdue');
  });
});

describe('formatDaysRemaining', () => {
  it('pluralizes "days" when the remaining count is not 1', () => {
    expect(formatDaysRemaining(12)).toBe('due in 12 days');
  });

  it('uses the singular "day" when the remaining count is exactly 1', () => {
    expect(formatDaysRemaining(1)).toBe('due in 1 day');
  });

  it('says "due today" on the due date', () => {
    expect(formatDaysRemaining(0)).toBe('due today');
  });
});

describe('formatNoun', () => {
  const copy = { one: 'nested copy', other: 'nested copies' };

  it('uses the singular form only for a count of 1', () => {
    expect(formatNoun(1, copy)).toBe('1 nested copy');
  });

  it.each([0, 2, 21])('uses the plural form for a count of %i', (count) => {
    expect(formatNoun(count, copy)).toBe(`${count} nested copies`);
  });
});

describe('formatTruncatedList', () => {
  const OTHER_FILE = { one: 'other file', other: 'other files' };

  it('shows every item with no "and N others" suffix when nothing is truncated', () => {
    expect(formatTruncatedList(['a', 'b'], OTHER_FILE)).toBe('a, b');
  });

  it('pluralizes the truncated-count noun when more than one item is hidden', () => {
    expect(formatTruncatedList(['a', 'b', 'c', 'd'], OTHER_FILE)).toBe(
      'a, b and 2 other files',
    );
  });

  it('uses the singular noun when exactly one item is hidden', () => {
    expect(formatTruncatedList(['a', 'b', 'c'], OTHER_FILE)).toBe(
      'a, b and 1 other file',
    );
  });
});
